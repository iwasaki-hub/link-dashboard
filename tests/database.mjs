// Embedded PostgreSQL only. Never connects to any Supabase project.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const modulePath = process.env.PGLITE_MODULE
if (!modulePath) throw new Error('Set PGLITE_MODULE to a temporary @electric-sql/pglite/dist/index.js; see docs/cloud-sync.md')
const { PGlite } = await import(pathToFileURL(modulePath).href)
const db = new PGlite()
await db.exec(`
 create role anon; create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid $$;
 create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}') $$;
 grant usage on schema public, auth to anon, authenticated;
 grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
`)
for (const migration of readdirSync(new URL('../supabase/migrations/', import.meta.url)).filter(name => name.endsWith('.sql')).sort()) {
 await db.exec(readFileSync(new URL(`../supabase/migrations/${migration}`, import.meta.url), 'utf8'))
}
const userA = '11111111-1111-4111-8111-111111111111'
const userB = '22222222-2222-4222-8222-222222222222'
await db.query('insert into auth.users(id) values($1),($2)', [userA,userB])
async function asUser(user) { await db.exec('reset role'); await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: user, is_anonymous: false })]); await db.exec('set role authenticated') }
async function denied(sql, params = []) { await assert.rejects(() => db.query(sql,params)) }
async function read() { return (await db.query('select public.read_dashboard() as value')).rows[0].value }
const payload = { version: 2, viewMode: 'manual', categories: [{ id: 'cat', name: 'Category', description: '', links: [{ id: 'link', name: 'Example', url: 'https://example.com/', description: '', clickCount: 3, lastAccessedAt: '2026-12-01T00:00:00.000Z', createdAt: '2026-11-01T00:00:00.000Z' }] }, { id: 'empty', name: 'Empty', description: '', links: [] }] }
async function save(data, revision, request, initialize = false) { return (await db.query('select public.save_dashboard($1::jsonb,$2,$3::uuid,$4::jsonb,$5) as value', [JSON.stringify(data),revision,request,JSON.stringify({ kind: 'all' }),initialize])).rows[0].value }
async function click(id, request) { return (await db.query('select public.record_link_access($1,$2::uuid) as value',[id,request])).rows[0].value }
let seq = 0
const id = () => `aaaaaaaa-aaaa-4aaa-8aaa-${String(++seq).padStart(12,'0')}`
try {
 // Inspect effective privileges, not only one RPC's runtime behavior.
 for (const signature of ['public.read_dashboard()', 'public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean)', 'public.record_link_access(text,uuid)']) {
  const privileges = (await db.query('select has_function_privilege($1,$3,\'EXECUTE\') as anon, has_function_privilege($2,$3,\'EXECUTE\') as authenticated', ['anon','authenticated',signature])).rows[0]
  assert.equal(privileges.anon,false)
  assert.equal(privileges.authenticated,true)
 }
 const functions = (await db.query("select prosecdef, proconfig from pg_proc where oid in ('public.read_dashboard()'::regprocedure,'public.save_dashboard(jsonb,bigint,uuid,jsonb,boolean)'::regprocedure,'public.record_link_access(text,uuid)'::regprocedure)")).rows
 assert.equal(functions.length,3)
 for (const fn of functions) { assert.equal(fn.prosecdef,false); assert.ok(fn.proconfig.includes('search_path=""')) }
 assert.equal((await db.query("select count(*)::int as count from pg_class where oid in ('public.categories'::regclass,'public.links'::regclass,'public.user_preferences'::regclass,'dashboard_private.operations'::regclass) and relrowsecurity")).rows[0].count,4)
 for (const privilege of ['UPDATE','DELETE','TRUNCATE']) assert.equal((await db.query("select has_table_privilege('authenticated','dashboard_private.operations',$1) as allowed",[privilege])).rows[0].allowed,false)
 await asUser(userA)
 assert.equal((await read()).initialized,false)
 const importId = id()
 let snap = await save(payload,0,importId,true)
 assert.equal(snap.data.categories[0].links[0].clickCount,3)
 assert.equal(snap.data.categories[0].links[0].createdAt,payload.categories[0].links[0].createdAt)
 assert.equal(snap.revision,1)
 assert.deepEqual(await save(payload,0,importId,true),snap)
 await denied('select public.save_dashboard($1::jsonb,1,$2::uuid,$3::jsonb,true)', [JSON.stringify(payload),id(),'{"kind":"all"}'])
 const clickId = id()
 snap = await click('link',clickId)
 assert.equal(snap.data.categories[0].links[0].clickCount,4)
 assert.equal((await click('link',clickId)).data.categories[0].links[0].clickCount,4)
 await Promise.all([click('link',id()),click('link',id())])
 snap = await read()
 assert.equal(snap.data.categories[0].links[0].clickCount,6)
 await denied('select public.save_dashboard($1::jsonb,1,$2::uuid,$3::jsonb,false)',[JSON.stringify(payload),id(),'{"kind":"all"}'])
 const moved = structuredClone(snap.data)
 moved.categories.reverse()
 moved.categories[0].links.push(moved.categories[1].links.pop())
 snap = await save(moved,snap.revision,id())
 assert.equal(snap.data.categories[0].id,'empty')
 assert.equal(snap.data.categories[0].links[0].clickCount,6)
 await denied('delete from public.categories where id=$1',['empty'])
 await denied('update public.links set url=$1',['javascript:alert(1)'])
 await denied('update public.links set url=$1',['https://user:pass@example.com/'])
 await denied('update public.links set user_id=$1',[userB])
 const before = await read()
 const invalid = structuredClone(before.data); invalid.categories[0].links[0].url='file:///etc/passwd'
 await assert.rejects(() => save(invalid,before.revision,id()))
 assert.deepEqual(await read(),before)
 await asUser(userB)
 assert.equal((await read()).data.categories.length,0)
 assert.equal((await db.query('select * from public.categories')).rows.length,0)
 assert.equal((await db.query('select * from public.links')).rows.length,0)
 assert.equal((await db.query('select * from public.user_preferences')).rows.length,0)
 assert.equal((await db.query('update public.links set name=$1 where user_id=$2 returning id',['stolen',userA])).rows.length,0)
 assert.equal((await db.query('delete from public.categories where user_id=$1 returning id',[userA])).rows.length,0)
 await denied('insert into public.categories(user_id,id,name,sort_order) values($1,$2,$3,0)',[userA,'bad','bad'])
 await denied('insert into public.links(user_id,id,category_id,name,url,sort_order) values($1,$2,$3,$4,$5,0)',[userB,'foreign-link','empty','bad','https://example.com/'])
 await denied('select public.record_link_access($1,$2::uuid)',['link',id()])
 const sameIds = await save(payload,0,id(),true)
 assert.equal(sameIds.data.categories.length,2)
 await denied('update public.user_preferences set user_id=$1',[userA])
 await asUser(userA)
 assert.deepEqual(await read(),before)
 // Both accounts have their own independent rows with identical legacy text IDs.
 const rows = (await db.query('select id from public.links')).rows
 assert.equal(rows.length,1)
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
 let metadataSnapshot=await read()
 metadataSnapshot.data.categories[0].links[0].faviconDataUrl=png
 metadataSnapshot=await save(metadataSnapshot.data,metadataSnapshot.revision,id())
 assert.equal(metadataSnapshot.data.categories[0].links[0].faviconDataUrl,png)
 const legacy=structuredClone(metadataSnapshot.data);delete legacy.categories[0].links[0].faviconDataUrl
 metadataSnapshot=await save(legacy,metadataSnapshot.revision,id())
 assert.equal(metadataSnapshot.data.categories[0].links[0].faviconDataUrl,png)
 const invalidIcon=structuredClone(metadataSnapshot.data);invalidIcon.categories[0].links[0].faviconDataUrl='data:image/svg+xml;base64,PHN2Zz4='
 await assert.rejects(()=>save(invalidIcon,metadataSnapshot.revision,id()))
 assert.deepEqual(await read(),metadataSnapshot)
 const changedUrl=structuredClone(metadataSnapshot.data);delete changedUrl.categories[0].links[0].faviconDataUrl;changedUrl.categories[0].links[0].url='https://other.example/'
 metadataSnapshot=await save(changedUrl,metadataSnapshot.revision,id())
 assert.equal(metadataSnapshot.data.categories[0].links[0].faviconDataUrl,undefined)
 await denied('select * from dashboard_private.metadata_quota')
 await denied('update dashboard_private.metadata_quota set minute_count=0')
 await denied('delete from dashboard_private.metadata_quota')
 let limited=false
 for(let attempt=0;attempt<41;attempt++) { const quota=(await db.query('select public.consume_metadata_quota() as value')).rows[0].value; if(!quota.allowed) {assert.ok(quota.retryAfter>0);limited=true;break} }
 assert.ok(limited)
 await asUser(userB)
 assert.equal((await db.query('select public.consume_metadata_quota() as value')).rows[0].value.allowed,true)
 await db.exec('reset role')
 await db.query("update dashboard_private.metadata_quota set day_start=date_trunc('day',now()),day_count=200 where user_id=$1",[userB])
 await asUser(userB)
 assert.equal((await db.query('select public.consume_metadata_quota() as value')).rows[0].value.allowed,false)
 await db.exec('reset role')
 await db.query("select set_config('request.jwt.claims',$1,false)",['{}'])
 await db.exec('set role anon')
 for(const table of ['categories','links','user_preferences']) await denied(`select * from public.${table}`)
 await denied('insert into public.categories(user_id,id,name,sort_order) values($1,$2,$3,0)',[userA,'anon-write','no'])
 await denied("update public.links set name='no'")
 await denied('delete from public.user_preferences')
 await denied('select public.read_dashboard()')
 await denied('select public.consume_metadata_quota()')
 await denied('select public.save_dashboard($1::jsonb,0,$2::uuid,$3::jsonb,true)',[JSON.stringify(payload),id(),'{"kind":"all"}'])
 await denied('select public.record_link_access($1,$2::uuid)',['link',id()])
 await db.exec('reset role')
 await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:userA,is_anonymous:true})])
 await db.exec('set role authenticated')
 assert.equal((await db.query('select * from public.categories')).rows.length,0)
 await denied('insert into public.categories(user_id,id,name,sort_order) values($1,$2,$3,0)',[userA,'anon-write','no'])
 assert.equal((await db.query("update public.links set name='no' returning id")).rows.length,0)
 assert.equal((await db.query('delete from public.user_preferences returning user_id')).rows.length,0)
 await denied('select public.read_dashboard()')
 await denied('select public.consume_metadata_quota()')
 console.log('PASS: SQL migrations, two-user RLS/anon/FK/CAS/idempotency/rollback, favicon roundtrip and legacy preservation, protected per-user minute/day quotas')
} finally { await db.close() }
