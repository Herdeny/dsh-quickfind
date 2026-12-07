// Browser client entry. Bundled by scripts/build.mjs; `require` is supplied by DSH's module loader.
import {combined,literalSpans} from './search.mjs'
import {compilePinyin,parsePinyinQuery,pinyinSpans} from './pinyin.mjs'
import {brandSearchButton,jumpToRange} from './desktop-ui.mjs'
const React = require('react')
const {createElement:h,useState,useEffect,useLayoutEffect,useRef,useSyncExternalStore}=React
export const inject=['slots','shortcuts','sessions','uiWorkspace']
const labels={
 zh:{find:'会话内查找',global:'全局搜索',search:'搜索标题或正文…',inside:'查找当前会话…',nothing:'没有匹配',more:'加载更早消息',loadFailed:'加载更早消息失败',waiting:'正在搜正文…',indexing:'正在补充本地语义结果，可先选已有结果',limited:'本地匹配覆盖近期聊天',exact:'正文',fuzzy:'近似',intent:'意图',semantic:'语义',pinyin:'拼音',phoneticPending:'正在补充拼音结果，可先选已有结果',unavailable:'正文搜索暂不可用，仍可搜标题',prev:'上一处',next:'下一处',close:'关闭',older:'只搜索已加载的消息',recent:'最近聊天',chats:'聊天',defaultWorkspace:'默认工作区',title:'命中标题',limit:'仅显示前 20 条',nextHint:'↑ ↓ 选择　↵ 打开　Esc 关闭'},
 en:{find:'Find in conversation',global:'Search conversations',search:'Search titles or messages…',inside:'Find in this conversation…',nothing:'No matches',more:'Load older messages',loadFailed:'Could not load older messages',waiting:'Searching messages…',indexing:'Adding local semantic results; early results are ready to use',limited:'Local matching covers recent history',exact:'Message',fuzzy:'Fuzzy',intent:'Intent',semantic:'Semantic',pinyin:'Pinyin',phoneticPending:'Adding pinyin results; early results are ready to use',unavailable:'Message search unavailable; titles still work',prev:'Previous match',next:'Next match',close:'Close',older:'Searching loaded messages',recent:'Recent chats',chats:'Chats',defaultWorkspace:'Default workspace',title:'Title match',limit:'Showing the first 20 results',nextHint:'↑ ↓ select    ↵ open    Esc close'}
}
// Chinese UI only for Chinese locales; everything else falls back to English.
const T = () => {
 const lang=(document.documentElement.lang||globalThis.navigator?.language||'zh').toLowerCase()
 return labels[lang.startsWith('zh')?'zh':'en']
}
const flow='[data-chat-flow]'
const item='[data-chat-node-key][data-chat-flow-kind]'
const css="\n.dq-root{font:inherit;color:var(--dsw-alias-text-primary,CanvasText);--dq-bg:var(--dsw-alias-surface-primary,Canvas);--dq-line:color-mix(in srgb,currentColor 14%,transparent);--dq-hover:color-mix(in srgb,currentColor 8%,transparent);--dq-mark:#f9d973}\n.dq-button{font:inherit;display:inline-grid;place-items:center;min-width:27px;height:28px;padding:0 4px;border:0;border-radius:7px;color:inherit;background:transparent;cursor:pointer;white-space:nowrap}\n.dq-brand-trigger{flex:0 0 32px;width:32px;height:32px;margin-inline-end:4px;-webkit-app-region:no-drag;app-region:no-drag}.dq-button:hover,.dq-button:focus-visible,.dq-row[aria-selected=true]{background:var(--dq-hover,rgba(125,125,125,.15))}.dq-button:disabled{opacity:.4;cursor:default}\n.dq-find,.dq-palette{background:var(--dq-bg);border:1px solid var(--dq-line);box-shadow:0 12px 35px #0002;border-radius:12px}\n.dq-find{position:fixed;z-index:1050;inset-block-start:62px;inset-inline-end:22px;display:flex;align-items:center;padding:6px 8px;gap:4px;max-width:calc(100vw - 28px)}.dq-count{font-size:11px;opacity:.65;min-width:24px;white-space:nowrap}\n.dq-root input{min-width:0;flex:1;background:transparent;color:inherit;border:0;outline:none;padding:7px 5px;font:inherit}.dq-find input{width:180px}.dq-find svg,.dq-head svg{flex:none;opacity:.68}\n.dq-shade{position:fixed;inset:0;z-index:1060;display:grid;align-content:start;justify-items:center;padding:15vh 16px 16px;background:#10121952}.dq-palette{width:min(700px,100%);overflow:hidden;border-radius:16px;background:color-mix(in srgb,var(--dq-bg) 97%,transparent);backdrop-filter:blur(18px);box-shadow:0 21px 72px #0004}.dq-head{display:flex;align-items:center;gap:12px;padding:11px 16px;border-bottom:1px solid var(--dq-line)}.dq-head input{font-size:15px;padding:8px 3px}.dq-dialog-close{font-size:21px;opacity:.64}\n.dq-kind{font-size:10px;opacity:.8;margin-inline-end:7px}.dq-list{min-height:152px;max-height:50vh;overflow:auto;padding:8px}.dq-section-title{padding:7px 10px 5px!important}.dq-row{display:flex;align-items:center;gap:11px;padding:8px 11px;min-height:43px;border-radius:9px;cursor:pointer}.dq-chat-icon{flex:none;opacity:.67}.dq-row-copy{flex:1;min-width:0}.dq-row strong,.dq-row small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dq-row strong{font-weight:570;font-size:13px}.dq-row small{opacity:.69;margin-top:3px}.dq-workspace{max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:.51;font-size:11px;align-self:flex-start;margin-top:2px}@media(max-width:520px){.dq-workspace{display:none}}\n.dq-muted,.dq-footer{padding:9px 13px;font-size:12px;opacity:.72}.dq-footer{border-top:1px solid var(--dq-line)}.dq-root mark{background:var(--dq-mark);color:#222;border-radius:2px}\n::highlight(dq-hit){background:#f9d973;color:#211600}::highlight(dq-selected){background:#ffae5c;color:#211600}\n.dq-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n"
function icon(){return h('svg',{width:17,height:17,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,'aria-hidden':true},h('circle',{cx:10.8,cy:10.8,r:6.5}),h('path',{d:'m16 16 4.4 4.4',strokeLinecap:'round'}))}
function button(label,text,click,extra={}){return h('button',{type:'button',className:'dq-button',title:label,'aria-label':label,onClick:click,...extra},text)}
function bubble(){
 return h('svg',{className:'dq-chat-icon',width:17,height:17,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.65,'aria-hidden':true},
  h('path',{d:'M20 11.5a7.7 7.7 0 0 1-8 7.5 8 8 0 0 1-3.25-.67L5 20l.83-3.55A7.1 7.1 0 0 1 4 11.5 7.7 7.7 0 0 1 12 4a7.7 7.7 0 0 1 8 7.5Z',strokeLinejoin:'round'}))
}
function preview(text,q){
 const spans=literalSpans(text,q);if(!spans.length)return text
 const parts=[];let i=0
 for(const [a,b] of spans){parts.push(text.slice(i,a),h('mark',{key:a},text.slice(a,b)));i=b}
 return [...parts,text.slice(i)]
}
function activeChat(){
 return [...document.querySelectorAll(flow)].find(el=>!el.closest(item)&&el.getClientRects().length>0)
}
// Last chunk whose start offset is <= offset (chunks are sorted by start).
function chunkAt(chunks,offset,inclusive=true){
 let lo=0,hi=chunks.length-1,found=-1
 while(lo<=hi){
  const mid=(lo+hi)>>1, start=chunks[mid][0]
  if(inclusive?start<=offset:start<offset){found=mid;lo=mid+1}else hi=mid-1
 }
 return found<0?undefined:chunks[found]
}
function rangesIn(parent,q,cache,max=2000){
 if(!parent||!q.trim())return []
 const result=[], sounds=[], phonetic=parsePinyinQuery(q,{minLetters:1});let budget=60_000
 for(const root of parent.querySelectorAll(item)){
  if(root.parentElement?.closest(item)||root.getAttribute('data-chat-flow-kind')==='turn-process')continue
  if(root.getClientRects().length===0)continue
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){
   const el=n.parentElement
   return el&&!el.closest('button,[aria-hidden="true"],script,style,[data-turn-process-hidden="true"],.dq-root')&&el.getClientRects().length?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT
  }})
  let n,text='';const chunks=[]
  while((n=walker.nextNode())){chunks.push([text.length,n]);text+=n.data}
  const literal=literalSpans(text,q)
  let related=[]
  if(phonetic&&!literal.length&&budget>0&&sounds.length<max){
   const cap=Math.min(4000,budget,text.length);budget-=cap
   let cached=cache.get(root)
   if(!cached||cached.text!==text||cached.cap!==cap){cached={text,cap,index:compilePinyin(text,cap,{includeSingles:true})};cache.set(root,cached)}
   related=pinyinSpans(cached.index,phonetic,{minFullSyllables:1,max:max-sounds.length}).sort((a,b)=>a[0]-b[0])
  }
  for(const [a,b] of literal.length?literal:related){
   const x=chunkAt(chunks,a), y=chunkAt(chunks,b,false)
   if(!x||!y)continue
   const r=document.createRange();r.setStart(x[1],a-x[0]);r.setEnd(y[1],b-y[0]);(literal.length?result:sounds).push(r)
   if(result.length>=max)return result
  }
 }
 return [...result,...sounds].slice(0,max)
}
function highlight(key,values){if(globalThis.CSS?.highlights&&globalThis.Highlight) CSS.highlights.set(key,new Highlight(...values))}
function clear(key){globalThis.CSS?.highlights?.delete(key)}
function applies(e){return !e.isComposing&&e.keyCode!==229}
export function apply(ctx){
 const {slots,shortcuts,sessions,uiWorkspace}=ctx
 let view={mode:'',key:0,id:null,query:''}, returnFocus=null
 const sinks=new Set()
 const publish=v=>{view=v;for(const listener of sinks)listener()}
 const subscribe=l=>{sinks.add(l);return()=>sinks.delete(l)}
 const current=()=>Object.values(sessions.list.getSnapshot().byId).find(s=>(s.retainedBy?.mainView??0)>0)?.id
 const show=(mode,query='',id=current(),seq)=>{
  if(!view.mode)returnFocus=document.activeElement
  publish({mode,key:view.key+1,id,query,seq})
 }
 const close=(restoreFocus=true)=>{
  publish({mode:'',key:view.key+1,id:null,query:''})
  if(restoreFocus&&returnFocus?.isConnected)returnFocus.focus({preventScroll:true})
  returnFocus=null
 }
 const toggle=mode=>view.mode===mode?close():show(mode)
 const style=document.createElement('style');style.textContent=css
 ctx.effect(()=>{document.head.append(style);return()=>{style.remove();clear('dq-hit');clear('dq-selected')}},'quickfind styles')
 const shortcut=(mode,mods)=>{
  const id='dsh-quickfind.'+mode
  const binding={code:'KeyF',modifiers:mods}
  const defaults=Object.fromEntries(['macos','windows','linux'].map(os=>['desktop:'+os,binding]))
  // Leave the browser's plain Ctrl/Cmd+F untouched. Upstream's web:linux
  // policy reserves most custom chords; the visible entry points still work.
  for(const os of ['macos','windows'])defaults['web:'+os]=mode==='find'?{code:'KeyF',modifiers:['primary','alt']}:binding
  ctx.effect(()=>{
   try{return shortcuts.register({id,label:()=>T()[mode],aliases:[],regions:['page','editable'],modals:[],defaults,resolve:()=>{
    if(mode==='find'&&!activeChat())return {status:'pass'}
    return {status:'handled',run:()=>show(mode)}
   }})} catch(error){
    console.warn('Quickfind shortcut conflict:',id,error.message)
   }
  },id)
 }
 shortcut('find',['primary']);shortcut('global',['primary','alt','shift'])
 slots.inject('conversation.session.header.utilities',()=>slots.register({name:'conversation.session.header.utilities',id:'dsh-quickfind.find',order:25},
   ()=>button(T().find,icon(),()=>toggle('find'),{'data-dq-trigger':'find'})))
 ctx.effect(()=>{
  if(typeof MutationObserver!=='function')return
  return brandSearchButton({document,Observer:MutationObserver,open:()=>toggle('global'),
   label:()=>T().global,iconLabel:()=>shortcuts.runtime==='web'&&shortcuts.platform==='linux'?undefined:shortcuts.platform==='macos'?'Meta+Alt+Shift+F':'Control+Alt+Shift+F',
   requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame})
 },'quickfind sidebar brand search')
 function Seat(){
  const state=useSyncExternalStore(subscribe,()=>view)
  return state.mode ? h(state.mode==='find'?Find:Global,{key:state.key,state}) : null
 }
 slots.inject('shell.overlay',()=>slots.register({name:'shell.overlay',id:'dsh-quickfind.overlay'},Seat))
 function Find({state}){
  const t=T(), [q,set]=useState(state.query),[draft,setDraft]=useState(state.query),[hits,setHits]=useState([]),[index,select]=useState(0),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false)
  const input=useRef(null),panel=useRef(null),jumped=useRef(null),composing=useRef(false),pinyinCache=useRef(new WeakMap())
  useLayoutEffect(()=>{input.current?.focus();input.current?.select()},[])
  useEffect(()=>{
   const listener=e=>{
    if(!panel.current||e.composedPath().includes(panel.current)||e.target?.closest?.('[data-dq-trigger]'))return
    close(false)
   }
   document.addEventListener('pointerdown',listener,true)
   return()=>document.removeEventListener('pointerdown',listener,true)
  },[])
  useEffect(()=>{
   if(state.id&&Number.isSafeInteger(state.seq)) {
    const session=sessions.binding(state.id)?.session
    if(session)void session.loadThrough(state.seq).catch(()=>{})
   }
  },[])
  useEffect(()=>{
   let timer,observed
   const scan=()=>{
    const root=activeChat()
    if(root!==observed){obs.disconnect();observed=root;if(root)obs.observe(root,{childList:true,subtree:true,characterData:true})}
    const out=rangesIn(root,q,pinyinCache.current);setHits(out);highlight('dq-hit',out)
    if(out.length&&q.trim()&&!composing.current&&jumped.current!==q){
     if(jumpToRange(out[0])){jumped.current=q;select(0)}
    }
   }
   // Throttle instead of debounce: a streaming reply mutates continuously and
   // would otherwise postpone the rescan until it stops.
   const obs=new MutationObserver(()=>{if(!timer)timer=setTimeout(()=>{timer=0;scan()},250)})
   const start=setTimeout(scan,40)
   const watch=setInterval(()=>{if(observed!==activeChat())scan()},230)
   return()=>{clearTimeout(start);clearTimeout(timer);clearInterval(watch);obs.disconnect();clear('dq-hit');clear('dq-selected')}
  },[q])
  useEffect(()=>{
   const r=hits[index]
   if(r)highlight('dq-selected',[r]);else clear('dq-selected')
  },[hits,index])
  const step=d=>{
   if(!hits.length)return
   const n=(Math.min(index,hits.length-1)+d+hits.length)%hits.length;select(n)
   jumpToRange(hits[n])
  }
  const more=async()=>{
   const id=state.id??current(), session=id?sessions.binding(id)?.session:null
   if(!session||busy)return
   setBusy(true)
   // Page backwards one chunk at a time; loading the full history at once can stall long chats.
   try{
    await (typeof session.loadOlder==='function'?session.loadOlder():session.loadThrough(0))
    // DSH reports page failures in the snapshot and may resolve loadOlder().
    setFailed(session.getSnapshot?.().historyLoadStatus==='error')
   }catch{setFailed(true)}
   finally{setBusy(false)}
  }
  return h('section',{className:'dq-root dq-find',ref:panel,role:'search','aria-label':t.find,onKeyDown:e=>{
   if(!applies(e))return
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
   if(e.key==='Enter'){e.preventDefault();step(e.shiftKey?-1:1)}
  }},icon(),h('input',{ref:input,value:draft,placeholder:t.inside,'aria-label':t.find,'aria-describedby':'dq-find-scope',onCompositionStart:()=>{composing.current=true},onCompositionEnd:e=>{composing.current=false;const value=e.currentTarget.value;setDraft(value);if(value!==q){jumped.current=null;set(value);select(0)}},onChange:e=>{const value=e.target.value;setDraft(value);if(!composing.current&&value!==q){set(value);select(0);jumped.current=null}}}),
  h('span',{className:'dq-count',role:'status'},q.trim()?(hits.length?(Math.min(index+1,hits.length)+'/'+hits.length):'0/0'):''),
  button(t.prev,'↑',()=>step(-1),{disabled:!hits.length}),button(t.next,'↓',()=>step(1),{disabled:!hits.length}),
  button(t.more,busy?'…':'⏮',more,{disabled:busy}),button(t.global,'◎',()=>show('global',q)),button(t.close,'×',()=>close()),
  h('span',{className:'dq-sr',id:'dq-find-scope'},t.older),
  h('span',{className:'dq-sr',role:'alert'},failed?t.loadFailed:''))
 }
 function Global({state}){
  const t=T(),[q,set]=useState(state.query),[hits,setHits]=useState([]),[at,pick]=useState(0),[status,setStatus]=useState('')
  const input=useRef(null),list=useRef(null)
  const snapshot=useSyncExternalStore(f=>sessions.list.subscribe(f),()=>sessions.list.getSnapshot())
  const query=q.trim(), rows=combined(snapshot.byId??{},hits,query)
  useLayoutEffect(()=>{input.current?.focus();input.current?.select()},[])
  useEffect(()=>{
   setHits([]);setStatus(query?'waiting':'')
   if(!query)return
   const controller=new AbortController()
   let nativeHits=[],localHits=[],nativeOk=false,localOk=false,nativeDone=false,localDone=false,building=false,pinyinBuilding=false,limited=false,retry
   const paint=()=>{
    if(controller.signal.aborted)return
    setHits([...localHits,...nativeHits])
    setStatus(pinyinBuilding?'phoneticPending':building?'indexing':!nativeDone||!localDone?'waiting':!localOk&&!nativeOk?'unavailable':limited?'limited':'')
   }
   let attempt=0
   const local=async()=>{
    try{
     const result=await fetch('api/dsh.quickfind',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:controller.signal})
     if(!result.ok)throw Error('Local search unavailable')
     const value=await result.json()
     if(controller.signal.aborted)return
     if(!Array.isArray(value.items))throw Error('Unexpected search response')
     localOk=true;localHits=value.items;building=!!value.building;pinyinBuilding=!!value.pinyinBuilding;limited||=!!value.limited||value.failed>0
     if(building&&++attempt<40)retry=setTimeout(local,attempt>5?1000:420)
     else if(building){limited=true;building=false;pinyinBuilding=false}
    }catch{building=false;pinyinBuilding=false}
    finally{localDone=true;paint()}
   }
   const timer=setTimeout(()=>{
    void local()
    void Promise.resolve().then(()=>sessions.search(query,controller.signal)).then(result=>{
     if(controller.signal.aborted)return
     if(result.ok){nativeOk=true;nativeHits=result.value.items;limited||=result.value.hasMore}
    }).catch(()=>{}).finally(()=>{nativeDone=true;paint()})
   },125)
   return()=>{clearTimeout(timer);clearTimeout(retry);controller.abort()}
  },[query])
  useEffect(()=>{list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest'})},[at])
  const open=row=>{
   if(!row)return
   uiWorkspace.openSession(row.id)
   if(row.snippet&&query){
    const target=row.id, key=view.key;const start=performance.now()
    const wait=()=>{
     if(view.key!==key)return
     if(current()===target&&activeChat()){show('find',row.needle||query,target,row.seq);return}
     if(performance.now()-start<2300)setTimeout(wait,70)
     else close()
    }
    setTimeout(wait,70)
   }else close()
  }
  const active=Math.min(at,Math.max(0,rows.length-1))
  return h('div',{className:'dq-root dq-shade',onPointerDown:e=>{if(e.target===e.currentTarget)close()}},
   h('section',{className:'dq-palette',role:'dialog','aria-modal':true,'aria-label':t.global,
    onKeyDown:e=>{
     if(!applies(e))return
     if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
     if(e.key==='Tab'){
      const stops=[...e.currentTarget.querySelectorAll('input,button:not(:disabled)')]
      const idx=stops.indexOf(document.activeElement)
      e.preventDefault();stops[(idx+(e.shiftKey?-1:1)+stops.length)%stops.length]?.focus()
     }
     if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();if(rows.length)pick((active+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length)
     }
     if(e.key==='Enter'&&e.target===input.current){e.preventDefault();open(rows[active])}
    }
   },h('div',{className:'dq-head'},icon(),h('input',{ref:input,value:q,maxLength:240,placeholder:t.search,'aria-label':t.global,role:'combobox','aria-autocomplete':'list','aria-controls':'dq-results','aria-expanded':true,'aria-activedescendant':rows.length?'dq-hit-'+active:undefined,onChange:e=>{set(e.target.value);setHits([]);pick(0)}}),button(t.close,'×',()=>close(),{className:'dq-button dq-dialog-close'})),
   h('div',{ref:list,id:'dq-results',role:'listbox',className:'dq-list'},
    rows.length?h('div',{className:'dq-muted dq-section-title'},query?t.chats:t.recent):null,
    !rows.length&&status!=='waiting'&&status!=='indexing'&&status!=='phoneticPending'?h('div',{className:'dq-muted'},t.nothing):null,
    ...rows.map((row,i)=>h('div',{key:row.id,id:'dq-hit-'+i,role:'option','aria-selected':i===active,className:'dq-row',onMouseDown:e=>e.preventDefault(),onClick:()=>open(row)},
     bubble(),
     h('div',{className:'dq-row-copy'},h('strong',null,preview(row.title,row.kind==='pinyin'&&!row.snippet?row.needle||query:query)),
      row.snippet?h('small',null,row.kind&&t[row.kind]&&row.kind!=='exact'?h('span',{className:'dq-kind'},t[row.kind]):null,preview(row.snippet,row.needle||query)):row.kind==='pinyin'?h('small',null,t.pinyin+' · '+t.title):null),
     row.workspace&&row.workspace!==row.title?h('span',{className:'dq-workspace'},row.workspace==='default-workspace'?t.defaultWorkspace:row.workspace):null))),
   h('footer',{className:'dq-footer',role:'status'},status?t[status]:t.nextHint)))
 }
}
