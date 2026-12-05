import test from 'node:test'
import assert from 'node:assert/strict'
import {actionFocus,actionEvidence} from '../src/evidence.mjs'
import {makeDoc,searchDocs} from '../src/rank.mjs'
import {combined} from '../src/search.mjs'
import {choosePassages,semanticHits} from '../src/semantic.mjs'

const right='先用 useradd 创建服务账户，再配置 SSH 登录。'
const greeting='你好！有什么可以帮你的吗？我是运行在 DSH 上的编程助手。'
const wrong='如何删除旧用户。完成后可以新建配置文件。'
const docs=[makeDoc(right,{sessionId:'ssh',seq:4}),makeDoc(greeting,{sessionId:'hi',seq:5}),makeDoc(wrong,{sessionId:'delete',seq:7})]

test('creating an account retrieves visible account-creation evidence, not a greeting',()=>{
 const result=searchDocs('创建账号',docs)
 assert.deepEqual(result.map(x=>x.sessionId),['ssh'])
 assert.equal(result[0].needle,'创建服务账户')
 assert.match(result[0].snippet,/创建服务账户/)
 assert.deepEqual(searchDocs('创建账号',docs.slice(1)),[])
})
test('equivalent account phrasing and operation pairs are recognized independently',()=>{
 assert.equal(actionEvidence('注册一个新账户',actionFocus('创建账号')).needle,'注册一个新账户')
 assert.equal(actionEvidence('Example: useradd sample-account',actionFocus('add an account')).needle,'useradd')
 assert.equal(actionEvidence('删除账号后可新建配置文件。',actionFocus('创建账号')),null)
 assert.equal(actionEvidence('已经重置口令。',actionFocus('找回密码')).needle,'重置口令')
})
test('noise is rejected even when the embedding model scores it perfectly',()=>{
 const v=Float32Array.of(1,0)
 const all=choosePassages(docs)
 const vectors=new Map(all.map(e=>[e.part,v]))
 const output=semanticHits(v,all,vectors,10,'创建账号')
 assert.deepEqual(output.map(x=>x.sessionId),['ssh'])
 assert.equal(output[0].needle,'创建服务账户')
 assert.deepEqual(semanticHits(v,all,vectors,10,'打招呼'),[])
})
test('stock-index fallback may not restore a rejected unrelated result',()=>{
 const byId={ssh:{id:'ssh',displayTitle:'远程 SSH 新建用户方法'},hi:{id:'hi',displayTitle:'你好问候'}}
 const hits=[{sessionId:'hi',snippet:greeting},{sessionId:'ssh',snippet:right}]
 assert.deepEqual(combined(byId,hits,'创建账号').map(x=>x.id),['ssh'])
})
