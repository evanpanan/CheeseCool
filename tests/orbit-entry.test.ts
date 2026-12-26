import test from 'node:test';import assert from 'node:assert/strict';import{JSDOM,VirtualConsole}from'jsdom';import{buildNetwork}from'../lib/knowledge-network';import{orbitDocument}from'../lib/orbit-document';import{readTopicsCollapsed}from'../lib/orbit-preferences';
function fixture(reduced=false,width=1280){const graph=buildNetwork(Array.from({length:12},(_,i)=>({id:String(i),title:'芝士 '+i,original_url:'https://example.org',final_url:null,platform:'web' as const,summary:'摘要',ai_summary:null,tags:['主题'+i%3],status:'indexed'})),[]),messages:any[]=[],errors:string[]=[];const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),measureText:(s:string)=>({width:s.length*8})},{get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}});const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!('type'in e)||e.type!=='css-parsing')errors.push(e.message)});const dom=new JSDOM(orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:reduced}) as MediaQueryList;w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};w.postMessage=(v:any)=>messages.push(v);w.HTMLCanvasElement.prototype.getContext=(()=>ctx) as any;Object.defineProperty(w.HTMLCanvasElement.prototype,'clientWidth',{get:()=>width});Object.defineProperty(w.HTMLCanvasElement.prototype,'clientHeight',{get:()=>800});}});const w=dom.window;function send(data:any){w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:state',mode:'dark',query:'',focus:'',paused:true,...data}}));}return{dom,w,send,messages,errors};}
test('topics default collapsed and parent preference restores without affecting camera',()=>{assert(readTopicsCollapsed(null));assert(readTopicsCollapsed('unknown'));assert(!readTopicsCollapsed('expanded'));const{dom,w,send,messages,errors}=fixture(true);try{assert.equal(w.eval('topicsCollapsed'),true);assert(w.document.querySelector<HTMLElement>('#topic-list')!.hidden);const camera=w.eval('[scale,ox,oy].join()');send({topicsCollapsed:false});assert.equal(w.eval('topicsCollapsed'),false);assert(!w.document.querySelector<HTMLElement>('#topic-list')!.hidden);w.document.querySelector<HTMLButtonElement>('#topics-toggle')!.click();assert(messages.some(m=>m.type==='cheesecool:topics-preference'&&m.collapsed===true));assert.equal(w.eval('[scale,ox,oy].join()'),camera);send({topicsCollapsed:false});assert.equal(w.eval('topicsCollapsed'),false);assert.deepEqual(errors,[])}finally{dom.window.close()}});
test('entry unfolds once on initial handshake, preserves physical positions and does not restart on theme sync',()=>{const{dom,w,send,errors}=fixture();try{send({topicsCollapsed:true});assert(w.eval('entryStarted')!==null);const initial=w.eval('entryStarted');const positions=w.eval('JSON.stringify(nodes.map(n=>[n.x,n.y,n.tx,n.ty]))');w.eval('entryStarted=performance.now()+20');const near=w.eval('(()=>{const n=nodes[1],p=entryProjection(n);return Math.hypot(p.x-entryOrigin.x,p.y-entryOrigin.y)/Math.hypot(n.x-entryOrigin.x,n.y-entryOrigin.y)})()') as number;assert(near<.05);w.eval('entryStarted=performance.now()-550');const middle=Number(w.eval('entryProgress()'));assert(middle>.45&&middle<.65);const started=w.eval('entryStarted');send({mode:'light',topicsCollapsed:true});assert.equal(w.eval('entryStarted'),started);assert.equal(w.eval('JSON.stringify(nodes.map(n=>[n.x,n.y,n.tx,n.ty]))'),positions);w.eval('finishEntry()');assert.equal(w.eval('entryProgress()'),1);assert.notEqual(initial,null);assert.deepEqual(errors,[])}finally{dom.window.close()}});
test('reduced motion skips the spatial entrance',()=>{const{dom,w,send,errors}=fixture(true);try{send({topicsCollapsed:false});assert.equal(w.eval('entryProgress()'),1);assert.equal(w.eval('entryStarted'),null);assert.deepEqual(errors,[])}finally{dom.window.close()}});

test('entry expands radially from the loader without rotation and reveals detail after nodes',()=>{const{dom,w,send,errors}=fixture();try{send({entryOrigin:{x:240,y:180,size:72}});const point=w.eval('({x:1280*.5+ox+entryOrigin.x*scale,y:800*.5+oy+entryOrigin.y*scale})') as {x:number;y:number};assert(Math.abs(point.x-240)<.001);assert(Math.abs(point.y-180)<.001);w.eval('entryStarted=performance.now()-400');assert(Number(w.eval('entryVisibility()'))>0);assert.equal(w.eval('entryLabelVisibility()'),0);assert.equal(w.eval('entryLinkVisibility()'),0);const turn=Number(w.eval('(()=>{const n=nodes[0],p=entryProjection(n),a=Math.atan2(n.y-entryOrigin.y,n.x-entryOrigin.x),b=Math.atan2(p.y-entryOrigin.y,p.x-entryOrigin.x);return Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))})()'));assert(turn<1e-8,'entry preserves the radial direction without rotation');assert.deepEqual(errors,[])}finally{dom.window.close()}});

test('mobile topic picker dismisses after choosing or tapping outside, without changing selection',()=>{const{dom,w,messages,errors}=fixture(true,390);try{
 const toggle=w.document.querySelector<HTMLButtonElement>('#topics-toggle')!;toggle.click();assert.equal(w.eval('topicsCollapsed'),false);w.document.querySelector<HTMLButtonElement>('[data-g="0"]')!.click();assert.equal(w.eval('topicsCollapsed'),true);assert.equal(w.eval('filter'),0);assert.equal(w.eval('selected'),null);
 toggle.click();w.document.querySelector('canvas')!.dispatchEvent(new w.MouseEvent('pointerdown',{bubbles:true}));assert.equal(w.eval('topicsCollapsed'),true);assert(messages.some(m=>m.type==='cheesecool:topics-preference'&&m.collapsed));assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});
test('mobile sheet follows a title drag, settles short gestures and moves between reading, preview and dismissal',()=>{const{dom,w,errors}=fixture(true,390);try{
 w.eval('show(nodes[0]);setSheetDetent("reading")');const panel=w.document.querySelector<HTMLElement>('.panel')!,handle=panel.querySelector<HTMLElement>('.detail-title-row')!;(panel as any).setPointerCapture=()=>{};
 const pointer=(target:Element,type:string,y:number)=>{const event=new w.MouseEvent(type,{bubbles:true,clientY:y});Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:1}});target.dispatchEvent(event);if(type==='pointermove')w.eval('if(sheetStart)sheetStart.velocity=0');};
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',120);assert.equal(panel.style.transform,'');assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),768);assert.equal(panel.dataset.sheetDragging,'true');pointer(panel,'pointerup',120);assert.equal(panel.hidden,false);assert.equal(panel.style.transform,'');
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',80);pointer(panel,'pointerup',80);assert.equal(panel.hidden,false);
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',140);pointer(panel,'pointercancel',140);assert.equal(panel.hidden,false);assert.equal(panel.style.transform,'');
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',220);pointer(panel,'pointerup',220);assert.equal(panel.hidden,false);assert.equal(panel.dataset.detent,'peek');
 pointer(handle,'pointerdown',140);pointer(panel,'pointermove',80);pointer(panel,'pointerup',80);assert.equal(panel.dataset.detent,'reading');
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',220);pointer(panel,'pointerup',220);assert.equal(panel.dataset.detent,'peek');
 pointer(handle,'pointerdown',100);pointer(panel,'pointermove',440);pointer(panel,'pointerup',440);assert.equal(panel.hidden,true);assert.equal(panel.style.transform,'');assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});

test('mobile sheet drags from content, footer and controls; held gestures work at any scroll position',()=>{const{dom,w,messages,errors}=fixture(true,390);try{
 w.eval('show(nodes[0])');const panel=w.document.querySelector<HTMLElement>('.panel')!;(panel as any).setPointerCapture=()=>{};
 const pointer=(target:Element,type:string,y:number)=>{const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,clientY:y});Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:1}});target.dispatchEvent(event);if(type==='pointermove')w.eval('if(sheetStart)sheetStart.velocity=0');};
 for(const target of [panel.querySelector('h2')!,panel.querySelector('.detail-toolbar')!,panel.querySelector('.detail-page-text')!,panel.querySelector('.detail-pagination')!,panel.querySelector('[data-edit-title]')!]){w.eval('setSheetDetent("reading")');pointer(target,'pointerdown',100);pointer(panel,'pointermove',220);pointer(panel,'pointerup',220);assert.equal(panel.dataset.detent,'peek');}
 const body=panel.querySelector<HTMLElement>('.detail-viewport')!,text=body.querySelector('.detail-page-text')!;w.eval('setSheetDetent("reading")');body.scrollTop=90;pointer(text,'pointerdown',100);pointer(panel,'pointermove',180);pointer(panel,'pointerup',180);assert.equal(panel.dataset.detent,'reading');assert.equal(panel.style.transform,'');
 pointer(text,'pointerdown',100);w.eval('sheetStart.time-=360');pointer(panel,'pointermove',220);pointer(panel,'pointerup',220);assert.equal(panel.dataset.detent,'peek');assert.equal(body.scrollTop,90);
 pointer(text,'pointerdown',180);w.eval('sheetStart.time-=360');pointer(panel,'pointermove',100);pointer(panel,'pointerup',100);assert.equal(panel.dataset.detent,'reading');
 const edit=panel.querySelector<HTMLButtonElement>('[data-edit-title]')!;pointer(edit,'pointerdown',100);pointer(edit,'pointerup',100);edit.click();assert(messages.some(m=>m.type==='cheesecool:edit-title'));assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});
test('mobile original title is visible in scrolling content with no disclosure or duplicate text',()=>{const{dom,w,errors}=fixture(true,390);try{
 const original='dissolve — 完整的网页原标题，保留所有来源信息 <b>原文</b>';
 (w as any).__rawTitle=original;w.eval('const item=payload.nodes[0];item.title=__rawTitle;item.detail_title="dissolve";const n=byId.get(item.id);n.label=__rawTitle;show(n)');
 assert.equal(w.document.querySelector('[data-full-title]'),null);assert.equal(w.document.querySelector('.detail-header .detail-source-title'),null);
 assert.equal(w.document.querySelector('.detail-viewport>.detail-source-title p')?.textContent,original);assert.equal(w.document.querySelector('.detail-source-title b'),null);
 w.document.querySelector<HTMLButtonElement>('[data-tab="relations"]')!.click();assert.equal(w.document.querySelector('.detail-viewport>.detail-source-title p')?.textContent,original);
 w.eval('payload.nodes[0].detail_title=__rawTitle;renderPanel()');assert.equal(w.document.querySelector('.detail-source-title'),null);assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});

test('sheet release distinguishes a stopped middle detent from a decisive downward flick',()=>{const{dom,w,errors}=fixture(true,390);try{
 const release=(detent:string,delta:number,velocity:number,height=844)=>w.eval('sheetReleaseDestination('+JSON.stringify(detent)+','+delta+','+velocity+','+height+')');
 for(const height of [568,667,800,844,932]){
  const peekHeight=Math.min(height*.58,480),peekTop=height-peekHeight,travel=peekTop-12;
  for(const speed of [0,.2,.5])assert.equal(release('reading',travel,speed,height),'peek','slowing or stopping at the middle stays open');
  assert.equal(release('reading',travel,2,height),'close','a continued downward flick can pass through the middle');
  assert.equal(release('peek',100,0,height),'settle','a small slow pull returns to half screen');
  assert.equal(release('peek',140,1.8,height),'close');
  assert.equal(release('reading',20,4,height),'settle','short high-speed noise must not close');
  assert.equal(release('peek',20,4,height),'settle');
  assert.equal(release('reading',height-60,0,height),'close');
  assert.equal(release('reading',height-60,-1,height),'peek','reversing upward cancels the closing intent');
  assert.equal(release('peek',-90,-1,height),'reading');
 }
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});

test('mobile details open half-screen for every node and reopening; desktop keeps its normal layout',()=>{
 for(const width of [320,390,650,768,1280]){
  const {dom,w,errors}=fixture(true,width);try{
   const panel=w.document.querySelector<HTMLElement>('.panel')!;
   w.eval('show(nodes[0])');assert.equal(panel.dataset.detent,width<=650?'peek':'reading');assert.equal(panel.hidden,false);
   if(width<=650){
    assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),Math.min(800*.58,480));
    w.eval('setSheetDetent("reading");show(nodes[1])');assert.equal(panel.dataset.detent,'peek','switching nodes returns to the half-screen default');
    w.eval('closeDetails();show(nodes[1])');assert.equal(panel.dataset.detent,'peek','reopening does not inherit a previous full-screen state');
    w.eval('setSheetDetent("reading")');assert.equal(panel.dataset.detent,'reading','full-screen reading remains available');
   }
   assert.deepEqual(errors,[]);
  }finally{dom.window.close();}
 }
});

test('supplement appends dated text in-place without replacing the summary, selected node or camera',()=>{
 const {dom,w,messages,errors}=fixture(true,390);try{
  w.eval('payload.nodes[0].attributes={capture_level:"video_description_partial"};show(nodes[0])');const camera=w.eval('[scale,ox,oy].join()'),node=w.eval('selected.id');const button=w.document.querySelector<HTMLButtonElement>('[data-edit-title]')!;
  assert.equal(button.tagName,'BUTTON');assert.equal(button.hasAttribute('href'),false);button.click();assert(messages.some(m=>m.type==='cheesecool:edit-title'&&m.id===node));assert.equal(w.eval('selected.id'),node);assert.equal(w.eval('[scale,ox,oy].join()'),camera);
  const summary=w.document.querySelector('.detail-page-text')!.textContent;w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:annotations',id:node,data:{notes:'我的个人想法 <script>bad()</script>',supplements:[{id:'supplement-1',content:'追加的原文内容，不覆盖旧原文。',createdAt:'2026-12-11T01:02:03Z'}],hasMore:true,next:10}}}));assert.equal(w.document.querySelector('.detail-page-text')!.textContent,summary);assert.match(w.document.querySelector('.detail-supplements')!.textContent!,/追加的原文内容/);assert.equal(w.document.querySelector('.detail-supplements time')!.getAttribute('datetime'),'2026-12-11T01:02:03Z');assert.match(w.document.querySelector('.detail-personal-notes')!.textContent!,/我的个人想法/);assert.equal(w.document.querySelector('.detail-personal-notes script'),null);assert.equal(w.document.querySelector('[data-edit-notes]'),null);assert.equal(w.document.querySelector('[data-supplement]'),null);assert(w.document.querySelector('.detail-personal-notes .detail-supplements'),'legacy additions live inside the one notebook');w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:annotation-close',id:node,mode:'notes'}}));assert.equal(w.document.activeElement,w.document.querySelector('[data-edit-title]'));w.document.querySelector<HTMLButtonElement>('[data-annotation-more]')!.click();assert(messages.some(m=>m.type==='cheesecool:annotation-load'&&m.more===true));assert.equal(w.eval('selected.id'),node);assert.equal(w.eval('[scale,ox,oy].join()'),camera);assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('content tools stay visible above the original action and preserve selection, permissions and focus',()=>{
 for(const width of [320,390,1280]){const{dom,w,messages,errors}=fixture(true,width);try{
  w.eval('payload.nodes[0].attributes={capture_level:"video_description_partial"};payload.nodes[0].source_hash="a".repeat(64);payload.nodes[0].video_download_url="https://youtu.be/jNQXAC9IVRw";show(nodes[0])');
  const camera=w.eval('[scale,ox,oy].join()'),id=w.eval('selected.id'),tools=w.document.querySelector<HTMLElement>('.detail-tools')!;
  assert.equal(w.document.querySelector('[data-more]'),null);assert.equal(w.document.querySelector('[role=menu]'),null);assert.equal(tools.getAttribute('role'),'group');assert.equal(tools.hidden,false);assert(tools.nextElementSibling?.classList.contains('detail-actions'));
  for(const selector of ['[data-copy-ai]','[data-read-source]','[data-copy-source]','[data-video-transcript]','[data-source-retry]']){const button=tools.querySelector<HTMLButtonElement>(selector)!;assert(button,selector);assert(!button.hidden);assert.equal(button.getAttribute('role'),null);assert(button.getAttribute('aria-label'));assert.equal(button.title,button.getAttribute('aria-label'));assert(button.querySelector('.detail-tool-label')?.textContent?.trim());assert(button.querySelector('svg'));}
  assert.match(w.document.querySelector('.detail-copy-scope')!.textContent!,/含笔记与批注/);
  tools.querySelector<HTMLButtonElement>('[data-copy-ai]')!.click();assert(messages.some(m=>m.type==='cheesecool:export'&&m.id===id));
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:export-close',id}}));assert.equal(w.document.activeElement,tools.querySelector('[data-copy-ai]'));
  tools.querySelector<HTMLButtonElement>('[data-copy-source]')!.click();assert(messages.some(m=>m.type==='cheesecool:copy-source'&&m.id===id));
  tools.querySelector<HTMLButtonElement>('[data-read-source]')!.click();assert(messages.some(m=>m.type==='cheesecool:read-source'&&m.id===id));
  tools.querySelector<HTMLButtonElement>('[data-video-transcript]')!.click();assert(messages.some(m=>m.type==='cheesecool:video-transcript'&&m.id===id));
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:supplement-close',id}}));assert.equal(w.document.activeElement,tools.querySelector('[data-video-transcript]'));
  tools.querySelector<HTMLButtonElement>('[data-source-retry]')!.click();assert(messages.some(m=>m.type==='cheesecool:recapture'&&m.id===id));assert(w.document.querySelector<HTMLButtonElement>('[data-source-retry]')!.disabled);
  assert.equal(w.eval('selected.id'),id);assert.equal(w.eval('[scale,ox,oy].join()'),camera);assert.deepEqual(errors,[]);
 }finally{dom.window.close();}}
});
test('mobile and desktop offer a close button without changing continuous reading or sheet gestures',()=>{
 for(const width of [390,1280]){const{dom,w,errors}=fixture(true,width);try{
  const raw='完整的正文内容，不应被拆成多个翻页。'.repeat(80);(w as any).__text=raw;w.eval('payload.nodes[0].ai_summary=__text;show(nodes[0])');assert.equal(w.document.querySelector('.detail-page-text')!.textContent!.replace(/\s/gu,''),raw.replace(/\s/gu,''));assert(w.document.querySelector<HTMLButtonElement>('[data-page="1"]')!.hidden);
  const panel=w.document.querySelector<HTMLElement>('.panel')!;
  assert.equal(panel.querySelector('[data-sheet-expand]'),null);
  if(width===390){assert(panel.querySelector('[data-close][aria-label="关闭详情"]'));w.eval('setSheetDetent("reading");renderPanel()');assert(panel.querySelector('[data-close][aria-label="关闭详情"]'));assert.equal(panel.querySelector('[data-sheet-expand]'),null);assert(!/展开阅读|收起详情/.test(panel.textContent!));assert(panel.querySelector('[data-share-neighborhood]'));assert(panel.querySelector('[data-edit-title]'));}
  panel.querySelector<HTMLButtonElement>('[data-close]')!.click();assert.equal(panel.hidden,true);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}}
});

test('node AI copy is an explicit labeled action and works for personal records',()=>{
 const{dom,w,messages,errors}=fixture(true,390);try{w.eval('payload.nodes[0].record_type="note";show(nodes[0])');const id=w.eval('selected.id'),camera=w.eval('[scale,ox,oy].join()');const button=w.document.querySelector<HTMLButtonElement>('[data-copy-ai]')!;assert(button);assert.equal(w.document.querySelector('[data-share]'),null);button.click();assert(messages.some(m=>m.type==='cheesecool:export'&&m.id===id));assert.equal(w.eval('selected.id'),id);assert.equal(w.eval('[scale,ox,oy].join()'),camera);assert.deepEqual(errors,[]);}finally{dom.window.close();}
});
test('public shared diagrams expose read-only material with copy and original links, without private mutation actions',()=>{
 const{dom,w,errors}=fixture(true,390);try{w.eval('payload.readOnly=true;payload.nodes[0].source_hash="a".repeat(64);payload.nodes[0].video_download_url="https://youtu.be/jNQXAC9IVRw";payload.nodes[0].attributes={capture_level:"video_description_partial"};show(nodes[0])');for(const selector of ['[data-edit-title]','[data-read-source]','[data-video-download]','[data-supplement]','[data-source-retry]','[data-video-transcript]'])assert.equal(w.document.querySelector(selector),null,selector);assert(w.document.querySelector('[data-copy-ai]'));assert.deepEqual(errors,[]);}finally{dom.window.close();}
});

test('the share arrow opens a constellation share rather than sending an original source URL',()=>{
 const{dom,w,messages,errors}=fixture(true,390);try{w.eval('show(nodes[0])');const id=w.eval('selected.id');const share=w.document.querySelector<HTMLButtonElement>('.detail-toolbar [data-share-neighborhood]')!;assert(share);assert.equal(share.getAttribute('aria-label'),'分享关联星群');assert.equal(w.document.querySelector('.detail-toolbar [data-copy-ai]'),null);share.click();assert(messages.some(m=>m.type==='cheesecool:share-neighborhood'&&m.id===id));assert(!messages.some(m=>m.type==='cheesecool:export'));assert(w.document.querySelector('[data-copy-ai]'));assert.deepEqual(errors,[]);}finally{dom.window.close();}
});

test('sidebar category sharing does not select, navigate, or move the camera',()=>{const{dom,w,messages,errors}=fixture(true,390);try{w.document.querySelector<HTMLButtonElement>('#topics-toggle')!.click();const before=w.eval('[filter,scale,ox,oy,selected?.id].join()');const button=w.document.querySelector<HTMLButtonElement>('[data-share-category="0"]')!;assert(button);const key=w.eval('payload.groups[0].key');button.click();assert(messages.some(m=>m.type==='cheesecool:share-category'&&m.key===key));assert.equal(w.eval('[filter,scale,ox,oy,selected?.id].join()'),before);assert.equal(w.eval('topicsCollapsed'),false);w.eval('payload.readOnly=true;renderFilters()');assert.equal(w.document.querySelector('[data-share-category]'),null);assert.deepEqual(errors,[]);}finally{dom.window.close();}});

test('mobile sheet continuously resizes with the finger and a pause cancels flick projection',()=>{const{dom,w,errors}=fixture(true,390);try{
 w.eval('show(nodes[0]);setSheetDetent("reading")');const panel=w.document.querySelector<HTMLElement>('.panel')!;(panel as any).setPointerCapture=()=>{};
 let clock=1000;Object.defineProperty(w.performance,'now',{value:()=>clock});
 const pointer=(type:string,y:number,advance=0)=>{clock+=advance;const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,clientY:y});Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:1}});(type==='pointerdown'?panel.querySelector('h2')!:panel).dispatchEvent(event);};
 pointer('pointerdown',100);pointer('pointermove',260,80);assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),628);assert.equal(panel.style.transform,'');
 pointer('pointermove',424,80);assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),464);pointer('pointerup',424,150);assert.equal(panel.hidden,false);assert.equal(panel.dataset.detent,'peek','pause at the middle must settle there');assert.equal(panel.dataset.sheetDragging,undefined);
 pointer('pointerdown',440,200);pointer('pointermove',380,100);assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),524,'dragging upwards increases the actual panel height');pointer('pointerup',380,150);assert.equal(panel.dataset.detent,'reading');
 pointer('pointerdown',100,200);pointer('pointermove',260,80);pointer('pointermove',424,80);pointer('pointerup',424,5);assert.equal(panel.hidden,true,'the same travel without slowing can dismiss');
 w.eval('show(nodes[0])');pointer('pointerdown',420,200);pointer('pointermove',440,80);pointer('pointerup',440,150);assert.equal(panel.hidden,false);assert.equal(panel.dataset.detent,'peek');
 pointer('pointerdown',440,200);pointer('pointermove',580,70);pointer('pointerup',580,5);assert.equal(panel.hidden,true,'a deliberate half-screen downward flick dismisses');
 w.eval('show(nodes[0]);setSheetDetent("reading")');pointer('pointerdown',100,200);pointer('pointermove',780,240);pointer('pointermove',720,40);pointer('pointerup',720,5);assert.equal(panel.hidden,false);assert.equal(panel.dataset.detent,'peek','reversing upwards restores the half-screen state instead of closing');
 w.eval('setSheetDetent("reading")');pointer('pointerdown',100,200);pointer('pointermove',220,100);panel.dispatchEvent(new w.Event('lostpointercapture'));assert.equal(panel.dataset.sheetDragging,undefined);assert.equal(panel.style.transform,'');assert.equal(parseFloat(panel.style.getPropertyValue('--detail-height')),788);
 assert.deepEqual(errors,[]);
 }finally{dom.window.close();}});

test('public share detail keeps a visible close button on narrow and wide screens',()=>{for(const width of[320,390,650]){const{dom,w,errors}=fixture(true,width);try{w.eval('payload.readOnly=true;show(nodes[0])');const panel=w.document.querySelector<HTMLElement>('.panel')!;assert(panel.querySelector('[data-close][aria-label="关闭详情"]'));assert.equal(panel.querySelector('[data-sheet-expand]'),null);assert(panel.querySelector('[data-share-neighborhood]'));w.eval('setSheetDetent("reading");renderPanel()');assert(panel.querySelector('[data-close][aria-label="关闭详情"]'));w.eval('w=1024;renderPanel()');assert(panel.querySelector('[data-close]'));w.eval('w=390;renderPanel()');assert(panel.querySelector('[data-close][aria-label="关闭详情"]'));assert.equal(panel.querySelector('[data-sheet-expand]'),null);assert.deepEqual(errors,[]);}finally{dom.window.close();}}});


test('desktop detail tabs switch on mouse hover without selecting nodes, moving the camera or repeatedly replacing the active view',async()=>{
 const{dom,w,messages,errors}=fixture(true);try{
  w.eval('show(byId.get("0"))');const selected=w.eval('selected.id'),camera=w.eval('[scale,ox,oy].join()'),count=messages.length;
  const hover=async(tab:string,type='mouse')=>{const target=w.document.querySelector('[data-tab="'+tab+'"]')!;const event=new w.MouseEvent('pointermove',{bubbles:true});Object.defineProperty(event,'pointerType',{value:type});target.dispatchEvent(event);await new Promise(resolve=>setTimeout(resolve,155));};
  await hover('relations');assert.equal(w.eval('detailTab'),'relations');assert.equal(w.document.querySelector('[data-tab="relations"]')!.getAttribute('aria-pressed'),'true');
  const tabs=w.document.querySelector('.detail-tabs');await hover('relations');assert.equal(w.document.querySelector('.detail-tabs'),tabs);
  await hover('overview');assert.equal(w.eval('detailTab'),'overview');assert.equal(w.eval('selected.id'),selected);assert.equal(w.eval('[scale,ox,oy].join()'),camera);assert.equal(messages.length,count);
  w.eval('detailTab="evidence";relationView={target:"1",token:"test"};renderPanel()');await hover('relations');assert.equal(w.eval('detailTab'),'evidence','hovering the active relationship tab preserves the evidence reader');
  await hover('overview');assert.equal(w.eval('detailTab'),'overview');assert.equal(w.eval('relationView'),null);assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
test('touch and pen hover do not switch detail tabs; explicit clicks still work on mobile and desktop',()=>{
 for(const width of[390,1280]){const{dom,w,errors}=fixture(true,width);try{
  w.eval('show(byId.get("0"))');for(const type of['touch','pen']){const event=new w.MouseEvent('pointermove',{bubbles:true});Object.defineProperty(event,'pointerType',{value:type});w.document.querySelector('[data-tab="relations"]')!.dispatchEvent(event);assert.equal(w.eval('detailTab'),'overview');}
  w.document.querySelector<HTMLButtonElement>('[data-tab="relations"]')!.click();assert.equal(w.eval('detailTab'),'relations');w.document.querySelector<HTMLButtonElement>('[data-tab="overview"]')!.click();assert.equal(w.eval('detailTab'),'overview');assert.deepEqual(errors,[]);
 }finally{dom.window.close();}}
});

test('slow native reading gestures keep their scroll intent; interrupted drags return to a stable detent',()=>{const{dom,w,errors}=fixture(true,390);try{w.eval('show(nodes[0]);setSheetDetent("reading")');const panel=w.document.querySelector<HTMLElement>('.panel')!,body=panel.querySelector<HTMLElement>('.detail-viewport')!,text=body.querySelector('.detail-page-text')!;body.scrollTop=120;const move=(target:Element,type:string,y:number)=>{const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,clientY:y});Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:99}});target.dispatchEvent(event);};move(text,'pointerdown',100);move(panel,'pointermove',105);w.eval('sheetStart.time-=400');move(panel,'pointermove',120);assert.equal(panel.dataset.sheetDragging,undefined);assert.equal(panel.dataset.detent,'reading');assert.equal(body.scrollTop,120);move(text,'pointerdown',100);w.eval('sheetStart.time-=360');move(panel,'pointermove',220);assert.equal(panel.dataset.sheetDragging,'true');w.dispatchEvent(new w.Event('blur'));assert.equal(w.eval('sheetStart'),null);assert.equal(panel.dataset.sheetDragging,undefined);assert.equal(panel.style.transform,'');assert.equal(panel.dataset.detent,'reading');assert.deepEqual(errors,[]);}finally{dom.window.close();}});

test('returning to a saved workspace shows nodes, labels and links without replaying the entrance',()=>{const{dom,w,send,errors}=fixture();try{const positions=w.eval('JSON.stringify(nodes.map(n=>[n.x,n.y]))');send({skipEntry:true,entryOrigin:{x:200,y:100,size:72}});assert.equal(w.eval('entryStarted'),null);assert.equal(w.eval('entryProgress()'),1);assert.equal(w.eval('entryVisibility()'),1);assert.equal(w.eval('entryLabelVisibility()'),1);assert.equal(w.eval('entryLinkVisibility()'),1);assert.equal(w.eval('JSON.stringify(nodes.map(n=>[n.x,n.y]))'),positions);send({mode:'light',skipEntry:false});assert.equal(w.eval('entryStarted'),null);assert.deepEqual(errors,[]);}finally{dom.window.close();}});
test('voice focus paints cited nodes only, clears and respects read-only graphs',()=>{
 const {dom,w,send,errors}=fixture(true);
 try{
  send({});
  const id=w.eval('nodes.find(n=>visible(n)&&!galaxyHidden(n)).id');
  const rings=()=>JSON.parse(String(w.eval(`(()=>{const results=[],arc=ctx.arc;ctx.arc=(x,y,r)=>{if(r>=20)results.push([x,y,ctx.lineWidth]);};try{paintVoice(100);return JSON.stringify(results);}finally{ctx.arc=arc;}})()`)));
  const before=w.eval('JSON.stringify([scale,ox,oy,selected])');
  send({type:'cheesecool:voice-focus',ids:[id,'missing'],area:{right:640},preview:true});
  assert.deepEqual(rings(),[[320,400,2]]);
  send({type:'cheesecool:voice-focus',ids:[id,id,'missing'],area:{bottom:240}});
  assert.deepEqual(rings(),[[640,120,3]]);
  assert.equal(w.eval('JSON.stringify([scale,ox,oy,selected])'),before);
  send({type:'cheesecool:voice-focus',ids:[]});
  assert.deepEqual(rings(),[]);
  w.eval('payload.readOnly=true');
  send({type:'cheesecool:voice-focus',ids:[id]});
  assert.deepEqual(rings(),[]);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('voice layouts project visible nodes and leave the graph and camera unchanged',()=>{
 const {dom,w,send,errors}=fixture(true,390);
 try{
  send({});
  const snapshot='JSON.stringify([scale,ox,oy,nodes.map(n=>[n.x,n.y,n.tx,n.ty])])';
  const before=w.eval(snapshot);
  for(const layout of ['line','circle','grid','galaxy']){
   send({type:'cheesecool:voice-focus',area:{call:true,bottom:420},layout,ids:[]});
   w.eval('paintVoice(performance.now()+1200)');
   const coords=JSON.parse(String(w.eval('JSON.stringify([...arrangement.positions.values()])')));
   assert.equal(coords.length,12);
   assert.ok(coords.every(({x,y}:{x:number;y:number})=>x>=0&&x<=390&&y>=0&&y<=420));
   if(layout==='line')assert.equal(new Set(coords.map((p:{y:number})=>p.y)).size,1);
  }
  send({type:'cheesecool:voice-focus',ids:[]});
  assert.equal(w.eval('arrangement'),null);
  assert.equal(w.eval(snapshot),before);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('mobile sheet swipes follow the original neighbors and search order without expanding history',()=>{
 const {dom,w,send,errors}=fixture(true,390);
 try{
  const panel=w.document.querySelector<HTMLElement>('.panel')!;
  function swipe(dx:number,dy=0,x=180,cancel=false){
   for(const type of ['pointerdown','pointermove',cancel?'pointercancel':'pointerup']){
    const down=type==='pointerdown';
    const event=new w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x+(down?0:dx),clientY:300+(down?0:dy)});
    Object.defineProperties(event,{pointerType:{value:'touch'},pointerId:{value:1}});
    (down?panel.querySelector('h2')!:panel).dispatchEvent(event);
   }
  }
  w.eval('show(nodes[0])');
  const ids=String(w.eval('[selected,...neighbors(selected)].map(n=>n.id).join()')).split(',');
  assert.ok(ids.length>=3);
  for(const id of [...ids.slice(1),ids[0]]){
   swipe(-105,8);assert.equal(panel.dataset.selectedNode,id);assert.equal(panel.dataset.detent,'peek');
  }
  assert.equal(w.eval('nodeHistory.length'),0);
  w.eval('setSheetDetent("reading")');
  swipe(105);assert.equal(panel.dataset.selectedNode,ids.at(-1));
  assert.equal(panel.dataset.detent,'reading');
  swipe(16);swipe(-100,0,180,true);swipe(90,0,10);swipe(80,65);
  assert.equal(panel.dataset.selectedNode,ids.at(-1));
  assert.equal(panel.style.getPropertyValue('--sheet-shift'),'');
  send({query:'搜索',searchIds:['5','0','7'],focus:'0'});
  swipe(-110);assert.equal(panel.dataset.selectedNode,'7');
  swipe(110);assert.equal(panel.dataset.selectedNode,'0');
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('touch navigation respects category boundaries, multi-touch cancellation and arrow taps',()=>{
 const {dom,w,errors}=fixture(true,390);
 try{
  w.eval('setFilter(nodes[0].g);show(nodes[0])');
  const panel=w.document.querySelector<HTMLElement>('.panel')!;
  const first=panel.dataset.selectedNode;
  const second=w.eval('nodes.filter(n=>n.g===filter)[1].id');
  panel.querySelector<HTMLButtonElement>('.sheet-position button:last-child')!.click();
  assert.equal(panel.dataset.selectedNode,second);
  const touch=(type:string,x:number,multi=false)=>{
   const t={identifier:3,clientX:x,clientY:310};
   const event=new w.Event(type,{bubbles:true,cancelable:true});
   Object.assign(event,{touches:multi?[t,t]:[t],changedTouches:[t]});
   panel.querySelector('.detail-viewport')!.dispatchEvent(event);
  };
  touch('touchstart',100);touch('touchmove',220);touch('touchstart',220,true);touch('touchend',220);
  assert.equal(panel.dataset.selectedNode,second);
  touch('touchstart',100);touch('touchmove',220);touch('touchend',220);
  assert.equal(panel.dataset.selectedNode,first);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
