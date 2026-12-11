import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM,VirtualConsole} from 'jsdom';
import {workspaceNavigationPrefix,readWorkspaceNavigation,saveWorkspaceNavigation,clearWorkspaceNavigation,lockWorkspaceNavigation,workspaceNavigationStorage,type OrbitNavigation} from '../lib/workspace-navigation';
import {orbitDocument} from '../lib/orbit-document';import {buildNetwork} from '../lib/knowledge-network';
const state:OrbitNavigation={filter:'人工智能',selected:'0',tab:'relations',summary:0,related:0,scroll:73,expanded:false,detent:'reading',camera:{scale:1.2,x:.12,y:-.08},history:[{id:'1',tab:'overview',summary:0,related:0,scroll:30,detent:'peek'}]};
test('navigation is tab/account scoped, expires, strips record payloads and survives denied storage',()=>{
 const dom=new JSDOM('',{url:'https://cheese.example'}),store=dom.window.sessionStorage;
 try{saveWorkspaceNavigation(store,'alice',{query:'牛',orbit:{...state,notes:'private',content:'source'} as OrbitNavigation},1000);assert.equal(readWorkspaceNavigation(store,'alice',1001)?.query,'牛');assert.equal(readWorkspaceNavigation(store,'bob',1001),null);assert(!store.getItem(workspaceNavigationPrefix+'alice')!.includes('private'));assert.equal(readWorkspaceNavigation(store,'alice',31*60*1000),null);assert.equal(readWorkspaceNavigation(store,'alice',999),null);
 const denied={getItem(){throw Error('denied')},setItem(){throw Error('quota')},removeItem(){throw Error('denied')}};assert.equal(readWorkspaceNavigation(denied,'alice'),null);assert.doesNotThrow(()=>saveWorkspaceNavigation(denied,'alice',{query:'测试'}));
 store.setItem('unrelated','keep');clearWorkspaceNavigation(store);assert.equal(store.getItem(workspaceNavigationPrefix+'alice'),null);assert.equal(store.getItem('unrelated'),'keep');
 }finally{dom.window.close();}
 const opaque=new JSDOM('');try{assert.equal(readWorkspaceNavigation(workspaceNavigationStorage(opaque.window as unknown as Window),'alice'),null);}finally{opaque.window.close();}
});
test('corrupt or unbounded snapshots cannot affect the canvas; query and camera patch independently',()=>{
 const dom=new JSDOM('',{url:'https://cheese.example'}),store=dom.window.sessionStorage;
 try{saveWorkspaceNavigation(store,'a',{query:'UI',orbit:state});saveWorkspaceNavigation(store,'a',{orbit:{...state,camera:{...state.camera,x:Infinity}}});assert.equal(readWorkspaceNavigation(store,'a')?.orbit,null);assert.equal(readWorkspaceNavigation(store,'a')?.query,'UI');saveWorkspaceNavigation(store,'a',{orbit:state});saveWorkspaceNavigation(store,'a',{query:''});assert.equal(readWorkspaceNavigation(store,'a')?.orbit?.selected,'0');store.setItem(workspaceNavigationPrefix+'a','{bad');assert.equal(readWorkspaceNavigation(store,'a'),null);}finally{dom.window.close();}
});
function fixture(width=390){
 let height=844;const graph=buildNetwork(Array.from({length:6},(_,i)=>({id:String(i),title:'资料 '+i,original_url:'https://example.org/'+i,final_url:null,platform:'web' as const,summary:'摘要'.repeat(900),ai_summary:null,tags:['人工智能'],status:'indexed'})),[{source_id:'0',target_id:'1',kind:'tag',score:1}]);const messages:any[]=[],errors:string[]=[];
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),measureText:(s:string)=>({width:s.length*8})},{get:(o,k)=>k in o?o[k as keyof typeof o]:()=>{}}),vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!('type'in e)||e.type!=='css-parsing')errors.push(e.message)});
 const dom=new JSDOM(orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';'),{runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.matchMedia=()=>({matches:true})as MediaQueryList;w.requestAnimationFrame=()=>0;w.cancelAnimationFrame=()=>{};w.postMessage=(d:any)=>messages.push(d);w.HTMLCanvasElement.prototype.getContext=(()=>ctx)as any;Object.defineProperty(w.HTMLCanvasElement.prototype,'clientWidth',{get:()=>width});Object.defineProperty(w.HTMLCanvasElement.prototype,'clientHeight',{get:()=>height});}});
 const w=dom.window;const send=(data:any)=>w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data}));send({type:'cheesecool:state',mode:'light',focus:'',query:'',paused:true});
 return{dom,w,messages,errors,graph,send,setHeight:(n:number)=>{height=n;w.eval('resize()');}};
}
test('restores search selection, category, camera, detail tab, scroll and previous-item navigation',()=>{
 const f=fixture();try{
 f.send({type:'cheesecool:state',mode:'light',query:'资料',searchIds:['0','1'],focus:'',paused:true});f.send({type:'cheesecool:restore-navigation',state:{...state,filter:f.graph.groups[0].key}});
 assert.equal(f.w.eval('selected.id'),'0');assert.equal(f.w.eval('detailTab'),'relations');assert.equal(f.w.eval('filter'),0);assert.equal(f.w.eval('scale'),1.2);assert.equal(f.w.eval('ox'),1.2*.12);assert.equal(f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop,73);
 // Host acknowledges the selected node, then metadata/annotations arrive: neither resets the reading pane.
 f.send({type:'cheesecool:state',mode:'dark',query:'资料',searchIds:['0','1'],focus:'0',paused:true});assert.equal(f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop,73);
 f.send({type:'cheesecool:annotations',id:'0',data:{notes:'',supplements:[]}});assert.equal(f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop,73);
 f.w.document.querySelector<HTMLButtonElement>('[data-back]')!.click();assert.equal(f.w.eval('selected.id'),'1');assert.equal(f.w.eval('detailTab'),'overview');assert.equal(f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop,30);assert.deepEqual(f.errors,[]);
 }finally{f.dom.window.close();}
});
test('snapshot is published before route navigation and prunes removed nodes on restore',()=>{
 const f=fixture(1280);try{f.w.eval('show(nodes[0]);scale=1.3;ox=74;oy=-35;');const b=f.w.document.querySelector<HTMLButtonElement>('[data-edit-title]')!;b.click();const saved=f.messages.find(m=>m.type==='cheesecool:navigation');assert.equal(saved.state.selected,'0');assert.equal(saved.state.camera.scale,1.3);const nav=f.messages.findIndex(m=>m.type==='cheesecool:navigation'),edit=f.messages.findIndex(m=>m.type==='cheesecool:edit-title');assert(nav<edit);
 f.send({type:'cheesecool:restore-navigation',state:{...state,selected:'removed',filter:'removed',history:[{...state.history[0],id:'removed'}]}});assert.equal(f.w.eval('selected'),null);assert.equal(f.w.eval('filter'),-1);assert.equal(f.w.eval('nodeHistory.length'),0);assert.deepEqual(f.errors,[]);
 }finally{f.dom.window.close();}
});
test('first keyboard resize preserves camera, detent and detail scroll, and recovers after dismissal',()=>{
 const f=fixture();try{f.w.eval('show(nodes[0]);setSheetDetent("reading")');f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop=80;const camera=f.w.eval('JSON.stringify([scale,ox,oy])');f.setHeight(480);assert.equal(f.w.eval('JSON.stringify([scale,ox,oy])'),camera);assert.equal(f.w.document.querySelector<HTMLElement>('.panel')!.dataset.detent,'reading');assert.equal(f.w.document.querySelector<HTMLElement>('.detail-viewport')!.scrollTop,80);f.setHeight(844);assert.equal(f.w.eval('JSON.stringify([scale,ox,oy])'),camera);assert.deepEqual(f.errors,[]);}finally{f.dom.window.close();}
});

test('source reader restores only the same account and version, stores no text, and releases listeners',async()=>{
 const {trackReadingPosition}=await import('../lib/reading-position');const dom=new JSDOM('',{url:'https://cheese.example/document/a'}),w=dom.window;
 let y=420;Object.defineProperty(w,'scrollY',{get:()=>y});w.scrollTo=((value:ScrollToOptions)=>{y=value.top||0})as typeof w.scrollTo;let frame:FrameRequestCallback|undefined;w.requestAnimationFrame=fn=>{frame=fn;return 1;};w.cancelAnimationFrame=()=>{frame=undefined;};
 try{let stop=trackReadingPosition(w as unknown as Window,'alice','a','v1');stop();y=0;stop=trackReadingPosition(w as unknown as Window,'alice','a','v2');assert.equal(frame,undefined);stop();stop=trackReadingPosition(w as unknown as Window,'bob','a','v1');assert.equal(frame,undefined);stop();stop=trackReadingPosition(w as unknown as Window,'alice','a','v1');assert(frame);(frame as FrameRequestCallback|undefined)?.(0);assert.equal(y,420);stop();assert(!w.sessionStorage.getItem(workspaceNavigationPrefix+'reader:alice:a:v1')!.includes('content'));stop=trackReadingPosition(w as unknown as Window,'alice','a','v1');lockWorkspaceNavigation(w as unknown as Window);stop();assert.equal(w.sessionStorage.getItem(workspaceNavigationPrefix+'reader:alice:a:v1'),null);saveWorkspaceNavigation(workspaceNavigationStorage(w as unknown as Window),'alice',{query:'private'});assert.equal(w.sessionStorage.getItem(workspaceNavigationPrefix+'alice'),null);}finally{dom.window.close();}
});

test('retry feedback ignores the stale graph, then unlocks after a terminal update or a long wait',()=>{
 const f=fixture();try{f.w.eval('show(nodes[0])');f.send({type:'cheesecool:recapture-result',id:'0',ok:true,message:'已提交，正在重新读取'});assert.equal(f.w.eval('sourceReadStates.get("0").busy'),true);f.w.eval('settleCaptureStates()');assert.equal(f.w.eval('sourceReadStates.get("0").busy'),true);f.w.eval('payload.nodes[0].processing_attempted_at="new attempt";settleCaptureStates()');assert.equal(f.w.eval('sourceReadStates.get("0").busy'),false);f.send({type:'cheesecool:recapture-result',id:'0',ok:true,message:'已提交'});f.w.eval('sourceReadStates.get("0").started-=91000;settleCaptureStates()');assert.equal(f.w.eval('sourceReadStates.get("0").busy'),false);assert.deepEqual(f.errors,[]);}finally{f.dom.window.close();}
});
