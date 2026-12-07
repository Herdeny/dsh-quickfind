import test from 'node:test'
import assert from 'node:assert/strict'
import {bundleModule} from '../scripts/build.mjs'

test('bundled modules keep private names scoped and resolve explicit imports',()=>{
 const exported=new Map()
 const a=bundleModule('src/a.mjs','const helper=1\nexport function shared(){return helper}\n',exported)
 const b=bundleModule('src/b.mjs','import {\n shared as fromA\n} from \'./a.mjs\'\nconst helper=2\nexport const value=fromA()+helper\n',exported)
 const run=new Function(a+b+'return __m_b_mjs.value')
 assert.equal(run(),3)
})

test('unknown imports and missing exports fail the build',()=>{
 const exported=new Map()
 bundleModule('src/a.mjs','export const x=1\n',exported)
 assert.throws(()=>bundleModule('src/b.mjs',"import {y} from './a.mjs'\n",exported),/does not export y/)
 assert.throws(()=>bundleModule('src/c.mjs',"import {x} from './missing.mjs'\n",exported),/must be bundled/)
 assert.throws(()=>bundleModule('src/d.mjs',"import * as all from './a.mjs'\n",exported),/unsupported import/)
})
