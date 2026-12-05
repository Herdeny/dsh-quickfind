import pinyinVendor from '../vendor/pinyin-pro/index.cjs'

const pinyinFold=s=>s.normalize('NFKD').toLowerCase().replace(/u\u0308/gu,'v').replace(/\p{M}/gu,'')
const pinyinHan=/\p{Script=Han}/u

// Only accept an unambiguous search input, not mixed text, URLs or code identifiers.
export function parsePinyinQuery(input,{minLetters=2}={}){
 const raw=pinyinFold(String(input??'')).trim()
 if(!/^[a-z]+(?:[\s'’\-]+[a-z]+)*$/u.test(raw))return null
 const parts=raw.split(/[\s'’\-]+/u), compact=parts.join('')
 if(compact.length<minLetters||compact.length>64)return null
 const splits=[];let n=0
 for(const part of parts.slice(0,-1)){n+=part.length;splits.push(n)}
 return {compact,splits}
}

// Store syllable and UTF-16 boundaries together. Do not match inside syllables
// or across punctuation, English words or Han characters with no known reading.
export function compilePinyin(source,maxChars=source.length,{includeSingles=false}={}){
 const text=source.slice(0,maxChars), runs=[]
 const hanRuns=includeSingles?/\p{Script=Han}+/gu:/\p{Script=Han}{2,}/gu;
 for(const match of text.matchAll(hanRuns)){
  const chars=[...match[0]]
  const syllables=pinyinVendor.pinyin(match[0],{toneType:'none',type:'array',v:true})
  if(syllables.length!==chars.length)continue
  let run=null, at=match.index
  const finish=()=>{if(run?.initials.length>=(includeSingles?1:2))runs.push(run);run=null}
  for(let i=0;i<chars.length;i++){
   const next=at+chars[i].length, syllable=pinyinFold(syllables[i]??'')
   if(!/^[a-z]{1,8}$/u.test(syllable)){finish();at=next;continue}
   if(!run)run={full:'',initials:'',syllableAt:[0],sourceAt:[at]}
   run.full+=syllable;run.initials+=syllable[0]
   run.syllableAt.push(run.full.length);run.sourceAt.push(next)
   at=next
  }
  finish()
 }
 return runs
}
export function pinyinSpans(index,query,{minInitials=3,minFullSyllables=2,max=20}={}){
 if(!query||max<1)return []
 const {compact,splits}=query, full=[], abbreviated=[]
 for(const run of index??[]){
  if(compact.length>=(minFullSyllables===1?1:3)&&full.length<max){
   let p=run.full.indexOf(compact)
   while(p!==-1&&full.length<max){
    const a=run.syllableAt.indexOf(p), b=run.syllableAt.indexOf(p+compact.length)
    if(a>=0&&b-a>=minFullSyllables&&splits.every(i=>run.syllableAt.includes(p+i)))full.push([run.sourceAt[a],run.sourceAt[b],'full'])
    p=run.full.indexOf(compact,p+1)
   }
  }
  if(compact.length>=minInitials&&abbreviated.length<max&&splits.length===0){
   let p=run.initials.indexOf(compact)
   while(p!==-1&&abbreviated.length<max){
    const end=p+compact.length
    abbreviated.push([run.sourceAt[p],run.sourceAt[end],'initials'])
    p=run.initials.indexOf(compact,end)
   }
  }
 }
 const occupied=full.slice().sort((a,b)=>a[0]-b[0]);let at=0
 const result=[...full]
 for(const hit of abbreviated){
  while(at<occupied.length&&occupied[at][1]<=hit[0])at++
  if(at===occupied.length||occupied[at][0]>=hit[1])result.push(hit)
 }
 return result.slice(0,max)
}

// A Latin query starts a cooperative, memory-bounded warmup. Never serialize
// transliterations to disk; weak entries disappear with their source docs.
export function createPinyinIndex({maxChars=850_000,bodyChars=2_000,batchMs=8}={}){
 const cached=new WeakMap()
 let state=null,disposed=false,timer
 function process(batch){
  if(disposed||state!==batch)return
  const until=performance.now()+batchMs
  do {
   const doc=batch.docs[batch.cursor++]
   const cap=doc.title?300:bodyChars
   const allowed=Math.min(cap,doc.text.length)
   if(allowed<doc.text.length)batch.limited=true
   if(batch.chars+allowed>maxChars){batch.limited=true;batch.cursor=batch.docs.length;break}
   batch.chars+=allowed
   if(!cached.has(doc))cached.set(doc,compilePinyin(doc.text,allowed))
   batch.ready.add(doc)
  }while(batch.cursor<batch.docs.length&&performance.now()<until)
  if(batch.cursor<batch.docs.length)timer=setTimeout(()=>process(batch),0)
 }
 return {
  sync(docs,revision){
   if(disposed||state?.revision===revision)return
   clearTimeout(timer)
   const candidates=docs.filter(d=>pinyinHan.test(d.text))
   state={revision,docs:[...candidates.filter(d=>d.title),...candidates.filter(d=>!d.title)],cursor:0,ready:new WeakSet(),chars:0,limited:false}
   if(state.docs.length)timer=setTimeout(()=>process(state),0)
  },
  read(doc){return state?.ready.has(doc)?cached.get(doc):undefined},
  get building(){return !!state&&state.cursor<state.docs.length},
  get limited(){return !!state?.limited},
  dispose(){disposed=true;clearTimeout(timer);state=null},
 }
}
