import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import{JSDOM,VirtualConsole}from'jsdom';
const id='00000000-0000-0000-0000-000000000001',thread='00000000-0000-0000-0000-000000000002',hash='a'.repeat(64);
const bundle=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{WorkspaceQuestion}from'./app/workspace-question';const root=createRoot(document.getElementById('root'));window.__render=open=>root.render(<WorkspaceQuestion key={window.__history?.id} initial={window.__history} scope={{items:window.__items,ids:window.__ids||['${id}'],title:'界面设计资料'}} open={open} onClose={()=>window.__render(false)}/>);window.__unmount=()=>root.unmount();window.__render(true);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',platform:'browser',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
async function fixture(){const calls:any[]=[],errors:string[]=[],state={fail:false,hold:false,release:()=>{},conflict:false};const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const turn={question:'总结',answer:'保留清晰的信息层级。〔1〕',citations:[{chunk_id:'chunk',bookmark_id:id,title:'资料标题',quote:'保留清晰的信息层级。<script>private</script>',archive_url:'/document/'+id+'?version='+hash}]};const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){Object.assign(w,{AbortSignal,AbortController});w.HTMLElement.prototype.scrollTo=()=>{};w.fetch=(async(url,init)=>{calls.push({url,body:init?.body?JSON.parse(String(init.body)):null});if(state.hold)await new Promise<void>(r=>state.release=r);return Response.json(state.conflict?{error:'对话已更新'}:state.fail?{error:'服务暂不可用'}:String(url).includes('?id=')?{conversation:{scope_ids:[id],turns:[turn],version:2}}:{answer:turn.answer,citations:turn.citations,conversation_id:thread,version:1},{status:state.conflict?409:state.fail?503:200});})as typeof fetch;}});dom.window.eval((await bundle).outputFiles[0].text);const wait=async(check:()=>unknown)=>{for(let i=0;i<200;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('UI wait: '+dom.window.document.body.textContent)};await wait(()=>!!dom.window.document.querySelector('textarea'));await new Promise(r=>setTimeout(r,30));const type=async(text:string)=>{const field=dom.window.document.querySelector('textarea')!;Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype,'value')!.set!.call(field,text);field.dispatchEvent(new dom.window.Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,20));};const submit=()=>dom.window.document.querySelector('form')!.dispatchEvent(new dom.window.Event('submit',{bubbles:true,cancelable:true}));return{w:dom.window,calls,state,errors,wait,type,submit,cleanup(){(dom.window as any).__unmount();dom.window.close();}};}
test('scoped questions show their range and expand literal evidence in place without a new page',async()=>{const h=await fixture();try{await h.type('总结');h.submit();await h.wait(()=>!!h.w.document.querySelector('.question-citations'));assert.deepEqual(h.calls[0].body.scope_ids,[id]);const citation=h.w.document.querySelector('details')!;h.w.document.querySelector<HTMLButtonElement>('.question-ref')!.click();assert(citation.open);assert.match(citation.querySelector('blockquote')!.textContent!,/<script>/);assert.equal(citation.querySelector('script'),null);assert.equal(citation.querySelector('a')!.getAttribute('target'),null);assert.match(h.w.document.querySelector('.question-scope')!.textContent!,/所选 1 条/);assert.deepEqual(h.errors,[]);}finally{h.cleanup();}});
test('failure preserves the question; duplicate submits are blocked and stopping ignores late responses',async()=>{const h=await fixture();try{h.state.fail=true;await h.type('保留这个问题');h.submit();await h.wait(()=>!!h.w.document.querySelector('[role=alert]'));assert.equal(h.w.document.querySelector('textarea')!.value,'保留这个问题');h.state.fail=false;h.state.hold=true;h.submit();h.submit();await h.wait(()=>h.calls.length===2);[...h.w.document.querySelectorAll<HTMLButtonElement>('button')].find(n=>n.textContent==='停止等待')!.click();await h.wait(()=>!h.w.document.querySelector('textarea')!.disabled);h.state.release();await new Promise(r=>setTimeout(r,30));assert.equal(h.w.document.querySelector('.question-citations'),null);assert.equal(h.w.document.querySelector('textarea')!.value,'保留这个问题');(h.w as any).__render(false);await h.wait(()=>!h.w.document.querySelector('[role=dialog]'));(h.w as any).__render(true);await h.wait(()=>!!h.w.document.querySelector('textarea'));assert.equal(h.w.document.querySelector('textarea')!.value,'保留这个问题');assert.deepEqual(h.errors,[]);}finally{h.cleanup();}});

test('a version conflict reloads the same scoped conversation while preserving an unsent followup',async()=>{const h=await fixture();try{await h.type('总结');h.submit();await h.wait(()=>!!h.w.document.querySelector('.question-citations'));h.state.conflict=true;await h.type('继续这个问题');h.submit();await h.wait(()=>[...h.w.document.querySelectorAll('button')].some(n=>n.textContent==='载入最新对话'));h.state.conflict=false;[...h.w.document.querySelectorAll<HTMLButtonElement>('button')].find(n=>n.textContent==='载入最新对话')!.click();await h.wait(()=>h.w.document.querySelector('[role=alert]')?.textContent?.includes('已载入'));assert.equal(h.w.document.querySelector('textarea')!.value,'继续这个问题');h.submit();await h.wait(()=>h.calls.length===4);assert.equal(h.calls[3].body.expected_version,2);assert.deepEqual(h.calls[3].body.scope_ids,[id]);assert.deepEqual(h.errors,[]);}finally{h.cleanup();}});

test('starting a fresh conversation preserves the unsent question and keeps the explicit material scope',async()=>{const h=await fixture();try{await h.type('总结');h.submit();await h.wait(()=>!!h.w.document.querySelector('.question-citations'));await h.type('另一个问题');[...h.w.document.querySelectorAll<HTMLButtonElement>('button')].find(n=>n.textContent==='新对话')!.click();await h.wait(()=>!h.w.document.querySelector('.question-citations'));assert.equal(h.w.document.querySelector('textarea')!.value,'另一个问题');h.submit();await h.wait(()=>h.calls.length===2);assert.equal(h.calls[1].body.conversation_id,undefined);assert.deepEqual(h.calls[1].body.scope_ids,[id]);assert.deepEqual(h.errors,[]);}finally{h.cleanup();}});

test('research prompts only prefill an empty multi-source question and wait for confirmation',async()=>{
 const h=await fixture();
 try{
  const w=h.w as any;
  assert.equal(w.document.querySelector('.research-prompts'),null);
  w.__ids=[id,'22222222-2222-4222-8222-222222222222'];
  w.__render(true);
  await h.wait(()=>w.document.querySelector('.research-prompts'));
  w.document.querySelector('.research-prompts button').click();
  await h.wait(()=>w.document.querySelector('textarea').value.includes('梳理'));
  assert.equal(h.calls.length,0);
  assert.equal(w.document.querySelector('.research-prompts'),null);
  h.submit();
  await h.wait(()=>h.calls.length);
  assert.deepEqual(h.calls[0].body.scope_ids,w.__ids);
 }finally{h.cleanup();}
});
test('a research selection saves only confirmed members, without starting AI',async()=>{
 const h=await fixture();
 try{
  const w=h.w as any,d=w.document;
  w.__ids=[id,thread];w.__items=[{id,title:'资料一'},{id:thread,title:'资料二'}];
  w.__render(true);
  await h.wait(()=>d.querySelector('.question-scope button'));
  d.querySelector('.question-scope button').click();
  await h.wait(()=>d.querySelector('.research-member'));
  d.querySelector('.research-member').click();
  await h.wait(()=>d.querySelector('[aria-pressed=false]'));
  assert.equal(h.calls.length,0);
  d.querySelector('.research-save button').click();
  await h.wait(()=>d.querySelector('a[href^="/write?id="]'));
  assert.equal(h.calls[0].url,'/api/workspace');
  assert.equal(h.calls[0].body.kind,'collection');
  assert.deepEqual(h.calls[0].body.references,[{target_id:thread,relation:'reference'}]);
 }finally{h.cleanup();}
});
test('editable research output keeps source links and waits for explicit save',async()=>{
 const h=await fixture();
 try{
  await h.type('总结');h.submit();
  const d=h.w.document;
  await h.wait(()=>d.querySelector('article>.app-action'));
  d.querySelector<HTMLButtonElement>('article>.app-action')!.click();
  await h.wait(()=>d.querySelector('.research-draft'));
  assert.match(d.querySelector('textarea')!.value,/〔1〕资料标题/);
  await h.type('我的结论〔1〕');
  assert.equal(h.calls.length,1);
  d.querySelector<HTMLButtonElement>('.research-save button')!.click();
  await h.wait(()=>h.calls.length===2);
  assert.equal(h.calls[1].body.content,'我的结论〔1〕');
  assert.deepEqual(h.calls[1].body.references,[{target_id:id,relation:'reference'}]);
 }finally{h.cleanup();}
});
test('old topic scopes are readable but cannot send prior context into changed materials',async()=>{
 const h=await fixture();
 try{
  const w=h.w as any,d=w.document;
  w.__history={id:thread,scope_ids:[id,thread],version:1,turns:[{question:'之前的问题',answer:'旧资料',citations:[]}]};
  w.__render(true);
  await h.wait(()=>d.querySelector('article'));
  assert.match(d.body.textContent,/旧资料/);
  assert.equal(d.querySelector('textarea'),null);
  d.querySelector('.question-header-actions button').click();
  await h.wait(()=>d.querySelector('textarea'));
  await h.type('新问题');h.submit();
  await h.wait(()=>h.calls.length);
  assert.equal(h.calls[0].body.conversation_id,undefined);
  assert.deepEqual(h.calls[0].body.scope_ids,[id]);
 }finally{h.cleanup();}
});

test('insight action runs once on the visible scope and allows ordinary followups',async()=>{
 const h=await fixture();
 try{
  const w=h.w as any;
  w.__ids=[id,'22222222-2222-4222-8222-222222222222'];w.__render(true);
  await h.wait(()=>w.document.querySelector('.insight-start'));
  assert.equal(h.calls.length,0);
  w.document.querySelector('.insight-start').click();
  await h.wait(()=>w.document.querySelector('.question-citations'));
  assert.equal(h.calls[0].body.operation,'insight');
  assert.deepEqual(h.calls[0].body.scope_ids,w.__ids);
  await h.type('核对日期');h.submit();await h.wait(()=>h.calls.length===2);
  assert.equal(h.calls[1].body.operation,undefined);
  assert.equal(h.calls[1].body.conversation_id,thread);
 }finally{h.cleanup();}
});
