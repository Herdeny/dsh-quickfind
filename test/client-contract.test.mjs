import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../client.js',import.meta.url),'utf8')
function plugin(chatVisible,lang='zh-CN',session){
 const handlers=new Map(), entries=new Map(), listeners=new Map()
 const state=[]
 let focusCount=0, stateAt=0
 const activeElement={isConnected:true,focus(){focusCount++}}
 let exported
 const document={activeElement,documentElement:{lang},head:{append(){}},
  createElement:()=>({remove(){}}),addEventListener:(k,f)=>listeners.set(k,f),removeEventListener:k=>listeners.delete(k),querySelectorAll:()=>chatVisible?[{closest:()=>null,getClientRects:()=>[{}]}]:[]}
 const React={createElement:(type,props,...children)=>({type,props,children}),useSyncExternalStore:(_sub,snapshot)=>snapshot(),
  useState:value=>{const at=stateAt++;if(!(at in state))state[at]=value;return [state[at],value=>{state[at]=value}]},useRef:value=>({current:value}),useLayoutEffect:()=>{},
  useEffect:fn=>{if(fn.toString().includes("pointerdown"))fn()}}
 const ctx={effect:(f)=>f(),slots:{inject:(_slot,f)=>f(),register:(m,comp)=>entries.set(m.id,comp)},
  shortcuts:{register:(v)=>{handlers.set(v.id,v);return()=>handlers.delete(v.id)}},
  sessions:{list:{getSnapshot:()=>({byId:{x:{id:'x',retainedBy:{mainView:1}}}})},binding:()=>({session})},uiWorkspace:{}}
 vm.runInNewContext(src,{window:{__ModuleLoader__:{load:({factory})=>{exported=factory(()=>React)}}},document})
 exported.apply(ctx)
 const overlay=()=>entries.get('dsh-quickfind.overlay')()
 return {handlers,entries,listeners,focusCount:()=>focusCount,overlay,render:()=>{stateAt=0;const node=overlay();return node?.type(node.props)}}
}
test('registers desktop shortcuts and browser-safe defaults without taking over browser Find',()=>{
 const {handlers,entries}=plugin(true)
 const f=handlers.get('dsh-quickfind.find')
 assert.equal(f.defaults['desktop:macos'].code,'KeyF')
 assert.equal(f.defaults['desktop:macos'].modifiers.join(' '),'primary')
 assert.equal(f.defaults['desktop:windows'].modifiers.join(' '),'primary')
 assert.equal(f.defaults['desktop:linux'].modifiers.join(' '),'primary')
 assert.equal(f.defaults['web:macos'].modifiers.join(' '),'primary alt')
 assert.equal(f.defaults['web:windows'].modifiers.join(' '),'primary alt')
 assert.equal(f.defaults['web:linux'],undefined)
 const global=handlers.get('dsh-quickfind.global')
 assert.equal(global.defaults['desktop:windows'].modifiers.join(' '),'primary alt shift')
 assert.equal(global.defaults['desktop:linux'].modifiers.join(' '),'primary alt shift')
 assert.equal(global.defaults['web:windows'].modifiers.join(' '),'primary alt shift')
 assert.equal(global.defaults['web:linux'],undefined)
 assert.equal(entries.has('dsh-quickfind.find'),true)
 assert.equal(typeof handlers.get('dsh-quickfind.global').resolve,'function')
})
test('Cmd+F passes without a conversation and opens current scope when available',()=>{
 assert.equal(plugin(false).handlers.get('dsh-quickfind.find').resolve().status,'pass')
 const p=plugin(true)
 const result=p.handlers.get('dsh-quickfind.find').resolve()
 assert.equal(result.status,'handled')
 result.run()
 assert.equal(p.overlay().props.state.mode,'find')
 assert.equal(p.overlay().props.state.id,'x')
})
test('clicking sidebar search and top-right search opens different modes',()=>{
 const p=plugin(true)
 p.handlers.get('dsh-quickfind.global').resolve().run()
 assert.equal(p.overlay().props.state.mode,'global')
 p.entries.get('dsh-quickfind.find')().props.onClick()
 assert.equal(p.overlay().props.state.mode,'find')
})

test('clicking inside find stays open; outside closes without stealing focus',()=>{
 const p=plugin(true)
 p.entries.get('dsh-quickfind.find')().props.onClick()
 const overlay=p.overlay(), element=overlay.type(overlay.props), panel={}
 element.props.ref.current=panel
 const fire=p.listeners.get('pointerdown')
 fire({target:{},composedPath:()=>[{},panel]})
 assert.equal(p.overlay().props.state.mode,'find')
 fire({target:{},composedPath:()=>[{}]})
 assert.equal(p.overlay(),null)
 assert.equal(p.focusCount(),0)
})
test('global dismisses only on its backdrop and restores earlier focus',()=>{
 const p=plugin(true)
 p.handlers.get('dsh-quickfind.global').resolve().run()
 const overlay=p.overlay(), element=overlay.type(overlay.props), shade={}
 element.props.onPointerDown({target:{},currentTarget:shade})
 assert.equal(p.overlay().props.state.mode,'global')
 element.props.onPointerDown({target:shade,currentTarget:shade})
 assert.equal(p.overlay(),null)
 assert.equal(p.focusCount(),1)
})
test('labels are Chinese only for Chinese locales and English otherwise',()=>{
 const label=lang=>plugin(true,lang).handlers.get('dsh-quickfind.global').label()
 assert.equal(label('zh-CN'),'全局搜索')
 assert.equal(label('zh-Hant-TW'),'全局搜索')
 assert.equal(label('en-US'),'Search conversations')
 assert.equal(label('ja'),'Search conversations')
 assert.equal(label('de'),'Search conversations')
})

test('older history loads one page and announces snapshot failures, then clears on retry',async()=>{
 let pages=0, jumps=0, status='error'
 const session={loadOlder:async()=>{pages++},loadThrough:async()=>{jumps++},getSnapshot:()=>({historyLoadStatus:status})}
 const p=plugin(true,'zh-CN',session)
 p.entries.get('dsh-quickfind.find')().props.onClick()
 const more=()=>p.render().children.find(node=>node?.props?.['aria-label']==='加载更早消息')
 const alert=()=>p.render().children.find(node=>node?.props?.role==='alert').children.join('')
 await more().props.onClick()
 assert.equal(pages,1)
 assert.equal(jumps,0)
 assert.equal(alert(),'加载更早消息失败')
 status='idle'
 await more().props.onClick()
 assert.equal(pages,2)
 assert.equal(alert(),'')
})

test('older history retains the legacy fallback and reports rejected loads',async()=>{
 let target
 const session={loadThrough:async seq=>{target=seq;throw Error('Unavailable')}}
 const p=plugin(true,'en-US',session)
 p.entries.get('dsh-quickfind.find')().props.onClick()
 await p.render().children.find(node=>node?.props?.['aria-label']==='Load older messages').props.onClick()
 assert.equal(target,0)
 assert.equal(p.render().children.find(node=>node?.props?.role==='alert').children.join(''),'Could not load older messages')
})
