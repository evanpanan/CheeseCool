import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import{JSDOM,VirtualConsole}from'jsdom';
const bundle=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{CollectionSharePanel}from'./app/collection-share-panel';import{setShareCategories}from'./lib/share-categories';window.__setCategories=setShareCategories;if(window.__categories)setShareCategories(window.__categories);const root=createRoot(document.getElementById('root'));window.__unmount=()=>root.unmount();root.render(<CollectionSharePanel onClose={()=>window.__closed=true} selection={window.__selection}/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
async function fixture(options:{selection?:boolean|'search'|'tag';history?:boolean;failLoad?:boolean;failCreate?:boolean;hold?:boolean;categories?:boolean;denyClipboard?:boolean;missingClipboard?:boolean;failRevoke?:boolean;emptyTags?:boolean;failTags?:boolean}={}){
 const calls:any[]=[],copies:string[]=[],errors:string[]=[],state={closed:false,failTags:options.failTags,failLoad:options.failLoad,failCreate:options.failCreate,hold:options.hold,denyClipboard:options.denyClipboard,failRevoke:options.failRevoke,release:()=>{},shares:options.history?[{id:'old',url:'https://cheese.test/s/old',title:'以前分享的星群',item_count:9,revoked_at:null}]:[]as any[]};const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){if(options.categories)(w as any).__categories=[{scope:{kind:'category',key:'tag:设计',ids:['a','b'],links:[]},title:'设计',count:2,items:[{id:'a',title:'分类第一条'},{id:'b',title:'分类第二条'}]}];if(options.selection)(w as any).__selection={scope:options.selection==='tag'?{kind:'tag',key:'tag:设计'}:options.selection==='search'?{kind:'items',ids:['root','neighbor']}:{kind:'neighborhood',id:'root',ids:['root','neighbor'],links:[{source:'root',target:'neighbor',score:.8,kind:'semantic'}]},title:options.selection==='search'?'“马斯克”的搜索结果':'中心芝士',count:2,items:[{id:'root',title:'中心芝士'},{id:'neighbor',title:'直接关联'}]};w.matchMedia=()=>({matches:false})as any;Object.defineProperty(w.navigator,'clipboard',{value:options.missingClipboard?undefined:{writeText:async(text:string)=>{if(state.denyClipboard)throw new w.DOMException('Permission denied','NotAllowedError');copies.push(text);}}});w.fetch=(async(url,init)=>{const body=init?.body?JSON.parse(String(init.body)):null;calls.push({url,body});if(String(url).includes('/api/library')){if(state.failTags){state.failTags=false;return Response.json({error:'标签读取失败'},{status:503});}return Response.json({tags:options.emptyTags?[]:[{key:'tag:设计',label:'设计'}]});}if(String(url).includes('bookmark-export'))return Response.json({text:'完整资料\n正文：完整的已保存内容'});if(body?.operation==='revoke'){if(state.failRevoke){state.failRevoke=false;return Response.json({error:'停用失败，请重试'},{status:503});}state.shares=state.shares.filter(s=>s.id!==body.id);return Response.json({ok:true});}if(init?.method==='POST'){if(state.failCreate){state.failCreate=false;return Response.json({error:'暂时无法生成链接，请重试'},{status:503});}if(state.hold)await new Promise<void>(r=>{state.release=r;state.hold=false;});const share={id:'new',url:'https://cheese.test/s/new',title:'刚创建的星群',item_count:body.scope.kind==='all'?100:2,revoked_at:null};state.shares.push(share);return Response.json({url:share.url,count:share.item_count});}if(state.failLoad){state.failLoad=false;return Response.json({error:'暂时无法读取星群'},{status:503});}if(String(url).includes('mode=manage'))return Response.json({shares:state.shares});return Response.json({total:100,groups:[{key:'tag:设计',label:'设计',count:12}],shares:state.shares});})as typeof fetch;}});
 const w=dom.window;w.eval((await bundle).outputFiles[0].text);async function wait(check:()=>boolean){for(let i=0;i<150;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('sharing did not settle: '+errors.join()+w.document.body.textContent);}
 await wait(()=>!!w.document.querySelector('[role=dialog]'));const primary=()=>w.document.querySelector<HTMLButtonElement>('footer button')!,click=async(selector:string)=>{w.document.querySelector<HTMLButtonElement>(selector)!.click();await new Promise(r=>setTimeout(r,10));};return{dom,w,calls,copies,state,errors,wait,primary,click,cleanup(){(w as any).__unmount();w.close();}};
}
test('human sharing stays compact by default and complete AI export is an explicitly separate action',async()=>{const h=await fixture();try{await h.wait(()=>!h.primary().disabled);assert.equal(h.w.document.querySelector('.collection-recipient button')?.getAttribute('aria-selected'),'true');assert.equal(h.w.document.querySelector('.collection-scope-list'),null);assert.equal(h.w.document.querySelector('textarea'),null);assert.match(h.w.document.querySelector('.collection-note-choice')!.textContent!,/包含我的笔记.*个人笔记.*阅读批注.*默认不分享/);assert.equal(h.w.document.querySelector('[role=switch]')!.getAttribute('aria-checked'),'false');assert(h.w.document.querySelector('.collection-scope-card')!.textContent!.includes('100 条芝士'));h.primary().click();await h.wait(()=>!!h.w.document.querySelector('.collection-created input'));await h.click('[aria-label="复制链接"]');await h.wait(()=>h.copies.length===1);assert.equal(h.copies[0],'https://cheese.test/s/new');assert(!h.calls.some(c=>String(c.url).includes('bookmark-export')));assert.equal(h.w.document.querySelector('.collection-history-row'),null);
 await h.click('.collection-recipient button:nth-child(2)');await h.wait(()=>h.primary().textContent==='复制给 AI');assert.equal(h.w.document.querySelector('.collection-created'),null);assert.equal(h.w.document.querySelector('[role=switch]'),null);h.primary().click();await h.wait(()=>h.copies.length===2);assert.match(h.copies[1],/完整资料/);assert.equal(h.calls.filter(c=>String(c.url).includes('bookmark-export')).length,1);assert.equal(h.w.document.querySelector('textarea'),null);assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}});
test('node previews and scope choices are disclosed on demand while the default remains the direct constellation',async()=>{const h=await fixture({selection:true});try{await h.wait(()=>!h.w.document.querySelector('.collection-loading'));assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/中心芝士.*当前关联星群.*2 条芝士/);assert.equal(h.w.document.querySelector('.collection-selection-items ul'),null);await h.click('.collection-selection-items button');await h.wait(()=>!!h.w.document.querySelector('.collection-selection-items ul'));assert.match(h.w.document.querySelector('.collection-selection-items ul')!.textContent!,/直接关联/);await h.click('.collection-section-label button');await h.wait(()=>!!h.w.document.querySelector('.collection-scope-list'));assert.match(h.w.document.querySelector('.collection-scope-list [aria-pressed=true]')!.textContent!,/当前关联星群/);await h.click('.collection-scope-list button:nth-child(2)');await h.wait(()=>!h.w.document.querySelector('.collection-scope-list'));assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/100 条芝士/);await h.click('.collection-section-label button');await h.click('.collection-scope-list button');await h.wait(()=>!h.w.document.querySelector('.collection-scope-list'));h.primary().click();await h.wait(()=>h.calls.some(c=>c.body?.includeNotes===false));const body=h.calls.find(c=>c.body?.includeNotes===false)!.body;assert.equal(body.scope.kind,'neighborhood');assert.deepEqual(body.scope.ids,['root','neighbor']);assert.equal(body.includeNotes,false);}finally{h.cleanup();}});
test('share management lives in its own tab, copies the correct link and confirms revocation inline',async()=>{const h=await fixture({history:true});try{await h.wait(()=>!h.primary().disabled);assert.equal(h.w.document.querySelector('.collection-existing'),null);await h.click('.collection-recipient button:nth-child(3)');assert.equal(h.w.document.querySelector('.collection-section-label'),null);assert.equal(h.w.document.querySelector('footer'),null);await h.wait(()=>!!h.w.document.querySelector('.collection-history-row'));await h.click('[aria-label="复制链接：以前分享的星群"]');await h.wait(()=>h.copies.length===1);assert.equal(h.copies[0],'https://cheese.test/s/old');await h.click('[aria-label="停用链接：以前分享的星群"]');await h.wait(()=>!!h.w.document.querySelector('.collection-revoke'));await h.click('.collection-revoke button');await h.wait(()=>!h.w.document.querySelector('.collection-revoke'));assert(!h.calls.some(c=>c.body?.operation==='revoke'));await h.click('[aria-label="停用链接：以前分享的星群"]');await h.click('.collection-revoke button:last-child');await h.wait(()=>h.calls.some(c=>c.body?.operation==='revoke'));assert.equal(h.calls.find(c=>c.body?.operation==='revoke')!.body.id,'old');await h.wait(()=>!h.w.document.querySelector('.collection-existing'));assert.match(h.w.document.querySelector('.collection-notice')!.textContent!,/已停用/);}finally{h.cleanup();}});
test('loading and generation failures are recoverable, note choices persist, and rapid clicks cannot publish twice',async()=>{const h=await fixture({failLoad:true,failCreate:true});try{await h.wait(()=>!!h.w.document.querySelector('[role=alert] button'));assert(h.primary().disabled);await h.click('[role=alert] button');await h.wait(()=>!h.primary().disabled);await h.click('[role=switch]');assert.equal(h.w.document.querySelector('[role=switch]')!.getAttribute('aria-checked'),'true');h.primary().click();await h.wait(()=>!!h.w.document.querySelector('[role=alert]'));assert.match(h.w.document.querySelector('[role=alert]')!.textContent!,/生成链接/);assert.equal(h.w.document.querySelector('[role=switch]')!.getAttribute('aria-checked'),'true');h.state.hold=true;h.primary().click();h.primary().click();await h.wait(()=>h.primary().getAttribute('aria-busy')==='true');assert.match(h.primary().textContent!,/正在生成链接/);const creates=h.calls.filter(c=>c.body?.includeNotes!==undefined);assert.equal(creates.length,2);assert(creates.every(c=>c.body.includeNotes===true));h.state.release();await h.wait(()=>!!h.w.document.querySelector('.collection-created input'));assert.equal(h.w.document.querySelector('[role=alert]'),null);}finally{h.cleanup();}});

test('the top-level picker uses the sidebar category membership rather than broader shared-tag counts',async()=>{const h=await fixture({categories:true});try{await h.wait(()=>!h.primary().disabled);await h.click('.collection-section-label button');const option=[...h.w.document.querySelectorAll<HTMLButtonElement>('.collection-scope-list button')].find(b=>b.textContent!.includes('设计'))!;assert.match(option.textContent!,/2 条/);assert(!option.textContent!.includes('12 条'));option.click();await h.wait(()=>h.w.document.querySelector('.collection-scope-card')!.textContent!.includes('2 条芝士'));await h.click('.collection-selection-items button');assert.match(h.w.document.querySelector('.collection-selection-items ul')!.textContent!,/分类第二条/);h.primary().click();await h.wait(()=>h.calls.some(c=>c.body?.scope?.kind==='category'));const body=h.calls.find(c=>c.body?.scope?.kind==='category')!.body;assert.equal(body.scope.key,'tag:设计');assert.deepEqual(body.scope.ids,['a','b']);}finally{h.cleanup();}});

test('management tabs support keyboard navigation, preserve creation choices and show a useful empty state',async()=>{const h=await fixture({selection:true});try{await h.wait(()=>!h.primary().disabled);await h.click('[role=switch]');const tabs=[...h.w.document.querySelectorAll<HTMLButtonElement>('[role=tab]')];assert.equal(tabs.length,3);tabs[0].focus();tabs[0].dispatchEvent(new h.w.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));await h.wait(()=>!!h.w.document.querySelector('.collection-management-empty'));assert.equal(h.w.document.activeElement,tabs[2]);assert.equal(tabs[2].getAttribute('aria-selected'),'true');assert.equal(tabs[2].tabIndex,0);assert.equal(tabs[0].tabIndex,-1);assert.equal(h.w.document.querySelector('[role=tabpanel]')!.getAttribute('aria-labelledby'),tabs[2].id);assert.equal(h.w.document.querySelector('footer'),null);await h.click('.collection-management-empty button');await h.wait(()=>!!h.w.document.querySelector('[role=switch]'));assert.equal(h.w.document.querySelector('[role=switch]')!.getAttribute('aria-checked'),'true');assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/中心芝士/);tabs[0].focus();tabs[0].dispatchEvent(new h.w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));await h.wait(()=>h.primary().textContent==='复制给 AI');assert.equal(h.w.document.activeElement,tabs[1]);assert.equal(h.w.document.querySelector('.collection-management'),null);assert.deepEqual(h.errors,[]);}finally{h.cleanup();}});


test('denied copying of the current link selects the rendered creation field and a later success clears the fallback notice',async()=>{
 const h=await fixture({denyClipboard:true});try{
  await h.wait(()=>!h.primary().disabled);h.primary().click();
  await h.wait(()=>!!h.w.document.querySelector('.collection-created input'));
  const field=h.w.document.querySelector<HTMLInputElement>('[aria-label="分享链接"]')!;
  await h.click('[aria-label="复制链接"]');
  await h.wait(()=>h.w.document.querySelector('.collection-notice')!.textContent!.includes('请长按'));
  assert.equal(h.w.document.activeElement,field);assert.equal(field.selectionStart,0);assert.equal(field.selectionEnd,field.value.length);
  assert.equal(h.w.document.querySelector('.collection-manual-link'),null);assert.equal(h.copies.length,0);
  assert.match(h.w.document.querySelector('.collection-created-heading')!.textContent!,/链接已就绪/);
  h.state.denyClipboard=false;await h.click('[aria-label="复制链接"]');
  await h.wait(()=>h.w.document.querySelector('.collection-created-heading')!.textContent!.includes('链接已复制'));
  assert.equal(h.w.document.querySelector('.collection-notice')!.textContent,'');assert.deepEqual(h.copies,['https://cheese.test/s/new']);
 }finally{h.cleanup();}
});

for(const missingClipboard of [false,true])test(`management copying the just-created link has a focused fallback and visible success notice (clipboard missing: ${missingClipboard})`,async()=>{
 const h=await fixture({denyClipboard:true,missingClipboard});try{
  await h.wait(()=>!h.primary().disabled);h.primary().click();
  await h.wait(()=>!!h.w.document.querySelector('.collection-created input'));
  await h.click('[role=tab]:nth-child(3)');
  assert.equal(h.w.document.querySelector('[aria-label="分享链接"]'),null);
  await h.click('[aria-label="复制链接：刚创建的星群"]');
  await h.wait(()=>!!h.w.document.querySelector('.collection-manual-link'));
  const field=h.w.document.querySelector<HTMLInputElement>('.collection-manual-link')!;
  assert.equal(field.value,'https://cheese.test/s/new');assert.equal(h.w.document.activeElement,field);
  assert.equal(field.selectionStart,0);assert.equal(field.selectionEnd,field.value.length);
  assert.match(h.w.document.querySelector('.collection-notice')!.textContent!,/请长按/);assert.equal(h.copies.length,0);
  if(!missingClipboard){
   h.state.denyClipboard=false;await h.click('[aria-label="复制链接：刚创建的星群"]');
   await h.wait(()=>h.w.document.querySelector('.collection-notice')!.textContent==='链接已复制');
   assert.equal(h.w.document.querySelector('.collection-manual-link'),null);assert.deepEqual(h.copies,['https://cheese.test/s/new']);
   h.state.denyClipboard=true;await h.click('[aria-label="复制链接：刚创建的星群"]');
   await h.wait(()=>!!h.w.document.querySelector('.collection-manual-link'));
   assert.match(h.w.document.querySelector('.collection-notice')!.textContent!,/请长按/);
  }
  await h.click('[aria-label="停用链接：刚创建的星群"]');await h.click('.collection-revoke button:last-child');
  await h.wait(()=>h.w.document.querySelector('.collection-notice')!.textContent==='链接已停用');
  assert.equal(h.w.document.querySelector('.collection-manual-link'),null);
  assert.equal(h.w.document.querySelector('.collection-existing'),null);
  await h.click('[role=tab]:first-child');assert.equal(h.w.document.querySelector('.collection-created'),null);
  assert.equal(h.primary().textContent,'创建分享链接');assert.equal(h.w.document.querySelectorAll('[role=tab]').length,3);assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}
});

test('historical link fallback retains the exact URL on failed revocation and clears it only after successful revocation',async()=>{
 const h=await fixture({history:true,denyClipboard:true,failRevoke:true});try{
  await h.wait(()=>!h.primary().disabled);await h.click('[role=tab]:nth-child(3)');
  await h.click('[aria-label="复制链接：以前分享的星群"]');
  await h.wait(()=>!!h.w.document.querySelector('.collection-manual-link'));
  const field=h.w.document.querySelector<HTMLInputElement>('.collection-manual-link')!;
  assert.equal(field.value,'https://cheese.test/s/old');assert.equal(h.w.document.activeElement,field);
  assert.equal(field.selectionEnd,field.value.length);assert.match(h.w.document.querySelector('.collection-notice')!.textContent!,/请长按/);
  await h.click('[aria-label="停用链接：以前分享的星群"]');await h.click('.collection-revoke button:last-child');
  await h.wait(()=>!!h.w.document.querySelector('[role=alert]'));
  assert.equal(h.w.document.querySelector<HTMLInputElement>('.collection-manual-link')!.value,field.value);
  assert(h.w.document.querySelector('.collection-history-row'));
  await h.click('.collection-revoke button:last-child');
  await h.wait(()=>h.w.document.querySelector('.collection-notice')!.textContent==='链接已停用');
  assert.equal(h.w.document.querySelector('.collection-manual-link'),null);assert.equal(h.w.document.querySelector('.collection-history-row'),null);
  assert.equal(h.w.document.querySelector('[role=alert]'),null);assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}
});

test('successful management copies announce both current and historical URLs without relying on the hidden creation card',async()=>{
 const h=await fixture({history:true});try{
  await h.wait(()=>!h.primary().disabled);h.primary().click();
  await h.wait(()=>!!h.w.document.querySelector('.collection-created input'));
  await h.click('[role=tab]:nth-child(3)');
  for(const title of ['刚创建的星群','以前分享的星群']){
   await h.click(`[aria-label="复制链接：${title}"]`);
   await h.wait(()=>h.w.document.querySelector('.collection-notice')!.textContent==='链接已复制');
   assert.equal(h.w.document.querySelector('.collection-created'),null);assert.equal(h.w.document.querySelector('.collection-manual-link'),null);
  }
  assert.deepEqual(h.copies,['https://cheese.test/s/new','https://cheese.test/s/old']);assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}
});


test('search-result sharing keeps the entire explicit result set without adding neighbors or reverting to all bookmarks',async()=>{
 const h=await fixture({selection:'search'});try{
  await h.wait(()=>!h.primary().disabled);
  assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/搜索结果星群.*2 条芝士/);
  h.primary().click();await h.wait(()=>h.calls.some(c=>c.body?.includeNotes===false));
  const body=h.calls.find(c=>c.body?.includeNotes===false)!.body;
  assert.equal(body.scope.kind,'items');assert.deepEqual(body.scope.ids,['root','neighbor']);assert.equal(body.title,'“马斯克”的搜索结果');assert.equal(body.includeNotes,false);
  await h.wait(()=>!!h.w.document.querySelector('.collection-created input')&&!h.primary().disabled);
  await h.click('[role=tab]:nth-child(2)');h.primary().click();
  await h.wait(()=>h.calls.some(c=>String(c.url).includes('bookmark-export')));
  const ai=h.calls.find(c=>String(c.url).includes('bookmark-export'));
  assert.equal(ai.body.scope.kind,'items');assert.deepEqual(ai.body.scope.ids,['root','neighbor']);assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}
});

test('tag sharing resolves its complete count and scope rather than treating a displayed page as a constellation',async()=>{const h=await fixture({selection:'tag'});try{await h.wait(()=>!h.primary().disabled);assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/当前标签.*12 条芝士/);h.primary().click();await h.wait(()=>h.calls.some(c=>c.body?.scope?.kind==='tag'));assert.equal(h.calls.find(c=>c.body?.scope?.kind==='tag')!.body.scope.key,'tag:设计');assert.equal(h.w.document.querySelectorAll('[role=tab]').length,3);}finally{h.cleanup();}});


test('fallback tags load only on scope disclosure and explicit full-tag intent survives late graph categories',async()=>{
 const h=await fixture();try{
  await h.wait(()=>!h.primary().disabled);assert(!h.calls.some(c=>String(c.url).includes('/api/library')));
  await h.click('.collection-section-label button');await h.wait(()=>h.calls.some(c=>String(c.url).includes('facets=tags')));
  const option=[...h.w.document.querySelectorAll<HTMLButtonElement>('.collection-scope-list button')].find(b=>b.textContent!.includes('设计'))!;option.click();
  await h.wait(()=>h.w.document.querySelector('.collection-scope-card')!.textContent!.includes('12 条芝士'));
  assert(h.calls.some(c=>String(c.url).includes('?tag=tag%3A')));
  (h.w as any).__setCategories([{scope:{kind:'category',key:'tag:设计',ids:['a','b'],links:[]},title:'设计',count:2}]);
  await h.click('[role=tab]:nth-child(2)');assert.match(h.w.document.querySelector('.collection-scope-card')!.textContent!,/标签星群.*12 条芝士/);
  await h.click('.collection-section-label button');const categoryOption=h.w.document.querySelector('.collection-scope-list button:last-child')!;assert.equal(categoryOption.getAttribute('aria-pressed'),'false');assert.equal(categoryOption.querySelector('svg'),null);await h.click('.collection-section-label button');
  h.primary().click();await h.wait(()=>h.calls.some(c=>String(c.url).includes('bookmark-export')));
  assert.deepEqual(h.calls.find(c=>String(c.url).includes('bookmark-export')).body.scope,{kind:'tag',key:'tag:设计'});
  await h.click('[role=tab]:nth-child(3)');await h.wait(()=>h.calls.some(c=>String(c.url).includes('?mode=manage')));
  await h.click('[role=tab]:first-child');h.primary().click();await h.wait(()=>h.calls.some(c=>c.body?.includeNotes===false));
  assert.deepEqual(h.calls.find(c=>c.body?.includeNotes===false).body.scope,{kind:'tag',key:'tag:设计'});assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}
});
test('empty facets settle once and facet failures do not block link management or changing to all items',async()=>{
 for(const options of [{emptyTags:true},{failTags:true}]){const h=await fixture({...options,history:true});try{
  await h.wait(()=>!h.primary().disabled);await h.click('.collection-section-label button');
  await h.wait(()=>h.calls.some(c=>String(c.url).includes('/api/library'))&&!h.w.document.querySelector('.collection-loading'));
  if(options.emptyTags){await h.click('.collection-section-label button');await h.click('.collection-section-label button');assert.equal(h.calls.filter(c=>String(c.url).includes('/api/library')).length,1);}
  else{await h.wait(()=>!!h.w.document.querySelector('.collection-error button'));await h.click('.collection-error button');await h.wait(()=>h.calls.filter(c=>String(c.url).includes('/api/library')).length===2);}
  await h.click('[role=tab]:nth-child(3)');await h.wait(()=>!!h.w.document.querySelector('.collection-history-row'));
  assert(h.calls.some(c=>String(c.url).endsWith('?mode=manage')));await h.click('[aria-label="复制链接：以前分享的星群"]');await h.wait(()=>h.copies.length===1);assert.equal(h.copies[0],'https://cheese.test/s/old');assert.deepEqual(h.errors,[]);
 }finally{h.cleanup();}}
});

test('switching from a small constellation to all records never carries note consent',async()=>{
 const h=await fixture({selection:true});
 try{
  await h.wait(()=>!h.primary().disabled);
  await h.click('[role=switch]');
  await h.click('.collection-section-label button');
  await h.click('.collection-scope-list button:nth-child(2)');
  assert.equal(h.w.document.querySelector('[role=switch]')!.getAttribute('aria-checked'),'false');
  h.primary().click();
  await h.wait(()=>h.calls.some(c=>c.body?.scope?.kind==='all'));
  assert.equal(h.calls.find(c=>c.body?.scope?.kind==='all').body.includeNotes,false);
 }finally{h.cleanup();}
});
