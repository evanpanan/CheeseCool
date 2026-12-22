import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {spokenIntent,memoryMatches,citationIds} from '../lib/voice-context';

test('spoken commands are anchored and multilingual',()=>{
 assert.deepEqual(spokenIntent('请帮我记住，偏爱浅色'),{kind:'memory',text:'偏爱浅色'});
 assert.equal(spokenIntent('你还记住了什么？').kind,'ask');
 assert.equal(spokenIntent('Take a note, draft').text,'draft');
 assert.equal(spokenIntent('メモして アイデア').kind,'note');
});
test('bounded recall and no personal identifiers in graph',()=>{
 const rows=Array.from({length:10},(_,i)=>({id:String(i),content:i===8?'UI 研究':'building',kind:'thought' as const,updated_at:''}));
 assert.deepEqual(memoryMatches('ui',rows),[rows[8]]);
 assert.equal(memoryMatches('记忆',rows).length,6);
 assert.deepEqual(citationIds(['memory:secret','book','book'].map(bookmark_id=>({bookmark_id,title:'',quote:'',chunk_id:''}))),['book']);
});
const bundle=build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{VoicePanel}from'./app/voice-panel';
const root=createRoot(document.getElementById('root'));root.render(<VoicePanel onLocate={()=>{}} onClose={()=>root.unmount()}/>);`,resolveDir:process.cwd(),loader:'tsx'},platform:'browser',jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}});
const wait=()=>new Promise(resolve=>setTimeout(resolve,35));
async function fixture(){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.org',runScripts:'outside-only'});
 const w=dom.window as any;
 const calls:any[]=[],mics:any[]=[],focus:string[][]=[];
 w.addEventListener('cheesecool:voice-focus',(e:any)=>focus.push(e.detail));
 w.SpeechRecognition=class{start(){mics.push(this);}abort(){}};
 w.SpeechSynthesisUtterance=class{};
 w.speechSynthesis={speak:(a:any)=>w.audio=a,cancel:()=>w.cancelled=true};
 w.fetch=async(url:string,opts:any)=>{
  calls.push([url,JSON.parse(opts.body||'{}')]);
  return {ok:true,json:async()=>({answer:'参考〔1〕',citations:[{bookmark_id:'b',title:'文章',quote:'引用'}],items:[]})};
 };
 w.eval((await bundle).outputFiles[0].text);await wait();
 const click=async(text:string)=>{
  const b=Array.from(w.document.querySelectorAll('button')).find((x:any)=>x.textContent===text) as HTMLButtonElement;
  assert.ok(b,text+' '+w.document.body.textContent);b.click();await wait();
 };
 const say=async(transcript:string)=>{
  const mic=mics.at(-1);mic.onresult({results:[{0:{transcript},isFinal:true}]});mic.onend();await wait();
 };
 return {w,click,say,calls,mics,focus};
}
test('notes and memory require explicit confirmation',async()=>{
 const {w,click,say,calls}=await fixture();
 try{
  await click('开始说话');await say('记一下，明天整理星群');
  assert.equal(calls.length,0);await click('确认保存');
  assert.equal(calls[0][0],'/api/workspace');assert.equal(calls[0][1].content,'明天整理星群');
  await click('开始说话');await say('记住，我偏爱浅色');assert.equal(calls.length,1);
  await click('偏好');await click('确认保存');
  assert.equal(calls[1][0],'/api/voice/memories');assert.equal(calls[1][1].kind,'preference');
 }finally{w.close();}
});
test('playback resumes listening, interrupt and close suppress late callbacks',async()=>{
 const {w,click,say,calls,mics,focus}=await fixture();
 try{
  await click('开始说话');await say('什么是星群');
  assert.equal(calls[0][1].useMemory,false);assert.deepEqual([...focus.at(-1)!],['b']);
  w.audio.onend();await wait();await say('还有呢');assert.equal(calls[1][1].history.length,1);
  await click('打断并说话');assert.ok(w.cancelled);w.audio.onend();assert.equal(mics.length,3);
  await click('×');await say('旧回调');assert.equal(calls.length,2);assert.equal(focus.at(-1)?.length,0);
 }finally{w.close();}
});
