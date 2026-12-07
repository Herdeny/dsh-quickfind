import {actionFocus,actionEvidence,greetingOnly} from './evidence.mjs'
export const normal = s => String(s ?? '').normalize('NFKC').toLowerCase().trim()
export function closeness(title, query) {
  const a = normal(title), b = normal(query)
  if (!b) return 0
  if (a === b) return 400
  if (a.startsWith(b)) return 300
  if (a.includes(b)) return 240
  const terms = b.split(/\s+/u)
  if (terms.length > 1 && terms.every(t => a.includes(t))) return 210
  if (/^[a-z0-9_.-]{4,32}$/u.test(b))
    for (const part of a.split(/[^a-z0-9_.-]+/u))
      if (part.length && editOne(part, b)) return 140
  return 0
}
// True when a and b differ by at most one insertion, deletion, substitution or adjacent swap.
export function editOne(a,b) {
  if (Math.abs(a.length-b.length)>1) return false
  let i=0, j=0, edits=0
  while(i<a.length && j<b.length) {
    if(a[i]===b[j]) { i++;j++;continue }
    if(++edits>1) return false
    if(a.length===b.length && a[i]===b[j+1] && a[i+1]===b[j]) {i+=2;j+=2;continue}
    if(a.length>=b.length)i++
    if(b.length>=a.length)j++
  }
  return edits+(a.length-i)+(b.length-j)<=1
}
export const rxEscape = s => s.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&')
export function combined(items, hits, query, limit = 20) {
  const list = new Map(Object.values(items).filter(v=>!v.blank&&v.origin!=='subagent').map(v=>[v.id,v]))
  const body = new Map()
  const focus=actionFocus(query)
  for(const [i,hit] of hits.entries()){
    if(!list.has(hit.sessionId))continue
    if(!hit.kind&&focus){
      const title=list.get(hit.sessionId).displayTitle??''
      const witness=actionEvidence(hit.snippet??'',focus)??actionEvidence(title,focus)
      if(!witness)continue
    }
    if(!hit.kind&&query&&!/(打招呼|问候|寒暄|greeting|hello|你好)/iu.test(query)&&greetingOnly(hit.snippet??''))continue
    const x={...hit,rank:Number.isFinite(hit.score)?hit.score:Math.max(182,215-i*2)}
    const old=body.get(hit.sessionId)
    if(!old||x.rank>old.rank||(x.rank===old.rank&&x.snippet&&!old.snippet))body.set(hit.sessionId,x)
  }
  return [...list.values()].flatMap(v=>{
    const title = v.displayTitle || v.id, hit = body.get(v.id), titleRank = closeness(title,query)
    if(query && !hit && !titleRank) return []
    return [{id:v.id,title,workspace:typeof v.cwd==='string'?v.cwd.split(/[\\\\/]+/u).filter(Boolean).at(-1):undefined,snippet:hit?.snippet ?? '', kind:hit?.kind, needle:hit?.needle, seq:hit?.seq, score:Math.max(titleRank,hit?.rank??0)+(titleRank&&hit?10:0),updatedAt:v.updatedAt??0}]
  }).sort((a,b)=>b.score-a.score||b.updatedAt-a.updatedAt||a.id.localeCompare(b.id)).slice(0,limit)
}
export function literalSpans(text, query) {
  const n = query.trim()
  if(!n) return []
  try { return [...text.matchAll(new RegExp(rxEscape(n).replace(/\s+/gu,'\\s+'),'giu'))].map(m=>[m.index,m.index+m[0].length]) }
  catch {return []}
}
