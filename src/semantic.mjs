import {createEmbedder} from './semantic-worker-client.mjs'
import {normal} from './search.mjs'
import {makeQuery} from './rank.mjs'
import {actionEvidence,greetingOnly} from './evidence.mjs'

const cap=1400, perSession=8
export const effectiveQuery=q=>/[\p{Script=Han}].*[\p{Script=Han}]/u.test(q)||/[A-Za-z]{2,}\s+[A-Za-z]{2,}/u.test(q)
export function similarity(a,b){if(a.length!==b.length)return -1;let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}

export function choosePassages(docs,limit=cap){
 const groups=new Map()
 for(const d of docs){
  let rows=groups.get(d.sessionId);if(!rows)groups.set(d.sessionId,rows=[])
  if(rows.length>=perSession)continue
  const text=d.text.trim().replace(/\s+/gu,' ');if(text.length<2)continue
  const samples=text.length<=310?[text]:[text.slice(0,290),text.slice(-270)]
  for(const part of samples)if(rows.length<perSession)rows.push({sessionId:d.sessionId,seq:d.seq,part,title:!!d.title,time:d.time??0})
 }
 const out=[]
 // Round-robin: a long recent conversation should not crowd out older sessions.
 for(let row=0;row<perSession&&out.length<limit;row++)
  for(const list of groups.values())if(list[row]&&out.length<limit)out.push(list[row])
 return out
}

function anchor(text){
 const seed=text.match(/[\p{Script=Han}]{2,8}|[A-Za-z][A-Za-z0-9_.-]{3,}/u)?.[0]
 return seed??text.slice(0,Math.min(8,text.length))
}
function preview(s){return s.length<=195?s:s.slice(0,192)+'…'}
export function semanticHits(queryVector,entries,vectors,limit=10,rawQuery=''){
 if(!queryVector)return []
 const query=makeQuery(rawQuery)
 if(query.greeting&&!query.focus)return [] // Short speech-act searches use verified greeting evidence.
 const short=query.exact.length>0&&[...query.exact].length<=6
 const threshold=short ? .56 : .53
 const got=new Map()
 for(const e of entries){
  const v=vectors.get(e.part)
  if(!v)continue
  if(greetingOnly(e.part)&&!query.greeting)continue
  const evidence=query.focus?actionEvidence(e.part,query.focus):null
  if(query.focus&&!evidence)continue
  const sim=similarity(queryVector,v)
  if(sim<threshold)continue
  const old=got.get(e.sessionId)
  if(old&&old.sim>=sim)continue
  got.set(e.sessionId,{sessionId:e.sessionId,seq:e.seq,time:e.time,kind:'semantic',
   score:Math.min(119,Math.round(74+sim*48)),sim,snippet:e.title?'':preview(e.part),needle:e.title?undefined:evidence?.needle??anchor(e.part)})
 }
 const sorted=[...got.values()].sort((a,b)=>b.sim-a.sim||b.time-a.time)
 const best=sorted[0]?.sim??0
 return sorted.filter(x=>x.sim>=Math.max(threshold,best-.09)).slice(0,limit)
}

export function createSemanticSearch(embedder=createEmbedder()){
 let version=-1,list=[],cursor=0,running=false,dead=false,failureAt=0
 const vectors=new Map(), queries=new Map()
 function sync(docs,revision){
  if(dead||version===revision)return
  version=revision;list=choosePassages(docs);cursor=0
  const keep=new Set(list.map(e=>e.part))
  for(const key of vectors.keys())if(!keep.has(key))vectors.delete(key)
  pump()
 }
 async function pump(){
  if(running||dead||Date.now()<failureAt)return
  running=true
  try {
   while(!dead&&cursor<list.length){
    const parts=new Set()
    while(cursor<list.length&&parts.size<7){const k=list[cursor++].part;if(!vectors.has(k))parts.add(k)}
    if(!parts.size)continue
    const texts=[...parts],rev=version
    let values
    try{values=await embedder.embed(texts,{tokens:90})}
    catch{cursor=0;failureAt=Date.now()+60_000;break}
    if(dead)break
    if(rev!==version)continue
    for(let i=0;i<texts.length;i++)if(values[i])vectors.set(texts[i],values[i])
    await new Promise(resolve=>setImmediate(resolve))
   }
  }finally{running=false}
 }
 function semantic(query){
  const key=normal(query)
  if(!effectiveQuery(key)||dead||Date.now()<failureAt)return {items:[],building:false}
  pump()
  let entry=queries.get(key)
  if(!entry){
   entry={vector:null,pending:true}
   queries.set(key,entry)
   if(queries.size>48)queries.delete(queries.keys().next().value)
   const item=entry
   void embedder.embed([query.slice(0,240)],{priority:true,tokens:96}).then(v=>{item.vector=v[0]??null}).catch(()=>{queries.delete(key);failureAt=Date.now()+60_000}).finally(()=>{item.pending=false})
  }
  return {items:semanticHits(entry.vector,list,vectors,10,query),building:list.length>0&&(entry.pending||running||cursor<list.length)}
 }
 return {sync,lookup:semantic,dispose(){dead=true;vectors.clear();queries.clear();list=[];embedder.dispose()}}
}
