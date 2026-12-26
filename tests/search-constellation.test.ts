import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import {buildNetwork} from '../lib/knowledge-network';
const bundled=build({entryPoints:['lib/orbit-document.ts'],bundle:true,write:false,minify:true,platform:'node',format:'cjs'});
async function fixture(mobile=false,isolated=false){
 const module={exports:{} as {orbitDocument:string}};vm.runInNewContext((await bundled).outputFiles[0].text,{module,exports:module.exports});
 const graph=buildNetwork(['标题含马斯克','语义命中的第一性原理','完全无关'].map((title,i)=>({id:'node-'+i,title,original_url:'https://example.com/'+i,final_url:null,platform:'web' as const,summary:i===1?'根据约束重新思考问题':'已保存简介',ai_summary:null,tags:isolated?[]:['主题'],status:'indexed'})),[]);
 const messages:any[]=[],errors:string[]=[],vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!('type'in e)||e.type!=='css-parsing')errors.push(e.message);});
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),measureText:(s:string)=>({width:s.length*8})},{get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}});
 const dom=new JSDOM(module.exports.orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:true})as MediaQueryList;w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};w.postMessage=message=>messages.push(message);w.HTMLCanvasElement.prototype.getContext=(()=>ctx)as any;Object.defineProperty(w.HTMLCanvasElement.prototype,'clientWidth',{get:()=>mobile?390:1280});Object.defineProperty(w.HTMLCanvasElement.prototype,'clientHeight',{get:()=>800});}});
 const w=dom.window;
 const state=(query:string,ids:string[]|null,focus='',searchReasons:Record<string,unknown>={})=>{w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:state',mode:'light',query,searchIds:ids,searchReasons,focus}}));};
 return{dom,w,messages,errors,state,graph};
}
test('submitted search highlights authoritative result IDs including semantic matches and never re-filters by title',async()=>{
 const h=await fixture();try{
  h.state('马斯克',['node-0','node-1']);
  assert.deepEqual([...h.w.document.querySelectorAll('[data-search-node]')].map(n=>n.getAttribute('data-search-node')),['node-0','node-1']);
  assert.equal(h.w.eval('searchMatch(byId.get("node-1"))'),true);assert.equal(h.w.eval('searchMatch(byId.get("node-2"))'),false);
  assert.match(h.w.document.querySelector('.search-result-list')!.textContent!,/关联待判断/);
  assert.equal(h.w.document.querySelector('#count')!.textContent,'2 个节点');
  // Hovering one match must not redefine or narrow the matching set.
  h.w.eval('hover=byId.get("node-0");safePaint(performance.now())');
  assert.equal(h.w.eval('searchIds.size'),2);
  const row=h.w.document.querySelector('[data-search-node]');h.state('马斯克',['node-0','node-1']);assert.equal(h.w.document.querySelector('[data-search-node]'),row);
  const updated={...h.graph,nodes:h.graph.nodes.map(n=>n.id==='node-1'?{...n,detail_title:'新的显示标题'}:n)};h.w.dispatchEvent(new h.w.MessageEvent('message',{source:h.w as unknown as Window,data:{type:'cheesecool:graph',graph:updated}}));
  assert.match(h.w.document.querySelector('.search-result-list')!.textContent!,/新的显示标题/);
  h.w.document.querySelector<HTMLButtonElement>('[data-search-share]')!.click();
  h.w.document.querySelector<HTMLButtonElement>('[data-search-copy]')!.click();
  assert(h.messages.some(m=>m.type==='cheesecool:share-search'));assert(h.messages.some(m=>m.type==='cheesecool:copy-search'));
  h.w.document.querySelector<HTMLButtonElement>('[data-search-node="node-1"]')!.click();
  assert.equal(h.w.document.querySelector('.detail-header h2')!.textContent,'新的显示标题');
  assert(h.w.document.querySelector('[data-search-back]'));assert.equal(h.w.eval('searchIds.size'),2);
  h.w.document.querySelector<HTMLButtonElement>('[data-search-back]')!.click();
  assert.equal(h.w.document.querySelectorAll('[data-search-node]').length,2);
  h.w.document.querySelector<HTMLButtonElement>('[data-search-clear]')!.click();
  assert(h.messages.some(m=>m.type==='cheesecool:clear-search'));assert.equal(h.w.eval('searchIds'),null);
  h.state('',null);assert.equal(h.w.document.querySelector('.panel')!.hasAttribute('hidden'),true);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('search cards handle empty results, replacement queries, graph refreshes and mobile half sheets',async()=>{
 const h=await fixture(true);try{
  h.state('不存在',[]);assert.match(h.w.document.querySelector('.panel')!.textContent!,/暂未找到/);
  assert.equal(h.w.document.querySelector('[data-search-share]'),null);assert.equal(h.w.document.querySelector('[data-search-copy]'),null);
  assert.equal(h.w.document.querySelector('.panel')!.getAttribute('data-detent'),'peek');
  assert.equal(h.w.document.querySelector('[data-close]'),null);
  h.state('<img onerror=alert(1)>',['node-1','node-1','missing']);
  assert.equal(h.w.document.querySelectorAll('[data-search-node]').length,1);assert.equal(h.w.document.querySelector('.detail-header img'),null);
  assert.match(h.w.document.querySelector('.detail-header h2')!.textContent!,/<img/);
  h.w.eval('setSheetDetent("reading")');h.state('<img onerror=alert(1)>',['node-1']);
  assert.equal(h.w.document.querySelector('.panel')!.getAttribute('data-detent'),'reading');
  h.state('新搜索',['node-0']);assert.equal(h.w.document.querySelector('.panel')!.getAttribute('data-detent'),'peek');
  assert.equal(h.w.document.querySelector('[data-search-node]')!.getAttribute('data-search-node'),'node-0');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});


test('search evidence is shown consistently in result rows, detail reading and canvas tooltips with safe highlighting',async()=>{
 const h=await fixture();try{
  const excerpt='<img src=x> 马斯克在正文中出现';const start=excerpt.indexOf('马斯克');
  h.state('马斯克',['node-0'],'',{'node-0':{kind:'keyword',field:'正文',term:'马斯克',label:'正文命中',excerpt,start,end:start+3}});
  const row=h.w.document.querySelector('[data-search-node="node-0"]')!;assert.match(row.textContent!,/正文命中/);assert.equal(row.querySelector('mark')!.textContent,'马斯克');assert.equal(row.querySelector('img'),null);
  h.w.eval('updateNodeTooltip(byId.get("node-0"),{x:200,y:200})');assert.match(h.w.document.querySelector('#node-tooltip small')!.textContent!,/正文命中/);
  (row as HTMLButtonElement).click();assert.match(h.w.document.querySelector('[aria-label="搜索匹配依据"]')!.textContent!,/正文命中/);assert.equal(h.w.document.querySelector('.search-detail-reason mark')!.textContent,'马斯克');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

test('returning from details restores search scroll, keyboard focus and mobile reading height only for that query',async()=>{
 const h=await fixture(true);
 try{
  const {document}=h.w;
  const ids=['node-0','node-1','node-2'];
  h.state('观点',ids);
  h.w.eval('setSheetDetent("reading")');
  const results=()=>document.querySelector<HTMLElement>('.search-result-list')!;
  const row=()=>document.querySelector<HTMLButtonElement>('[data-search-node="node-1"]')!;
  for(const exit of ['[data-search-back]','[data-close]']){
   results().scrollTop=187;
   row().focus();
   row().click();
   assert.equal(document.querySelector('.panel')!.getAttribute('data-detent'),'peek');
   document.querySelector<HTMLButtonElement>(exit)!.click();
   assert.equal(results().scrollTop,187);
   assert.equal(document.querySelector('.panel')!.getAttribute('data-detent'),'reading');
   assert.equal(document.activeElement,row());
  }
  row().click();
  h.state('新问题',ids);
  assert.equal(results().scrollTop,0);
  assert.equal(document.querySelector('.panel')!.getAttribute('data-detent'),'peek');
  assert.notEqual(document.activeElement,row());
  assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

test('list keeps its scroll for the same search but starts at the first match when the query changes',async()=>{
 const h=await fixture();
 try{
  const ids=['node-0','node-1'];
  h.state('原问题',ids);
  h.w.eval('setLibraryMode("list")');
  const list=h.w.document.querySelector<HTMLElement>('#material-list')!;
  list.scrollTop=270;
  h.state('原问题',ids);
  assert.equal(list.scrollTop,270);
  h.state('新问题',ids);
  assert.equal(list.scrollTop,0);
  list.querySelector<HTMLButtonElement>('[data-library-exit]')!.click();
  assert(h.messages.some(m=>m.type==='cheesecool:clear-search'));
  assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

test('graph and list have independent return positions, and exiting discards both',async()=>{
 const h=await fixture(true);
 try{
  const {document}=h.w;
  const ids=['node-0','node-1','node-2'];
  const results=()=>document.querySelector<HTMLElement>('.search-result-list')!;
  const list=document.querySelector<HTMLElement>('#material-list')!;
  h.state('观点',ids);
  h.w.eval('setSheetDetent("reading")');
  results().scrollTop=241;
  h.w.eval('setLibraryMode("list")');
  list.scrollTop=123;
  list.querySelector<HTMLButtonElement>('[data-library-node]')!.click();
  document.querySelector<HTMLButtonElement>('[data-search-back]')!.click();
  assert.equal(list.scrollTop,123);
  h.w.eval('setLibraryMode("graph")');
  assert.equal(results().scrollTop,241);
  assert.equal(document.querySelector<HTMLElement>('.panel')!.dataset.detent,'reading');
  document.querySelector<HTMLButtonElement>('[data-search-clear]')!.click();
  h.state('',null);
  h.state('观点',ids);
  assert.equal(results().scrollTop,0);
  assert.equal(list.scrollTop,0);
  assert.equal(document.querySelector<HTMLElement>('.panel')!.dataset.detent,'peek');
  assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});

for(const mobile of [false,true])test('search-only bridges connect all hits without creating neighbors '+(mobile?'mobile':'desktop'),async()=>{
 const {w,dom,state,errors}=await fixture(mobile,true);
 try{
  const read=()=>JSON.parse(String(w.eval('JSON.stringify(searchBridges().map(pair=>pair.map(n=>n.id)))'))) as string[][];
  state('主题',['node-0','node-1','node-2','node-1','missing']);
  const pairs=read();
  assert.equal(pairs.length,2);
  assert.equal(new Set(pairs.flat()).size,3);
  assert.match(w.document.querySelector('.search-bridge-key')!.textContent!,/临时/);
  w.eval('window.dashes=0;ctx.setLineDash=pattern=>{if(pattern.join()==="5,5")window.dashes++};paintFrame(performance.now())');
  assert.ok(Number(w.eval('window.dashes'))>0);
  assert.equal(w.eval('links.length+payload.links.length+neighbors(byId.get("node-0")).length'),0);
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:language',locale:'en'}}));
  assert.equal(w.document.querySelector('.search-bridge-key')!.textContent,'Dashed links are temporary');
  state('语义',['node-1','node-2']);
  assert.deepEqual(read(),[['node-1','node-2']]);
  state('单条',['node-1']);
  assert.deepEqual(read(),[]);
  state('',null);
  assert.deepEqual(read(),[]);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('real links are reused and imports never gain temporary search lines',async()=>{
 const {w,dom,state,graph}=await fixture(false,true);
 try{
  state('资料',['node-0','node-1','node-2']);
  assert.equal(w.eval('searchBridges().length'),2);
  const updated={...graph,links:[{source_id:'node-0',target_id:'node-1',score:1,kind:'manual'}]};
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:graph',graph:updated}}));
  assert.equal(w.eval('searchBridges().length'),1);
  assert.equal(w.eval('searchBridges()[0].some(n=>n.id==="node-2")'),true);
  state('已有连线',['node-0','node-1']);
  assert.equal(w.eval('searchBridges().length'),0);
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:state',mode:'dark',query:'导入',resultKind:'import',searchIds:['node-0','node-2']}}));
  assert.equal(w.eval('searchBridges().length'),0);
  assert.equal(w.document.querySelector('.search-bridge-key'),null);
 }finally{dom.window.close();}
});
