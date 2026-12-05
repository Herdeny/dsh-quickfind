import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDoc,searchDocs,editOne} from '../src/rank.mjs'
import {apply, createIndex,publicMessages} from '../index.js'

const note=(id,text,extra={})=>makeDoc(text,{sessionId:id,...extra})
test('matches literal Chinese substrings without relying on FTS tokenization',()=>{
 const hits=searchDocs('搜索输出',[note('chat','正文只能搜索输出内容，不抓附件。',{seq:4})])
 assert.equal(hits[0].kind,'exact')
 assert.equal(hits[0].seq,4)
 assert.match(hits[0].snippet,/搜索输出/)
})
test('fuzzy body search handles typo and Latin transposition, returns actual needle',()=>{
 const hits=searchDocs('tailsacle',[note('chat','Run Tailscale status now.'),note('other','The build compiles.')])
 assert.deepEqual(hits.map(x=>[x.sessionId,x.kind,x.needle]),[['chat','fuzzy','tailscale']])
 assert.equal(editOne('tls','tlsa'),true)
 assert.equal(editOne('test','bestt'),false)
})
test('long Chinese fragments tolerate a character error',()=>{
 const [hit]=searchDocs('搜索聊天历吏记录',[note('d','设置支持搜索聊天历史记录。')])
 assert.equal(hit.kind,'fuzzy')
})
test('intent lookup crosses synonyms and languages; unrelated text does not match',()=>{
 const docs=[note('answer','Authentication succeeded; the proxy fixed registration.',{role:'assistant'}),
  note('noise','The session has a deployment calendar.',{role:'assistant'})]
 const [hit,...rest]=searchDocs('代理登录的问题最后怎么解决的',docs)
 assert.equal(hit.sessionId,'answer')
 assert.equal(hit.kind,'intent')
 assert.equal(hit.needle,'proxy')
 assert.equal(rest.length,0)
})
test('exact results outrank intent and results are deduplicated by session',()=>{
 const hits=searchDocs('登录失败怎么解决',[note('intent','Authentication failure troubleshooting.'),note('exact','登录失败怎么解决：配置凭据'),note('exact','参考：登录失败怎么解决？')])
 assert.deepEqual(hits.map(x=>x.sessionId),['exact','intent'])
})
const user=text=>({type:'user/message',seq:2,time:6,data:{role:'user',source:{kind:'user'},content:[{type:'text',text}]}})
const file=(text,title='原型')=>({events:[{type:'session/title',data:{title}},user(text)]})
test('host indexes user and assistant text, not injected prompts, reasoning or tool data',()=>{
 const rows=publicMessages({events:[user('visible'),{...user('hidden-context'),data:{...user('x').data,source:{kind:'synthetic'}}},
  {type:'assistant/message',seq:3,data:{message:{role:'assistant',content:[{type:'reasoning',text:'internal'},{type:'tool-call',arguments:'secret'},{type:'text',text:'visible answer'}]}}},
  {type:'tool/result',data:{text:'private output'}}]})
 assert.deepEqual(rows.map(x=>x.text),['visible','visible answer'])
})
test('local cache picks up changed sessions; skipped subagents and deletions drop out',async()=>{
 let ids=['active','hidden'], content='oldtoken'
 const service={
  listSessions:async()=>ids.map(id=>({header:{id,cwd:'/test',origin:id==='hidden'?'subagent':undefined}})),
  readSession:async()=>file(content)
 }
 const cache=createIndex(service)
 assert.deepEqual((await cache.lookup('oldtoken')).items.map(x=>x.sessionId),['active'])
 content='newtoken';cache.invalidate('active')
 assert.equal((await cache.lookup('newtoken')).items.length,1)
 ids=[];cache.invalidate()
 assert.equal((await cache.lookup('newtoken')).items.length,0)
 cache.dispose()
})
test('route is an owner-authenticated DSH Connection POST, rejects unsupported input',async()=>{
 let route
 const context={connection:{fetch:{register:r=>{route=r;return ()=>{}}}},sessionQuery:{
  listSessions:async()=>[{header:{id:'r',cwd:'/test'}}],readSession:async()=>file('echo testneedle')
 },effect:fn=>fn(),on(){}}
 apply(context)
 assert.equal(route.path,'/api/dsh.quickfind')
 assert.deepEqual(route.methods,['POST'])
 const url='http://localhost/api/dsh.quickfind'
 assert.equal((await route.fetch(new Request(url))).status,405)
 assert.equal((await route.fetch(new Request(url,{method:'POST',body:'hello'}))).status,415)
 const req=query=>new Request(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({query})})
 assert.equal((await route.fetch(req(''))).status,400)
 const response=await route.fetch(req('testneedle'))
 assert.equal(response.headers.get('cache-control'),'no-store')
 const result=await response.json()
 assert.equal(result.items[0].snippet,'echo testneedle')
 assert.equal('text' in result.items[0],false)
})
