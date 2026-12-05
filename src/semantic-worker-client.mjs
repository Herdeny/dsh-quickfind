import {Worker} from 'node:worker_threads'
export function createEmbedder(options={}) {
 let worker,seq=0,blockedUntil=0,disposed=false, active
 const urgent=[],background=[]
 const settle=x=>{if(x)clearTimeout(x.timer)}
 function stop(reason,retryMs){
  const current=worker
  worker=undefined;blockedUntil=Date.now()+retryMs
  if(active){settle(active);active.reject(reason);active=undefined}
  for(const item of [...urgent.splice(0),...background.splice(0)])item.reject(reason)
  if(current)void current.terminate().catch(()=>{})
 }
 function next(){
  if(active||disposed)return
  const item=urgent.shift()??background.shift()
  if(!item)return
  if(Date.now()<blockedUntil){item.reject(Error('Semantic model cooling down'));queueMicrotask(next);return}
  active=item
  try{
   if(!worker){
    // Isolated memory and no network: the worker loads only the bundled model/runtime.
    const current=worker=new Worker(new URL('./semantic-worker.mjs',import.meta.url),{execArgv:[]})
    worker.on('message',({id,items,error})=>{
     if(worker!==current||active?.id!==id)return
     const done=active;active=undefined;settle(done)
     if(error){done.reject(Error(error));stop(Error(error),60_000)}
     else done.resolve(items)
     next()
    })
    worker.on('error',e=>{if(worker===current)stop(e,60_000)})
    worker.on('exit',()=>{if(worker===current)stop(Error('Semantic worker exited'),60_000)})
    worker.unref()
   }
   item.timer=setTimeout(()=>stop(Error('Semantic model deadline'),60_000),options.timeoutMs??10_000)
   worker.postMessage({id:item.id,texts:item.texts,maxTokens:item.tokens})
  }catch(e){stop(e,60_000)}
 }
 return {
  embed(texts,{priority=false,tokens=96}={}){
   if(!texts.length)return Promise.resolve([])
   if(disposed||Date.now()<blockedUntil)return Promise.reject(Error('Semantic model unavailable'))
   if(texts.length>12||!texts.every(t=>typeof t==='string'&&t.length<=500))return Promise.reject(Error('Embedding batch outside limits'))
   if(urgent.length+background.length>=20)return Promise.reject(Error('Semantic queue full'))
   return new Promise((resolve,reject)=>{
    ;(priority?urgent:background).push({id:++seq,texts,tokens,resolve,reject});next()
   })
  },
  dispose(){disposed=true;stop(Error('Semantic worker disposed'),0)}
 }
}
