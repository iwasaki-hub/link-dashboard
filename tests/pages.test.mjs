import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const vite = await createServer({ cacheDir: `node_modules/.vite-tests-${process.pid}`,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>vite.close())
const { LandingPage } = await vite.ssrLoadModule('/src/pages/LandingPage.tsx')
const { default: LoginPage } = await vite.ssrLoadModule('/src/pages/LoginPage.tsx')
const { SiteLink } = await vite.ssrLoadModule('/src/pages/SiteLink.tsx')
const { resolvePage, pageAfterAuth } = await vite.ssrLoadModule('/src/pages/navigation.ts')

test('direct routes, trailing slashes and unknown paths resolve without opening external URLs',()=>{
  for(const path of ['/','/login','/dashboard']) assert.equal(resolvePage(path),path)
  assert.equal(resolvePage('/login/'),'/login')
  assert.equal(resolvePage('/dashboard/'),'/dashboard')
  assert.equal(resolvePage('/https://example.com'),'/404')
  assert.equal(resolvePage('/unknown'),'/404')
})

test('session restoration does not redirect; login success opens dashboard; logout returns home',()=>{
  assert.equal(pageAfterAuth('/login',true,false,false),null)
  assert.equal(pageAfterAuth('/dashboard',true,false,true),null)
  assert.equal(pageAfterAuth('/login',false,true,false),'/dashboard')
  assert.equal(pageAfterAuth('/dashboard',false,false,true),'/')
  assert.equal(pageAfterAuth('/',false,false,true),'/')
  // Local mode remains explicitly accessible after logout and on first visit.
  assert.equal(pageAfterAuth('/dashboard',false,false,false),null)
})

test('landing has one h1, all requested features, sample-only preview and no signup',()=>{
  const html=renderToStaticMarkup(createElement(LandingPage,{signedIn:false,loading:false}))
  assert.equal((html.match(/<h1\b/g)??[]).length,1)
  for(const text of ['大切なリンクを、','ひとつに。','href="/login"','href="/dashboard"','id="features"','カテゴリー','ドラッグ','利用回数','クラウド','サンプルデータ','端末内モード','管理者登録']) assert.ok(html.includes(text),text)
  assert.doesNotMatch(html,/mailto:|@example|新規登録|登録する|無制限|リアルタイム/)
  assert.doesNotMatch(html,/<(?:img|iframe)[^>]*src="https?:/)
})

test('landing gives restored users dashboard CTA and does not flash login during restoration',()=>{
  const signedIn=renderToStaticMarkup(createElement(LandingPage,{signedIn:true,loading:false}))
  assert.ok(signedIn.includes('ダッシュボードを開く'))
  assert.ok(!signedIn.includes('href="/login"'))
  const restoring=renderToStaticMarkup(createElement(LandingPage,{signedIn:false,loading:true}))
  assert.ok(restoring.includes('ログイン状態を確認中'))
  assert.ok(!restoring.includes('href="/login"'))
})

test('independent login reuses password form, exposes errors and keeps local alternative',()=>{
  const auth={configured:true,user:null,busy:false,loading:false,error:'ログインできませんでした。'}
  const html=renderToStaticMarkup(createElement(LoginPage,{auth}))
  assert.match(html,/type="password"/)
  assert.match(html,/aria-controls="auth-password" aria-pressed="false"/)
  assert.match(html,/role="alert"/)
  assert.match(html,/href="\/dashboard"/)
  assert.doesNotMatch(html,/新規登録|signUp|one-time-code/)
  const unconfigured=renderToStaticMarkup(createElement(LoginPage,{auth:{...auth,configured:false,error:''}}))
  assert.ok(unconfigured.includes('クラウド接続が設定されていません'))
  assert.doesNotMatch(unconfigured,/type="password"/)
})

test('internal links keep native modified-click behavior and navigate using history',()=>{
  const calls=[]
  const previousWindow=globalThis.window; const previousPop=globalThis.PopStateEvent
  globalThis.window={history:{pushState:(_data,_title,path)=>calls.push(path)},dispatchEvent:event=>calls.push(event.type)}
  globalThis.PopStateEvent=class {constructor(type){this.type=type}}
  try {
    const link=SiteLink({href:'/login',children:'ログイン'})
    const event={button:0,preventDefault(){this.defaultPrevented=true}}
    link.props.onClick(event)
    assert.equal(event.defaultPrevented,true)
    assert.deepEqual(calls,['/login','popstate'])
    for(const key of ['ctrlKey','metaKey','shiftKey','altKey']) link.props.onClick({button:0,[key]:true,preventDefault(){throw Error('native click intercepted')}})
    assert.equal(calls.length,2)
  } finally {globalThis.window=previousWindow;globalThis.PopStateEvent=previousPop}
})

test('SPA rewrites preserve assets and mark private routes noindex; LP metadata is present',()=>{
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url)))
  for(const route of ['/login','/dashboard']) {
    assert.ok(config.rewrites.some(rule=>rule.source===route&&rule.destination==='/index.html'))
    assert.ok(config.headers.some(rule=>rule.source===route&&rule.headers.some(header=>header.key==='X-Robots-Tag'&&header.value.includes('noindex'))))
  }
  assert.ok(!config.rewrites.some(rule=>rule.source.includes('.*')))
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  for(const tag of ['name="description"','property="og:title"','property="og:description"','property="og:url"','rel="canonical"']) assert.ok(html.includes(tag))
})

test('development server starts and serves direct LP/login/dashboard URLs on reload',async()=>{
  const server=await createServer({ cacheDir: `node_modules/.vite-tests-${process.pid}`,server:{host:'127.0.0.1',port:0,hmr:false,ws:false},appType:'spa'})
  try {
    await server.listen()
    const {port}=server.httpServer.address()
    for(const path of ['/','/login','/dashboard','/dashboard/']) {
      const response=await fetch(`http://127.0.0.1:${port}${path}`,{headers:{Accept:'text/html'}})
      assert.equal(response.status,200,path)
      assert.match(await response.text(),/<div id="root"><\/div>/)
    }
  } finally {await server.close()}
})
