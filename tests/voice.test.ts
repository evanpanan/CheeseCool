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
const bundle=build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{VoicePanel}from'./app/voice-panel';
const root=createRoot(document.getElementById('root'));root.render(<VoicePanel owner={window.__owner} onLocate={()=>{}} onClose={()=>root.unmount()}/>);`,resolveDir:process.cwd(),loader:'tsx'},platform:'browser',jsx:'automatic',bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}});
const wait=()=>new Promise(resolve=>setTimeout(resolve,35));
async function fixture(owner?:string){
 const dom=new JSDOM('<div id="root"></div>',{url:'https://example.org',runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window as any;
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
import {callInput,preferredVoice,spokenText,deviceSpeech} from '../lib/voice-speech';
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

test('spoken shape sequences tolerate pauses without intercepting notes or questions',()=>{
 assert.deepEqual(voiceLayouts('帮我把所有的星星先排成一条直线，再围成一圈，然后变成银河系。'),['line','circle','galaxy']);
 assert.deepEqual(voiceLayouts('排成一条直线变成银河系'),['line','galaxy']);
 assert.deepEqual(voiceLayouts('先排成一列再变成波浪线再变成一颗爱心'),['vertical','wave','heart']);
 assert.deepEqual(voiceLayouts('make a heart and then switch to a wave'),['heart','wave']);
 assert.deepEqual(voiceLayouts('星群を縦一列に並べて'),['vertical']);
 for(const text of ['记一下，变成波浪','排成一列，然后告诉我银河系有多大','银河系为什么是螺旋形','不要变成爱心'])assert.deepEqual(voiceLayouts(text),[]);
});

test('a new command overrides queued shapes while the microphone stays available',async()=>{
 const {w,mics,say,calls}=await fixture('sequence');
 try{
  const shapes:string[]=[];
  w.addEventListener('cheesecool:voice-layout',(e:any)=>{shapes.push(e.detail.layout);e.detail.accepted=true;});
  await say('先围成一圈再变成银河系');
  assert.equal(mics.length,2);
  await say('变成爱心');
  await new Promise(resolve=>setTimeout(resolve,1360));
  assert.deepEqual(shapes,['circle','heart']);
  assert.equal(calls.length,0);
 }finally{w.close();}
});

test('Mandarin speech favors high-quality installed voices and keeps markup out of playback',()=>{
 const voices=[
  {lang:'zh-CN',name:'Compact',localService:true,default:true},
  {lang:'zh_CN',name:'增强',localService:true},
  {lang:'cmn-Hans-CN',name:'Premium',localService:true},
  {lang:'zh-CN',name:'Natural',localService:false,default:true},
 ] as SpeechSynthesisVoice[];
 assert.equal(preferredVoice(voices,'zh-CN'),voices[2]);
 assert.equal(preferredVoice(voices.slice(3),'zh-CN'),undefined);
 assert.equal(deviceSpeech('**CheeseCool**：用 AI 梳理资料〔1、2〕\n- 提升 12.5%。','zh-CN'),'芝士酷，用 A I 梳理资料。提升 百分之12.5。');
 assert.equal(deviceSpeech('CheeseCool: 50%','en-US'),'CheeseCool: 50%');
});

test('synthesis is queried only on reply and a missing voice list still allows playback',async()=>{
 const {w,say,mics}=await fixture('voices');
 try{
  let queried=0;
  w.speechSynthesis.getVoices=()=>{queried++;throw Error('Unavailable');};
  await say('换成网格');
  assert.equal(queried,0);
  await say('资料有哪些');
  assert.equal(queried,1);assert.equal(w.audio.text,'参考');
  w.audio.onend();await wait();assert.equal(mics.length,3);
 }finally{w.close();}
});

test('topic arrangement reuses cited nodes, avoids Q&A and never borrows a different topic',async()=>{
 const {w,say,calls}=await fixture('targeted');
 try{
  const events:any[]=[];
  w.addEventListener('cheesecool:voice-layout',(e:any)=>{events.push(e.detail);e.detail.accepted=true;});
  await say('找出UI设计');
  w.audio.onend();await wait();
  await say('把 UI 设计相关的排成直线');
  assert.equal(events[0].layout,'line');assert.deepEqual([...events[0].ids],['b']);
  await say('把它们围成一圈');assert.deepEqual([...events[1].ids],['b']);
  await say('把跟马斯克相关的变成银河系');
  assert.equal(events[2].topic,'马斯克');assert.equal(events[2].ids,undefined);
  await say('再换成波浪');assert.equal(events[3].topic,'马斯克');
  await say('把它们排成一列');assert.equal(events[4].topic,'马斯克');
  await say('恢复原样');assert.equal(events[5].topic,undefined);
  assert.equal(calls.length,1);
 }finally{w.close();}
});

function retryClock(w:any){
 const tasks=new Map<number,()=>void>();
 let id=0;
 w.setTimeout=(fn:()=>void)=>{tasks.set(++id,fn);return id;};
 w.clearTimeout=(key:number)=>tasks.delete(key);
 return ()=>{
  const batch=[...tasks.values()];
  tasks.clear();
  for(const fn of batch)fn();
 };
}
test('call recovers before first speech across WebKit abort/end and rapid empty sessions',async()=>{
 const {w,mics,calls,say}=await fixture('reconnect');
 try{
  const tick=retryClock(w);
  let aborts=0;
  const first=mics[0];
  first.abort=()=>aborts++;
  first.onerror({error:'aborted'});first.onend();tick();
  assert.equal(mics.length,2);
  assert.equal(aborts,0);
  first.onerror({error:'not-allowed'});
  assert.doesNotMatch(w.document.body.textContent,/正在听/);
  let time=0;
  w.performance.now=()=>time;
  for(let i=0;i<5;i++){
   mics.at(-1).onaudiostart();time+=3000;
   mics.at(-1).onend();tick();
  }
  mics.at(-1).onaudiostart();
  await wait();
  assert.equal(mics.length,7);
  assert.match(w.document.body.textContent,/正在听/);
  assert.equal(w.document.querySelector('dialog').dataset.phase,'listening');
  assert.equal(calls.length,0);
  await say('最近收藏了什么');
  assert.equal(calls.length,1);
  assert.equal(calls[0][1].question,'最近收藏了什么');
 }finally{w.close();}
});
test('recovery is bounded and never restarts after mute, hidden page or hangup',async()=>{
 const {w,mics,click,calls}=await fixture('stop-recovery');
 try{
  const tick=retryClock(w);
  function interrupt(){mics.at(-1).onerror({error:'aborted'});}
  interrupt();await click('静音');tick();assert.equal(mics.length,1);
  await click('继续说');interrupt();
  Object.defineProperty(w.document,'hidden',{value:true,configurable:true});
  w.document.dispatchEvent(new w.Event('visibilitychange'));tick();await wait();
  assert.equal(mics.length,2);
  Object.defineProperty(w.document,'hidden',{value:false});
  await click('继续说');
  for(let i=0;i<20;i++){interrupt();tick();}
  await wait();
  assert.equal(mics.length,4);
  assert.equal(w.document.querySelector('dialog').dataset.phase,'paused');
  assert.doesNotMatch(w.document.body.textContent,/麦克风权限/);
  await click('继续说');interrupt();
  const count=mics.length;
  await click('挂断');tick();
  assert.equal(mics.length,count);assert.equal(calls.length,0);
 }finally{w.close();}
});

for(const desktop of [false,true])test('Safari abort switches to device recognition '+(desktop?'automatically on desktop':'on request on mobile')+' and releases input',async()=>{
 const {w,mics,click,calls}=await fixture('device');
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
   port={close(){},postMessage:(event:string)=>{assert.equal(event,'finish');}};
   constructor(){nodes.push(this);}
   connect(){}disconnect(){}
  };
  Object.defineProperty(w.navigator,'mediaDevices',{value:{getUserMedia:async()=>{
   const track={enabled:true,stopped:false,stop(){this.stopped=true;}};
   tracks.push(track);return {getAudioTracks:()=>[track],getTracks:()=>[track]};
  }}});
  Object.defineProperty(w.navigator,'vendor',{value:'Apple Computer, Inc.'});
  Object.defineProperty(w.navigator,'maxTouchPoints',{value:desktop?0:5});
  mics[0].onerror({error:'aborted'});mics[0].onend();
  if(desktop){
   await wait();
   assert.equal(mics.length,1);
   assert.doesNotMatch(w.document.body.textContent,/正在听 · 本机/);
   nodes[0].port.onmessage({data:'listening'});await wait();
   assert.equal(w.document.querySelector('dialog').dataset.phase,'listening');
  }else{
  await new Promise(resolve=>setTimeout(resolve,800));
  mics[1].onerror({error:'aborted'});await wait();
  assert.equal(workers.length,0);assert.equal(tracks.length,0);
  assert.doesNotMatch(w.document.body.textContent,/正在听|正在重新连接/);
  await click('启用本机识别');
  }
  assert.match(w.document.body.textContent,/正在听 · 本机/);
  assert.equal(workers.length,1);assert.equal(tracks[0].enabled,true);
  const send=nodes[0].port.onmessage;
  if(desktop){
   send({data:'quiet'});await wait();
   assert.match(w.document.body.textContent,/系统设置/);
   send({data:'speech'});await wait();
   await click('说完了');
   assert.equal(calls.length,0);
  }
  send({data:new Float32Array(48000)});send({data:new Float32Array(48000)});
  await wait();
  assert.equal(tracks[0].stopped,true);
  assert.equal(calls.length,1);assert.equal(calls[0][1].question,'上周的文章');
  assert.equal(tracks.length,2);
  let held=false;
  w.speechSynthesis.pause=()=>held=true;w.speechSynthesis.resume=()=>{};
  const previous=w.audio;
  nodes[1].port.onmessage({data:'speech'});
  assert.ok(held);
  nodes[1].port.onmessage({data:new Float32Array(48000)});
  await wait();previous.onend();await wait();
  assert.equal(calls.length,2);assert.equal(tracks.length,3);
  assert.ok(tracks[1].stopped);
  w.audio.onend();await wait();assert.equal(tracks.length,3);
  await click('挂断');assert.equal(tracks[2].stopped,true);
  const count=mics.length;
  await click('再次通话');assert.equal(tracks.length,4);assert.equal(mics.length,count);
  await click('静音');assert.equal(tracks[3].stopped,true);
 }finally{w.close();}
});

test('silent startup times out and late audio cannot turn listening back on',async()=>{
 const {w,mics,calls,click}=await fixture('timeout');
 try{
  await click('静音');
  const tick=retryClock(w);
  await click('继续说');
  assert.doesNotMatch(w.document.body.textContent,/正在听/);
  tick();await wait();
  mics[1].onaudiostart();
  mics[1].onresult({results:[{0:{transcript:'迟到的语音'},isFinal:true}]});
  tick();await wait();
  assert.equal(w.document.querySelector('dialog').dataset.phase,'paused');
  assert.equal(calls.length,0);
  assert.equal(mics.length,2);
  assert.doesNotMatch(w.document.body.textContent,/正在听|正在重新连接/);
 }finally{w.close();}
});

test('streamed speech starts before completion, queues only new sentences, then listens once',async()=>{
 const {w,mics,say,click}=await fixture('live');
 try{
  w.TextDecoder=TextDecoder;
  let controller!:ReadableStreamDefaultController;
  const body=new ReadableStream({start(c){controller=c;}});
  w.fetch=async()=>new Response(body,{headers:{'content-type':'application/x-ndjson'}});
  const send=(record:object)=>controller.enqueue(new TextEncoder().encode(JSON.stringify(record)+'\n'));
  const first={answer:'第一句。〔1〕',citations:[]};
  const both={answer:first.answer+'\n\n第二句。〔2〕',citations:[]};
  await say('资料有哪些');
  send({part:first});await wait();
  const audio=w.audio;assert.equal(audio.text,'第一句。');
  send({part:both});send({done:both});controller.close();await wait();
  assert.equal(w.audio,audio);
  audio.onend();assert.equal(w.audio.text,'第二句。');
  assert.equal(mics.length,2);
  w.audio.onend();await wait();assert.equal(mics.length,2);
  await click('挂断');
  assert.equal(w.document.querySelector('.call-transcript p').textContent,both.answer);
 }finally{w.close();}
});
test('interrupt discards queued speech, late stream packets and unfinished history',async()=>{
 const {w,mics,say,click}=await fixture('cut');
 try{
  w.TextDecoder=TextDecoder;
  let controller!:ReadableStreamDefaultController;
  const body=new ReadableStream({start(c){controller=c;}});
  w.fetch=async()=>new Response(body,{headers:{'content-type':'application/x-ndjson'}});
  const send=(record:object)=>controller.enqueue(new TextEncoder().encode(JSON.stringify(record)+'\n'));
  await say('怎么做');
  const a={answer:'先看资料。',citations:[]},b={answer:a.answer+'\n\n再查证。',citations:[]};
  send({part:a});send({part:b});await wait();
  const audio=w.audio;
  await click('打断');audio.onend();send({done:b});await wait();
  assert.equal(w.audio,audio);assert.equal(mics.length,2);
  await click('挂断');assert.equal(w.localStorage.length,0);
 }finally{w.close();}
});
test('only a punctuated pause settles early and resumed speech cancels that deadline',async()=>{
 const {w,mics,calls}=await fixture('pause');
 try{
  const delays:number[]=[];
  const tick=retryClock(w);
  const schedule=w.setTimeout;
  w.setTimeout=(fn:()=>void,ms:number)=>{delays.push(ms);return schedule(fn,ms);};
  const mic=mics[0];
  const interim=(transcript:string)=>mic.onresult({results:[{0:{transcript},isFinal:false}]});
  interim('这次的资料，');mic.onspeechend();assert.equal(delays.at(-1),1800);
  mic.onspeechstart();interim('这次的资料有哪些？');mic.onspeechend();assert.equal(delays.at(-1),550);
  mic.onspeechstart();tick();assert.equal(calls.length,0);
  interim('这次的资料有哪些？重点看设计。');mic.onspeechend();tick();mic.onend();
  assert.equal(calls.length,1);assert.equal(calls[0][1].question,'这次的资料有哪些？重点看设计。');
 }finally{w.close();}
});

test('speech during playback yields immediately and sends the whole followup exactly once',async()=>{
 const {w,say,mics,calls}=await fixture('handsfree');
 try{
  let held=0;w.speechSynthesis.pause=()=>held++;w.speechSynthesis.resume=()=>{};
  await say('第一问');
  const previous=w.audio,live=mics.at(-1);
  live.onspeechstart();
  assert.equal(held,1);
  live.onresult({results:[{0:{transcript:'那份报告'},isFinal:false}]});
  await wait();assert.equal(w.cancelled,true);
  assert.equal(mics.at(-1),live);
  assert.equal(w.document.querySelector('dialog').dataset.phase,'listening');
  previous.onend();previous.onerror();
  await say('那份报告的作者是谁');
  live.onend();await wait();
  assert.equal(calls.length,2);
  assert.equal(calls[1][1].question,'那份报告的作者是谁');
  assert.equal(calls[1][1].history.length,1);
 }finally{w.close();}
});
test('speaker echo resumes the answer without creating a question and hangup revokes the live mic',async()=>{
 const {w,say,mics,calls,click}=await fixture('echo');
 try{
  let resumed=0;w.speechSynthesis.pause=()=>{};w.speechSynthesis.resume=()=>resumed++;
  await say('请介绍一下');
  mics.at(-1).onspeechstart();
  await say('参考。');
  assert.equal(resumed,1);assert.equal(calls.length,1);
  assert.equal(w.document.querySelector('dialog').dataset.phase,'speaking');
  const old=mics.at(-1);
  await click('挂断');
  old.onresult({results:[{0:{transcript:'这条不要提交'},isFinal:true}]});
  assert.equal(calls.length,1);
 }finally{w.close();}
});
test('a new spoken question cancels an in-flight lookup before audio starts',async()=>{
 const {w,say}=await fixture('early');
 try{
  const requests:any[]=[];
  w.fetch=async(_:string,options:any)=>new Promise(resolve=>requests.push({resolve,options}));
  await say('第一个问题');
  await say('换成第二个问题');
  assert.equal(requests.length,2);
  assert.ok(requests[0].options.signal.aborted);
  assert.equal(JSON.parse(requests[1].options.body).question,'换成第二个问题');
  requests[1].resolve({ok:true,json:async()=>({answer:'新回答',citations:[]})});
  requests[0].resolve({ok:true,json:async()=>({answer:'过期回答',citations:[]})});
  await wait();assert.equal(w.audio.text,'新回答');
 }finally{w.close();}
});

test('echo matching preserves a repeated subject and removes distinct speaker fragments',()=>{
 const played='做空报告指出核心业务在萎缩。';
 assert.equal(callInput('做空报告的作者是谁',played,true),'做空报告的作者是谁');
 assert.equal(callInput('报告指出核心业务在萎缩',played,false),'');
 assert.equal(callInput('报告指出核心业务再萎缩',played,true),'');
 assert.equal(callInput('核心业务在萎缩。那现金呢？',played,true),'那现金呢？');
});
