import test from 'node:test'
import assert from 'node:assert/strict'
import {brandSearchButton,jumpToRange} from '../src/desktop-ui.mjs'
function E(tag){
 return {tag,dataset:{},children:[],isConnected:true,attributes:{},listeners:{},
  setAttribute(k,v){this.attributes[k]=v},addEventListener(k,v){this.listeners[k]=v},
  append(...xs){for(const x of xs){x.remove();x.parentElement=this;this.children.push(x)}},
  remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(v=>v!==this);this.parentElement=null}}
 }
}
test('places a single icon next to the expanded brand and reattaches after sidebar remount',()=>{
 let clicked=0, switched, observer
 const logo=E('logo'),brand=E('span');logo.append(brand);logo.querySelector=()=>brand
 const doc={documentElement:E('html'),querySelectorAll:()=>[switched??logo],
  createElement:E,createElementNS:(namespaceURI,t)=>({...E(t),namespaceURI})}
 class Observer{constructor(cb){this.cb=cb;if(!observer)observer=this}observe(){}disconnect(){this.disconnected=true}}
 const cleanup=brandSearchButton({document:doc,Observer,open:()=>clicked++,label:()=>'全局搜索',iconLabel:()=>'Meta+Alt+Shift+F',
  requestFrame:f=>{f();return 0},cancelFrame(){}})
 assert.deepEqual(logo.children.map(x=>x.tag),['span','button'])
 const button=logo.children[1]
 assert.equal(button.attributes['aria-label'],'全局搜索')
 button.listeners.click({stopPropagation(){}});assert.equal(clicked,1)
 logo.isConnected=false;switched=E('logo');switched.querySelector=()=>brand;observer.cb()
 assert.equal(switched.children[0],button)
 cleanup()
 assert.equal(switched.children.length,0)
 assert.equal(observer.disconnected,true)
})
test('match location scrolls only the chat pane and uses the text range',()=>{
 let actual
 const pane={scrollTop:500,scrollHeight:3500,clientHeight:400,getBoundingClientRect:()=>({top:100}),scrollTo:x=>actual=x}
 const parent={isConnected:true,closest:s=>s==='[data-conversation-scroll]'?pane:null,scrollIntoView:()=>assert.fail('Scrolled whole window')}
 const range={startContainer:{parentElement:parent},getClientRects:()=>[{top:-350,height:20}]}
 assert.equal(jumpToRange(range),true)
 assert.deepEqual(actual,{top:0,behavior:'instant'})
 range.getClientRects=()=>[{top:800,height:20}]
 assert.equal(jumpToRange(range),true)
 assert.deepEqual(actual,{top:1010,behavior:'instant'})
})
