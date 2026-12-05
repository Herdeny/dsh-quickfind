// Current DSH 0.2.2 exposes brand slots inside its own brand element, not
// beside it. Add a real sibling button; never replace the brand or nest a button.
export function brandSearchButton({document,Observer,open,label,iconLabel,requestFrame,cancelFrame}){
 // Window-drag attributes are optional across desktop and browser shells.
 const mark='[class*="_logoRow"]'
 const identity='[class*="_brandIdentity"]'
 const button=document.createElement('button')
 button.type='button';button.className='dq-button dq-brand-trigger'
 button.dataset.dqTrigger='global'
 const syncLabel=()=>{button.title=label();button.setAttribute('aria-label',label());const keys=iconLabel();if(keys)button.setAttribute('aria-keyshortcuts',keys);else button.removeAttribute('aria-keyshortcuts')}
 syncLabel()
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',width:'17',height:'17',fill:'none',stroke:'currentColor','stroke-width':'1.8','aria-hidden':'true'}))svg.setAttribute(k,v)
 const circle=document.createElementNS(svg.namespaceURI,'circle')
 for(const [k,v] of Object.entries({cx:'10.8',cy:'10.8',r:'6.5'}))circle.setAttribute(k,v)
 const handle=document.createElementNS(svg.namespaceURI,'path');handle.setAttribute('d','m16 16 4.4 4.4');handle.setAttribute('stroke-linecap','round')
 svg.append(circle,handle);button.append(svg)
 const activate=e=>{e.stopPropagation();open()}
 button.addEventListener('click',activate)
 let mounted=null,job=0
 const mount=()=>{
  job=0
  const rows=[...document.querySelectorAll(mark)]
  const row=rows.find(el=>el.querySelector(identity)&&(!el.getClientRects||el.getClientRects().length>0))
  if(!row){button.remove();mounted=null;return}
  if(button.parentElement!==row)row.append(button)
  mounted=row
  syncLabel()
 }
 const refresh=()=>{
  if(mounted?.isConnected&&button.parentElement===mounted&&mounted.querySelector(identity))return
  if(!job)job=requestFrame(mount)
 }
 const changes=new Observer(refresh)
 changes.observe(document.documentElement,{childList:true,subtree:true})
 const locale=new Observer(syncLabel)
 locale.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 mount()
 return ()=>{changes.disconnect();locale.disconnect();if(job)cancelFrame(job);button.remove()}
}

// Scroll just the owning messages pane, not the whole window or a parent layout.
// Range rectangles locate the actual words even inside a large paragraph or code block.
export function jumpToRange(range){
 const node=range?.startContainer?.parentElement
 if(!node||node.isConnected===false)return false
 const owner=node.closest('[data-conversation-scroll]')
 const box=Array.from(range.getClientRects?.()??[]).find(x=>x.height>0)??range.getBoundingClientRect?.()
 if(owner&&box&&box.height>0){
  const viewport=owner.getBoundingClientRect(),height=owner.clientHeight
  if(height>0&&typeof owner.scrollTo==='function'){
   const top=owner.scrollTop+box.top-viewport.top-(height-box.height)/2
   owner.scrollTo({top:Math.max(0,Math.min(top,owner.scrollHeight-height)),behavior:'instant'})
   return true
  }
 }
 node.scrollIntoView?.({block:'center',inline:'nearest'})
 return true
}
