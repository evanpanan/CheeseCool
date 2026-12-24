import test from 'node:test';
import assert from 'node:assert/strict';
import {answerFromEvidence} from '../lib/ai';

test('only verified complete claims are emitted across fragmented provider events',async t=>{
 const original=global.fetch;
 t.after(()=>{global.fetch=original;});
 const source={bookmark_id:'b',chunk_id:'c',title:'资料',url:'',score:1,content:'这是一段用于验证的原文片段'};
 const claim=(text:string,quote=source.content)=>JSON.stringify({text,citations:[{chunk_id:'c',quote}]});
 let controller!:ReadableStreamDefaultController;
 const body=new ReadableStream({start(c){controller=c;}});
 global.fetch=async()=>new Response(body,{headers:{'Content-Type':'text/event-stream'}});
 const send=(content:string)=>{
  const frame='data: '+JSON.stringify({choices:[{delta:{content}}]})+'\r\n\r\n';
  const bytes=new TextEncoder().encode(frame);
  for(let i=0;i<bytes.length;i+=5)controller.enqueue(bytes.slice(i,i+5));
 };
 const emitted:string[]=[];
 const result=answerFromEvidence('问题',[source],{provider:'openai',key:'test',model:'test'},true,'zh-CN',
  {signal:new AbortController().signal,emit:value=>emitted.push(value.answer)});
 send('{"claims":['+claim('无效','这不是资料中的引用')+','+claim('第一句包含 } 和引号 "。'));
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(emitted,['第一句包含 } 和引号 "。〔1〕']);
 send(','+claim('第二句。')+']}');
 controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));controller.close();
 const done=await result;
 assert.equal(done.answer,emitted.at(-1));assert.equal(done.citations.length,1);
 assert.equal(done.answer,'第一句包含 } 和引号 "。〔1〕\n\n第二句。〔1〕');
});
