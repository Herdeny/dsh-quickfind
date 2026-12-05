import test from 'node:test'
import assert from 'node:assert/strict'
import {compilePinyin,parsePinyinQuery,pinyinSpans,createPinyinIndex} from '../src/pinyin.mjs'
import {searchDocs,makeDoc} from '../src/rank.mjs'
import {combined} from '../src/search.mjs'
import {createIndex} from '../index.js'

const spans=(s,q,options)=>pinyinSpans(compilePinyin(s),parsePinyinQuery(q),options).map(([a,b,kind])=>[s.slice(a,b),kind])

test('full pinyin, spaced syllables, marked tones and initials highlight original text',()=>{
 const s='📝 会议记录：下周五交稿。再看会议记录。'
 for(const q of ['huiyijilu','hui yi ji lu','huì yì jì lù'])
  assert.deepEqual(spans(s,q),[['会议记录','full'],['会议记录','full']])
 assert.deepEqual(spans(s,'hyjl'),[['会议记录','initials'],['会议记录','initials']])
 assert.deepEqual(spans('本次旅程','lǚ chéng'),[['旅程','full']])
 assert.deepEqual(spans('我们在西安开会',"xi'an"),[['西安','full']])
 assert.deepEqual(spans('重庆出行计划','chong qing'),[['重庆','full']])
})
test('does not match substring inside a syllable or join words across punctuation',()=>{
 assert.deepEqual(spans('会议记录','uiyiji'),[])
 assert.deepEqual(spans('会议记录','huiy i'),[])
 assert.deepEqual(spans('会议、记录','huiyijilu'),[])
 assert.deepEqual(spans('会议记录','hy'),[])
 assert.deepEqual(spans('会议记录','hy',{minInitials:2}),[['会议','initials']])
 for(const q of ['h','abc/def','https://foo','foo_bar','会议','RAG 2013']){
  assert.equal(parsePinyinQuery(q),null,q)
 }
})
test('global ranking shows exact typed words first, then title and body pinyin with visible Chinese text',()=>{
 const docs=[
  makeDoc('保存会议记录以供回顾',{sessionId:'body',seq:80}),
  makeDoc('会议记录模板',{sessionId:'title',title:true}),
  makeDoc('字面字符串 huiyijilu',{sessionId:'exact',seq:1}),
 ]
 const items=searchDocs('huiyijilu',docs,20,d=>compilePinyin(d.text))
 assert.deepEqual(items.map(({sessionId,kind,needle})=>[sessionId,kind,needle]),[['exact','exact','huiyijilu'],['title','pinyin','会议记录'],['body','pinyin','会议记录']])
 assert.equal(items[2].seq,80);assert.match(items[2].snippet,/会议记录/)
 const results=combined(Object.fromEntries(docs.map(({sessionId,text})=>[sessionId,{id:sessionId,displayTitle:text}])),items,'huiyijilu')
 assert.equal(results[1].needle,'会议记录')
 assert.equal(results[1].kind,'pinyin')
})
test('budgeted work indexes titles before body and does not reuse removed revisions',async()=>{
 const body=makeDoc('会议记录内容在这里',{sessionId:'example'})
 const heading=makeDoc('会议记录',{sessionId:'example',title:true})
 const id=createPinyinIndex({maxChars:5})
 try{
  id.sync([body,heading],1);assert.equal(id.building,true)
  const until=Date.now()+1000
  while(id.building&&Date.now()<until)await new Promise(r=>setTimeout(r,2))
  assert.ok(id.read(heading)?.length);assert.equal(id.read(body),undefined);assert.equal(id.limited,true)
  id.sync([],2);assert.equal(id.read(heading),undefined);assert.equal(id.building,false)
 }finally{id.dispose()}
})
test('host lookup warms pinyin locally and uses the body anchor on repeated queries',async()=>{
 const semantic={sync(){},lookup(){return {items:[],building:false}},dispose(){}}
 const service={
  async listSessions(){return [{header:{id:'one',cwd:'/demo',createdAt:1}}]},
  async readSession(){return {events:[
   {type:'session/title',data:{title:'周会纪要'}},
   {type:'user/message',seq:2,time:3,data:{role:'user',source:{kind:'user'},content:[{type:'text',text:'请保存会议记录，方便下次回顾。'}]}}
  ]}}
 }
 const host=createIndex(service,{semantic})
 try {
  let state=await host.lookup('hui yi ji lu')
  const until=Date.now()+1000
  while(state.building&&Date.now()<until){await new Promise(r=>setTimeout(r,2));state=await host.lookup('hui yi ji lu')}
  assert.equal(state.items[0].kind,'pinyin');assert.equal(state.items[0].needle,'会议记录');assert.equal(state.items[0].seq,2)
  assert.equal((await host.lookup('hyjl')).items[0].needle,'会议记录')
  assert.equal((await host.lookup('会议记录')).items[0].kind,'exact')
 } finally {host.dispose()}
})

test('only the in-chat options enable single-syllable matches, including isolated Han characters',()=>{
 const s='👋 你！再见。啊？你好。'
 const full=(q)=>pinyinSpans(compilePinyin(s,s.length,{includeSingles:true}),parsePinyinQuery(q,{minLetters:1}),{minFullSyllables:1})
   .map(([a,b,k])=>[s.slice(a,b),k])
 assert.deepEqual(full('ni'),[['你','full'],['你','full']])
 assert.deepEqual(full('a'),[['啊','full']])
 assert.deepEqual(full('ni hao'),[['你好','full']])
 assert.deepEqual(full('n'),[])
 assert.deepEqual(spans(s,'ni'),[])
 assert.deepEqual(spans(s,'a'),[])
 assert.deepEqual(spans(s,'nihao'),[['你好','full']])
})
