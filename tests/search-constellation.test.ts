import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';
import {buildNetwork} from '../lib/knowledge-network';
const bundled=build({entryPoints:['lib/orbit-document.ts'],bundle:true,write:false,minify:true,platform:'node',format:'cjs'});
async function fixture(mobile=false){
 const module={exports:{} as {orbitDocument:string}};vm.runInNewContext((await bundled).outputFiles[0].text,{module,exports:module.exports});
 const graph=buildNetwork(['标题含马斯克','语义命中的第一性原理','完全无关'].map((title,i)=>({id:'node-'+i,title,original_url:'https://example.com/'+i,final_url:null,platform:'web' as const,summary:i===1?'根据约束重新思考问题':'已保存简介',ai_summary:null,tags:['主题'],status:'indexed'})),[]);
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
