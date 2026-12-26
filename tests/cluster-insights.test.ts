import test from 'node:test';
import assert from 'node:assert/strict';
import {insightEvidence} from '../lib/cluster-insights';
import {answerFromEvidence} from '../lib/ai';

const chunk=(id:string,key=id)=>({bookmark_id:id,chunk_id:key,source_hash:id.repeat(64),score:1,title:id,url:'',content:'一段足够长的研究原文 '+key});
const intro=(id:string)=>({id,...chunk(id),bookmarks:{title:id,original_url:'',source_hash:id.repeat(64)}});
test('insight selection fills keyword misses, prioritizes distinct sources, excludes stale and foreign rows',()=>{
 const stale=intro('c');stale.bookmarks.source_hash='old';
 const result=insightEvidence(['a','b','c'],[chunk('a'),chunk('a','extra'),chunk('foreign')],[intro('a'),intro('b'),stale,intro('private')]);
 assert.deepEqual(result.map(c=>c.chunk_id),['a','b','extra']);
 assert.equal(insightEvidence(['a','b'],[],[intro('a'),intro('b')]).length,2);
 const ids=Array.from({length:100},(_,i)=>String(i));
 assert.equal(insightEvidence(ids,[],ids.map(intro)).length,12);
});
test('insights reject single-document claims and invented quotes while preserving normal single-source answers',async()=>{
 const original=global.fetch;
 const chunks=[chunk('a'),chunk('a','second'),chunk('b')];
 const citations=chunks.map(c=>({chunk_id:c.chunk_id,quote:c.content}));
 const claims=[{text:'单一来源',citations:citations.slice(0,2)},{text:'虚构',citations:[citations[0],{...citations[2],quote:'这是一段编造的引文'}]},{text:'交叉核对',citations:[citations[0],citations[2]]}];
 global.fetch=async()=>Response.json({choices:[{message:{content:JSON.stringify({claims})}}]});
 try{
  const run=(insight:boolean)=>answerFromEvidence('研究',chunks,{provider:'openai',key:'mock',model:'test'},true,undefined,undefined,insight);
  const result=await run(true);
  assert.equal(result.answer,'交叉核对〔1〕〔2〕');
  assert.match((await run(false)).answer,/单一来源/);
  claims.pop();assert.equal((await run(true)).citations.length,0);
 }finally{global.fetch=original;}
});
