import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import{JSDOM,VirtualConsole}from'jsdom';
const id='00000000-0000-0000-0000-000000000002',other='00000000-0000-0000-0000-000000000003';
const bundle=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{BookmarkExport}from'./app/bookmark-export';function App(){const[open,setOpen]=React.useState(true);return open?<BookmarkExport item={{id:'${id}',title:'用户的标题'}} candidates={[{id:'${id}',title:'用户的标题'},{id:'${other}',title:'另一条资料'}]} initialMode="ai" onClose={()=>setOpen(false)}/>:null}createRoot(document.getElementById('root')).render(<App/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
async function fixture(options:{clipboardDenied?:boolean;share?:'success'|'cancel';delay?:boolean}={}){
 const calls:any[]=[],copied:string[]=[],shared:any[]=[],pending:(()=>void)[]=[],errors:string[]=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.AbortSignal=AbortSignal as any;w.AbortController=AbortController as any;Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async(text:string)=>{if(options.clipboardDenied)throw Error('denied');copied.push(text);}}});if(options.share)Object.defineProperty(w.navigator,'share',{value:async(data:any)=>{shared.push(data);if(options.share==='cancel')throw new w.DOMException('cancelled','AbortError');}});w.fetch=(async(_url,init)=>{const body=JSON.parse(String(init?.body));calls.push(body);if(options.delay&&calls.length>1)await new Promise<void>(r=>pending.push(r));return Response.json({items:body.ids.map((valueId:string)=>({id:valueId,title:valueId===id?'用户的标题':'所选标题',tags:[],summary:'已保存的 AI 摘要',summaryKind:'ai',original:body.includeOriginal?'保留的原文内容':undefined,notes:body.includeNotes?'私人笔记不应默认分享':undefined,scope:'已有资料摘录'})),warnings:[]});})as typeof fetch;}});
 dom.window.eval((await bundle).outputFiles[0].text);async function wait(check:()=>boolean){for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('export UI state did not settle: '+errors.join(','));}
 const w=dom.window;await wait(()=>!!w.document.querySelector('textarea')?.value.includes('AI 摘要'));
 const primary=()=>w.document.querySelector<HTMLButtonElement>('footer button[data-emphasis=primary]')!,status=()=>w.document.querySelector('[role=status]')!.textContent!;
 return{dom,w,calls,copied,shared,pending,errors,wait,primary,status};
}
test('preview never copies automatically, excludes notes by default, and copy contains the exact shown reference and task',async()=>{
 const h=await fixture();try{
  assert.equal(h.copied.length,0);assert.equal(h.calls[0].includeNotes,false);assert(!h.w.document.querySelector('textarea')!.value.includes('私人笔记'));
  const input=h.w.document.querySelector<HTMLInputElement>('.bookmark-export-goal input')!;Object.getOwnPropertyDescriptor(h.w.HTMLInputElement.prototype,'value')!.set!.call(input,'参考资料设计页面');input.dispatchEvent(new h.w.Event('input',{bubbles:true}));await h.wait(()=>h.w.document.querySelector('textarea')!.value.includes('参考资料设计页面'));
  h.primary().click();await h.wait(()=>h.status().includes('已复制'));assert.equal(h.copied.length,1);assert.equal(h.copied[0],h.w.document.querySelector('textarea')!.value);assert.match(h.status(),/已复制/);assert.equal(h.w.location.href,'https://cheese.test/');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('private note opt-out immediately disables stale exports until the new safe preview arrives',async()=>{
 const h=await fixture({delay:true});try{
  const notes=h.w.document.querySelectorAll<HTMLInputElement>('.bookmark-export-options input')[1];notes.click();await h.wait(()=>h.pending.length===1);h.pending.shift()!();await h.wait(()=>h.w.document.querySelector('textarea')!.value.includes('私人笔记'));
  notes.click();await h.wait(()=>h.pending.length===1);assert(h.primary().disabled);h.primary().click();assert.equal(h.copied.length,0);h.pending.shift()!();await h.wait(()=>!h.primary().disabled);assert(!h.w.document.querySelector('textarea')!.value.includes('私人笔记'));h.primary().click();await h.wait(()=>h.copied.length===1);assert(!h.copied[0].includes('私人笔记'));
 }finally{h.dom.window.close();}
});
test('users can add another saved item to a bundle and share is always an explicit action',async()=>{
 const h=await fixture({share:'success'});try{
  h.w.document.querySelector<HTMLButtonElement>('.bookmark-export-disclosure')!.click();await h.wait(()=>!!h.w.document.querySelector('.bookmark-export-choices input'));h.w.document.querySelector<HTMLInputElement>('.bookmark-export-choices input')!.click();await h.wait(()=>h.calls.length===2);await h.wait(()=>!h.primary().disabled);assert.deepEqual(h.calls[1].ids,[id,other]);
  h.w.document.querySelectorAll<HTMLButtonElement>('.bookmark-export-modes button')[1].click();await h.wait(()=>h.primary().textContent==='分享资料');assert.equal(h.shared.length,0);assert(!h.w.document.querySelector('textarea')!.value.includes('使用要求'));h.primary().click();await h.wait(()=>h.status().includes('已交给系统分享'));assert.equal(h.shared.length,1);assert.equal(h.shared[0].text,h.w.document.querySelector('textarea')!.value);assert(!h.shared[0].url);assert.match(h.status(),/已交给系统分享/);
 }finally{h.dom.window.close();}
});
test('cancelled system sharing is not reported as success and denied clipboard falls back to selectable text',async()=>{
 const h=await fixture({share:'cancel',clipboardDenied:true});try{
  h.primary().click();await h.wait(()=>h.status().includes('未能自动复制'));const field=h.w.document.querySelector('textarea')!;assert.equal(field.selectionEnd,field.value.length);assert.equal(h.copied.length,0);
  h.w.document.querySelectorAll<HTMLButtonElement>('.bookmark-export-modes button')[1].click();await h.wait(()=>h.primary().textContent==='分享资料');h.primary().click();await h.wait(()=>h.shared.length===1);await new Promise(r=>setTimeout(r,20));assert.equal(h.status(),'');assert(!h.primary().disabled);
 }finally{h.dom.window.close();}
});

test('browsers without system sharing explicitly copy the human-readable bundle instead',async()=>{
 const h=await fixture();try{
  h.w.document.querySelectorAll<HTMLButtonElement>('.bookmark-export-modes button')[1].click();await h.wait(()=>h.primary().textContent==='复制资料');assert.equal(h.copied.length,0);h.primary().click();await h.wait(()=>h.status().includes('分享内容已复制'));assert.equal(h.copied.length,1);assert(!h.copied[0].includes('使用要求'));assert(h.copied[0].includes('保留的原文内容'));
 }finally{h.dom.window.close();}
});
