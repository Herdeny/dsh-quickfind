import {parentPort} from 'node:worker_threads'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {InferenceSession,Tensor,env} from '../vendor/ort/ort.wasm.min.mjs'

const asset=(p)=>new URL(p,import.meta.url)
env.wasm.numThreads=1
env.wasm.proxy=false
env.wasm.wasmPaths={mjs:asset('../vendor/ort/ort-wasm-simd-threaded.mjs').href,wasm:asset('../vendor/ort/ort-wasm-simd-threaded.wasm').href}

let session,vocab
async function load(){
 const [model,tokenizer]=await Promise.all([
  readFile(asset('../vendor/bge/model_quantized.onnx')),
  readFile(asset('../vendor/bge/tokenizer.json'),'utf8')
 ])
 vocab=JSON.parse(tokenizer).model.vocab
 session=await InferenceSession.create(new Uint8Array(model),{executionProviders:['wasm'],graphOptimizationLevel:'all'})
}
let loaded
function encode(text,limit){
 const out=[vocab['[CLS]']]
 const items=text.replace(/[\p{Cc}\p{Cf}]/gu,' ').match(/\p{Script=Han}|[\p{L}\p{N}\p{M}]+|[^\s]/gu)??[]
 for(const word of items){
  if(out.length>=limit-1)break
  if(vocab[word]!==undefined){out.push(vocab[word]);continue}
  if(word.length>100){out.push(vocab['[UNK]']);continue}
  const pieces=[]
  for(let i=0;i<word.length;){
   let j=word.length
   for(;j>i;j--){if(vocab[(i?'##':'')+word.slice(i,j)]!==undefined)break}
   if(j===i){pieces.splice(0,pieces.length,vocab['[UNK]']);break}
   pieces.push(vocab[(i?'##':'')+word.slice(i,j)])
   i=j
  }
  out.push(...pieces.slice(0,limit-1-out.length))
 }
 out.push(vocab['[SEP]'])
 return out
}
async function vectors(texts,maxTokens){
 await (loaded??=load())
 const ids=texts.map(t=>encode(t,maxTokens))
 const seq=Math.max(...ids.map(x=>x.length)), n=ids.length
 const input=new BigInt64Array(n*seq),attention=new BigInt64Array(n*seq),type=new BigInt64Array(n*seq)
 for(let i=0;i<n;i++)for(let j=0;j<ids[i].length;j++){input[i*seq+j]=BigInt(ids[i][j]);attention[i*seq+j]=1n}
 const supplied={input_ids:input,attention_mask:attention,token_type_ids:type}
 const feeds=Object.fromEntries(session.inputNames.map(k=>[k,new Tensor('int64',supplied[k],[n,seq])]))
 const outputs=await session.run(feeds)
 try {
  const tensor=outputs.last_hidden_state??outputs[session.outputNames[0]]
  const dims=tensor.dims, data=tensor.data, width=dims.at(-1), stride=width*(dims.length===3?dims[1]:1)
  if(dims[0]!==n||!Number.isInteger(width)||width<128||width>2048)throw Error('Unexpected embedding dimensions')
  return ids.map((_,i)=>{
   const out=Float32Array.from(data.slice(i*stride,i*stride+width))
   const norm=Math.hypot(...out)
   if(!Number.isFinite(norm)||norm===0)throw Error('Invalid embedding')
   return out.map(x=>x/norm)
  })
 } finally {for(const item of [...Object.values(outputs),...Object.values(feeds)])item.dispose()}
}
let pending=Promise.resolve()
parentPort.on('message',({id,texts,maxTokens=96})=>{
 pending=pending.catch(()=>{}).then(async()=>{
  try{
   const items=await vectors(texts,maxTokens)
   parentPort.postMessage({id,items},items.map(x=>x.buffer))
  }catch(error){parentPort.postMessage({id,error:String(error?.message??error).slice(0,350)})}
 })
})
