import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {qualifiesForGalaxy} from '../lib/galaxy-policy';
import {buildNetwork} from '../lib/knowledge-network';
import {orbitDocument} from '../lib/orbit-document';
import {loadGraphBookmarks,graphLimit} from '../lib/graph-collection';

function bookmarks(counts:number[]){let id=0;return counts.flatMap((count,g)=>Array.from({length:count},()=>({id:String(id++),title:'芝士 '+id,original_url:'https://example.org/'+id,final_url:null,platform:'web' as const,summary:'摘要',ai_summary:null,tags:['主题'+g],status:'indexed'})));}
function fixture(counts:number[]){
 const graph=buildNetwork(bookmarks(counts),[]),errors:string[]=[];
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),measureText:(s:string)=>({width:s.length*8})},{get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}});
 const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!('type' in e)||e.type!=='css-parsing')errors.push(e.message)});
 const dom=new JSDOM(orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:true}) as MediaQueryList;w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};w.HTMLCanvasElement.prototype.getContext=(()=>ctx) as any;Object.defineProperty(w.HTMLCanvasElement.prototype,'clientWidth',{get:()=>1440});Object.defineProperty(w.HTMLCanvasElement.prototype,'clientHeight',{get:()=>900});}});
 return{dom,graph,errors,w:dom.window};
}

test('galaxies require both library and topic thresholds',()=>{
 for(const [total,count,expected] of [[199,199,false],[200,49,false],[200,50,true],[1000,12,false],[1000,100,true]])assert.equal(qualifiesForGalaxy(total as number,count as number),expected);
 const {dom,w,errors}=fixture([100,99]);try{assert.equal(w.eval('galaxyTopics.size'),0);assert.equal(w.eval('nodes.some(galaxyHidden)'),false);assert.deepEqual(errors,[]);}finally{dom.window.close();}
});

test('eligible topics aggregate, small topics remain nodes and selection exposes originals',()=>{
 const {dom,w,graph,errors}=fixture([50,49,101]);try{
  assert.equal(w.eval('galaxyTopics.size'),2);assert.equal(w.eval('nodes.length'),200);
  const small=graph.groups.find(g=>g.size===49)!.nodes[0].id;
  assert.equal(w.eval('galaxyHidden(byId.get('+JSON.stringify(small)+'))'),false);
  w.eval('safePaint(performance.now())');assert(Number(w.eval('galaxyHitBoxes.length'))>0);
  const index=w.eval('galaxyHitBoxes[0].node.g');w.eval('show(galaxyHitBoxes[0].node)');assert.equal(w.eval('filter'),index);assert.equal(w.eval('selected'),null);assert.equal(w.eval('galaxyOverview()'),false);
  w.eval('cameraTween=null;zoom(.0001)');assert.equal(w.eval('filter'),-1);assert.equal(w.eval('galaxyOverview()'),true);
  w.eval("cameraTween=null;fitView();zoom(2)");assert(Number(w.eval('filter'))>=0,'zooming into a galaxy expands it');
  w.eval("query='芝士';setFilter(-1)");assert.equal(w.eval('nodes.some(galaxyHidden)'),false,'search exposes all matching originals');
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('one thousand originals remain reachable and graph updates can cross the threshold',()=>{
 const {dom,w,errors}=fixture(Array(10).fill(100));try{
  assert.equal(w.eval('galaxyTopics.size'),10);assert.equal(w.eval('byId.size'),1000);w.eval('safePaint(performance.now())');assert(Number(w.eval('galaxyHitBoxes.length'))>0);
  w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:state',mode:'dark',query:'',focus:'',saved:{id:'500',event:1}}}));
  assert.equal(w.eval('filter'),w.eval("byId.get('500').g"));assert.equal(w.eval('galaxyHidden(byId.get("500"))'),false,'new saved cheese is not hidden inside aggregate');
  const smaller=buildNetwork(bookmarks([50,49]),[]);w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:graph',graph:smaller}}));assert.equal(w.eval('galaxyTopics.size'),0);assert.equal(w.eval('nodes.length'),99);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});

test('graph reads ordered user-scoped pages beyond five hundred and retains a truncation sentinel',async()=>{
 const calls:any[]=[],rows=Array.from({length:2300},(_,id)=>({id:String(id)}));
 const db={from(table:string){assert.equal(table,'bookmarks');const c:any={select(){return c},eq(key:string,value:string){calls.push(['eq',key,value]);return c},is(key:string,value:null){calls.push(['is',key,value]);return c},order(key:string){calls.push(['order',key]);return c},async range(a:number,b:number){calls.push(['range',a,b]);return{data:rows.slice(a,b+1),error:null}}};return c}};
 const result=await loadGraphBookmarks(db as any,'owner');assert.equal(result.data.length,graphLimit+1);assert.equal(result.error,null);assert.deepEqual(calls.filter(c=>c[0]==='range'),[['range',0,499],['range',500,999],['range',1000,1499],['range',1500,1999],['range',2000,2000]]);assert.equal(calls.filter(c=>c[0]==='eq'&&c[1]==='user_id'&&c[2]==='owner').length,5);assert.equal(calls.filter(c=>c[0]==='is'&&c[1]==='deleted_at').length,5);
});

test('galaxy transitions project from their origin without changing physical node positions',()=>{
 const {dom,w,errors}=fixture([100,100]);try{
  // Keep the initial animation instant independent of parallel test scheduling.
  w.eval('performance.now=()=>1000');
  w.eval('window.__physical=nodes.map(n=>[n.x,n.y]);window.__topic=[...galaxyTopics.keys()][0];galaxyTransition={index:window.__topic,entering:true,started:performance.now()+5};filter=window.__topic');
  assert.equal(w.eval('galaxyProgress()'),0);
  assert.equal(w.eval('galaxyNodeOpacity(nodes.find(n=>n.g===window.__topic))'),0);
  const distance=(expr:string)=>Number(w.eval('(()=>{const n=nodes.find(n=>n.g===window.__topic),p='+expr+',c=galaxyPoint(n.g);return Math.hypot(p.x-c.x,p.y-c.y)})()'));
  assert(distance('galaxyProjection(n)')<.001);w.eval('galaxyTransition.started-=315');assert(distance('galaxyProjection(n)')>0);assert(distance('galaxyProjection(n)')<=distance('n')+.001);
  w.eval('galaxyTransition={index:window.__topic,entering:false,started:performance.now()-700};filter=-1');assert(distance('galaxyProjection(n)')<.001);assert.equal(w.eval('galaxyHidden(nodes.find(n=>n.g===window.__topic))'),false);
  assert.equal(w.eval('JSON.stringify(nodes.map(n=>[n.x,n.y]))===JSON.stringify(window.__physical)'),true);assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
