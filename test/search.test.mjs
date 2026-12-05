import test from 'node:test'
import assert from 'node:assert/strict'
import {combined,closeness,literalSpans} from '../src/search.mjs'
test('Chinese and Latin title search, normalizes width',()=>{
 assert.equal(closeness('解决 Codex VSCode 补全','ｃｏｄｅｘ'),240)
 assert.ok(closeness('修复代理端口注册问题','端口注册')>0)
})
test('tolerates one Latin typo or transposition, not unrelated words',()=>{
 assert.ok(closeness('Tailscale 排查','tailsacle')>0)
 assert.ok(closeness('Tailscale','tailscle')>0)
 assert.equal(closeness('Tailscale','template'),0)
})
test('merges local title and host message hits and never accepts absent session',()=>{
 const byId={a:{id:'a',displayTitle:'Codex'},b:{id:'b',displayTitle:'追踪'},c:{id:'c',displayTitle:'课程'}}
 assert.deepEqual(combined(byId,[{sessionId:'b',snippet:'Codex 配置'},{sessionId:'gone',snippet:'x'}],'codex').map(x=>x.id),['a','b'])
})
test('find offsets are anchored in the source and support Chinese, whitespace and literal symbols',()=>{
 assert.deepEqual(literalSpans('前缀搜索输出。搜索输出','搜索输出'),[[2,6],[7,11]])
 assert.deepEqual(literalSpans('a.b x\n Y','x y'),[[4,8]])
 assert.deepEqual(literalSpans('a.b acb','a.b'),[[0,3]])
})
test('empty search returns recent sessions and enforces limit',()=>{
 assert.deepEqual(combined({a:{id:'a',updatedAt:1},b:{id:'b',updatedAt:2}},[],'',1).map(x=>x.id),['b'])
})

test('empty and internal sessions do not appear in the global list',()=>{
 const byId={a:{id:'a',blank:true},b:{id:'b',origin:'subagent'},c:{id:'c',displayTitle:'Project',cwd:'/a/demo'}}
 assert.deepEqual(combined(byId,[],'').map(x=>[x.id,x.workspace]),[['c','demo']])
})
