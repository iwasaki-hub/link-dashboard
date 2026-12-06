-- Prepared only. Do not reapply the original migration. Apply this additive change after approval.
begin;
create function public.dashboard_favicon_valid(value text) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare bytes bytea; count integer; i integer; size bigint; offset_value bigint;
begin
 if value is null then return true; end if;
 if length(value)>22000 or value !~ '^data:image/(png|x-icon);base64,[A-Za-z0-9+/]+={0,2}$' then return false; end if;
 bytes := decode(split_part(value,',',2),'base64');
 if octet_length(bytes)<24 or octet_length(bytes)>16384 then return false; end if;
 if value like 'data:image/png;%' then
  return substring(bytes from 1 for 8)=decode('89504e470d0a1a0a','hex') and substring(bytes from 13 for 4)=decode('49484452','hex')
   and get_byte(bytes,16)=0 and get_byte(bytes,17)=0 and get_byte(bytes,20)=0 and get_byte(bytes,21)=0
   and (get_byte(bytes,18)*256+get_byte(bytes,19)) between 1 and 256
   and (get_byte(bytes,22)*256+get_byte(bytes,23)) between 1 and 256;
 end if;
 if substring(bytes from 1 for 4)<>decode('00000100','hex') then return false; end if;
 count := get_byte(bytes,4)+256*get_byte(bytes,5);
 if count<1 or count>16 or octet_length(bytes)<6+count*16 then return false; end if;
 for i in 0..count-1 loop
  size := get_byte(bytes,14+16*i)::bigint+256*get_byte(bytes,15+16*i)::bigint+65536*get_byte(bytes,16+16*i)::bigint+16777216*get_byte(bytes,17+16*i)::bigint;
  offset_value := get_byte(bytes,18+16*i)::bigint+256*get_byte(bytes,19+16*i)::bigint+65536*get_byte(bytes,20+16*i)::bigint+16777216*get_byte(bytes,21+16*i)::bigint;
  if size<1 or offset_value<6+count*16 or offset_value+size>octet_length(bytes) then return false; end if;
 end loop;
 return true;
exception when others then return false;
end; $$;
revoke all on function public.dashboard_favicon_valid(text) from public, anon;
grant execute on function public.dashboard_favicon_valid(text) to authenticated;
alter table public.links add column favicon_data_url text check (public.dashboard_favicon_valid(favicon_data_url));
create or replace function public.read_dashboard() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
 if not public.dashboard_signed_in() then raise exception 'Sign in required' using errcode='42501'; end if;
 return (select jsonb_build_object(
  'revision', coalesce((select revision from public.user_preferences where user_id=auth.uid()),0),
  'initialized', coalesce((select initialized from public.user_preferences where user_id=auth.uid()),false),
  'selectedView', coalesce((select selected_view from public.user_preferences where user_id=auth.uid()),'{"kind":"all"}'::jsonb),
  'data', jsonb_build_object('version',2,'dummyLinksBatch',1,'viewMode',coalesce((select sort_mode from public.user_preferences where user_id=auth.uid()),'manual'),
   'categories',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'description',c.description,'links',
    coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'url',l.url,'description',l.description,'clickCount',l.click_count,'lastAccessedAt',public.dashboard_iso(l.last_accessed_at),'createdAt',public.dashboard_iso(l.created_at)) || case when l.favicon_data_url is null then '{}'::jsonb else jsonb_build_object('faviconDataUrl',l.favicon_data_url) end order by l.sort_order,l.id) from public.links l where l.user_id=c.user_id and l.category_id=c.id),'[]'::jsonb)) order by c.sort_order,c.id) from public.categories c where c.user_id=auth.uid()),'[]'::jsonb))));
end; $$;

create or replace function public.save_dashboard(p_data jsonb, p_revision bigint, p_request_id uuid, p_selected_view jsonb, p_initialize boolean default false) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
 uid uuid := auth.uid(); pref public.user_preferences; fingerprint text; previous text;
 cat jsonb; item jsonb; ci integer := 0; li integer; all_ids text[] := '{}'; link_ids text[] := '{}'; cat_ids text[] := '{}';
begin
 if not public.dashboard_signed_in() then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_request_id is null or p_revision is null or p_revision < 0 or p_initialize is null or p_selected_view is null then raise exception 'Invalid request' using errcode='22023'; end if;
 fingerprint := md5(p_data::text || p_selected_view::text || p_initialize::text || p_revision::text);
 -- All RPC writes take the same per-user lock, including the atomic click RPC.
 insert into public.user_preferences(user_id) values(uid) on conflict do nothing;
 select * into pref from public.user_preferences where user_id=uid for update;
 select o.fingerprint into previous from dashboard_private.operations o where o.user_id=uid and request_id=p_request_id;
 if found then
  if previous <> fingerprint then raise exception 'Request ID reused' using errcode='22023'; end if;
  return public.read_dashboard();
 end if;
 if pref.revision <> p_revision then raise exception 'Cloud changed; refresh before saving' using errcode='40001'; end if;
 if p_initialize and (pref.initialized or exists(select 1 from public.categories where user_id=uid) or exists(select 1 from public.links where user_id=uid)) then raise exception 'Cloud is not empty; import refused' using errcode='40001'; end if;
 if not p_initialize and not pref.initialized then raise exception 'Import decision required' using errcode='22023'; end if;
 if jsonb_typeof(p_data) is distinct from 'object' or p_data->>'version' is distinct from '2' or jsonb_typeof(p_data->'categories') is distinct from 'array' or jsonb_array_length(p_data->'categories') > 1000 or p_data->>'viewMode' is null then raise exception 'Invalid dashboard' using errcode='22023'; end if;
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  if jsonb_typeof(cat) <> 'object' or jsonb_typeof(cat->'id') is distinct from 'string' or jsonb_typeof(cat->'name') is distinct from 'string' or jsonb_typeof(cat->'description') is distinct from 'string' or jsonb_typeof(cat->'links') is distinct from 'array' or cat->>'id'=any(all_ids) then raise exception 'Invalid category' using errcode='22023'; end if;
  all_ids := array_append(all_ids,cat->>'id'); cat_ids := array_append(cat_ids,cat->>'id');
  for item in select value from jsonb_array_elements(cat->'links') loop
   if jsonb_typeof(item) <> 'object' or item->>'id'=any(all_ids) or jsonb_typeof(item->'id') is distinct from 'string' or jsonb_typeof(item->'name') is distinct from 'string' or jsonb_typeof(item->'url') is distinct from 'string' or jsonb_typeof(item->'description') is distinct from 'string' or jsonb_typeof(item->'clickCount') is distinct from 'number' or (item->>'clickCount') !~ '^(0|[1-9][0-9]*)$' or jsonb_typeof(item->'createdAt') is distinct from 'string' or not (item ? 'lastAccessedAt') then raise exception 'Invalid link' using errcode='22023'; end if;
   all_ids := array_append(all_ids,item->>'id'); link_ids := array_append(link_ids,item->>'id');
  end loop;
 end loop;
 if cardinality(link_ids)>10000 then raise exception 'Too many links' using errcode='22023'; end if;
 -- Raster data URL is optional. Older clients omit it and retain an unchanged URL's icon.
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  for item in select value from jsonb_array_elements(cat->'links') loop
   if item ? 'faviconDataUrl' and (jsonb_typeof(item->'faviconDataUrl') is distinct from 'string' or not public.dashboard_favicon_valid(item->>'faviconDataUrl')) then raise exception 'Invalid favicon' using errcode='22023'; end if;
  end loop;
 end loop;
 -- Insert targets first, move links second, remove empty old categories last.
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  insert into public.categories(user_id,id,name,description,sort_order) values(uid,cat->>'id',cat->>'name',cat->>'description',ci)
   on conflict(user_id,id) do update set name=excluded.name,description=excluded.description,sort_order=excluded.sort_order;
  ci := ci+1;
 end loop;
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  li := 0;
  for item in select value from jsonb_array_elements(cat->'links') loop
   insert into public.links(user_id,id,category_id,name,url,description,sort_order,click_count,last_accessed_at,created_at,favicon_data_url)
    values(uid,item->>'id',cat->>'id',item->>'name',item->>'url',item->>'description',li,(item->>'clickCount')::bigint,(item->>'lastAccessedAt')::timestamptz,(item->>'createdAt')::timestamptz,item->>'faviconDataUrl')
    on conflict(user_id,id) do update set category_id=excluded.category_id,name=excluded.name,url=excluded.url,description=excluded.description,sort_order=excluded.sort_order,favicon_data_url=case when item ? 'faviconDataUrl' then excluded.favicon_data_url when public.links.url=excluded.url then public.links.favicon_data_url else null end;
   li := li+1;
  end loop;
 end loop;
 delete from public.links where user_id=uid and not (id=any(link_ids));
 delete from public.categories where user_id=uid and not (id=any(cat_ids));
 update public.user_preferences set sort_mode=p_data->>'viewMode', selected_view=p_selected_view, initialized=true, revision=revision+1 where user_id=uid;
 insert into dashboard_private.operations(user_id,request_id,fingerprint) values(uid,p_request_id,fingerprint);
 return public.read_dashboard();
end; $$;


-- A shared quota across serverless instances. No table grants: users cannot reset counters.
create table dashboard_private.metadata_quota (
 user_id uuid primary key references auth.users(id) on delete cascade,
 minute_start timestamptz not null, minute_count integer not null check(minute_count between 0 and 20),
 day_start timestamptz not null, day_count integer not null check(day_count between 0 and 200)
);
alter table dashboard_private.metadata_quota enable row level security;
revoke all on dashboard_private.metadata_quota from public, anon, authenticated;
-- Narrow privileged function is necessary to keep quota counters immutable to API users.
-- No caller-supplied owner, window or counter; no arbitrary SQL. Only this quota table is touched.
create function dashboard_private.consume_metadata_quota() returns jsonb
language plpgsql security definer set search_path='' set timezone='UTC' as $$
declare uid uuid := auth.uid(); row_value dashboard_private.metadata_quota; current_time_value timestamptz; minute_value timestamptz; day_value timestamptz; retry integer;
begin
 if uid is null or not public.dashboard_signed_in() then raise exception 'Sign in required' using errcode='42501'; end if;
 insert into dashboard_private.metadata_quota values(uid,date_trunc('minute',clock_timestamp()),0,date_trunc('day',clock_timestamp()),0) on conflict do nothing;
 select * into row_value from dashboard_private.metadata_quota where user_id=uid for update;
 current_time_value := clock_timestamp(); minute_value := date_trunc('minute',current_time_value); day_value := date_trunc('day',current_time_value);
 if row_value.day_start=day_value and row_value.day_count>=200 then
  retry := greatest(1,ceil(extract(epoch from day_value+interval '1 day'-current_time_value))::integer);
 elsif row_value.minute_start=minute_value and row_value.minute_count>=20 then
  retry := greatest(1,ceil(extract(epoch from minute_value+interval '1 minute'-current_time_value))::integer);
 else
  update dashboard_private.metadata_quota set minute_start=minute_value,minute_count=case when minute_start=minute_value then minute_count+1 else 1 end,
   day_start=day_value,day_count=case when day_start=day_value then day_count+1 else 1 end where user_id=uid;
  return jsonb_build_object('allowed',true,'retryAfter',0);
 end if;
 return jsonb_build_object('allowed',false,'retryAfter',retry);
end; $$;
revoke all on function dashboard_private.consume_metadata_quota() from public, anon;
grant execute on function dashboard_private.consume_metadata_quota() to authenticated;
create function public.consume_metadata_quota() returns jsonb
language sql security invoker set search_path='' as $$ select dashboard_private.consume_metadata_quota(); $$;
revoke all on function public.consume_metadata_quota() from public, anon;
grant execute on function public.consume_metadata_quota() to authenticated;
-- CREATE OR REPLACE retains existing RPC ACLs; reaffirm the intended access explicitly.
revoke all on function public.read_dashboard(), public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean) from public, anon;
grant execute on function public.read_dashboard(), public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean) to authenticated;
commit;
