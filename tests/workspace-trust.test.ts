import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceCommands} from '../lib/workspace-commands';
import {buildNetwork} from '../lib/knowledge-network';
import {explainSearchMatch} from '../lib/search-match';
const title='兄弟，来根华子？',text='黄仁勋马斯克互动对话';
const record={id:'1',title,platform:'web' as const,original_url:'https://example.org',final_url:null,tags:['社交媒体'],summary:'',ai_summary:null,status:'indexed',source_hash:'abc',attributes:{node_title:{text,source_hash:'abc',original_title:title}}};
test('active generated titles match in suggestions and reasons but stale titles do not',()=>{
 const suggest=(source_hash:string)=>workspaceCommands(text,{bookmarks:[{...record,source_hash}],topics:[]});
 assert.equal(suggest('abc')[0].label,text);
 assert(!suggest('stale').some(c=>c.type==='bookmark'));
 assert.equal(explainSearchMatch({...record,displayTitle:text},text,text).field,'标题');
});
test('fragmented collections keep all nodes in a finite stable layout',()=>{
 const records=Array.from({length:2000},(_,i)=>({...record,id:String(i),tags:['主题'+i%80]}));
 const graph=buildNetwork(records,[]);
 assert.equal(graph.groups.length,80);
 assert.equal(graph.nodes.length,2000);
 assert(graph.nodes.every(n=>Number.isFinite(n.x)&&Number.isFinite(n.y)));
});

test('inline evidence numbers are stable across claims and omit fabricated quotes',async()=>{
 const {answerFromEvidence}=await import('../lib/ai');
 const before=globalThis.fetch;
 const quote='一段可以核查的原文证据',cite={chunk_id:'one',quote};
 const claims=[{text:'甲',citations:[cite,cite]},{text:'乙',citations:[cite]},{text:'丙',citations:[{...cite,quote:'不存在于资料中的一段内容'}]}];
 try{
  globalThis.fetch=async()=>Response.json({choices:[{message:{content:JSON.stringify({claims})}}]});
  const result=await answerFromEvidence('测试',[{...cite,bookmark_id:'1',title:'原文',content:quote,url:'https://example.org',score:1}],{provider:'deepseek',model:'test',key:'test'},true);
  assert.equal(result.answer,'甲〔1〕\n\n乙〔1〕');
  assert.equal(result.citations.length,1);
 }finally{globalThis.fetch=before;}
});
