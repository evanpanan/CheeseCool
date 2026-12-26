import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {connectionDiscoveries} from '../lib/connection-discoveries';

const sources=['a','b','c','d'].map((id,i)=>({
 id,source_hash:id.repeat(64),title:'手动标题'+id,title_edited_at:'2026-01-01',created_at:'2026-01-0'+(i+1),
 tags:[],original_url:'https://example.com/'+id
}));
function pair(a:number,b:number,kind='related'){
 const x=sources[a],y=sources[b];
 return {id:x.id+y.id,source_id:x.id,target_id:y.id,source_hash:x.source_hash,target_hash:y.source_hash,kind,
  reason:'两份原文的时间范围不同',evidence:[x,y].map(s=>({source_id:s.id,source_hash:s.source_hash,quote:'这里有一段可以核查的原文 '+s.id}))};
}
test('rejects stale, missing, one-sided, duplicate and unrelated material',()=>{
 const row=pair(0,1);
 for(const bad of [{...row,kind:'none'},{...row,target_hash:'old'},{...row,evidence:[]},
  {...row,evidence:[row.evidence[0],row.evidence[0]]},{...row,evidence:[row.evidence[0],{...row.evidence[1],source_hash:'old'}]}]){
  assert.deepEqual(connectionDiscoveries([bad],sources),[]);
 }
 assert.deepEqual(connectionDiscoveries([row],sources.slice(1)),[]);
 assert.deepEqual(connectionDiscoveries([row],sources.map(s=>({...s,source_hash:row.source_hash}))),[]);
 assert.equal(connectionDiscoveries([row,row],sources).length,1);
});
test('new save ranks first, then contradictions and complements, preserving edited titles and versions',()=>{
 const rows=[pair(0,3),pair(0,1,'complement'),pair(1,2,'contradict')];
 const findings=connectionDiscoveries(rows,sources,'d');
 assert.deepEqual(findings.map(x=>x.id),['ad','bc','ab']);
 assert.deepEqual(findings[0].items.map(i=>i.title),['手动标题d','手动标题a']);
 assert.equal(findings[0].items[0].hash,sources[3].source_hash);
});

test('private tray shows evidence, limits research to two sources, dismisses per owner and locates originals',async()=>{
 const bundle=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {ConnectionDiscoveries} from './app/connection-discoveries';
 createRoot(document.querySelector('#app')).render(<ConnectionDiscoveries owner="owner" clues={window.clues} hidden={false} locate={id=>window.located=id}/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'scope',setup(b){
  b.onResolve({filter:/^\.\/workspace-question$/},()=>({path:'question',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export function WorkspaceQuestion(props){window.research=props;return null}'}));
 }}]});
 const dom=new JSDOM('<div id="app"></div>',{url:'https://example.org',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window as any;
 const original=w.setTimeout.bind(w);
 w.setTimeout=(fn:()=>void,ms:number)=>original(fn,ms===3000?1:ms);
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 const findings=connectionDiscoveries([pair(0,1,'complement'),pair(1,2)],sources);
 w.fetch=async()=>({ok:true,json:async()=>({findings})});
 const wait=()=>new Promise(resolve=>setTimeout(resolve,50));
 const click=async(text:string)=>{
  const btn=[...w.document.querySelectorAll('button')].find(x=>x.textContent.includes(text));
  assert.ok(btn,text);btn.click();await wait();
 };
 try{
  w.clues=[{id:'trail',kind:'related',signal:{type:'trail',term:'XMAX'},reason:'',
   items:['Crosscheck Research','Short TOP Financial','XMAX'].map(title=>({id:title,title,quote:title,hash:''}))}];
  w.eval(bundle.outputFiles[0].text);
  for(let i=0;i<30&&w.document.querySelector('.finding-entry b')?.textContent!=='3';i++)await wait();
  await click('洞察');
  assert.equal(w.document.querySelectorAll('blockquote').length,2);
  assert.equal(w.document.querySelector('article a').pathname,'/document/b');
  await click('生成星群洞察');
  assert.deepEqual([...w.research.scope.ids],['b','a','c']);
  assert.equal(w.research.startInsight,true);
  w.research.onClose();await wait();
  await click('探索新想法');
  assert.deepEqual([...w.research.scope.ids],['b','a']);
  assert.match(w.research.draft,/小实验/);
  w.research.onClose();await wait();
  await click('不再提示');
  assert.equal(w.localStorage.getItem('cheesecool:seen-connections:owner'),'["ab"]');
  await click('手动标题c');assert.equal(w.located,'c');
  await click('洞察');
  await click('下一条');
  assert.match(w.document.querySelector('dialog p').textContent,/Crosscheck Research.*Short TOP Financial.*提到了 XMAX/);
  assert.equal(w.document.querySelectorAll('article a').length,0);
  assert.equal(w.document.querySelectorAll('blockquote').length,3);
  await click('查看关联');
  assert.equal(w.located,'Short TOP Financial');
 }finally{w.close();}
});

test('cross-reading ignores foreign versions, indirect leads and unverified signals',async()=>{
 const {insightContext}=await import('../lib/connection-discoveries');
 const [ab,bc,cd]=connectionDiscoveries([pair(0,1),pair(1,2),pair(2,3)],sources);
 const stale={...bc,items:bc.items.map(i=>({...i,hash:'outdated'}))};
 const signal={...bc,signal:{type:'handle' as const,term:'username'}};
 assert.equal(insightContext(ab,[stale,signal,cd]).connections.length,0);
 const context=insightContext(ab,[bc,bc,cd]);
 assert.deepEqual(context.items.map(i=>i.id),['b','a','c']);
 assert.equal(context.connections.length,1);
});
