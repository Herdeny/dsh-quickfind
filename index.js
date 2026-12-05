import {createPinyinIndex,parsePinyinQuery} from './src/pinyin.mjs'
import {makeDoc,searchDocs} from './src/rank.mjs'
import {createSemanticSearch,effectiveQuery} from './src/semantic.mjs'
export const name='dsh-quickfind'
export const inject=['connection','sessionQuery']

const limits={sessions:500,scanChars:10_000_000,perSession:80_000,perMessage:6_000,perSessionEvents:180}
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

export function createIndex(service, opts={}) {
 const policy={...limits,...opts}, entries=new Map(), changed=new Set()
 const semantic=opts.semantic??createSemanticSearch()
 const pinyin=createPinyinIndex(opts.pinyin)
 let revision=0
 let pending, last=0, ended=false, charCount=0, limited=false, failed=0, dirty=false
 async function refresh(){
  const records=await service.listSessions()
  if(ended)return
  const eligible=records.filter(v=>v.header?.id&&v.header.cwd&&v.header.origin!=='subagent'&&v.formatStatus!=='migration-required')
  const current=eligible.slice(0,policy.sessions)
  const live=new Set(current.map(v=>v.header.id))
  const prior=new Map(entries)
  limited=eligible.length>current.length;failed=0
  charCount=0;entries.clear();revision++
  for(const [id,val] of prior)if(live.has(id)&&charCount+val.chars<=policy.scanChars){entries.set(id,val);charCount+=val.chars}
  dirty=false
  for(let i=0;i<current.length&&!ended;i+=3) {
   const batch=current.slice(i,i+3)
   const built=await Promise.all(batch.map(async({header})=>{
    const id=header.id, old=entries.get(id)
    if(old&&!changed.has(id)&&now()-old.builtAt<45_000)return [id,old]
    changed.delete(id)
    try{
     const snapshot=await service.readSession(id)
     const title=snapshot.events.findLast(event=>event.type==='session/title')?.data?.title
     const validTitle=typeof title==='string'?title.slice(0,300):''
     const rows=publicMessages(snapshot)
     let chars=validTitle.length
     const docs=validTitle?[makeDoc(validTitle,{title:true,sessionId:id,time:header.createdAt})]:[]
     let clipped=rows.length>policy.perSessionEvents
     for(const row of rows.slice(-policy.perSessionEvents).reverse()){
      const text=row.text.slice(0,policy.perMessage);clipped||=text.length<row.text.length
      if(chars+text.length>policy.perSession){clipped=true;break}
      chars+=text.length
      docs.push(makeDoc(text,{sessionId:id,seq:row.seq,time:row.time,role:row.role}))
     }
     return [id,{docs,chars,builtAt:now(),clipped}]
    }catch{failed++;return [id,null]}
   }))
   if(ended)break
   if(built.some(([id,e])=>e!==entries.get(id)))revision++
   for(const [id,entry] of built){
    const old=entries.get(id);if(old){entries.delete(id);charCount-=old.chars}
    if(!entry)continue
    if(charCount+entry.chars>policy.scanChars){limited=true;continue}
    charCount+=entry.chars;entries.set(id,entry);limited||=entry.clipped
   }
   await new Promise(resolve=>setImmediate(resolve))
  }
  last=now()
 }
 return {
  invalidate(id){if(id)changed.add(id);dirty=true},
  dispose(){ended=true;entries.clear();semantic.dispose();pinyin.dispose()},
  async lookup(q,signal){
   if(!ended&&!pending&&(dirty||!last||now()-last>20_000)){
    pending=refresh().catch(()=>{failed++;last=now()}).finally(()=>{pending=undefined})
   }
   if(pending)await Promise.race([pending,sleep(175)])
   signal?.throwIfAborted()
   const docs=[...entries.values()].flatMap(v=>v.docs)
   const phonetic=parsePinyinQuery(q)
   if(phonetic)pinyin.sync(docs,revision)
   const pinyinBuilding=!!phonetic&&pinyin.building, capped=limited||!!phonetic&&pinyin.limited
   const lexical=searchDocs(q,docs,24,phonetic?pinyin.read:undefined)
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
 const index=createIndex(ctx.sessionQuery)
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
   const raw=await request.text()
   if(raw.length>1200)return new Response(null,{status:413})
   let q
   try{q=JSON.parse(raw)?.query}catch{return new Response(null,{status:400})}
   if(typeof q!=='string'||!q.trim()||q.length>240)return new Response(null,{status:400})
   return response(await index.lookup(q,request.signal))
  },
 }),'quickfind authenticated search route')
}
