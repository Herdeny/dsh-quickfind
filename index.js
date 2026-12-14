import {createPinyinIndex,parsePinyinQuery} from './src/pinyin.mjs'
import {makeDoc,searchDocs} from './src/rank.mjs'
import {createSemanticSearch,effectiveQuery} from './src/semantic.mjs'
export const name='dsh-quickfind'
// Cordis requires explicit injection for access to the live-session cache stamp.
export const inject=['connection','sessionQuery','sessions']

const limits={
 sessions:500,scanChars:10_000_000,perSession:80_000,perMessage:6_000,perSessionEvents:180,
 // Rebuild an unchanged session after staleMs only when the host does not report a version.
 staleMs:45_000,refreshMs:20_000,batch:3,resultCache:32,
}
const now=()=>Date.now()
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const response=data=>Response.json(data,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})

export function publicMessages(snapshot){
 const rows=[]
 // Raw validated events keep visible history even if the model compacted context.
 for(const event of snapshot.events??[]){
  const message=event.type==='user/message'&&event.data?.source?.kind==='user' ? event.data :
   event.type==='assistant/message'?event.data?.message:null
  if(!message)continue
  const text=(message.content??[]).filter(v=>v.type==='text'&&typeof v.text==='string').map(v=>v.text).join('\n').trim()
  if(text)rows.push({text,seq:event.seq,time:event.time,role:message.role})
 }
 return rows
}

// DSH 0.2.2-rc.5 listSessions() has no update marker. A resident Session's
// public seq is its append-only log length; cold sessions need the TTL fallback.
export function sessionStamp(record,sessions){
 const value=sessions?.get(record?.header?.id)?.seq
 return Number.isSafeInteger(value)&&value>=0?value:undefined
}

export function buildEntry(id,header,snapshot,policy=limits){
 const title=snapshot.events?.findLast(event=>event.type==='session/title')?.data?.title
 const validTitle=typeof title==='string'?title.slice(0,300):''
 const rows=publicMessages(snapshot)
 const docs=validTitle?[makeDoc(validTitle,{title:true,sessionId:id,time:header.createdAt})]:[]
 let chars=validTitle.length, clipped=rows.length>policy.perSessionEvents
 // Newest messages first so the per-session budget keeps recent context.
 for(const row of rows.slice(-policy.perSessionEvents).reverse()){
  const text=row.text.slice(0,policy.perMessage)
  clipped||=text.length<row.text.length
  if(chars+text.length>policy.perSession){clipped=true;break}
  chars+=text.length
  docs.push(makeDoc(text,{sessionId:id,seq:row.seq,time:row.time,role:row.role}))
 }
 return {docs,chars,clipped}
}

export function createIndex(service, opts={}) {
 const policy={...limits,...opts}, entries=new Map(), changed=new Set()
 const semantic=opts.semantic??createSemanticSearch()
 const pinyin=createPinyinIndex(opts.pinyin)
 const results=new Map()
 let revision=0, docCache={revision:-1,docs:[]}
 let pending, last=0, ended=false, limited=false, failed=0, dirty=false

 const fresh=(old,id,stamp,source)=>old&&!changed.has(id)&&old.source===source&&(stamp!==undefined?old.stamp===stamp:now()-old.builtAt<policy.staleMs)
 async function load(record,prior){
  const {header}=record, id=header.id, source=opts.sessionStore?.get(id), stamp=sessionStamp(record,opts.sessionStore), old=prior.get(id)
  if(fresh(old,id,stamp,source))return [id,old]
  changed.delete(id)
  try{
   const snapshot=await service.readSession(id)
   return [id,{...buildEntry(id,header,snapshot,policy),builtAt:now(),stamp,source}]
  }catch{failed++;return [id,null]}
 }
 function store(built,progress){
  for(const [id,entry] of built){
   progress.seen.add(id)
   const keep=!!entry&&progress.chars+entry.chars<=policy.scanChars
   if(entry&&!keep)limited=true
   if(keep){progress.chars+=entry.chars;progress.next.set(id,entry);limited||=entry.clipped}
  }
  // Reserve the budget for newly processed sessions first, in host list order.
  // Cached older sessions can stay visible only in the space left over.
  const visible=new Map(progress.next)
  let chars=progress.chars
  for(const {header:{id}} of progress.current){
   const old=progress.prior.get(id)
   if(!progress.seen.has(id)&&old&&chars+old.chars<=policy.scanChars){visible.set(id,old);chars+=old.chars}
  }
  const before=[...entries]
  if(before.length!==visible.size||[...visible].some(([id,entry],i)=>before[i]?.[0]!==id||before[i]?.[1]!==entry))revision++
  entries.clear()
  for(const [id,entry] of visible)entries.set(id,entry)
 }
 async function refresh(){
  const records=await service.listSessions()
  if(ended)return
  const eligible=records.filter(v=>v.header?.id&&v.header.cwd&&v.header.origin!=='subagent'&&v.formatStatus!=='migration-required')
  const current=eligible.slice(0,policy.sessions)
  const prior=new Map(entries)
  const progress={current,prior,seen:new Set(),next:new Map(),chars:0}
  limited=eligible.length>current.length;failed=0
  // Keep previous results visible while the refresh walks the list.
  store([],progress)
  dirty=false
  for(let i=0;i<current.length&&!ended;i+=policy.batch){
   const built=await Promise.all(current.slice(i,i+policy.batch).map(record=>load(record,prior)))
   if(ended)break
   store(built,progress)
   await new Promise(resolve=>setImmediate(resolve))
  }
  last=now()
 }
 function allDocs(){
  if(docCache.revision!==revision)docCache={revision,docs:[...entries.values()].flatMap(v=>v.docs)}
  return docCache.docs
 }
 // Clients poll while semantic results build; keep stable lexical results per revision.
 function lexicalFor(q,docs,phonetic){
  const cached=results.get(q)
  if(cached?.revision===revision)return cached.items
  if(phonetic)pinyin.sync(docs,revision)
  const items=searchDocs(q,docs,24,phonetic?pinyin.read:undefined)
  if(!phonetic||!pinyin.building){
   results.delete(q);results.set(q,{revision,items})
   if(results.size>policy.resultCache)results.delete(results.keys().next().value)
  }
  return items
 }
 return {
  invalidate(id){if(id)changed.add(id);dirty=true},
  dispose(){ended=true;entries.clear();results.clear();docCache={revision:-1,docs:[]};semantic.dispose();pinyin.dispose()},
  async lookup(q,signal){
   if(!ended&&!pending&&(dirty||!last||now()-last>policy.refreshMs)){
    pending=refresh().catch(()=>{failed++;last=now()}).finally(()=>{pending=undefined})
   }
   if(pending)await Promise.race([pending,sleep(175)])
   signal?.throwIfAborted()
   const docs=allDocs()
   const phonetic=parsePinyinQuery(q)
   const lexical=lexicalFor(q,docs,phonetic)
   const pinyinBuilding=!!phonetic&&pinyin.building, capped=limited||!!phonetic&&pinyin.limited
   if(!effectiveQuery(q))return {items:lexical,building:!!pending||pinyinBuilding,pinyinBuilding,limited:capped,failed}
   semantic.sync(docs,revision)
   const related=semantic.lookup(q)
   const bySession=new Map(lexical.map(x=>[x.sessionId,x]))
   for(const hit of related.items){
    const a=bySession.get(hit.sessionId)
    if(!a||hit.score>a.score)bySession.set(hit.sessionId,hit)
   }
   const ordered=[...bySession.values()].sort((a,b)=>b.score-a.score||b.time-a.time)
   return {items:ordered.slice(0,24),building:!!pending||pinyinBuilding||related.building,pinyinBuilding,limited:capped,failed}
  },
 }
}

export function apply(ctx){
 const index=createIndex(ctx.sessionQuery,{sessionStore:ctx.sessions})
 ctx.effect(()=>()=>index.dispose(),'quickfind local search lifetime')
 ctx.on?.('session/event',(session,event)=>{
  if(['user/message','assistant/message','session/title'].includes(event.type))index.invalidate(session.header?.id??session.id)
 })
 ctx.effect(()=>ctx.connection.fetch.register({
  path:'/api/dsh.quickfind',methods:['POST'],requestBody:'buffered',
  async fetch(request){
   // The Host Connection exact-route carrier already requires an authenticated owner.
   if(request.method!=='POST')return new Response(null,{status:405})
   if(!/^application\/json(?:;|$)/iu.test(request.headers.get('content-type')??''))return new Response(null,{status:415})
   const declared=Number(request.headers.get('content-length'))
   if(declared>1200)return new Response(null,{status:413})
   const raw=await request.text()
   if(raw.length>1200)return new Response(null,{status:413})
   let q
   try{q=JSON.parse(raw)?.query}catch{return new Response(null,{status:400})}
   if(typeof q!=='string'||!q.trim()||q.length>240)return new Response(null,{status:400})
   return response(await index.lookup(q,request.signal))
  },
 }),'quickfind authenticated search route')
}
