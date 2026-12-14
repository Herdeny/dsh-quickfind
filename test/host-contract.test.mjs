import test from 'node:test'
import assert from 'node:assert/strict'
import {apply,inject} from '../index.js'

test('declares each host service used when mounting the search route',()=>{
 const disposers=[]
 let route
 const services={
  connection:{fetch:{register(value){route=value;return ()=>{route=undefined}}}},
  sessionQuery:{},
  sessions:{get(){return undefined}},
 }
 const context=new Proxy({
  on(){},
  effect(run){disposers.push(run())},
 },{get(target,key){
  if(Object.hasOwn(target,key))return target[key]
  assert.ok(inject.includes(key),'undeclared Cordis service: '+String(key))
  assert.ok(Object.hasOwn(services,key),'unexpected Cordis service: '+String(key))
  return services[key]
 }})
 try{
  apply(context)
  assert.equal(route?.path,'/api/dsh.quickfind')
  assert.deepEqual(route.methods,['POST'])
 }finally{for(const dispose of disposers.reverse())dispose?.()}
})
