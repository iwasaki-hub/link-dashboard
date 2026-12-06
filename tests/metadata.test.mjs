import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { Readable } from 'node:stream'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
const vite=await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'})
after(()=>vite.close())
const { publicIp, publicUrl, resolvePublic, fetchPublic }=await vite.ssrLoadModule('/server/metadata/safeFetch.ts')
const { parseMetadata, collectMetadata }=await vite.ssrLoadModule('/server/metadata/extract.ts')
const { createMetadataHandler }=await vite.ssrLoadModule('/server/metadata/handler.ts')
const { MetadataController }=await vite.ssrLoadModule('/src/utils/MetadataController.ts')
const { duplicateLink }=await vite.ssrLoadModule('/src/utils/urlMetadata.ts')
const { validFavicon }=await vite.ssrLoadModule('/src/utils/favicon.ts')
const { loadDashboard, saveDashboard }=await vite.ssrLoadModule('/src/storage/dashboardStorage.ts')
const { upsertLink }=await vite.ssrLoadModule('/src/utils/dashboardActions.ts')
const { LinkForm }=await vite.ssrLoadModule('/src/components/ManagementForms.tsx')
const { LinkCard }=await vite.ssrLoadModule('/src/components/LinkCard.tsx')
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const publicAddress={address:'93.184.216.34',family:4}
const resolver=async()=>[publicAddress]
const signal=()=>AbortSignal.timeout(3000)
const turn=()=>new Promise(resolve=>setImmediate(resolve))

test('SSRF rejects nonpublic IPv4/IPv6, encoded literals, metadata, credentials and ports',()=>{
 for(const ip of ['0.0.0.0','10.1.2.3','100.100.100.200','127.0.0.1','169.254.169.254','172.16.0.1','192.168.1.1','192.0.0.9','192.0.2.1','198.18.0.1','198.51.100.1','203.0.113.1','224.0.0.1','255.255.255.255','::','::1','::ffff:8.8.8.8','fc00::1','fe80::1','ff02::1','2001:db8::1','2002:0808:0808::1','64:ff9b::808:808','3fff::1']) assert.equal(publicIp(ip),false,ip)
 for(const ip of ['8.8.8.8','1.1.1.1','2606:4700:4700::1111','2001:4860:4860::8888']) assert.equal(publicIp(ip),true,ip)
 for(const url of ['file:///etc/passwd','javascript:alert(1)','ftp://example.com/','http://localhost/','http://a.localhost/','http://localhost./','http://metadata/','http://169.254.169.254/','http://2130706433/','http://0x7f000001/','http://127.1/','http://[::1]/','http://user:pass@example.com/','https://example.com:8080/','https://example.com/\r\nX:1']) assert.throws(()=>publicUrl(url),undefined,url)
 assert.equal(publicUrl('https://example.com/path#fragment').href,'https://example.com/path')
})

test('DNS validates every address and pins transport; redirect/rebinding checks repeat per hop',async()=>{
 await assert.rejects(()=>resolvePublic(new URL('https://example.com'),signal(),async()=>[publicAddress,{address:'127.0.0.1',family:4}]))
 await assert.rejects(()=>resolvePublic(new URL('https://example.com'),signal(),async()=>[]))
 let lookups=0; const connections=[]
 const transport=async(url,address)=>{connections.push([url.hostname,address.address]);return {status:302,location:'https://rebound.example/',body:Buffer.alloc(0),contentType:''}}
 await assert.rejects(()=>fetchPublic('https://example.com',1024,signal(),transport,async()=>++lookups===1?[publicAddress]:[{address:'10.0.0.1',family:4}]))
 assert.deepEqual(connections,[['example.com',publicAddress.address]])
 await assert.rejects(()=>fetchPublic('https://example.com',1024,signal(),async()=>({status:302,location:'http://[::ffff:127.0.0.1]/',body:Buffer.alloc(0),contentType:''}),resolver))
})

test('fetch caps redirects, bytes, status and DNS timeout; successful resource keeps final URL',async()=>{
 let calls=0
 await assert.rejects(()=>fetchPublic('https://example.com',10,signal(),async()=>{calls++;return {status:301,location:'/again',body:Buffer.alloc(0),contentType:''}},resolver))
 assert.equal(calls,4)
 await assert.rejects(()=>fetchPublic('https://example.com',10,signal(),async()=>({status:200,body:Buffer.alloc(11),contentType:'text/html'}),resolver))
 await assert.rejects(()=>fetchPublic('https://example.com',10,signal(),async()=>({status:403,body:Buffer.alloc(0),contentType:''}),resolver))
 const abort=new AbortController();const waiting=resolvePublic(new URL('https://example.com'),abort.signal,()=>new Promise(()=>{}));abort.abort();await assert.rejects(()=>waiting)
 const resource=await fetchPublic('https://example.com',10,signal(),async()=>({status:200,body:Buffer.from('ok'),contentType:'text/html'}),resolver)
 assert.equal(resource.url.href,'https://example.com/');assert.equal(resource.body.toString(),'ok')
})

test('HTML parser prefers OG metadata, decodes entities and never executes scripts or base URLs',()=>{
 const value=parseMetadata('<base href="http://127.0.0.1"><title>Title &amp; notes</title><script>throw Error("execute")</script><meta name="description" content="plain"><meta property="og:title" content="OG &amp; title"><meta property="og:description" content="Description"><link href="/icon.png" rel="shortcut icon">',new URL('https://example.com/folder/'))
 assert.equal(value.name,'OG & title');assert.equal(value.description,'Description');assert.deepEqual(value.icons,['https://example.com/icon.png'])
 assert.equal(parseMetadata('<title>Title</title>',new URL('https://example.com')).name,'Title')
 assert.equal(parseMetadata('',new URL('https://example.com')).name,'example.com')
})

test('favicon uses the same bounded fetch, accepts only raster and falls back without failing metadata',async()=>{
 const calls=[]
 const fetcher=async(url,maxBytes)=>{calls.push([url,maxBytes]);return url.endsWith('icon.png')?{url:new URL(url),body:Buffer.from(png.split(',')[1],'base64'),contentType:'image/png'}:{url:new URL(url),body:Buffer.from('<title>Example</title><link rel="icon" href="/icon.png">'),contentType:'text/html;charset=UTF-8'}}
 const result=await collectMetadata('https://example.com/',signal(),fetcher)
 assert.equal(result.faviconDataUrl,png);assert.equal(calls[1][1],16384)
 const fallback=await collectMetadata('https://example.com/',signal(),async(url)=>{if(url.endsWith('.ico'))throw Error('404');return {url:new URL(url),body:Buffer.from('<title>Example</title>'),contentType:'text/html'}})
 assert.equal(fallback.name,'Example');assert.equal(fallback.faviconDataUrl,undefined)
 for(const value of ['https://example.com/icon.png','data:image/svg+xml;base64,PHN2Zz4=','data:image/png;base64,PHN2Zz48L3N2Zz4=','data:image/x-icon;base64,AAAA']) assert.equal(validFavicon(value),false)
 assert.equal(validFavicon(png),true)
})

const token='a'.repeat(30)+'.'+'b'.repeat(30)+'.'+'c'.repeat(30)
async function invoke(handler,body={url:'https://example.com/'},headers={},method='POST') {
 const request=Readable.from([]);request.method=method;request.headers={'content-type':'application/json',authorization:`Bearer ${token}`,...headers};request.body=body
 const output={headers:{},status:0,body:null}
 const response={setHeader(key,value){output.headers[key]=value},end(body){output.status=this.statusCode;output.body=JSON.parse(body)}}
 await handler(request,response);return output
}
test('API verifies auth and shared quota before any outbound fetch; fails closed without quota',async()=>{
 const calls=[]
 const handler=createMetadataHandler({authorize:async(value)=>{assert.equal(value,token);calls.push('auth');return async()=>{calls.push('quota');return {allowed:true,retryAfter:0}}},collect:async()=>{calls.push('fetch');return {name:'Example',description:''}}})
 assert.equal((await invoke(handler,undefined,{authorization:''})).status,401);assert.deepEqual(calls,[])
 assert.equal((await invoke(handler,undefined,{},'GET')).status,405)
 assert.equal((await invoke(handler,{url:'http://127.0.0.1/'})).status,400)
 const output=await invoke(handler);assert.equal(output.status,200);assert.deepEqual(calls,['auth','quota','fetch']);assert.equal(output.headers['Cache-Control'],'private, no-store')
 let fetched=false
 const limited=createMetadataHandler({authorize:async()=>async()=>({allowed:false,retryAfter:60}),collect:async()=>{fetched=true}})
 const denied=await invoke(limited);assert.equal(denied.status,429);assert.equal(denied.headers['Retry-After'],'60');assert.equal(fetched,false)
 const missing=createMetadataHandler({authorize:async()=>async()=>{throw Error('RPC unavailable')},collect:async()=>{fetched=true}})
 assert.equal((await invoke(missing)).status,503);assert.equal(fetched,false)
 const invalid=createMetadataHandler({config:{url:'',key:''}})
 assert.equal((await invoke(invalid)).status,503)
})

test('API falls back on retrieval failure, limits request size and rejects non-JSON',async()=>{
 const handler=createMetadataHandler({authorize:async()=>async()=>({allowed:true,retryAfter:0}),collect:async()=>{throw Error('remote details must not leak')}})
 const output=await invoke(handler);assert.deepEqual(output.body,{name:'example.com',description:'',fallback:true})
 assert.equal((await invoke(handler,{url:'https://example.com/'+'x'.repeat(5000)})).status,413)
 assert.equal((await invoke(handler,{}, {'content-type':'text/plain'})).status,415)
})

test('server SDK validates tokens with Supabase Auth and rejects invalid or anonymous users',async()=>{
 const originalFetch=globalThis.fetch;let called=0;let fetched=false
 try {
  globalThis.fetch=async(input,init)=>{called++;assert.ok(String(input).includes('/auth/v1/user'));assert.ok(new Headers(init.headers).get('Authorization').includes(token));return new Response(JSON.stringify({message:'Invalid JWT',code:'bad_jwt'}),{status:401,headers:{'content-type':'application/json'}})}
  const handler=createMetadataHandler({config:{url:'https://project.supabase.co',key:'sb_publishable_test_only'},collect:async()=>{fetched=true}})
  assert.equal((await invoke(handler)).status,401);assert.equal(called,1);assert.equal(fetched,false)
  globalThis.fetch=async()=>new Response(JSON.stringify({id:'11111111-1111-4111-8111-111111111111',is_anonymous:true}),{status:200,headers:{'content-type':'application/json'}})
  assert.equal((await invoke(handler)).status,401);assert.equal(fetched,false)
 } finally {globalThis.fetch=originalFetch}
})

test('local Vite API returns JSON auth errors rather than the SPA shell',async()=>{
 const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false,ws:false},appType:'spa'})
 try {
  await server.listen();const {port}=server.httpServer.address()
  const response=await fetch(`http://127.0.0.1:${port}/api/url-metadata`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:'https://example.com/'})})
  assert.equal(response.status,401);assert.deepEqual(await response.json(),{error:'auth'})
 } finally {await server.close()}
})

test('debounce sends only the final URL; abort/sequence guards reject stale results and preserve manual edits',async t=>{
 t.mock.timers.enable({apis:['setTimeout']})
 const requests=[]
 const controller=new MetadataController(undefined,(url,signal)=>new Promise(resolve=>requests.push({url,signal,resolve})))
 controller.setUrl('https://first.example/');t.mock.timers.tick(400);controller.setUrl('https://second.example/');t.mock.timers.tick(600)
 assert.equal(requests.length,1);assert.equal(requests[0].url,'https://second.example/')
 controller.edit('name','My title');controller.edit('description','My description')
 controller.setUrl('https://third.example/');controller.flush();assert.equal(requests[0].signal.aborted,true)
 requests[0].resolve({name:'Old title',description:'Old description',faviconDataUrl:png});await turn()
 assert.equal(controller.getSnapshot().faviconDataUrl,undefined)
 requests[1].resolve({name:'New title',description:'New description',faviconDataUrl:png});await turn()
 assert.equal(controller.getSnapshot().name,'My title');assert.equal(controller.getSnapshot().description,'My description');assert.equal(controller.getSnapshot().faviconDataUrl,png)
 controller.dispose()
})

test('auto-fill updates only untouched values; failures and local mode remain manually usable',async()=>{
 const controller=new MetadataController(undefined,async()=>({name:'Auto title',description:'Auto description'}))
 controller.setUrl('https://example.com/');controller.flush();await turn()
 assert.equal(controller.getSnapshot().name,'Auto title');assert.equal(controller.getSnapshot().description,'Auto description')
 controller.edit('name','');controller.setUrl('https://other.example/');controller.flush();await turn();assert.equal(controller.getSnapshot().name,'')
 const failed=new MetadataController(undefined,async()=>{throw Error('Manual still works')});failed.setUrl('https://example.com/');failed.flush();await turn();assert.equal(failed.getSnapshot().phase,'error');assert.equal(failed.getSnapshot().name,'example.com')
 const local=new MetadataController();local.setUrl('https://example.com/');assert.equal(local.getSnapshot().phase,'manual')
 controller.dispose();failed.dispose();local.dispose()
})

test('duplicate warnings normalize URL/fragment and exclude the edited link; favicon survives CRUD/storage',()=>{
 const data=loadDashboard({getItem:()=>null},'2026-12-06T00:00:00.000Z').data
 const original=data.categories[0].links[0]
 assert.equal(duplicateLink(data.categories,original.url+'#section')?.id,original.id)
 assert.equal(duplicateLink(data.categories,original.url,original.id),undefined)
 const next=upsertLink(data,{...original,faviconDataUrl:png},data.categories[0].id)
 let raw=null;saveDashboard({getItem:()=>raw,setItem:(_key,value)=>{raw=value}},next,null)
 assert.equal(loadDashboard({getItem:()=>raw}).data.categories[0].links[0].faviconDataUrl,png)
 const html=renderToStaticMarkup(createElement(LinkCard,{link:next.categories[0].links[0]}));assert.ok(html.includes('src="data:image/png;base64,'));assert.ok(!html.includes('src="https://'))
 const form=renderToStaticMarkup(createElement(LinkForm,{categories:data.categories,onSave:()=>true,onCancel:()=>{}}))
 assert.ok(form.indexOf('name="url"')<form.indexOf('name="name"'));assert.ok(form.includes('role="status"'))
})
