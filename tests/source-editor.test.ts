import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import{JSDOM,VirtualConsole}from'jsdom';
const id='00000000-0000-0000-0000-000000000002';
const bundle=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{SourceEditor}from'./app/source-editor';window.__draft='';window.__saved=0;function App(){const[open,setOpen]=React.useState(true);window.__reopen=()=>setOpen(true);return open?<SourceEditor item={{id:'${id}',title:'当前芝士',url:'https://youtu.be/jNQXAC9IVRw',video:window.__video===true}} mode={window.__edit?'edit':window.__notes?'notes':'supplement'} draft={window.__draft} onDraft={text=>window.__draft=text} onClose={()=>setOpen(false)} onSaved={()=>{window.__saved++;window.__draft='';setOpen(false);}}/>:null;}createRoot(document.getElementById('root')).render(<App/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
async function fixture(fail=false,transcript?:{text:string;coverage:string;error?:string},queued=false,notes=false,edit=false){
 const requests:any[]=[],errors:string[]=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test/',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){(w as any).__video=Boolean(transcript);(w as any).__notes=notes;(w as any).__edit=edit;w.matchMedia=()=>({matches:true})as any;w.AbortSignal=AbortSignal as any;w.AbortController=AbortController as any;w.fetch=(async(_url,init)=>{const body=JSON.parse(String(init?.body));requests.push({...body,endpoint:String(_url)});if(['start','status','cancel'].includes(body.operation)){if(queued&&body.operation==='start')return Response.json({status:'processing',stage:'recognizing',processed_seconds:9,total_seconds:null});return Response.json({...transcript,status:body.operation==='cancel'?'cancelled':'completed'},{status:transcript?.error?503:200});}if(fail){fail=false;return Response.json({error:'暂时保存失败，请重试'},{status:503});}return Response.json({ok:true,id});})as typeof fetch;}});
 const w=dom.window;w.eval((await bundle).outputFiles[0].text);
 async function wait(check:()=>boolean){for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('editor did not reach expected state: '+w.document.querySelector('[role=alert]')?.textContent+' requests='+requests.length+' errors='+errors.join());}
 await wait(()=>!!w.document.querySelector('textarea'));
 async function fill(text:string){const field=w.document.querySelector('textarea')!;Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype,'value')!.set!.call(field,text);field.dispatchEvent(new w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));}
 return{dom,w,requests,errors,wait,fill,submit:()=>w.document.querySelector<HTMLButtonElement>('button[type=submit]')!.click()};
}
test('in-place source editing keeps text on a failed save, retries, and preserves exact pasted paragraphs',async()=>{
 const h=await fixture(true);try{
  const submit=h.w.document.querySelector<HTMLButtonElement>('button[type=submit]')!;assert(submit.disabled);const raw='\n 用户粘贴的第一段原文。\n\n第二段也应该原样保留。  ';await h.fill(raw);assert(!submit.disabled);h.submit();await h.wait(()=>h.w.document.querySelector('[role=alert]')!.textContent!.includes('暂时保存失败'));
  assert.equal(h.w.document.querySelector('textarea')!.value,raw);assert.equal((h.w as any).__draft,raw);h.submit();await h.wait(()=>(h.w as any).__saved===1);
  assert.equal(h.requests.length,2);assert.equal(h.requests[1].endpoint,'/api/bookmarks/'+id+'/annotations');assert.equal(h.requests[1].operation,'supplement');assert.equal(h.requests[1].content,raw);assert.equal(h.requests[1].html,undefined);assert.equal(h.w.location.href,'https://cheese.test/');await h.wait(()=>!h.w.document.querySelector('[role=dialog]'));assert.equal(h.w.document.querySelector('[role=dialog]'),null);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('cancel retains the per-page draft; ordinary Enter never submits and invalid content cannot be saved',async()=>{
 const h=await fixture();try{
  await h.fill('这是一份用户尚未保存的草稿。');const field=h.w.document.querySelector('textarea')!;const enter=new h.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true});field.dispatchEvent(enter);assert.equal(enter.defaultPrevented,false);assert.equal(h.requests.length,0);
  h.w.document.querySelector<HTMLButtonElement>('footer button[type=button]')!.click();await h.wait(()=>!h.w.document.querySelector('[role=dialog]'));(h.w as any).__reopen();await h.wait(()=>!!h.w.document.querySelector('textarea'));assert.equal(h.w.document.querySelector('textarea')!.value,'这是一份用户尚未保存的草稿。');
  for(const value of ['   ','短文','字'.repeat(500001)]){await h.fill(value);assert(h.w.document.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled);}
  assert.equal(h.requests.length,0);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

test('video extraction appends to the draft for review, never saves automatically, and repeat extraction does not duplicate text',async()=>{
 const h=await fixture(false,{text:'视频中实际讲述的完整文案。',coverage:'partial'});try{
  await h.fill('用户已有的笔记草稿。');h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.click();
  await h.wait(()=>h.w.document.querySelector('textarea')!.value.includes('实际讲述'));
  const expected='用户已有的笔记草稿。\n\n视频中实际讲述的完整文案。';assert.equal(h.w.document.querySelector('textarea')!.value,expected);assert.equal(h.requests.length,1);assert.equal(h.requests[0].operation,'start');assert.equal((h.w as any).__saved,0);assert.match(h.w.document.querySelector('[role=status]')!.textContent!,/部分文案/);
  h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.click();await h.wait(()=>h.requests.length===2);await h.wait(()=>!h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.disabled);assert.equal(h.w.document.querySelector('textarea')!.value,expected);
  h.submit();await h.wait(()=>(h.w as any).__saved===1);assert.equal(h.requests[2].content,expected);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('an empty transcription preserves the draft without external navigation or automatic saving',async()=>{
 const h=await fixture(false,{text:'',coverage:'unknown'});try{
  await h.fill('仍然保留的用户草稿。');h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.click();await h.wait(()=>h.w.document.querySelector('[role=status]')!.textContent!.includes('暂未提取'));
  assert.equal(h.w.document.querySelector('textarea')!.value,'仍然保留的用户草稿。');assert.equal(h.w.document.querySelector('.source-transcript-tools a'),null);assert.equal((h.w as any).__saved,0);
 }finally{h.dom.window.close();}
});

test('failed extraction preserves the draft, remains retryable, and closing leaves the draft intact',async()=>{
 const h=await fixture(false,{text:'',coverage:'none',error:'提取暂时失败，请重试'});try{
  await h.fill('失败后也不能丢失的笔记。');h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.click();await h.wait(()=>h.w.document.querySelector('[role=alert]')!.textContent!.includes('提取暂时失败'));
  assert.equal(h.w.document.querySelector('textarea')!.value,'失败后也不能丢失的笔记。');assert.equal(h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.disabled,false);assert.equal((h.w as any).__saved,0);
  h.w.document.querySelector<HTMLButtonElement>('.title-editor-close')!.click();await h.wait(()=>!h.w.document.querySelector('[role=dialog]'));assert.equal((h.w as any).__draft,'失败后也不能丢失的笔记。');
 }finally{h.dom.window.close();}
});

test('queued ASR shows actual seconds without invented percentages and stopping preserves partial text',async()=>{
 const h=await fixture(false,{text:'已经识别的一部分语音文案。',coverage:'partial'},true);try{
  await h.fill('用户原来的草稿。');h.w.document.querySelector<HTMLButtonElement>('.source-transcript-tools button')!.click();await h.wait(()=>h.w.document.querySelector('[role=status]')!.textContent!.includes('9 秒'));
  assert(!h.w.document.querySelector('[role=status]')!.textContent!.includes('%'));const stop=[...h.w.document.querySelectorAll<HTMLButtonElement>('.source-transcript-tools button')].find(b=>b.textContent==='停止转写')!;stop.click();await h.wait(()=>h.w.document.querySelector('textarea')!.value.includes('一部分语音'));
  assert.equal(h.requests[1].operation,'cancel');assert.match(h.w.document.querySelector('[role=status]')!.textContent!,/部分文案/);assert.equal((h.w as any).__saved,0);assert.match(h.w.document.querySelector('textarea')!.value,/用户原来的草稿/);
 }finally{h.dom.window.close();}
});


test('personal notes can be written, cleared and retried in the foreground editor without any source capture or transcription',async()=>{
 const h=await fixture(true,undefined,false,true);try{
  assert.equal(h.w.document.querySelector('h2')!.textContent,'我的笔记');assert.equal(h.w.document.querySelector('.source-transcript-tools'),null);
  await h.fill('我自己的思考与待办。');h.submit();await h.wait(()=>h.w.document.querySelector('[role=alert]')!.textContent!.includes('暂时保存失败'));assert.equal(h.w.document.querySelector('textarea')!.value,'我自己的思考与待办。');h.submit();await h.wait(()=>(h.w as any).__saved===1);assert.equal(h.requests[1].operation,'notes');assert.equal(h.requests[1].notes,'我自己的思考与待办。');assert(h.requests.every(r=>r.endpoint.endsWith('/annotations')));
  (h.w as any).__reopen();await h.wait(()=>!!h.w.document.querySelector('textarea'));await h.fill('');assert(!h.w.document.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled);h.submit();await h.wait(()=>(h.w as any).__saved===2);assert.equal(h.requests.at(-1).notes,'');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

test('one pencil editor saves title and notes together, preserves failed drafts, and never resubmits an untouched display title',async()=>{
 const h=await fixture(true,{text:'提取的视频文案可放进同一份笔记。',coverage:'complete'},false,false,true);try{
 assert.equal(h.w.document.querySelector('h2')!.textContent,'编辑标题与笔记');assert(h.w.document.querySelector('.source-transcript-tools'));const field=h.w.document.querySelector<HTMLInputElement>('.unified-title-field input')!;assert.equal(field.value,'当前芝士');await h.fill('我的补充和想法。');h.submit();await h.wait(()=>h.requests.length===1);assert.equal(h.requests[0].title,undefined);assert.equal(h.requests[0].operation,'notes');await h.wait(()=>h.w.document.querySelector('[role=alert]')!.textContent!.includes('暂时保存失败'));
 async function title(value:string){Object.getOwnPropertyDescriptor(h.w.HTMLInputElement.prototype,'value')!.set!.call(field,value);field.dispatchEvent(new h.w.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));}
 await title('🧀'.repeat(241));assert(h.w.document.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled);await title('  中文 🧀 标题  ');assert.equal(h.w.document.querySelector('textarea')!.value,'我的补充和想法。');h.submit();await h.wait(()=>(h.w as any).__saved===1);assert.equal(h.requests[1].title,'中文 🧀 标题');assert.equal(h.requests[1].notes,'我的补充和想法。');assert.equal(h.requests[1].operation,'notes');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
