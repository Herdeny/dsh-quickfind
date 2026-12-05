import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'

const npm=process.env.npm_execpath
if(!npm)throw Error('Run with npm run smoke:pack')
const root=fileURLToPath(new URL('../',import.meta.url))
const target=mkdtempSync(join(tmpdir(),'Quickfind 测试 '))
const run=(args,cwd)=>execFileSync(process.execPath,[npm,...args],{cwd,encoding:'utf8',timeout:120_000,
 env:{...process.env,NPM_CONFIG_AUDIT:'false',NPM_CONFIG_FUND:'false'}})
try {
 const [packed]=JSON.parse(run(['pack','--offline','--json','--ignore-scripts','--pack-destination',target],root))
 writeFileSync(join(target,'package.json'),JSON.stringify({name:'quickfind-package-smoke',private:true}))
 run(['install','--offline','--ignore-scripts','--no-package-lock',join(target,packed.filename)],target)
 const body=`
import assert from 'node:assert/strict';
import {createIndex} from './node_modules/dsh-quickfind/index.js';
import {createEmbedder} from './node_modules/dsh-quickfind/src/semantic-worker-client.mjs';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('./node_modules/dsh-quickfind/client.js',import.meta.url),'utf8');
assert.match(js,/desktop:/);assert.match(js,/pinyin/);
const lexical=createIndex({
 listSessions:async()=>[{header:{id:'sample',cwd:'/synthetic'}}],
 readSession:async()=>({events:[{type:'user/message',seq:2,data:{source:{kind:'user'},content:[{type:'text',text:'你好，这是会议记录。'}]}}]})
});
try{
 let result=await lexical.lookup('huiyijilu');
 for(let i=0;result.building&&i<100;i++){await new Promise(r=>setTimeout(r,20));result=await lexical.lookup('huiyijilu')}
 assert.equal(result.items[0]?.needle,'会议记录');
}finally{lexical.dispose()}
const semantic=createEmbedder();
try{const [v]=await semantic.embed(['离线语义验证']);assert.equal(v.length,512);assert.ok(v.every(Number.isFinite));}
finally{semantic.dispose()}
console.log('Installed tarball works in a Unicode path:',process.platform);
`
 writeFileSync(join(target,'smoke.mjs'),body)
 console.log(execFileSync(process.execPath,[join(target,'smoke.mjs')],{cwd:target,encoding:'utf8',timeout:35_000}).trim())
}finally{rmSync(target,{force:true,recursive:true})}
