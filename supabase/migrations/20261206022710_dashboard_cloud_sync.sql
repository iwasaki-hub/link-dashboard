-- Prepared locally only. Apply to the existing project only after approval.
begin;
grant usage on schema public to authenticated;
create schema if not exists dashboard_private;
revoke all on schema dashboard_private from public, anon;
grant usage on schema dashboard_private to authenticated;

create function public.dashboard_safe_url(value text) returns boolean
language sql immutable strict security invoker set search_path = '' as $$
 select length(value) <= 2048 and value ~* '^https?://(\[[0-9a-f:.]+\]|[^[:space:]/?#@:%]+)(:[0-9]{1,5})?([/?#][^[:space:]]*)?$';
$$;
create function public.dashboard_iso(value timestamptz) returns text
language sql immutable strict security invoker set search_path = '' as $$
 select to_char(value at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;
create function public.dashboard_signed_in() returns boolean
language sql stable security invoker set search_path = '' as $$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
$$;

create table public.categories (
 user_id uuid not null references auth.users(id) on delete cascade,
 id text not null check (length(btrim(id)) between 1 and 200),
 name text not null check (length(btrim(name)) between 1 and 100),
 description text not null default '' check (length(description) <= 500),
 sort_order integer not null check (sort_order >= 0),
 created_at timestamptz not null default now() check (isfinite(created_at)),
 updated_at timestamptz not null default now() check (isfinite(updated_at)),
 primary key (user_id, id)
);
create table public.links (
 user_id uuid not null references auth.users(id) on delete cascade,
 id text not null check (length(btrim(id)) between 1 and 200),
 category_id text not null,
 name text not null check (length(btrim(name)) between 1 and 100),
 url text not null check (public.dashboard_safe_url(url)),
 description text not null default '' check (length(description) <= 500),
 sort_order integer not null check (sort_order >= 0),
 click_count bigint not null default 0 check (click_count between 0 and 9007199254740991),
 last_accessed_at timestamptz check (last_accessed_at is null or isfinite(last_accessed_at)),
 created_at timestamptz not null default now() check (isfinite(created_at)),
 updated_at timestamptz not null default now() check (isfinite(updated_at)),
 primary key (user_id, id),
 foreign key (user_id, category_id) references public.categories(user_id, id) on delete restrict,
 check ((click_count = 0 and last_accessed_at is null) or (click_count > 0 and last_accessed_at is not null))
);
create index categories_user_order on public.categories(user_id, sort_order, id);
create index links_category_order on public.links(user_id, category_id, sort_order, id);
create table public.user_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 sort_mode text not null default 'manual' check (sort_mode in ('manual','popular','recent','created')),
 selected_view jsonb not null default '{"kind":"all"}' check (coalesce((
  jsonb_typeof(selected_view) = 'object' and selected_view->>'kind' in ('all','frequent','recent','category') and
  (selected_view->>'kind' <> 'category' or (jsonb_typeof(selected_view->'id') = 'string' and length(btrim(selected_view->>'id')) between 1 and 200))
 ),false)),
 revision bigint not null default 0 check (revision between 0 and 9007199254740991),
 initialized boolean not null default false,
 updated_at timestamptz not null default now()
);
-- Idempotency ledger is not exposed by PostgREST. No browser credentials are stored here.
create table dashboard_private.operations (
 user_id uuid not null references auth.users(id) on delete cascade,
 request_id uuid not null,
 fingerprint text not null,
 created_at timestamptz not null default now(),
 primary key(user_id, request_id)
);

create function dashboard_private.touch_row() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
 if new.user_id is distinct from old.user_id then raise exception 'Owner cannot change' using errcode='42501'; end if;
 new.updated_at = clock_timestamp(); return new;
end; $$;
create trigger categories_touch before update on public.categories for each row execute function dashboard_private.touch_row();
create trigger links_touch before update on public.links for each row execute function dashboard_private.touch_row();
create trigger preferences_touch before update on public.user_preferences for each row execute function dashboard_private.touch_row();

alter table public.categories enable row level security;
alter table public.links enable row level security;
alter table public.user_preferences enable row level security;
alter table dashboard_private.operations enable row level security;
revoke all on public.categories, public.links, public.user_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.categories, public.links, public.user_preferences to authenticated;
revoke all on dashboard_private.operations from public, anon, authenticated;
grant select, insert on dashboard_private.operations to authenticated;
-- Explicit separate policies; UPDATE checks both old and new ownership.
do $$ declare t text; begin
 foreach t in array array['categories','links','user_preferences'] loop
  execute format('create policy own_select on public.%I for select to authenticated using (public.dashboard_signed_in() and (select auth.uid()) = user_id)', t);
  execute format('create policy own_insert on public.%I for insert to authenticated with check (public.dashboard_signed_in() and (select auth.uid()) = user_id)', t);
  execute format('create policy own_update on public.%I for update to authenticated using (public.dashboard_signed_in() and (select auth.uid()) = user_id) with check (public.dashboard_signed_in() and (select auth.uid()) = user_id)', t);
  execute format('create policy own_delete on public.%I for delete to authenticated using (public.dashboard_signed_in() and (select auth.uid()) = user_id)', t);
 end loop;
end; $$;
create policy own_select on dashboard_private.operations for select to authenticated using (public.dashboard_signed_in() and (select auth.uid()) = user_id);
create policy own_insert on dashboard_private.operations for insert to authenticated with check (public.dashboard_signed_in() and (select auth.uid()) = user_id);

create function public.read_dashboard() returns jsonb
language plpgsql security invoker set search_path = '' as $$
begin
 if not public.dashboard_signed_in() then raise exception 'Sign in required' using errcode='42501'; end if;
 return (select jsonb_build_object(
  'revision', coalesce((select revision from public.user_preferences where user_id=auth.uid()),0),
  'initialized', coalesce((select initialized from public.user_preferences where user_id=auth.uid()),false),
  'selectedView', coalesce((select selected_view from public.user_preferences where user_id=auth.uid()),'{"kind":"all"}'::jsonb),
  'data', jsonb_build_object('version',2,'dummyLinksBatch',1,'viewMode',coalesce((select sort_mode from public.user_preferences where user_id=auth.uid()),'manual'),
   'categories',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'description',c.description,'links',
    coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'name',l.name,'url',l.url,'description',l.description,'clickCount',l.click_count,'lastAccessedAt',public.dashboard_iso(l.last_accessed_at),'createdAt',public.dashboard_iso(l.created_at)) order by l.sort_order,l.id) from public.links l where l.user_id=c.user_id and l.category_id=c.id),'[]'::jsonb)) order by c.sort_order,c.id) from public.categories c where c.user_id=auth.uid()),'[]'::jsonb))));
end; $$;

create function public.save_dashboard(p_data jsonb, p_revision bigint, p_request_id uuid, p_selected_view jsonb, p_initialize boolean default false) returns jsonb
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
 -- Insert targets first, move links second, remove empty old categories last.
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  insert into public.categories(user_id,id,name,description,sort_order) values(uid,cat->>'id',cat->>'name',cat->>'description',ci)
   on conflict(user_id,id) do update set name=excluded.name,description=excluded.description,sort_order=excluded.sort_order;
  ci := ci+1;
 end loop;
 for cat in select value from jsonb_array_elements(p_data->'categories') loop
  li := 0;
  for item in select value from jsonb_array_elements(cat->'links') loop
   insert into public.links(user_id,id,category_id,name,url,description,sort_order,click_count,last_accessed_at,created_at)
    values(uid,item->>'id',cat->>'id',item->>'name',item->>'url',item->>'description',li,(item->>'clickCount')::bigint,(item->>'lastAccessedAt')::timestamptz,(item->>'createdAt')::timestamptz)
    on conflict(user_id,id) do update set category_id=excluded.category_id,name=excluded.name,url=excluded.url,description=excluded.description,sort_order=excluded.sort_order;
   li := li+1;
  end loop;
 end loop;
 delete from public.links where user_id=uid and not (id=any(link_ids));
 delete from public.categories where user_id=uid and not (id=any(cat_ids));
 update public.user_preferences set sort_mode=p_data->>'viewMode', selected_view=p_selected_view, initialized=true, revision=revision+1 where user_id=uid;
 insert into dashboard_private.operations(user_id,request_id,fingerprint) values(uid,p_request_id,fingerprint);
 return public.read_dashboard();
end; $$;

create function public.record_link_access(p_link_id text, p_request_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare uid uuid := auth.uid(); previous text; fingerprint text := 'click:' || p_link_id;
begin
 if not public.dashboard_signed_in() then raise exception 'Sign in required' using errcode='42501'; end if;
 if p_link_id is null or p_request_id is null then raise exception 'Invalid request' using errcode='22023'; end if;
 perform 1 from public.user_preferences where user_id=uid and initialized for update;
 if not found then raise exception 'Workspace not initialized' using errcode='22023'; end if;
 select o.fingerprint into previous from dashboard_private.operations o where o.user_id=uid and request_id=p_request_id;
 if found then
  if previous <> fingerprint then raise exception 'Request ID reused' using errcode='22023'; end if;
  return public.read_dashboard();
 end if;
 update public.links set click_count=least(click_count+1,9007199254740991),last_accessed_at=greatest(coalesce(last_accessed_at,'-infinity'),clock_timestamp()) where user_id=uid and id=p_link_id;
 if not found then raise exception 'Link unavailable' using errcode='42501'; end if;
 update public.user_preferences set revision=revision+1 where user_id=uid;
 insert into dashboard_private.operations(user_id,request_id,fingerprint) values(uid,p_request_id,fingerprint);
 return public.read_dashboard();
end; $$;

revoke all on function public.dashboard_safe_url(text), public.dashboard_iso(timestamptz), public.dashboard_signed_in(), public.read_dashboard(), public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean), public.record_link_access(text,uuid), dashboard_private.touch_row() from public, anon;
grant execute on function public.dashboard_safe_url(text), public.dashboard_iso(timestamptz), public.dashboard_signed_in(), public.read_dashboard(), public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean), public.record_link_access(text,uuid), dashboard_private.touch_row() to authenticated;
commit;
