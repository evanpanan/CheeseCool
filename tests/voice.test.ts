import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {JSDOM} from 'jsdom';
import {spokenIntent,memoryMatches,citationIds,conversationTopic} from '../lib/voice-context';

test('spoken commands are anchored and multilingual',()=>{
 assert.deepEqual(spokenIntent('请帮我记住，偏爱浅色'),{kind:'memory',text:'偏爱浅色'});
 assert.equal(spokenIntent('记住了什么？').kind,'ask');
 assert.equal(spokenIntent('Take a note, draft').text,'draft');
 assert.equal(spokenIntent('メモして アイデア').kind,'note');
});
test('bounded recall and no personal identifiers in graph',()=>{
 const rows=Array.from({length:10},(_,i)=>({id:String(i),content:i===8?'UI 研究':'building',kind:'thought' as const,updated_at:''}));
 assert.deepEqual(memoryMatches('ui',rows),[rows[8]]);
 assert.equal(memoryMatches('记忆',rows).length,6);
 assert.deepEqual(citationIds(['memory:secret','book','book'].map(bookmark_id=>({bookmark_id,title:'',quote:'',chunk_id:''}))),['book']);
});
const bundle=build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';import{VoicePanel}from'./app/voice-panel';
const root=createRoot(document.getElementById('root'));const mount=()=>root.render(<VoicePanel owner={window.__owner} onLocate={()=>{}} onClose={()=>root.unmount()}/>);
if(window.__direct)document.querySelector('#start').onclick=()=>flushSync(mount);else mount();`,resolveDir:process.cwd(),loader:'tsx'},platform:'browser',jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}});
const wait=()=>new Promise(resolve=>setTimeout(resolve,35));
async function fixture(owner?:string,apple=false){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.org',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window as any;
 if(apple)Object.defineProperty(w.navigator,'vendor',{value:'Apple Computer, Inc.'});
 w.__owner=owner;w.HTMLCanvasElement.prototype.getContext=()=>null;
 const calls:any[]=[],mics:any[]=[],focus:string[][]=[];
 w.addEventListener('cheesecool:voice-focus',(e:any)=>focus.push(e.detail));
 w.SpeechRecognition=class{start(){mics.push(this);}abort(){}};
 w.SpeechSynthesisUtterance=class{constructor(public text:string){}};
 w.speechSynthesis={speak:(a:any)=>w.audio=a,cancel:()=>w.cancelled=true};
 w.fetch=async(url:string,opts:any)=>{
  calls.push([url,JSON.parse(opts.body||'{}')]);
  return {ok:true,json:async()=>({answer:'参考〔1〕',citations:[{bookmark_id:'b',title:'文章',quote:'引用'}],items:[]})};
 };
 w.eval((await bundle).outputFiles[0].text);
 for(let i=0;i<30&&(!w.document.querySelector("dialog")||(owner&&!mics.length));i++)await wait();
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
test('recall matches the requested topic, generic category or nothing',()=>{
 const rows=[
  {id:'a',kind:'preference' as const,content:'喜欢浅色界面',updated_at:'2026-12-01'},
  {id:'b',kind:'decision' as const,content:'我的旅行计划',updated_at:'2026-12-02'},
  {id:'c',kind:'thought' as const,content:'Building software',updated_at:'2026-12-03'}
 ];
 assert.deepEqual(memoryMatches('还记得我对界面的偏好吗？',rows),[rows[0]]);
 assert.deepEqual(memoryMatches('还记得我对饮食的偏好吗？',rows),[]);
 assert.deepEqual(memoryMatches('我的决定有哪些？',rows),[rows[1]]);
 assert.deepEqual(memoryMatches('What are my preferences?',rows),[rows[0]]);
 assert.deepEqual(memoryMatches('Do you remember my UI preferences?',rows),[]);
 assert.deepEqual(memoryMatches('私の好み',rows),[rows[0]]);
});
test('short followups keep the topic until a new question takes over',()=>{
 const turns=['旅行计划','为什么？','还有呢'].map(question=>({question}));
 assert.equal(conversationTopic('继续',turns),'旅行计划');
 assert.equal(conversationTopic('界面设计',turns),'界面设计');
 assert.equal(conversationTopic('为什么',[]),'为什么');
});
test('opt-in interrupt consumes only the control phrase and resumes once',async()=>{
 const {w,click,say,calls,mics}=await fixture();
 try{
  await click('语音打断');await click('开始说话');await say('关于旅行');
  w.audio.onstart();assert.equal(mics.length,2);
  const monitor=mics[1];
  const hear=(transcript:string)=>monitor.onresult({results:[{0:{transcript},isFinal:false}]});
  hear('记住，旅行');assert.equal(mics.length,2);
  hear('等一下！');await wait();assert.ok(w.cancelled);assert.equal(mics.length,3);
  hear('等一下');w.audio.onend();assert.equal(mics.length,3);assert.equal(calls.length,1);
  await say('为什么');assert.equal(calls[1][1].history[0].question,'关于旅行');
  await click('停止');await click('新对话');await click('开始说话');await say('新问题');
  assert.equal(calls[2][1].history.length,0);
 }finally{w.close();}
});

test('voice stop ends listening without sending a question or enabling the playback mic by default',async()=>{
 const {w,click,say,calls,mics}=await fixture();
 try{
  await click('开始说话');await say('旅行计划');
  w.audio.onstart();assert.equal(mics.length,1);
  w.audio.onend();await wait();await say('结束对话。');
  assert.equal(calls.length,1);assert.equal(mics.length,2);
  await click('开始说话');assert.equal(mics.length,3);
 }finally{w.close();}
});

test('interim speech previews locally and a final result submits before recognition ends exactly once',async()=>{
 const {w,click,calls,mics}=await fixture();
 try{
  const previews:string[]=[];
  w.addEventListener('cheesecool:question-preview',(event:any)=>previews.push(event.detail.question));
  await click('开始说话');
  const mic=mics[0];
  mic.onresult({results:[{0:{transcript:'马斯克'},isFinal:false}]});
  await new Promise(resolve=>setTimeout(resolve,200));
  assert.deepEqual(previews,['马斯克']);assert.equal(calls.length,0);
  mic.onresult({results:[{0:{transcript:'马斯克的第一性原理'},isFinal:true}]});
  assert.equal(calls.length,1);
  mic.onend();mic.onerror();
  await wait();assert.equal(calls.length,1);
  assert.equal(calls[0][1].question,'马斯克的第一性原理');
 }finally{w.close();}
});

test('unchanged interim speech settles once and manual stop cancels pending auto-submit',async()=>{
 const {w,click,calls,mics}=await fixture();
 try{
  const original=w.setTimeout.bind(w);
  w.setTimeout=(fn:()=>void,delay:number)=>original(fn,delay===1800?180:delay);
  await click('开始说话');
  const partial={results:[{0:{transcript:'星群'},isFinal:false}]};
  mics[0].onresult(partial);await wait();await click('正在听 · 停止');
  await new Promise(resolve=>setTimeout(resolve,230));
  assert.equal(calls.length,0);
  await click('×');
 }finally{w.close();}
 const other=await fixture();
 try{
  const original=other.w.setTimeout.bind(other.w);
  other.w.setTimeout=(fn:()=>void,delay:number)=>original(fn,delay===1800?180:delay);
  await other.click('开始说话');
  other.mics[0].onresult({results:[{0:{transcript:'另一个问题'},isFinal:false}]});
  await new Promise(resolve=>setTimeout(resolve,230));
  other.mics[0].onend();assert.equal(other.calls.length,1);
 }finally{other.w.close();}
});

test('call previews speech before submit, loops hands free and archives completed turns on hangup',async()=>{
 const {w,mics,calls,click,say,focus}=await fixture('alice');
 try{
  await wait();
  assert.equal(mics.length,1);
  assert.equal(w.document.querySelector('textarea'),null);
  let preview='';
  w.addEventListener('cheesecool:question-preview',(e:any)=>preview=e.detail.question);
  mics[0].onresult({results:[{0:{transcript:'知识星群'},isFinal:false}]});
  for(let i=0;i<25&&!preview;i++)await wait();
  assert.equal(preview,'知识星群');assert.equal(calls.length,0);
  await click('静音');mics[0].onend();assert.equal(calls.length,0);
  await click('继续说');
  for(let i=0;i<5;i++){
   await say('问题'+i);
   assert.deepEqual([...focus.at(-1)!],['b']);
   assert.equal(calls[i][1].history.length,Math.min(i,3));
   if(i<4)w.audio.onend();
  }
  await click('挂断');
  const count=mics.length;w.audio.onend();assert.equal(mics.length,count);
  assert.deepEqual([...focus.at(-1)!],[]);
  assert.equal(w.document.querySelectorAll('.call-transcript article').length,5);
  assert.equal(JSON.parse(w.localStorage.getItem('cheesecool:calls:alice'))[0].turns.length,5);
  await click('‹ 通话记录');
  w.document.querySelector('.call-transcript button').click();await wait();
  await click('删除记录');assert.equal(w.localStorage.length,0);
 }finally{w.close();}
});

test('call permission failure does not loop, spoken notes require confirmation',async()=>{
 const {w,mics,calls,click,say}=await fixture('bob');
 try{
  await wait();mics[0].onerror({error:'not-allowed'});await wait();
  assert.match(w.document.body.textContent,/麦克风权限/);
  assert.equal(mics.length,1);
  await click('继续说');await say('记一下，今天的想法');
  assert.equal(w.document.querySelector('textarea').value,'今天的想法');
  assert.equal(calls.length,0);assert.equal(w.localStorage.length,0);
 }finally{w.close();}
});

test('call interruption cancels stale playback and a spoken hangup never submits a new question',async()=>{
 const {w,mics,calls,click,say}=await fixture('private');
 try{
  await say('研究进度');const audio=w.audio;
  await click('打断');audio.onend();
  assert.equal(mics.length,2);
  await say('挂断');
  assert.equal(calls.length,1);
  assert.equal(w.document.querySelectorAll('.call-transcript article').length,1);
  await click('再次通话');
  assert.equal(mics.length,3);
  await say('下一次');
  assert.equal(calls[1][1].history.length,0);
 }finally{w.close();}
});

test('playback follows phrase boundaries while the record retains citations',async()=>{
 const {w,say,click}=await fixture('speaker');
 try{
  w.fetch=async()=>({ok:true,json:async()=>({answer:'前半句，后半句。〔1〕',citations:[]})});
  await say('介绍星群');
  w.audio.onboundary({charIndex:4});await wait();
  assert.equal(w.document.querySelector('.call-caption').textContent,'后半句。');
  await click('挂断');
  assert.equal(w.document.querySelector('.call-transcript p').textContent,'前半句，后半句。〔1〕');
 }finally{w.close();}
});

import {voiceLayouts} from '../lib/voice-layout';
import {preferredVoice,spokenText} from '../lib/voice-speech';
test('voice arrangements preserve questions and notes',()=>{
 assert.deepEqual(voiceLayouts('排成一条直线，然后变成银河系。'),['line','galaxy']);
 assert.deepEqual(voiceLayouts('请把星群排成一个圆'),['circle']);
 assert.deepEqual(voiceLayouts('换成网格'),['grid']);
 assert.deepEqual(voiceLayouts('恢复原样'),['reset']);
 assert.deepEqual(voiceLayouts('记一下，排成一条直线'),[]);
 assert.deepEqual(voiceLayouts('银河系是什么'),[]);
});
test('call handles layout locally then resumes normal Q&A',async()=>{
 const {w,say,calls}=await fixture('owner');
 try{
  const shapes:string[]=[];
  w.addEventListener('cheesecool:voice-layout',(e:any)=>{shapes.push(e.detail.layout);e.detail.accepted=true;});
  await say('排成一条直线');await say('再变成银河系');await say('恢复原样');
  assert.deepEqual(shapes,['line','galaxy','reset']);
  assert.equal(calls.length,0);
  await say('银河系是什么');assert.equal(calls.length,1);
 }finally{w.close();}
});
test('spoken answer removes markup and prefers enhanced local Mandarin',()=>{
 assert.equal(spokenText('**你好**〔1〕，[资料](https://example.org)。'),'你好，资料。');
 const voices=['普通','增强','Natural','Premium'].map((name,i)=>({name,lang:i===2?'zh-HK':'zh_CN',localService:i!==3})) as SpeechSynthesisVoice[];
 assert.equal(preferredVoice(voices,'zh-CN'),voices[1]);
});
test('cloud playback rejection falls back once and stale playback cannot restart the call',async()=>{
 const {w,say,click,mics}=await fixture('sound');
 try{
  const players:any[]=[];
  w.Audio=class{constructor(){players.push(this);}play(){return Promise.resolve();}pause(){}};
  w.fetch=async()=>({ok:true,json:async()=>({answer:'你好〔1〕',citations:[],audio:'YWJj'})});
  await say('你好');players[0].onerror();assert.equal(w.audio.text,'你好');
  w.audio.onend();await wait();await say('继续');
  await click('打断');const count=mics.length;
  players[1].onended();players[1].onerror();assert.equal(mics.length,count);
 }finally{w.close();}
});

test('a new spoken command interrupts a layout sequence while it animates',async()=>{
 const {w,say,mics,calls}=await fixture('flow');
 try{
  const shapes:string[]=[];
  w.addEventListener('cheesecool:voice-layout',(e:any)=>{shapes.push(e.detail.layout);e.detail.accepted=true;});
  const before=mics.length;
  await say('先排成一条线，然后变成银河系');
  assert.equal(mics.length,before+1);
  await say('围成一个圆形');
  await new Promise(resolve=>setTimeout(resolve,1400));
  assert.deepEqual(shapes,['line','circle']);
  assert.equal(calls.length,0);
 }finally{w.close();}
});

test('call reveals sources before audio and ignores delayed speech after interruption',async()=>{
 const {w,say,click,focus}=await fixture('stream');
 try{
  w.TextDecoder=TextDecoder;
  let send!:(record:object)=>void;
  w.fetch=async()=>new Response(new ReadableStream({
   start(controller){
    send=record=>controller.enqueue(new TextEncoder().encode(JSON.stringify(record)+'\n'));
    send({answer:'可以看到星群',citations:[{bookmark_id:'star'}]});
   }
  }),{headers:{'content-type':'application/x-ndjson'}});
  await say('什么是星群');
  assert.deepEqual([...focus.at(-1)!],['star']);
  assert.ok(w.document.body.textContent.includes('可以看到星群'));
  assert.equal(w.audio,undefined);
  await click('打断');
  send({});
  await wait();
  assert.equal(w.audio,undefined);
 }finally{w.close();}
});

import {deviceSpeech,voiceId} from '../lib/voice-speech';
test('Mandarin speech reads brand, acronyms, breaks and prose without changing other languages',()=>{
 assert.equal(deviceSpeech('**CheeseCool**：AI 摘要〔1〕\n再看原文。','zh-CN'),'芝士酷，A I 摘要。再看原文。');
 assert.equal(deviceSpeech('CheeseCool: AI at 12:30','en-US'),'CheeseCool: AI at 12:30');
});
test('automatic voice ranking avoids online and compact voices, explicit choice stays language scoped',()=>{
 const voices=['Compact','Tingting (Enhanced)','Natural','Premium'].map((name,i)=>({name,voiceURI:name,lang:i===3?'zh-HK':'zh-CN',localService:i!==2,default:i===0})) as SpeechSynthesisVoice[];
 assert.equal(preferredVoice(voices,'zh-CN'),voices[1]);
 assert.equal(preferredVoice(voices,'zh-CN',voiceId(voices[2])),voices[2]);
 assert.equal(preferredVoice(voices,'zh-CN',voiceId(voices[3])),voices[1]);
});
test('audition pauses listening, persists the choice, restores mute and ignores stale events',async()=>{
 const {w,mics,calls,click,say}=await fixture('tone');
 try{
  const options=['普通','增强'].map(name=>({name,voiceURI:name,lang:'zh-CN',localService:true}));
  w.speechSynthesis.getVoices=()=>options;
  const count=mics.length;
  await click('音色');
  const row=w.document.querySelectorAll('.call-voice-row')[2];
  row.querySelectorAll('button')[1].click();await wait();
  const sample=w.audio;
  assert.equal(sample.voice.name,'普通');
  assert.equal(mics.length,count);assert.equal(calls.length,0);
  row.querySelector('button').click();await wait();await wait();
  assert.equal(mics.length,count+1);
  assert.equal(w.localStorage.getItem('cheesecool:voice:tone:zh-CN'),voiceId(options[0] as SpeechSynthesisVoice));
  sample.onend();await say('介绍一下星群');
  assert.equal(w.audio.voice.name,'普通');assert.equal(calls[0][1].speak,false);
  const stale=w.audio;
  stale.onerror({error:'voice-unavailable'});
  assert.ok(w.audio!==stale);assert.equal(w.audio.voice,undefined);
  stale.onend();assert.equal(mics.length,count+1);
  w.audio.onend();await wait();await click('静音');
  const paused=mics.length;
  await click('音色');await click('返回');assert.equal(mics.length,paused);
 }finally{w.close();}
});

test('network loss retries only once and does not report a permission issue',async()=>{
 const {w,mics,calls}=await fixture('network');
 try{
  mics[0].onerror({error:'network'});
  await new Promise(resolve=>setTimeout(resolve,800));
  assert.equal(mics.length,2);
  mics[1].onerror({error:'network'});
  await new Promise(resolve=>setTimeout(resolve,800));
  assert.equal(mics.length,2);
  assert.match(w.document.body.textContent,/检查网络/);
  assert.doesNotMatch(w.document.body.textContent,/麦克风权限/);
  assert.equal(calls.length,0);
 }finally{w.close();}
});
test('recognition service restrictions and input device errors do not retry',async()=>{
 const {w,mics,click}=await fixture('blocked');
 try{
  mics[0].onerror({error:'service-not-allowed'});await wait();
  assert.match(w.document.body.textContent,/未允许语音识别/);
  await click('继续说');
  mics[1].onerror({error:'audio-capture'});await wait();
  assert.match(w.document.body.textContent,/输入设备/);
  await click('继续说');
  mics[2].onerror({error:'aborted'});await click('静音');
  await new Promise(resolve=>setTimeout(resolve,800));
  assert.equal(mics.length,3);
 }finally{w.close();}
});

test('WebKit call waits for a follow-up phrase, shows mic readiness and submits the whole question once',async()=>{
 const {w,mics,calls}=await fixture('webkit',true);
 try{
  const mic=mics[0];
  assert.equal(mic.continuous,false);
  assert.match(w.document.body.textContent,/正在连接麦克风/);
  mic.onaudiostart();await wait();
  assert.match(w.document.body.textContent,/正在听/);
  const first={0:{transcript:'帮我找'},isFinal:true};
  mic.onspeechstart();mic.onresult({results:[first]});
  assert.equal(calls.length,0);
  await new Promise(resolve=>setTimeout(resolve,850));
  assert.equal(calls.length,0);
  mic.onresult({results:[first,{0:{transcript:'上周的收藏'},isFinal:true}]});
  mic.onspeechend();
  await new Promise(resolve=>setTimeout(resolve,900));
  mic.onend();
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].question,'帮我找上周的收藏');
 }finally{w.close();}
});

test('four quick empty ends recover without aborting a finished recognizer or losing a new question',async()=>{
 const {w,mics,calls,say}=await fixture('early',true);
 try{
  const original=w.setTimeout.bind(w);
  w.setTimeout=(fn:()=>void,delay:number)=>original(fn,delay%250===0?10:delay);
  let aborts=0;
  for(let i=0;i<4;i++){
   mics[i].abort=()=>aborts++;
   mics[i].onend();await wait();
  }
  assert.equal(aborts,0);assert.equal(mics.length,5);
  mics[0].onerror({error:'aborted'});
  await say('找一下芝士');
  assert.equal(calls.length,1);
 }finally{w.close();}
});

test('mute cancels WebKit pending speech and hangup cancels an empty restart',async()=>{
 const {w,mics,calls,click}=await fixture('webkit-stop',true);
 try{
  mics[0].onresult({results:[{0:{transcript:'不要发送'},isFinal:true}]});
  await click('静音');await click('继续说');
  mics[1].onend();await click('挂断');
  await new Promise(resolve=>setTimeout(resolve,850));
  assert.equal(mics.length,2);assert.equal(calls.length,0);
 }finally{w.close();}
});

test('Safari starts in single phrase mode and only tries continuous recognition after an abort',async()=>{
 const {w,mics,calls,say}=await fixture('compat',true);
 try{
  const first=mics[0];
  assert.equal(first.continuous,false);
  let aborted=false;first.abort=()=>{aborted=true;};
  first.onerror({error:'aborted'});first.onend();
  await new Promise(resolve=>setTimeout(resolve,800));
  assert.equal(aborted,false);
  assert.equal(mics.length,2);
  assert.equal(mics[1].continuous,true);
  await say('继续查找');assert.equal(calls.length,1);
  w.audio.onend();await wait();
  assert.equal(mics[2].continuous,true);
  mics[2].onerror({error:'not-allowed'});await wait();
  assert.match(w.document.body.textContent,/麦克风权限/);
 }finally{w.close();}
});

test('a direct WebKit call starts recognition in the click stack, without waiting for a task',async()=>{
 const dom=new JSDOM('<button id="start"></button><div id="root"></div>',{url:'https://example.org',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window as any;
 try{
  w.__owner='apple';w.__direct=true;
  Object.defineProperty(w.navigator,'vendor',{value:'Apple Computer, Inc.'});
  Object.defineProperty(w.navigator,'userActivation',{value:{isActive:true}});
  w.HTMLCanvasElement.prototype.getContext=()=>null;
  let starts=0;
  w.speechSynthesis={getVoices(){throw Error('Do not initialize playback before capture');}};
  w.webkitSpeechRecognition=class{start(){starts++;}abort(){}};
  w.eval((await bundle).outputFiles[0].text);
  assert.equal(starts,0);
  w.document.getElementById('start').click();
  assert.equal(starts,1);
  await wait();assert.equal(starts,1);
 }finally{w.close();}
});

test('after repeated Safari abort, local recognition requires a click, submits once and releases input',async()=>{
 const {w,mics,click,calls}=await fixture('device',true);
 try{
  const tracks:any[]=[],nodes:any[]=[],workers:any[]=[];
  w.Worker=class{
   onmessage:any;
   constructor(){workers.push(this);}
   postMessage(msg:any){this.onmessage({data:msg.type==='load'?{type:'ready'}:{type:'text',text:'上周的文章'}});}
   terminate(){}
  };
  w.AudioContext=class{
   sampleRate=48000;
   audioWorklet={addModule:async()=>{}};
   async resume(){}
   async close(){}
   createMediaStreamSource(){return {connect(){}};}
  };
  w.AudioWorkletNode=class{
   port={close(){}};
   constructor(){nodes.push(this);}
   connect(){}disconnect(){}
  };
  Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async()=>{
   const track={enabled:true,stopped:false,stop(){this.stopped=true;}};
   tracks.push(track);return {getAudioTracks:()=>[track],getTracks:()=>[track]};
  }}});
  mics[0].onerror({error:'aborted'});
  await new Promise(resolve=>setTimeout(resolve,800));
  mics[1].onerror({error:'aborted'});await wait();
  assert.equal(workers.length,0);assert.equal(tracks.length,0);
  await click('启用本机识别');
  assert.equal(workers.length,1);assert.equal(tracks[0].enabled,true);
  const send=nodes[0].port.onmessage;
  send({data:new Float32Array(48000)});send({data:new Float32Array(48000)});
  await wait();
  assert.equal(tracks[0].stopped,true);
  assert.equal(calls.length,1);assert.equal(calls[0][1].question,'上周的文章');
  w.audio.onend();await wait();assert.equal(tracks.length,2);
  await click('挂断');assert.equal(tracks[1].stopped,true);
 }finally{w.close();}
});
