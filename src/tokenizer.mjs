// BERT uncased WordPiece for the bundled BGE vocabulary. The vocabulary only
// contains lowercase Latin pieces, so input must be lowercased and stripped of
// combining accents first; otherwise "API" or "GitHub" collapse to [UNK].
export function normalizeForVocab(text){
 return String(text??'').replace(/[\p{Cc}\p{Cf}]/gu,' ').normalize('NFD').replace(/\p{Mn}/gu,'').toLowerCase()
}

export function encode(vocab,text,limit){
 const out=[vocab['[CLS]']]
 const items=normalizeForVocab(text).match(/\p{Script=Han}|[\p{L}\p{N}\p{M}]+|[^\s]/gu)??[]
 for(const word of items){
  if(out.length>=limit-1)break
  if(vocab[word]!==undefined){out.push(vocab[word]);continue}
  if(word.length>100){out.push(vocab['[UNK]']);continue}
  const pieces=[]
  for(let i=0;i<word.length;){
   let j=word.length
   for(;j>i;j--){if(vocab[(i?'##':'')+word.slice(i,j)]!==undefined)break}
   if(j===i){pieces.splice(0,pieces.length,vocab['[UNK]']);break}
   pieces.push(vocab[(i?'##':'')+word.slice(i,j)])
   i=j
  }
  out.push(...pieces.slice(0,limit-1-out.length))
 }
 out.push(vocab['[SEP]'])
 return out
}
