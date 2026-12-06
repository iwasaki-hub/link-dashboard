import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const vite=await createServer({ cacheDir: `node_modules/.vite-tests-${process.pid}`,server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>vite.close())
const {logoDomain,validLogoKey,logoImageUrl,approvedLogoUrl}=await vite.ssrLoadModule('/src/utils/logoDomain.ts')
const {createLogoDomainHandler}=await vite.ssrLoadModule('/server/metadata/logoDomain.ts')
const {approveLogoDomain}=await vite.ssrLoadModule('/src/utils/logoApproval.ts')
const {BrandLogo}=await vite.ssrLoadModule('/src/components/BrandLogo.tsx')
const {LandingPage}=await vite.ssrLoadModule('/src/pages/LandingPage.tsx')
const key='pk_test_publishable_only'

test('five requested brands use hostname-only CDN URLs with size128 PNG and fallback404',()=>{
 for(const domain of ['github.com','youtube.com','notion.so','vercel.com','supabase.com']) {
  assert.equal(logoDomain(`https://${domain}/private/path?token=private#section`),domain)
  const url=new URL(logoImageUrl(domain,key))
  assert.equal(url.origin,'https://img.logo.dev');assert.equal(url.pathname,`/${domain}`)
  assert.deepEqual([...url.searchParams.keys()],['token','size','format','fallback'])
  assert.equal(url.searchParams.get('size'),'128');assert.equal(url.searchParams.get('fallback'),'404');assert.equal(url.searchParams.get('format'),'png')
  assert.ok(!url.href.includes('private'))
 }
 assert.equal(logoDomain('https://WWW.GITHUB.COM:443/path'),'www.github.com')
})

test('private/reserved hosts, credentials and all IP literals never produce a CDN URL',()=>{
 for(const url of ['http://localhost:5173','http://a.localhost','http://foo.internal','http://host.lan','http://host.local','http://site.test','http://metadata.google.internal','http://127.0.0.1','http://10.0.0.1','http://172.16.0.1','http://192.168.0.1','http://169.254.169.254','http://2130706433','http://0x7f000001','http://[::1]','http://[fd00::1]','http://8.8.8.8','https://user:pass@github.com','file:///etc/passwd','https://github.com@localhost','https://domain.invalid','https://singlelabel']) assert.equal(logoDomain(url),null,url)
 for(const value of ['', 'sk_secret_test', 'pk_REPLACE_WITH_PUBLIC_KEY']) {assert.equal(validLogoKey(value),false);assert.equal(logoImageUrl('github.com',value),null)}
})

test('failed images and changed URLs immediately show generic icon until current domain is approved',()=>{
 const first=logoImageUrl('github.com',key)
 assert.equal(approvedLogoUrl('https://github.com',key,null,null),null)
 assert.equal(approvedLogoUrl('https://github.com',key,'github.com',null),first)
 assert.equal(approvedLogoUrl('https://github.com',key,'github.com',first),null)
 assert.equal(approvedLogoUrl('https://youtube.com',key,'github.com',first),null)
 assert.ok(approvedLogoUrl('https://youtube.com',key,'youtube.com',first).includes('/youtube.com?'))
 assert.equal(approvedLogoUrl('https://github.com','', 'github.com',null),null)
 assert.equal(approvedLogoUrl('http://127.0.0.1',key,'github.com',null),null)
})

async function invoke(handler,domain,method='GET') {
 const output={status:0,headers:{},body:null}
 const request={method,url:`/api/logo-domain?${new URLSearchParams({domain})}`}
 const response={setHeader(k,v){output.headers[k]=v},end(text){output.status=this.statusCode;output.body=JSON.parse(text)}}
 await handler(request,response);return output
}
test('DNS gate denies private/unresolved hosts, caches verification, has bounded admission and no DB calls',async()=>{
 const calls=[]
 const handler=createLogoDomainHandler(async domain=>{calls.push(domain);if(domain==='private.public-site.com')throw Error('private DNS');return {address:'8.8.8.8',family:4}})
 assert.equal((await invoke(handler,'localhost')).status,400);assert.equal(calls.length,0)
 assert.equal((await invoke(handler,'github.com','POST')).status,405)
 assert.equal((await invoke(handler,'private.public-site.com')).body.allowed,false)
 assert.equal((await invoke(handler,'github.com')).body.allowed,true)
 assert.equal((await invoke(handler,'github.com')).body.allowed,true);assert.deepEqual(calls,['private.public-site.com','github.com'])
 const limited=createLogoDomainHandler(async()=>({address:'8.8.8.8',family:4}))
 for(let i=0;i<120;i++) assert.equal((await invoke(limited,`site${i}.com`)).status,200)
 assert.equal((await invoke(limited,'last.com')).status,429)
})

test('browser DNS verification deduplicates requests and network failure stays generic',async()=>{
 const original=globalThis.fetch;const calls=[]
 globalThis.fetch=async url=>{calls.push(url);return new Response(JSON.stringify({allowed:true}),{status:200,headers:{'content-type':'application/json'}})}
 try {
  assert.deepEqual(await Promise.all([approveLogoDomain('cache-check.com'),approveLogoDomain('cache-check.com')]),[true,true])
  assert.equal(calls.length,1);assert.equal(calls[0],'/api/logo-domain?domain=cache-check.com')
  globalThis.fetch=async()=>{throw Error('offline')}
  assert.equal(await approveLogoDomain('offline-check.com'),false)
 } finally {globalThis.fetch=original}
})

test('rendering without approval never loads old favicon; public landing contains visible attribution',()=>{
 const html=renderToStaticMarkup(createElement(BrandLogo,{url:'https://github.com/'}))
 assert.doesNotMatch(html,/<img|data:image|favicon/)
 const landing=renderToStaticMarkup(createElement(LandingPage,{signedIn:false,loading:false}))
 assert.match(landing,/href="https:\/\/logo.dev"/);assert.match(landing,/Logos provided by Logo.dev/)
})
