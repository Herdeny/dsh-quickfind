import {actionFocus,actionEvidence,greetingOnly} from './evidence.mjs'
import {parsePinyinQuery,pinyinSpans} from './pinyin.mjs'
import { normal, closeness, literalSpans } from './search.mjs'

const groups = [
 ['连接','连上','联通','接入','握手','连接不上','连不上','无法连接','connection','connect','handshake','unreachable','offline','离线'],
 ['失败','不行','报错','异常','错误','没成功','不工作','failed','failure','error','broken','not working'],
 ['修复','解决','恢复','处理办法','排查','搞定','绕开','fix','resolved','workaround','troubleshoot','debug'],
 ['原因','为什么','怎么回事','根因','归因','cause','root cause','why','because','由于'],
 ['注册','认证','登录','授权','凭据','身份验证','register','registration','authenticate','authentication','authorization','credential','login','sign in'],
 ['审批','批准','确认权限','许可','审批弹窗','approval','permission','approve','confirmation'],
 ['代理','代理服务器','科学上网','翻墙','vpn','proxy','clash','tun'],
 ['端口','监听地址','转发端口','port','listen','forward'],
 ['证书','握手','tls','ssl','certificate'],
 ['部署','上线','发布','交付','deploy','release','ship'],
 ['装不上','安装','装了','安装包','install','setup','package'],
 ['更新','升级','版本','换版本','upgrade','update','version'],
 ['卸载','删除插件','移除插件','uninstall','remove'],
 ['配置','设置','参数','选项','config','settings','configuration','options'],
 ['搜索','找回','检索','查找','定位','search','find','recall','retrieve','retrieval'],
 ['补全','联想','代码提示','suggestion','completion','autocomplete','intellisense'],
 ['提速','性能','卡顿','慢','延迟','速度','latency','performance','slow','lag','fast'],
 ['费用','成本','多少钱','价格','计费','收费','定价','price','pricing','cost','billing'],
 ['额度','限额','限流','用量','quota','limit','rate limit','usage'],
 ['重置','刷新额度','恢复额度','reset','renew','refresh'],
 ['缓存','cache','cached'],
 ['文本向量','词向量','向量','embedding','embeddings','vector'],
 ['相似','语义','意图','意思','换种说法','semantic','intention','meaning','paraphrase'],
 ['会话','聊天','对话','历史记录','session','conversation','chat','transcript'],
 ['总结','结论','最后','最终','结果','定下来','recommendation','decision','summary','conclusion','outcome'],
 ['选择','对比','比较','方案','选型','vs','compare','comparison','option','choose'],
 ['心得','实测','测试','验证','复现','test','tested','verify','verification','benchmark'],
 ['文件','附件','文档','资料','file','document','attachment'],
 ['作业','课程任务','assignment','homework'],
 ['考试','期末','final exam','exam'],
 ['报告','论文','文献','report','paper','literature'],
 ['展示','汇报','演示','答辩','presentation','demo','defense'],
 ['截止','什么时候','截至','最晚','deadline','due date','due'],
 ['岗位','求职','招聘','实习','投递','job','internship','hiring','application'],
 ['推送','上传','提交代码','发到远端','push','upload'],
 ['合并','并入','并到','merge','merged'],
 ['分支','主分支','branch','main'],
 ['仓库','代码库','repository','repo'],
 ['申请','学生认证','学生优惠','学生身份','student verification','student offer','student discount'],
 ['下载','导出','保存到本地','download','export','save locally'],
 ['同步','对齐','变更记录','sync','synchronize'],
]
const stop=new Set('and the what which where was were can could would how did does for from into when then that about with you your our this will have has had not are any but use used please'.split(' '))
const filler=/我想知道|能不能|能否|帮我|想找|找一下|有一次|之前|上次|那一次|那次|聊过|提到过|有没有|一下|哪里|那个|怎么弄|如何|怎么|的事情|请问/gu
// Han text can touch English identifiers without whitespace.
const wordsRx=/[a-z0-9][a-z0-9_.-]{1,39}/giu
const canon=s=>normal(s).replace(/\s+/gu,' ')
const wordList=s=>[...new Set([...s.matchAll(wordsRx)].map(m=>m[0]).filter(w=>!stop.has(w)))]
const rxEscape=s=>s.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&')
const compiled=groups.map(row=>new RegExp(row.map(x=>/^[a-z]/u.test(x)?'(?<![a-z0-9])'+rxEscape(x)+'(?![a-z0-9])':rxEscape(x)).sort((a,b)=>b.length-a.length).join('|'),'u'))
const greetingQuery=/(?:打(?:个|一声)?招呼|问候(?:语)?|寒暄|^说声你好$|^say (?:hello|hi)$|^greeting[s]?$)/u
const greetingText=/(?:^|[。！？!?，,\s])(?:你好呀?|您好呀?|哈[喽啰囉]|嗨|嘿|大家好|早上好[呀啊哇]?|上午好[呀啊哇]?|下午好[呀啊哇]?|晚上好[呀啊哇]?|晚安[呀啊哦]?|早安[呀啊哦]?|hey|hello|hi|good morning|good evening)(?=$|[。！？!?，,、\s~～])/iu
const generic=new Set([0,1,2,3,25])
const concepts=s=>compiled.flatMap((r,i)=>r.test(s)?[i]:[])
function hanBigrams(s) {
 const out=new Set()
 for(const m of s.matchAll(/[\p{Script=Han}]{2,}/gu))for(let i=0;i<m[0].length-1;i++)out.add(m[0].slice(i,i+2))
 return out
}
export function editOne(a,b) {
 if(Math.abs(a.length-b.length)>1)return false
 let i=0,j=0,changes=0
 while(i<a.length&&j<b.length){
  if(a[i]===b[j]){i++;j++;continue}
  if(++changes>1)return false
  if(a.length===b.length&&a[i]===b[j+1]&&a[i+1]===b[j]){i+=2;j+=2;continue}
  if(a.length>=b.length)i++
  if(b.length>=a.length)j++
 }
 return changes+a.length-i+b.length-j<=1
}
export function makeQuery(input) {
 const exact=canon(input).slice(0,240), clean=exact.replace(filler,' ')
 return {exact,focus:actionFocus(clean),greeting:greetingQuery.test(clean.trim()),words:wordList(clean).slice(0,12),grams:[...hanBigrams(clean)].slice(0,28),concepts:concepts(clean), outcome:/解决|搞定|最后|最终|结论|final|resolved|conclusion|what worked/u.test(exact)}
}
export function makeDoc(text,meta={}) {
 const normalized=canon(text)
 return {...meta,text,normalized,words:wordList(normalized).slice(0,220),concepts:concepts(normalized)}
}
function rank(q,d){
 if(!q.exact||!d.normalized)return null
 if(d.normalized.includes(q.exact))return {kind:'exact',score:d.title?Math.max(245,closeness(d.text,q.exact)):215,needle:q.exact}
 if(q.greeting&&!q.focus){
  const match=d.normalized.match(greetingText)
  if(match)return {kind:'intent',score:d.normalized.length<=24?190:160,needle:match[0].replace(/^[。！？!?，,\s]/u,'')}
  return null
 }
 if(q.focus){
  const evidence=actionEvidence(d.text,q.focus)
  return evidence?{kind:'intent',score:evidence.score+(d.title?0:7),needle:evidence.needle}:null
 }
 if(greetingOnly(d.text))return null
 const aliases=q.concepts.filter(c=>d.concepts.includes(c))
 const specific=aliases.filter(c=>!generic.has(c)).length
 const matched=q.words.filter(w=>d.words.includes(w))
 let nearest
 if(!matched.length&&q.words.length===1&&q.words[0].length>=4)nearest=d.words.find(w=>editOne(w,q.words[0]))
 else if(matched.length<q.words.length) {
  const unknown=q.words.find(w=>w.length>=4&&!d.words.includes(w))
  if(unknown)nearest=d.words.find(w=>editOne(w,unknown))
 }
 const grams=q.grams.filter(g=>d.normalized.includes(g))
 if(nearest&&q.words.length===1&&q.grams.length===0)return {kind:'fuzzy',score:d.title?153:145,needle:nearest}
 if(q.words.length>1&&matched.length===q.words.length&&(!q.grams.length||grams.length>=2))
  return {kind:'fuzzy',score:170+Math.min(15,matched.length*4),needle:[...matched].sort((a,b)=>b.length-a.length)[0]}
 if(q.grams.length>=3&&grams.length/q.grams.length>=.60)
  return {kind:'fuzzy',score:125+Math.min(33,grams.length*4),needle:grams[0]}
 const strong=(specific>=2)||(aliases.length>=2&&(specific>=1||matched.length||grams.length>=2))
  ||(specific===1&&(matched.length||nearest||grams.length>=2))
 if(strong){
  const matchedAlias=aliases.sort((a,b)=>Number(generic.has(a))-Number(generic.has(b))||(q.exact.search(compiled[a])-q.exact.search(compiled[b]))).map(c=>d.normalized.match(compiled[c])?.[0]).find(Boolean)
  const decision=q.outcome&&d.role==='assistant'&&/已解决|已恢复|最终|成功|结论|resolved|fixed|worked/u.test(d.normalized)
  return {kind:'intent',score:Math.min(177,65+specific*19+aliases.length*6+matched.length*12+Math.min(grams.length,5)*4+(decision?12:0)),needle:matched[0]||nearest||matchedAlias||grams[0]}
 }
 if(matched.length&&(q.words.length>1||grams.length>=1))
  return {kind:'fuzzy',score:95+matched.length*9+Math.min(grams.length,6)*3,needle:matched[0]}
 if(nearest&&((q.words.length>1&&d.words.length>1)||grams.length))
  return {kind:'fuzzy',score:92+Math.min(grams.length,5)*3,needle:nearest}
 return null
}
function snippet(text,needle) {
 const match=needle?literalSpans(text,needle)[0]:null
 const start=match?Math.max(0,match[0]-48):0,end=Math.min(text.length,start+194)
 return (start?'…':'')+text.slice(start,end).replace(/\s+/gu,' ')+(end<text.length?'…':'')
}
export function searchDocs(query,docs,limit=20,readPinyin){
 const q=makeQuery(query), top=new Map(), phonetic=readPinyin&&parsePinyinQuery(query)
 for(const d of docs) {
  let hit=rank(q,d)
  if(phonetic&&hit?.kind!=='exact'){
   const [match]=pinyinSpans(readPinyin(d),phonetic,{minInitials:d.title?2:3,max:1})
   if(match){
    const score=match[2]==='full'?(d.title?194:181):(d.title?131:113)
    if(!hit||score>hit.score)hit={kind:'pinyin',score,needle:d.text.slice(match[0],match[1])}
   }
  }
  if(!hit)continue
  const old=top.get(d.sessionId)
  const score=hit.score+(d.title?4:0)
  if(old&&(old.score>score||(old.score===score&&old.time>=(d.time||0))))continue
  top.set(d.sessionId,{sessionId:d.sessionId,seq:Number.isSafeInteger(d.seq)?d.seq:undefined,
   snippet:d.title?'':snippet(d.text,hit.needle),needle:hit.needle,kind:hit.kind,score,time:d.time||0})
 }
 return [...top.values()].sort((a,b)=>b.score-a.score||b.time-a.time||a.sessionId.localeCompare(b.sessionId)).slice(0,limit)
}
