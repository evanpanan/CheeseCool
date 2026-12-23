import test from 'node:test';import assert from 'node:assert/strict';import {build}from'esbuild';import {JSDOM,VirtualConsole}from'jsdom';
const code=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{WorkspaceInput}from'./app/workspace-input';import{WorkspaceActivity}from'./app/workspace-activity';const catalog={bookmarks:[{id:'one',title:'马斯克',tags:[]}],topics:[]};function Harness(){const[search,setSearch]=React.useState(null);window.__exitSearch=()=>setSearch(null);const result=React.useCallback(r=>{window.__results.push(r);setSearch(r)},[]);return <WorkspaceActivity value={{search,clearSearch:()=>setSearch(null),catalog,locateBookmark:id=>window.__located.push(id)}}><WorkspaceInput onResult={result}/></WorkspaceActivity>}const root=createRoot(document.getElementById('root'));window.__unmount=()=>root.unmount();root.render(<Harness/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'mock-search',setup(b){b.onResolve({filter:/^next\/navigation$/},()=>({path:'router',namespace:'stub'}));b.onResolve({filter:/^\.\/actions$/},a=>a.importer.endsWith('workspace-input.tsx')?{path:'actions',namespace:'stub'}:undefined);b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:a.path==='router'?'export const useRouter=()=>({push(){}})':'export async function submitWorkspace(_,form){const query=String(form.get("url"));window.__submitted.push(query);if(window.__failSearch)return{kind:"search",error:"搜索暂时失败"};return{kind:"search",ok:true,query,bookmarks:[],edges:[]}}'}));}}]});
test('plain Enter submits a search, explicit arrow selection opens one bookmark, and IME Enter does not submit',async()=>{
 const errors:string[]=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){Object.assign(w,{__submitted:[],__located:[],__results:[]});w.matchMedia=()=>({matches:true})as any;}});
 const w=dom.window as any;async function wait(check:()=>boolean){for(let i=0;i<120;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error(errors.join()+' '+w.document.body.textContent);}
 try{w.eval((await code).outputFiles[0].text);await wait(()=>!!w.document.querySelector('input'));const input=w.document.querySelector('input');
  const expanded=()=>w.document.querySelector('form').dataset.expanded;
  assert.equal(expanded(),'false');
  input.focus();await wait(()=>expanded()==='true');
  w.document.body.dispatchEvent(new w.Event('pointerdown',{bubbles:true}));
  await wait(()=>expanded()==='false');
  input.focus();await wait(()=>expanded()==='true');
  w.dispatchEvent(new w.Event('cheesecool:workspace-outside'));
  await wait(()=>expanded()==='false');
  const type=async(value:string)=>{input.focus();Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(()=>!!w.document.querySelector('[role=listbox]'));};const key=(key:string,isComposing=false)=>input.dispatchEvent(new w.KeyboardEvent('keydown',{key,isComposing,bubbles:true,cancelable:true}));
  await type('马斯克');
  assert.equal(input.getAttribute('aria-activedescendant'),null);
  assert.equal(w.document.querySelector('[role=option][aria-selected=true]'),null);
  const clear=w.document.querySelector('.composer-clear');
  clear.focus();
  assert.equal(clear.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})),true);
  assert.equal(w.__submitted.length,0);
  input.focus();key('Enter',true);await new Promise(r=>setTimeout(r,10));assert.equal(w.__submitted.length,0);key('Enter');await wait(()=>w.__results.length===1);assert.deepEqual([...w.__submitted],['马斯克']);assert.equal(w.__located.length,0);assert.equal(w.document.querySelector('[role=listbox]'),null);assert.equal(input.value,'马斯克');await wait(()=>expanded()==='false');assert.equal(input.value,'马斯克');w.__exitSearch();await new Promise(r=>setTimeout(r,20));assert.equal(input.value,'马斯克');w.document.querySelector('[aria-label="清空输入与搜索"]').click();await new Promise(r=>setTimeout(r,20));assert.equal(input.value,'');
  await type('马斯');key('ArrowDown');
  await wait(()=>input.getAttribute('aria-activedescendant')==='workspace-command-0');
  key('ArrowUp');await new Promise(r=>setTimeout(r,10));key('ArrowDown');await new Promise(r=>setTimeout(r,10));key('Enter');await wait(()=>w.__located.length===1);assert.equal(w.__located[0],'one');assert.equal(w.__submitted.length,1);assert.equal(input.value,'马斯');
  await type('旧搜索');key('Enter');await wait(()=>w.__results.length===2);
  const retryObserver = new w.MutationObserver(() => {
    const retry = w.document.querySelector('.search-retry');
    if (!retry) return;
    retryObserver.disconnect();
    w.__previousFeedback = w.document.querySelector('#capture-feedback').textContent;
    w.__failedQuery = input.value;
    w.__failSearch = false;
    retry.click();
    retry.click(); // A second click in the same tick must not duplicate the request.
  });
  retryObserver.observe(w.document.querySelector('form'), {childList:true,subtree:true});
  w.__failSearch=true;await type('新搜索');key('Enter');await wait(()=>w.__results.length===3);
  assert.equal(w.__failedQuery,'新搜索');assert.match(w.__previousFeedback,/仍显示「旧搜索」/);
  assert.deepEqual([...w.__submitted],['马斯克','旧搜索','新搜索','新搜索']);
  assert.equal(w.__results[2].query,'新搜索');assert.equal(w.document.querySelector('.search-retry'),null);
  assert.deepEqual(errors,[]);
 }finally{w.__unmount?.();w.close();}
});

test('voice is a standalone target and opening it preserves the current search draft',async()=>{
 const {window:w}=new JSDOM('<div id="root"></div>',{url:'https://cheese.test',runScripts:'outside-only'}) as any;
 w.matchMedia=()=>({matches:true});
 const wait=async(condition:()=>boolean)=>{
  for(let i=0;i<120;i++){if(condition())return;await new Promise(r=>setTimeout(r,10));}
  assert.fail('timed out waiting for workspace');
 };
 try{
  w.eval((await code).outputFiles[0].text);
  await wait(()=>w.document.querySelector('.voice-entry'));
  const button=w.document.querySelector('.voice-entry'),input=w.document.querySelector('input');
  assert.equal(button.closest('form'),null);
  input.focus();
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value')!.set!.call(input,'星群');
  input.dispatchEvent(new w.Event('input',{bubbles:true}));
  await wait(()=>w.document.querySelector('[role=listbox]'));
  assert.equal(w.document.querySelector('.voice-entry'),button);
  button.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true,cancelable:true}));
  assert.equal(w.document.activeElement,input);
  button.click();
  await wait(()=>w.document.querySelector('dialog'));
  assert.equal(input.value,'星群');
  assert.equal(w.document.querySelector('[role=listbox]'),null);
 }finally{w.__unmount?.();w.close();}
});
