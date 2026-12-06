import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
const vite = await createServer({ cacheDir: `node_modules/.vite-tests-${process.pid}`, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' })
after(() => vite.close())
const { CloudWorkspace } = await vite.ssrLoadModule('/src/cloud/CloudWorkspace.ts')
const { AccountButton, AccountDialog } = await vite.ssrLoadModule('/src/components/AccountPanel.tsx')
const { createElement } = await import('react')
const { renderToStaticMarkup } = await import('react-dom/server')
const { signInWithPassword, signOutHere } = await vite.ssrLoadModule('/src/auth/actions.ts')
const { parseCloudSnapshot, requestId } = await vite.ssrLoadModule('/src/cloud/types.ts')
const { createCloudRepository } = await vite.ssrLoadModule('/src/cloud/repository.ts')
const { loadDashboard } = await vite.ssrLoadModule('/src/storage/dashboardStorage.ts')
const { recordAccess } = await vite.ssrLoadModule('/src/utils/linkUsage.ts')
const { moveLink } = await vite.ssrLoadModule('/src/utils/dashboardOrder.ts')
const clone = value => structuredClone(value)
const initial = () => ({ data: loadDashboard({ getItem: () => null }, '2026-12-06T00:00:00.000Z').data, revision: 1, initialized: true, selectedView: { kind: 'all' } })
function repository(snapshot = initial()) {
  let current = clone(snapshot)
  const requests = []
  const finished = new Set()
  let timeoutOnce = false
  return {
    read: async () => clone(current),
    execute: async operation => {
      requests.push(clone(operation))
      if (!finished.has(operation.requestId)) {
        if (operation.kind === 'click') current.data = recordAccess(current.data, operation.linkId, '2026-12-06T00:00:00.000Z')
        else {
          if (operation.revision !== current.revision || (operation.initialize && current.initialized)) throw Object.assign(new Error('conflict'), { code: '40001' })
          current.data = clone(operation.data); current.selectedView = clone(operation.selectedView); current.initialized = true
        }
        current.revision++; finished.add(operation.requestId)
      }
      if (timeoutOnce) { timeoutOnce = false; throw new Error('response lost') }
      return clone(current)
    },
    requests,
    loseResponse: () => { timeoutOnce = true },
    externalChange: () => { current.revision++ },
  }
}

test('save completes only after server confirmation; counters serialize and preferences persist', async () => {
  const repo = repository()
  const workspace = new CloudWorkspace(repo)
  await workspace.refresh()
  const source = workspace.getSnapshot().snapshot.data
  const link = source.categories[0].links[0]
  await Promise.all([workspace.click(link.id),workspace.click(link.id)])
  assert.equal(workspace.getSnapshot().snapshot.data.categories[0].links[0].clickCount,2)
  assert.equal(repo.requests.length,2)
  assert.notEqual(repo.requests[0].requestId,repo.requests[1].requestId)
  const revision = workspace.getSnapshot().snapshot.revision
  assert.ok(await workspace.save(current => moveLink(current,link.id,current.categories[1].id,0)))
  assert.equal(workspace.getSnapshot().snapshot.revision,revision+1)
  assert.equal(workspace.getSnapshot().snapshot.data.categories[1].links[0].id,link.id)
  assert.ok(await workspace.save(current => ({...current,viewMode:'popular'}),{kind:'recent'}))
  await workspace.refresh()
  assert.equal(workspace.getSnapshot().snapshot.data.viewMode,'popular')
  assert.deepEqual(workspace.getSnapshot().snapshot.selectedView,{kind:'recent'})
})

test('lost response retries identical operation ID and does not double count', async () => {
  const repo = repository(); const workspace = new CloudWorkspace(repo)
  await workspace.refresh(); repo.loseResponse()
  assert.equal(await workspace.click('notion'),false)
  assert.equal(workspace.getSnapshot().status,'error')
  assert.ok(workspace.getSnapshot().pending)
  assert.equal(await workspace.refresh(),false)
  assert.ok(await workspace.retry())
  assert.equal(repo.requests[0].requestId,repo.requests[1].requestId)
  assert.equal(workspace.getSnapshot().snapshot.data.categories[0].links[0].clickCount,1)
  assert.equal(workspace.getSnapshot().pending,null)
})

test('offline writes are not shown as synced and retry after reconnect', async () => {
  const repo = repository(); const workspace = new CloudWorkspace(repo)
  await workspace.refresh(); const before = clone(workspace.getSnapshot().snapshot)
  workspace.setOnline(false)
  assert.equal(await workspace.save(current => ({...current,viewMode:'recent'})),false)
  assert.equal(workspace.getSnapshot().status,'offline')
  assert.deepEqual(workspace.getSnapshot().snapshot,before)
  assert.equal(repo.requests.length,0)
  workspace.setOnline(true)
  assert.ok(await workspace.retry())
  assert.equal(workspace.getSnapshot().status,'synced')
  assert.equal(workspace.getSnapshot().snapshot.data.viewMode,'recent')
})

test('revision conflict never overwrites other-device changes; refresh then resubmit', async () => {
  const repo = repository(); const workspace = new CloudWorkspace(repo)
  await workspace.refresh(); repo.externalChange()
  assert.equal(await workspace.save(current => ({...current,viewMode:'created'})),false)
  assert.equal(workspace.getSnapshot().pending,null)
  assert.equal(workspace.getSnapshot().snapshot.data.viewMode,'manual')
  assert.ok(workspace.getSnapshot().error.includes('別の端末'))
  assert.ok(await workspace.refresh())
  assert.ok(await workspace.save(current => ({...current,viewMode:'created'})))
})

test('initial import is explicit, refuses nonempty cloud, and retries without duplicates', async () => {
  const local = initial().data; const original = JSON.stringify(local)
  const repo = repository({ ...initial(), initialized:false, revision:0, data:{version:2,viewMode:'manual',categories:[]} })
  const workspace = new CloudWorkspace(repo)
  await workspace.refresh()
  assert.equal(await workspace.save(local),false)
  repo.loseResponse()
  assert.equal(await workspace.save(local,{kind:'all'},true),false)
  assert.ok(await workspace.retry())
  assert.equal(workspace.getSnapshot().snapshot.data.categories.length,local.categories.length)
  assert.equal(JSON.stringify(local),original)
  assert.equal(repo.requests[0].requestId,repo.requests[1].requestId)
  assert.equal(await workspace.save(local,{kind:'all'},true),false)
})

test('account-bound repository rejects another session before any RPC', async () => {
  let called = false
  const client = { auth:{ getSession: async () => ({data:{session:{user:{id:'other'},access_token:'fake'}},error:null}) }, rpc: () => { called = true } }
  const repo = createCloudRepository(client,'owner')
  await assert.rejects(repo.read(),/Session changed/)
  assert.equal(called,false)
})

test('cloud response validation, stable request IDs and isolated accounts', async () => {
  assert.deepEqual(parseCloudSnapshot(initial()),initial())
  for(const invalid of [null,{ ...initial(), revision:-1 },{...initial(),selectedView:{kind:'invalid'}},{...initial(),data:{version:2,viewMode:'manual',categories:[{}]}}]) assert.throws(() => parseCloudSnapshot(invalid))
  const ids = Array.from({length:100},requestId)
  assert.equal(new Set(ids).size,100)
  assert.ok(ids.every(id => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)))
  const a = new CloudWorkspace(repository()); const b = new CloudWorkspace(repository())
  await a.refresh(); await b.refresh(); await a.click('notion')
  assert.equal(b.getSnapshot().snapshot.data.categories[0].links[0].clickCount,0)
})

test('password login preserves password whitespace and signs out only this session', async () => {
  const calls = []
  const client = { auth: {
    signInWithPassword: async value => { calls.push(['login',value]); return {error:null} },
    signOut: async value => { calls.push(['out',value]); return {error:null} },
  } }
  await signInWithPassword(client,' person@example.com ','  test-only-value  ')
  await signOutHere(client)
  assert.deepEqual(calls,[['login',{email:'person@example.com',password:'  test-only-value  '}],['out',{scope:'local'}]])
})

test('password login returns SDK errors and rejects transport failures without registering users', async () => {
  const error = { message: 'Invalid login credentials' }
  const client = { auth: { signInWithPassword: async () => ({error}) } }
  assert.equal((await signInWithPassword(client,'person@example.com','test-only-value')).error,error)
  client.auth.signInWithPassword = async () => { throw new Error('offline') }
  await assert.rejects(() => signInWithPassword(client,'person@example.com','test-only-value'),/offline/)
})

test('account login form exposes password, visibility control and errors without signup or OTP', () => {
  const workspace = { auth: { configured: true, user: null, busy: false, loading: false, error: 'ログインできませんでした。' }, cloud: { state: { busy: false, error: '', snapshot: null } } }
  const html = renderToStaticMarkup(createElement(AccountDialog,{workspace,onClose:()=>{}}))
  assert.match(html,/type="password"/)
  assert.match(html,/autoComplete="current-password"/)
  assert.match(html,/aria-controls="auth-password" aria-pressed="false"/)
  assert.match(html,/role="alert"/)
  assert.match(html,/管理者が登録したアカウント/)
  assert.doesNotMatch(html,/one-time-code|auth-code|コードを送信|新規登録/)
  workspace.auth.loading = true
  const loading = renderToStaticMarkup(createElement(AccountDialog,{workspace,onClose:()=>{}}))
  assert.match(loading,/<input(?=[^>]*name="password")(?=[^>]*disabled="")[^>]*>/)
})

test('pending network save never replaces UI snapshot before acknowledgement', async () => {
  const repo = repository(); const original = repo.execute
  let release
  const gate = new Promise(resolve => { release = resolve })
  repo.execute = async operation => { await gate; return original(operation) }
  const workspace = new CloudWorkspace(repo)
  await workspace.refresh()
  const before = workspace.getSnapshot().snapshot
  const saving = workspace.save(current => ({...current,viewMode:'recent'}))
  await Promise.resolve()
  assert.equal(workspace.getSnapshot().busy,true)
  assert.equal(workspace.getSnapshot().status,'syncing')
  assert.equal(workspace.getSnapshot().snapshot,before)
  release()
  assert.ok(await saving)
  assert.equal(workspace.getSnapshot().snapshot.data.viewMode,'recent')
})

test('account status does not claim local data is synced before migration', () => {
  const workspace = { signedIn:true, auth:{user:{email:'person@example.com'}}, cloud:{state:{status:'synced',snapshot:{initialized:false}}} }
  const pending = renderToStaticMarkup(createElement(AccountButton,{workspace,collapsed:false,onOpen:()=>{}}))
  assert.ok(pending.includes('移行待ち'))
  assert.ok(!pending.includes('同期済み'))
  workspace.cloud.state.snapshot.initialized = true
  const synced = renderToStaticMarkup(createElement(AccountButton,{workspace,collapsed:false,onOpen:()=>{}}))
  assert.ok(synced.includes('同期済み'))
})
