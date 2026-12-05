import test from 'node:test'
import assert from 'node:assert/strict'
import {makeDoc,searchDocs} from '../src/rank.mjs'
import {createEmbedder} from '../src/semantic-worker-client.mjs'
import {choosePassages,createSemanticSearch,semanticHits,similarity} from '../src/semantic.mjs'
const doc=(id,text,more={})=>makeDoc(text,{sessionId:id,...more})
test('a greeting intent finds short Chinese and English greetings without keyword overlap',()=>{
 const docs=[doc('one','你好',{seq:3}),doc('two','早上好呀！',{seq:4}),doc('three','Hello there!',{seq:6}),doc('other','减少重复计算，加快程序运行。'),doc('not-greeting','好呀，我帮你检查日志。')]
 const hits=searchDocs('打招呼',docs)
 assert.deepEqual(hits.map(x=>[x.sessionId,x.kind]),[['one','intent'],['three','intent'],['two','intent']])
 assert.equal(hits[0].needle,'你好')
 assert.equal(hits[0].seq,3)
})
test('passage selection preserves coverage across sessions instead of filling with one session',()=>{
 const docs=[...Array.from({length:12},(_,i)=>doc('active','会话段落 '+i)),doc('older','较早的段落')]
 assert.deepEqual(choosePassages(docs,2).map(x=>x.sessionId),['active','older'])
})
test('bundled embedding retrieves a paraphrase with no shared keywords',async()=>{
 const e=createEmbedder()
 const query='如何让程序运行更快'
 const good='减少重复计算可以加速执行'
 const bad='天气很好，适合去公园散步'
 const greeting='早上好，欢迎回来'
 try{
  const [q,a,b,c]=await e.embed([query,good,bad,greeting])
  assert.equal(q.length,512)
  assert.ok(Math.abs(similarity(q,q)-1)<.001)
  assert.ok(similarity(q,a)>similarity(q,b)+.10)
  const hits=semanticHits(q,choosePassages([doc('good',good,{seq:5}),doc('bad',bad),doc('greeting',greeting)]),new Map([[good,a],[bad,b],[greeting,c]]))
  assert.deepEqual(hits.map(x=>[x.sessionId,x.kind]),[['good','semantic']])
  assert.equal(hits[0].seq,5)
 }finally{e.dispose()}
})
test('production async search paints lexical fallback then appends semantic hits',async()=>{
 const model=createSemanticSearch()
 try{
  const sample=[doc('a','减少重复计算可以加速执行'),doc('b','这周天气很好，适合去公园散步')]
  model.sync(sample,1)
  const first=model.lookup('如何让程序运行更快')
  assert.equal(first.building,true)
  let done
  for(let i=0;i<100;i++){
   await new Promise(r=>setTimeout(r,25));done=model.lookup('如何让程序运行更快')
   if(!done.building)break
  }
  assert.equal(done.building,false)
  assert.equal(done.items[0]?.sessionId,'a')
  assert.equal(done.items[0]?.kind,'semantic')
 }finally{model.dispose()}
})
