import test from'node:test';import assert from'node:assert/strict';import{JSDOM,VirtualConsole}from'jsdom';import{orbitDocument}from'../lib/orbit-document';import{buildNetwork}from'../lib/knowledge-network';
function fixture(readOnly=false,fullLibrary=false,width=1280){const graph={...buildNetwork(Array.from({length:70},(_,i)=>({id:String(i),title:'资料 '+i,original_url:'https://example.org/'+i,final_url:null,summary:'已采集的来源简介',ai_summary:null,tags:[i%2?'类别甲':'类别乙'],status:'indexed',platform:'web' as const})),[]),readOnly},messages:any[]=[],errors:string[]=[],ctx=new Proxy({measureText:(s:string)=>({width:s.length*8}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}}),vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!('type'in e)||e.type!=='css-parsing')errors.push(e.message)});const dom=new JSDOM(orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:true})as any;w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};w.postMessage=(d:any)=>messages.push(d);w.HTMLCanvasElement.prototype.getContext=(()=>ctx)as any;Object.defineProperty(w.HTMLCanvasElement.prototype,'clientWidth',{get:()=>width});Object.defineProperty(w.HTMLCanvasElement.prototype,'clientHeight',{get:()=>844});}});const w=dom.window;const send=(data:any)=>w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data}));send({type:'cheesecool:state',mode:'light',libraryPaging:fullLibrary,query:'',focus:'',paused:true});return{dom,w,send,messages,errors};}
test('list paginates the same nodes and preserves page, camera and selected details across mode changes',()=>{const f=fixture();try{f.w.document.querySelector<HTMLButtonElement>('[data-presentation=list]')!.click();assert.equal(f.w.document.querySelectorAll('.library-record').length,30);f.w.document.querySelector<HTMLButtonElement>('[data-library-page="1"]')!.click();assert.equal(f.w.eval('libraryPage'),1);const camera=f.w.eval('JSON.stringify([scale,ox,oy])');const row=f.w.document.querySelector<HTMLButtonElement>('[data-library-node]')!,id=row.dataset.libraryNode;row.click();assert.equal(f.w.eval('selected.id'),id);assert.equal(f.w.eval('libraryPage'),1);f.w.document.querySelector<HTMLButtonElement>('[data-presentation=graph]')!.click();assert.equal(f.w.eval('selected.id'),id);assert.equal(f.w.eval('JSON.stringify([scale,ox,oy])'),camera);assert.deepEqual(f.errors,[]);}finally{f.dom.window.close()}});
test('search and categories have identical list/graph scopes; AI and sharing use exactly the listed IDs',()=>{const f=fixture();try{f.send({type:'cheesecool:state',mode:'light',query:'资料',searchIds:['3','1'],focus:'',paused:true});f.w.eval('setLibraryMode("list")');assert.equal(f.w.document.querySelector<HTMLElement>('.panel')!.hidden,true,'the list replaces the duplicate search card');assert.equal(f.messages.filter(m=>m.type==='cheesecool:select').at(-1).search,false);assert.deepEqual([...f.w.document.querySelectorAll<HTMLElement>('[data-library-node]')].map(n=>n.dataset.libraryNode).sort(),['1','3']);assert.equal(f.w.document.querySelector<HTMLElement>('[data-library-node]')!.dataset.libraryNode,'3','the list follows authoritative search ranking');f.w.document.querySelector<HTMLButtonElement>('[data-library-ask]')!.click();f.w.document.querySelector<HTMLButtonElement>('[data-library-share]')!.click();assert.deepEqual([...f.messages.find(n=>n.type==='cheesecool:ask-scope').ids].sort(),['1','3']);assert.deepEqual([...f.messages.find(n=>n.type==='cheesecool:share-library').ids].sort(),['1','3']);assert(f.w.document.querySelector('[data-search-ask]'));f.w.eval('show(byId.get("1"))');f.w.document.querySelector<HTMLButtonElement>('[data-ask-ai]')!.click();assert.deepEqual([...f.messages.filter(n=>n.type==='cheesecool:ask-scope').at(-1).ids],['1']);const snapshot=f.w.eval('navigationSnapshot()')as any;assert.equal(snapshot.view,'list');f.w.eval('setLibraryMode("graph")');f.send({type:'cheesecool:restore-navigation',state:snapshot});assert.equal(f.w.eval('libraryMode'),'list');f.send({type:'cheesecool:state',mode:'light',query:'',focus:'',paused:true});f.w.eval('setFilter(0);renderLibrary()');const categoryIds=f.w.eval('libraryNodes().map(n=>n.id)')as string[];assert.equal(categoryIds.length,35);f.w.document.querySelector<HTMLButtonElement>('[data-library-share]')!.click();assert.deepEqual([...f.messages.filter(n=>n.type==='cheesecool:share-library').at(-1).ids].sort(),[...categoryIds].sort());assert.deepEqual(f.errors,[]);}finally{f.dom.window.close()}});
test('public snapshots do not gain owner-only questions or duplicate list controls',()=>{const f=fixture(true);try{assert.equal(f.w.document.querySelector<HTMLElement>('.workspace-modes')!.hidden,true);f.w.eval('show(nodes[0])');assert.equal(f.w.document.querySelector('[data-ask-ai]'),null);assert.deepEqual(f.errors,[]);}finally{f.dom.window.close()}});

test('imported scope has solid membership highlighting, truthful labels and a direct return to all records',()=>{const f=fixture();try{f.send({type:'cheesecool:state',mode:'light',query:'已加入的星群',resultKind:'import',resultTitle:'我的设计星群',resultTotal:3,searchIds:['1','3'],focus:'',paused:true});assert.match(f.w.document.querySelector('.search-result-kicker')!.textContent!,/已加入的星群/);assert.equal(f.w.document.querySelector('.detail-header h2')!.textContent,'我的设计星群');assert.equal(f.w.eval('searchExplanation("1").kind'),'keyword');assert.match(f.w.document.querySelector('.search-result-description')!.textContent!,/2 \/ 3/);f.w.eval('setLibraryMode("list")');assert.equal(f.w.document.querySelector('.library-heading h2')!.textContent,'我的设计星群');f.w.document.querySelector<HTMLButtonElement>('[data-library-exit]')!.click();assert(f.messages.some(m=>m.type==='cheesecool:clear-search'));f.send({type:'cheesecool:state',mode:'light',query:'资料',searchIds:['1','3'],focus:'',paused:true});f.w.eval('setLibraryMode("graph")');assert.match(f.w.document.querySelector('.search-result-kicker')!.textContent!,/搜索结果/);assert.match(f.w.document.querySelector('.search-match-label')!.textContent!,/相关候选/);assert.deepEqual(f.errors,[]);}finally{f.dom.window.close();}});

test('opening details and receiving unchanged state retain list DOM, focus, scroll and cached scope',()=>{const f=fixture();try{
 f.w.eval('setLibraryMode("list")');f.w.document.querySelector<HTMLButtonElement>('[data-library-page="1"]')!.click();
 const list=f.w.document.getElementById('material-list')!,row=list.querySelector<HTMLButtonElement>('[data-library-node]')!,scope=f.w.eval('libraryNodes()');list.scrollTop=420;row.focus();row.click();
 assert.equal(list.querySelector('[data-library-node]'),row);assert.equal(f.w.document.activeElement,row);assert.equal(list.scrollTop,420);assert.equal(f.w.eval('libraryNodes()'),scope);assert.equal(row.getAttribute('aria-pressed'),'true');
 f.send({type:'cheesecool:state',mode:'dark',query:'',focus:'',paused:true});assert.equal(list.querySelector('[data-library-node]'),row);assert.equal(list.scrollTop,420);assert.equal(f.w.document.activeElement,row);assert.match(list.querySelector('[role=status]')!.textContent!,/31–60 \/ 70/);assert.deepEqual(f.errors,[]);
}finally{f.dom.window.close();}});

test('graph refresh invalidates metadata, sorted scope and adjacency while preserving the current page',()=>{const f=fixture();try{
 f.w.eval('setLibraryMode("list")');f.w.document.querySelector<HTMLButtonElement>('[data-library-page="1"]')!.click();const row=f.w.document.querySelector<HTMLButtonElement>('[data-library-node]')!,id=row.dataset.libraryNode!;
 const updated=JSON.parse(f.w.eval('JSON.stringify(payload)') as string);updated.nodes.find((n:any)=>n.id===id).detail_title='保留手动标题的新版本';updated.links=[{source_id:'1',target_id:'69',score:1,kind:'manual'}];
 f.send({type:'cheesecool:graph',graph:updated});assert.equal(f.w.eval('libraryPage'),1);assert.equal(f.w.document.querySelector('[data-library-node] strong')!.textContent,'保留手动标题的新版本');assert.equal(row.isConnected,false);assert.deepEqual([...f.w.eval('neighbors(byId.get("1")).map(n=>n.id)') as string[]],['69']);assert.deepEqual([...f.w.eval('neighbors(byId.get("69")).map(n=>n.id)') as string[]],['1']);
 updated.nodes=updated.nodes.filter((n:any)=>n.id!=='69');f.send({type:'cheesecool:graph',graph:updated});assert.equal(f.w.eval('neighbors(byId.get("1")).length'),0);assert.equal(f.w.eval('payloadById.has("69")'),false);assert.equal(f.w.eval('libraryNodes().some(n=>n.id==="69")'),false);assert.deepEqual(f.errors,[]);
}finally{f.dom.window.close();}});

test('full-library pagination is remote, rejects stale responses and keeps all-library actions separate from scoped IDs',()=>{const f=fixture(false,true);try{
 f.w.eval('setLibraryMode("list")');const initial=f.messages.find(n=>n.type==='cheesecool:library-page');assert(initial);assert.equal(initial.cursor,'');assert.equal(f.w.document.querySelectorAll('[data-full-node]').length,0);
 const item={id:'old',detail_title:'较早收藏的手动标题',summary:'保留的简介',ai_summary:null,tags:['历史']},result=(request:number,items:any[],next:string|null,previous:string|null)=>f.send({type:'cheesecool:library-page-result',request,page:{items,next,previous}});
 result(initial.request,[item],'next-token',null);assert.equal(f.w.document.querySelector('[data-full-node] strong')!.textContent,item.detail_title);f.w.document.querySelector<HTMLButtonElement>('[data-full-node]')!.click();assert.equal(f.messages.at(-1).type,'cheesecool:library-open');assert.equal(f.messages.at(-1).id,'old');
 f.w.document.querySelector<HTMLButtonElement>('[data-full-share]')!.click();f.w.document.querySelector<HTMLButtonElement>('[data-full-copy]')!.click();assert.deepEqual(f.messages.filter(n=>n.type==='cheesecool:library-all-action').map(n=>n.action),['share','copy']);
 f.w.document.querySelector<HTMLButtonElement>('[data-full-next]')!.click();const next=f.messages.filter(n=>n.type==='cheesecool:library-page').at(-1);assert.equal(next.cursor,'next-token');assert.equal(f.w.document.querySelector<HTMLButtonElement>('[data-full-next]')!.disabled,true);
 result(initial.request,[{...item,detail_title:'不应出现的旧响应'}],null,null);assert.equal(f.w.document.querySelector('[data-full-node]'),null);f.send({type:'cheesecool:library-page-result',request:next.request,error:'临时失败'});assert.match(f.w.document.querySelector('[role=alert]')!.textContent!,/临时失败/);
 f.w.document.querySelector<HTMLButtonElement>('[data-full-retry]')!.click();const retry=f.messages.filter(n=>n.type==='cheesecool:library-page').at(-1);assert.equal(retry.cursor,next.cursor);result(retry.request,[{...item,id:'older'}],null,'back-token');assert.match(f.w.document.querySelector('.library-paging')!.textContent!,/第 2 页/);
 const snapshot=f.w.eval('navigationSnapshot()') as any;assert.equal(snapshot.listCursor,'next-token');assert.equal(snapshot.listDirection,'next');assert.equal(snapshot.listPage,1);
 f.send({type:'cheesecool:state',mode:'light',libraryPaging:true,query:'资料',searchIds:['3','1'],focus:'',paused:true});assert.equal(f.w.document.querySelector('[data-full-node]'),null);assert.deepEqual([...f.w.document.querySelectorAll<HTMLElement>('[data-library-node]')].map(n=>n.dataset.libraryNode),['3','1']);f.w.document.querySelector<HTMLButtonElement>('[data-library-share]')!.click();assert.deepEqual([...f.messages.at(-1).ids],['3','1']);assert.deepEqual(f.errors,[]);
}finally{f.dom.window.close();}});

test('legacy local list pages reset to the first remote page rather than mislabeling its results',()=>{const f=fixture(false,true);try{const state=f.w.eval('navigationSnapshot()') as any;state.view='list';state.listPage=5;delete state.listCursor;delete state.listDirection;f.send({type:'cheesecool:restore-navigation',state});assert.equal(f.w.eval('fullLibraryPage'),0);assert.equal(f.w.eval('fullLibraryCursor'),'');const request=f.messages.filter(n=>n.type==='cheesecool:library-page').at(-1);assert.equal(request.cursor,'');assert.equal(request.direction,'next');assert.deepEqual(f.errors,[]);}finally{f.dom.window.close();}});

test('tag changes reset pagination, persist immediately and send a complete tag scope to both actions',()=>{const f=fixture(false,true);try{f.w.eval('setLibraryMode("list")');f.send({type:'cheesecool:library-tags-result',tags:[{key:'tag:ui',label:'UI'}]});const select=f.w.document.querySelector<HTMLSelectElement>('[data-full-tag]')!;select.value='tag:ui';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));const request=f.messages.filter(n=>n.type==='cheesecool:library-page').at(-1);assert.equal(request.tag,'tag:ui');assert.equal(request.cursor,'');f.send({type:'cheesecool:library-page-result',request:request.request,page:{items:[],next:null,previous:null}});const nav=f.messages.filter(n=>n.type==='cheesecool:navigation').at(-1).state;assert.equal(nav.listTag,'tag:ui');assert.equal(nav.listPage,0);f.w.document.querySelector<HTMLButtonElement>('[data-full-share]')!.click();f.w.document.querySelector<HTMLButtonElement>('[data-full-copy]')!.click();assert(f.messages.filter(n=>n.type==='cheesecool:library-all-action').every(n=>n.tag==='tag:ui'));assert.deepEqual(f.errors,[]);}finally{f.dom.window.close();}});

test('sidebar category clicks immediately update list scope, pagination, actions and the return to all records',()=>{const f=fixture(false,true);try{
 f.w.eval('setLibraryMode("list")');const request=f.messages.filter(m=>m.type==='cheesecool:library-page').at(-1);f.send({type:'cheesecool:library-page-result',request:request.request,page:{items:[{id:'outside',detail_title:'全库第一页',tags:[],summary:'简介'}],next:'next',previous:null}});
 const category=f.w.document.querySelector<HTMLButtonElement>('#filters button[data-g="0"]')!;const expected=f.w.eval('nodes.filter(n=>n.g===0).map(n=>n.id)') as string[];
 category.click();assert.equal(category.getAttribute('aria-pressed'),'true');assert.equal(f.w.document.querySelector('.library-heading h2')!.textContent,f.w.eval('groups[0].name'));assert.equal(f.w.document.querySelector('[data-full-node]'),null);assert.equal(f.w.document.querySelectorAll('[data-library-node]').length,30);assert.equal(f.w.eval('libraryPage'),0);
 f.w.document.querySelector<HTMLButtonElement>('[data-library-page="1"]')!.click();assert.equal(f.w.document.querySelectorAll('[data-library-node]').length,5);f.w.document.querySelector<HTMLButtonElement>('[data-library-share]')!.click();assert.deepEqual([...f.messages.filter(m=>m.type==='cheesecool:share-library').at(-1).ids].sort(),[...expected].sort());assert.equal(f.messages.filter(m=>m.type==="cheesecool:share-library").at(-1).categoryKey,f.w.eval("payload.groups[0].key"));
 f.w.document.querySelector<HTMLButtonElement>('#filters button[data-g="1"]')!.click();assert.equal(f.w.eval('libraryPage'),0);assert.equal(f.w.document.querySelector('.library-heading h2')!.textContent,f.w.eval('groups[1].name'));assert([...f.w.document.querySelectorAll<HTMLElement>('[data-library-node]')].every(el=>f.w.eval('byId.get('+JSON.stringify(el.dataset.libraryNode)+').g')===1));
 f.w.document.querySelector<HTMLButtonElement>('#filters button[data-g="-1"]')!.click();const all=f.messages.filter(m=>m.type==='cheesecool:library-page').at(-1);assert.equal(all.tag,'');assert.equal(all.cursor,'');assert.equal(f.w.eval('libraryMode'),'list');assert.equal(f.w.document.querySelector('.library-heading h2')!.textContent,'全部芝士');
 // An old response cannot replace the explicitly requested all-record scope.
 f.send({type:'cheesecool:library-page-result',request:request.request,page:{items:[{id:'stale',detail_title:'旧响应',tags:[]}],next:null,previous:null}});assert.equal(f.w.document.querySelector('[data-full-node]'),null);
 f.send({type:'cheesecool:library-page-result',request:all.request,page:{items:[],next:null,previous:null}});f.send({type:'cheesecool:library-tags-result',tags:[{key:'tag:ui',label:'UI'}]});const select=f.w.document.querySelector<HTMLSelectElement>('[data-full-tag]')!;select.value='tag:ui';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));assert.equal(f.w.eval('fullLibraryTag'),'tag:ui');f.w.document.querySelector<HTMLButtonElement>('#filters button[data-g="-1"]')!.click();assert.equal(f.messages.filter(m=>m.type==='cheesecool:library-page').at(-1).tag,'');assert.equal(f.w.eval('fullLibraryPage'),0);assert.deepEqual(f.errors,[]);
}finally{f.dom.window.close();}});

function mouseBrowsing(){
 const f=fixture(),{w}=f;
 w.eval('topicsCollapsed=false;syncTopicsDisclosure()');
 const button=(selector:string)=>w.document.querySelector<HTMLButtonElement>(selector)!;
 const move=(element:Element,pointerType='mouse',buttons=0)=>{
  element.dispatchEvent(Object.assign(new w.MouseEvent('pointermove',{bubbles:true,buttons}),{pointerType}));
 };
 const leave=(element:Element)=>element.dispatchEvent(new w.MouseEvent('pointerout',{bubbles:true}));
 return {...f,button,move,leave};
}
const rest=(ms=230)=>new Promise(resolve=>setTimeout(resolve,ms));

test('resting selects a category in graph and list, keeps the scope and never toggles it off on a trailing click',async()=>{
 const {dom,w,button,move,leave,messages,errors}=mouseBrowsing();
 try{
  const a=button('[data-g="0"]'),b=button('[data-g="1"]'),list=button('[data-presentation=list]');
  move(a);leave(a);move(b.querySelector('svg')!);
  assert.equal(w.eval('filter'),-1);
  await rest();assert.equal(w.eval('filter'),1);
  b.click();leave(b);assert.equal(w.eval('filter'),1);
  move(list);await rest(300);leave(list);
  assert.equal(w.eval('libraryMode'),'list');
  move(a);await rest();leave(a);
  assert.equal(w.eval('filter'),0);
  assert.equal(w.document.querySelector('.library-heading h2')!.textContent,w.eval('groups[0].name'));
  assert.equal(w.document.querySelectorAll('[data-library-node]').length,30);
  assert.equal(messages.some(m=>m.type.includes('share')||m.type.includes('copy')),false);
  move(button('[data-g="-1"]'));await rest();
  assert.equal(w.eval('filter'),-1);
  assert.equal(w.eval('libraryNodes().length'),70);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('a fly-by, scroll, focus loss, touch, drag and narrow layouts cannot change the view',async()=>{
 const {dom,w,button,move,leave,errors}=mouseBrowsing();
 try{
  const list=button('[data-presentation=list]'),topic=button('[data-g="0"]');
  for(const event of ['wheel','scroll','keydown','pointerdown']){
   move(list);topic.dispatchEvent(new w.Event(event,{bubbles:true}));
  }
  move(topic);w.dispatchEvent(new w.Event('blur'));
  move(list);leave(list);move(topic,'touch');move(topic,'pen');move(topic,'mouse',1);
  await rest(300);
  assert.equal(w.eval('libraryMode'),'graph');assert.equal(w.eval('filter'),-1);
  Object.defineProperty(w,'innerWidth',{value:390});
  move(topic);move(list);await rest(300);
  assert.equal(w.eval('filter'),-1);assert.equal(w.eval('libraryMode'),'graph');
  list.click();assert.equal(w.eval('libraryMode'),'list');
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('hover never closes a detail, drops a search, or silently resets a tag',async()=>{
 const {dom,w,move,leave,button,send,messages,errors}=mouseBrowsing();
 try{
  const category=button('[data-g="0"]');
  w.eval('show(nodes[0])');move(category);await rest();leave(category);
  assert(w.eval('selected===nodes[0]'));assert.equal(w.eval('filter'),-1);
  send({type:'cheesecool:state',mode:'light',query:'资料',searchIds:['3','1'],focus:'',paused:true});
  move(category);await rest();leave(category);
  assert.equal(w.eval('query'),'资料');assert.equal(w.eval('searchIds.size'),2);
  assert.equal(messages.some(m=>m.type==='cheesecool:clear-search'),false);
  send({type:'cheesecool:state',mode:'light',query:'',focus:'',paused:true,libraryPaging:true});
  w.eval('fullLibraryTag="tag:ui";setLibraryMode("list")');
  move(category);await rest();
  assert.equal(w.eval('filter'),-1);assert.equal(w.eval('fullLibraryTag'),'tag:ui');
  category.click();assert.equal(w.eval('filter'),0);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('cluster research is limited to the selected record and direct neighbors, with single-record questions unchanged',()=>{
 for(const readOnly of [false,true]){
  const f=fixture(readOnly);
  try{
   f.w.eval('adjacency.clear();adjacency.set(nodes[0],new Set([nodes[1],nodes[2]]));adjacency.set(nodes[1],new Set([nodes[3]]));show(nodes[0]);switchDetailTab("relations")');
   const button=f.w.document.querySelector<HTMLButtonElement>('[data-research-cluster]');
   if(readOnly){assert.equal(button,null);continue;}
   assert.match(button!.textContent!,/3 条/);
   button!.click();
   const ids=Array.from(f.w.eval('nodes.slice(0,3).map(n=>n.id)') as string[]);
   const last=()=>f.messages.filter(m=>m.type==='cheesecool:ask-scope').at(-1);
   assert.deepEqual([...last().ids],ids);
   f.w.document.querySelector<HTMLButtonElement>('[data-ask-ai]')!.click();
   assert.deepEqual([...last().ids],ids.slice(0,1));
   assert.deepEqual(f.errors,[]);
  }finally{f.dom.window.close();}
 }
});

test('call button floats outside the two view controls and preserves the list while showing citations',()=>{
 const f=fixture();
 try{
  const nav=f.w.document.querySelector('.workspace-modes')!;
  const call=f.w.document.querySelector<HTMLButtonElement>('main > .voice-entry')!;
  assert.deepEqual(Array.from(nav.querySelectorAll('button'),button=>button.dataset.presentation),['graph','list']);
  assert.equal(call.getAttribute('aria-haspopup'),'dialog');
  for(const mode of ['graph','list']){
   f.w.eval('setLibraryMode("'+mode+'")');
   assert.equal(call.hasAttribute('aria-pressed'),false);
   call.click();
   assert.equal(f.w.eval('libraryMode'),mode);
   assert.equal(nav.querySelector('[aria-pressed=true]')?.getAttribute('data-presentation'),mode);
  }
  assert.equal(f.messages.filter(m=>m.type==='cheesecool:voice-call').length,2);
  f.send({type:'cheesecool:voice-focus',ids:['1'],area:{call:true,bottom:400}});
  assert.ok(f.w.document.documentElement.hasAttribute('data-voice-focus'));
  f.send({type:'cheesecool:voice-focus',ids:[]});
  assert.equal(f.w.document.documentElement.hasAttribute('data-voice-focus'),false);
  assert.equal(f.w.eval('libraryMode'),'list');
  f.send({type:'cheesecool:language',locale:'en'});
  assert.equal(call.getAttribute('aria-label'),'Voice call');
  assert.deepEqual(f.errors,[]);
 }finally{f.dom.window.close();}
 const shared=fixture(true);
 try{assert.equal(shared.w.document.querySelector('.voice-entry'),null);}
 finally{shared.dom.window.close();}
});

test('voice shapes project visible nodes above the dock and restore the graph unchanged',()=>{
 const f=fixture();
 try{
  const snapshot=()=>f.w.eval('JSON.stringify([scale,ox,oy,nodes.map(n=>[n.id,n.x,n.y])])');
  const original=snapshot();
  for(const layout of ['line','vertical','heart','wave','circle','grid','galaxy']){
   f.send({type:'cheesecool:voice-focus',ids:[],layout,area:{call:true,bottom:400}});
   assert.equal(f.w.eval('arrangement?.shape'),layout);
   assert.equal(f.w.eval('arrangement.positions.size'),70);
   assert.ok(f.w.eval('[...arrangement.positions.values()].every(p=>p.x>=0&&p.x<=1280&&p.y>=0&&p.y<400)'),layout);
  }
  f.send({type:'cheesecool:voice-focus',ids:[]});
  assert.equal(f.w.eval('arrangement'),null);
  assert.equal(snapshot(),original);
  assert.deepEqual(f.errors,[]);
 }finally{f.dom.window.close();}
});

test('a new scope replaces the same shape, including more than 18 nodes, without expanding missing IDs',()=>{
 const f=fixture();
 try{
  const send=(ids:string[])=>f.send({type:'cheesecool:voice-focus',layout:'line',ids,area:{call:true,bottom:400}});
  send(['1','3']);assert.deepEqual([...f.w.eval('arrangement.positions.keys()') as Iterable<string>].sort(),['1','3']);
  send(Array.from({length:30},(_,i)=>String(i)));assert.equal(f.w.eval('arrangement.positions.size'),30);
  send(['missing']);assert.equal(f.w.eval('arrangement'),null);
  assert.ok(f.messages.some(m=>m.type==='cheesecool:layout-empty'));
 }finally{f.dom.window.close();}
});

test('direct voice entry uses the frame only for positioning and hides during detail reading',async()=>{
 const f=fixture();
 try{
  const call=f.w.document.querySelector<HTMLButtonElement>('main > .voice-entry')!;
  call.getBoundingClientRect=()=>({width:52,right:f.w.innerWidth-16,bottom:f.w.innerHeight-76} as DOMRect);
  f.send({type:'cheesecool:state',mode:'light',query:'',focus:'',paused:true,directVoice:true});
  assert.equal(call.disabled,true);
  call.click();
  assert.equal(f.messages.some(m=>m.type==='cheesecool:voice-call'),false);
  const anchor=()=>f.messages.filter(m=>m.type==='cheesecool:voice-anchor').at(-1);
  assert.equal(anchor().visible,true);
  assert.equal(anchor().bottom,76);
  call.style.visibility='hidden';
  f.w.document.querySelector('.panel')!.classList.add('show');
  await Promise.resolve();
  assert.equal(anchor().visible,false);
 }finally{f.dom.window.close();}
});

test('mobile list follows page order, restores each reading offset and keeps the list in place',()=>{
 const {dom,w,errors}=fixture(false,false,390);
 try{
  w.eval('setLibraryMode("list")');
  w.document.querySelector<HTMLButtonElement>('[data-library-page="1"]')!.click();
  const list=w.document.querySelector<HTMLElement>('#material-list')!;
  const rows=list.querySelectorAll<HTMLButtonElement>('[data-library-node]');
  list.scrollTop=230;rows[0].click();
  const panel=w.document.querySelector<HTMLElement>('.panel')!;
  panel.querySelector<HTMLButtonElement>('.sheet-grip')!.click();
  assert.equal(panel.dataset.detent,'reading');
  const body=()=>panel.querySelector<HTMLElement>('.detail-viewport')!;
  body().scrollTop=157;
  w.eval('stepSheetNode(1)');
  assert.equal(panel.dataset.selectedNode,rows[1].dataset.libraryNode);
  assert.equal(body().scrollTop,0);
  body().scrollTop=80;
  w.eval('stepSheetNode(-1)');
  assert.equal(body().scrollTop,157);
  w.eval('stepSheetNode(-1)');
  assert.equal(panel.dataset.selectedNode,rows[rows.length-1].dataset.libraryNode);
  assert.equal(panel.dataset.detent,'reading');
  panel.querySelector<HTMLButtonElement>('.sheet-grip')!.click();
  assert.equal(panel.dataset.detent,'peek');
  w.eval('closeDetails()');
  assert.equal(list.scrollTop,230);
  assert.equal(w.eval('libraryPage'),1);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
test('mobile full library requests off-graph rows via the host and retains reading height',()=>{
 const {dom,w,send,messages,errors}=fixture(false,true,390);
 try{
  w.eval('setLibraryMode("list")');
  const request=messages.find(m=>m.type==='cheesecool:library-page').request;
  send({type:'cheesecool:library-page-result',request,page:{items:['1','remote','3'].map(id=>({id,detail_title:id,tags:[]}))}});
  w.eval('show(byId.get("1"));setSheetDetent("reading");stepSheetNode(1)');
  assert.equal(messages.at(-1).type,'cheesecool:library-open');
  assert.equal(messages.at(-1).id,'remote');
  w.eval('byId.set("remote",{...nodes[0],id:"remote"});payloadById.set("remote",{...payload.nodes[0],id:"remote"})');
  send({type:'cheesecool:state',mode:'light',libraryPaging:true,query:'',focus:'remote',paused:true});
  assert.equal(w.eval('panel.dataset.detent'),'reading');
  w.eval('stepSheetNode(1)');
  assert.equal(w.eval('selected.id'),'3');
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
