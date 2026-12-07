import test from 'node:test'
import assert from 'node:assert/strict'
import {createIndex,sessionStamp} from '../index.js'

const semantic={sync(){},lookup(){return {items:[],building:false}},dispose(){}}
const snapshot=text=>({events:[{type:'user/message',seq:2,time:5,data:{role:'user',source:{kind:'user'},content:[{type:'text',text}]}}]})
// refreshMs:0 still needs the clock to advance before the next lookup refreshes.
const tick=()=>new Promise(r=>setTimeout(r,3))

test('sessions with an unchanged version are not re-read on refresh',async()=>{
 let reads=0, text='alphatoken'
 const live={seq:1}, sessions={get:()=>live}
 const service={
  listSessions:async()=>[{header:{id:'a',cwd:'/w'},live:true,persisted:true}],
  readSession:async()=>{reads++;return snapshot(text)},
 }
 const index=createIndex(service,{semantic,sessionStore:sessions,staleMs:0,refreshMs:0})
 try{
  assert.equal((await index.lookup('alphatoken')).items.length,1)
  await tick();await index.lookup('alphatoken');await tick();await index.lookup('alphatoken')
  assert.equal(reads,1,'unchanged version must reuse the cached entry even when staleMs elapsed')
  live.seq=2;text='betatoken'
  await tick()
  assert.equal((await index.lookup('betatoken')).items.length,1)
  assert.equal(reads,2)
 }finally{index.dispose()}
})

test('without a version the time-based fallback still rebuilds',async()=>{
 let reads=0
 const service={listSessions:async()=>[{header:{id:'a',cwd:'/w'}}],readSession:async()=>{reads++;return snapshot('gammatoken')}}
 const index=createIndex(service,{semantic,staleMs:0,refreshMs:0})
 try{
  await index.lookup('gammatoken');await tick();await index.lookup('gammatoken')
  assert.equal(reads,2)
 }finally{index.dispose()}
 assert.equal(sessionStamp({header:{id:'x'}}),undefined)
 assert.equal(sessionStamp({header:{id:'x'}},{get:()=>({seq:7})}),7)
 assert.equal(sessionStamp({header:{id:'x'}},{get:()=>({seq:0})}),0)
 assert.equal(sessionStamp({header:{id:'x'},updatedAt:7}),undefined)
})

test('a replaced resident session is re-read even at the same sequence number',async()=>{
 let live={seq:1}, text='oldtoken', reads=0
 const service={listSessions:async()=>[{header:{id:'a',cwd:'/w'}}],readSession:async()=>{reads++;return snapshot(text)}}
 const index=createIndex(service,{semantic,sessionStore:{get:()=>live},refreshMs:0})
 try{
  assert.equal((await index.lookup('oldtoken')).items.length,1)
  live={seq:1};text='newtoken'
  await tick()
  assert.equal((await index.lookup('newtoken')).items.length,1)
  assert.equal(reads,2)
 }finally{index.dispose()}
})

test('scan budget drops sessions that do not fit and reports limited results',async()=>{
 const service={
  listSessions:async()=>[{header:{id:'a',cwd:'/w'}},{header:{id:'b',cwd:'/w'}}],
  readSession:async id=>snapshot(id==='a'?'sharedword one':'sharedword two plus padding'),
 }
 const index=createIndex(service,{semantic,scanChars:20})
 try{
  const result=await index.lookup('sharedword')
  assert.deepEqual(result.items.map(x=>x.sessionId),['a'])
  assert.equal(result.limited,true)
 }finally{index.dispose()}
})

test('a newly listed session takes priority over cached older sessions within the scan budget',async()=>{
 let ids=['b']
 const service={listSessions:async()=>ids.map(id=>({header:{id,cwd:'/w'}})),readSession:async()=>snapshot('budgettoken entry')}
 const index=createIndex(service,{semantic,scanChars:20,batch:1})
 try{
  assert.deepEqual((await index.lookup('budgettoken')).items.map(x=>x.sessionId),['b'])
  ids=['a','b'];index.invalidate()
  const result=await index.lookup('budgettoken')
  assert.deepEqual(result.items.map(x=>x.sessionId),['a'])
  assert.equal(result.limited,true)
 }finally{index.dispose()}
})

test('repeated polls reuse lexical results until the index changes',async()=>{
 let reads=0
 const live={seq:1}
 const service={listSessions:async()=>[{header:{id:'a',cwd:'/w'},live:true,persisted:true}],readSession:async()=>{reads++;return snapshot('deltatoken')}}
 const index=createIndex(service,{semantic,sessionStore:{get:()=>live}})
 try{
  const first=await index.lookup('deltatoken')
  const second=await index.lookup('deltatoken')
  assert.equal(first.items,second.items,'same revision returns the cached result array')
  index.invalidate('a')
  const third=await index.lookup('deltatoken')
  assert.notEqual(third.items,first.items)
  assert.equal(reads,2)
 }finally{index.dispose()}
})
