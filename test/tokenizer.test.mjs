import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {encode,normalizeForVocab} from '../src/tokenizer.mjs'

const vocab=JSON.parse(readFileSync(new URL('../vendor/bge/tokenizer.json',import.meta.url),'utf8')).model.vocab
const UNK=vocab['[UNK]']

test('uppercase and accented Latin words reach the lowercase BGE vocabulary instead of [UNK]',()=>{
 for(const word of ['API','GitHub','Docker','Meeting','Café']){
  const ids=encode(vocab,word,32)
  assert.equal(ids[0],vocab['[CLS]']);assert.equal(ids.at(-1),vocab['[SEP]'])
  assert.ok(!ids.includes(UNK),word+' became [UNK]')
 }
 assert.deepEqual(encode(vocab,'GitHub API',32),encode(vocab,'github api',32))
 assert.equal(normalizeForVocab('Café\u200b'),'cafe ')
})

test('Chinese text and token limits are unchanged',()=>{
 const ids=encode(vocab,'会议记录',32)
 assert.equal(ids.length,6)
 assert.ok(!ids.includes(UNK))
 assert.equal(encode(vocab,'一二三四五六七八九十',5).length,5)
})
