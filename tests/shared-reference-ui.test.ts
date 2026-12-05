import test from'node:test';
import assert from'node:assert/strict';
import{build}from'esbuild';
import{JSDOM,VirtualConsole}from'jsdom';
import{publicNeighborhood}from'../lib/public-constellation';
import{formatBookmarkExport}from'../lib/bookmark-export';
import type{PublicCollection}from'../lib/collection-shares';

const token='a'.repeat(43);
const snapshot:PublicCollection={title:'已发布星群',createdAt:'2026-12-05',exactLinks:true,warnings:[],items:['a','b','c','d'].map(id=>({id,title:'标题 '+id,tags:[],summary:'摘要 '+id,summaryKind:'ai',original:'完整正文 '+id,scope:'已保存'})),relations:[{source:'a',target:'b',score:.8,kind:'semantic'},{source:'b',target:'c',score:.7,kind:'semantic'},{source:'c',target:'d',score:.6,kind:'semantic'}]};
const code=build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{SharedCollection}from'./app/s/[token]/shared-collection';createRoot(document.getElementById('root')).render(<SharedCollection token={'a'.repeat(43)} collection={window.__collection} root={window.__root} signedIn={false}/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'browser-fixture',setup(b){b.onResolve({filter:/^next\/(navigation|link)$|orbit-document$/},a=>({path:a.path,namespace:'mock'}));b.onLoad({filter:/.*/,namespace:'mock'},a=>({resolveDir:process.cwd(),contents:a.path==='next/navigation'?'export const useRouter=()=>({refresh(){}});':a.path.endsWith('orbit-document')?`export const orbitDocument='<!doctype html><script>__PAYLOAD__</script>';`:`import React from'react';export default function Link(p){return React.createElement('a',p,p.children)}`}));}}]});

for(const scenario of ['search','nested','large']as const)test('public node copy and link agree with the published scope: '+scenario,async()=>{
 const full:PublicCollection=scenario==='large'?{...snapshot,items:[...snapshot.items,...Array.from({length:2000},(_,i)=>({...snapshot.items[0],id:'filler-'+i,title:'其他 '+i})),{...snapshot.items[0],id:'far',title:'画布之外',original:'完整正文 far'}],relations:[{source:'a',target:'far',score:.8,kind:'semantic'},{source:'far',target:'d',score:.7,kind:'semantic'}]}:snapshot;
 const collection=scenario==='nested'?publicNeighborhood(full,'a')!:full,node=scenario==='nested'?'b':'a',expected=publicNeighborhood(full,node)!;
 const calls:{url:string;cache?:string}[]=[],copies:string[]=[],links:string[]=[],errors:string[]=[];let revoked=false;
 const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test/s/'+token+(scenario==='nested'?'?node=a':''),runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  (w as any).__collection=collection;(w as any).__root=scenario==='nested'?'a':undefined;
  w.HTMLCanvasElement.prototype.getContext=(()=>null)as any;w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}})as any;
  Object.defineProperty(w.navigator,'clipboard',{value:{writeText:async(text:string)=>{copies.push(text);}}});Object.defineProperty(w.navigator,'share',{value:async(data:{url:string})=>{links.push(data.url);}});
  w.fetch=(async(input:string,init?:RequestInit)=>{calls.push({url:input,cache:init?.cache});assert.equal(new URL(input,w.location.href).searchParams.get('node'),node);return{ok:!revoked,json:async()=>revoked?{error:'分享已关闭'}:{text:formatBookmarkExport(expected),count:expected.items.length}};})as any;
 }});
 const w=dom.window;async function wait(check:()=>boolean){for(let n=0;n<250;n++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw Error('shared reference did not settle: '+errors.join());}
 try{
  w.eval((await code).outputFiles[0].text);await wait(()=>!!w.document.querySelector('iframe')?.srcdoc);
  const input=w.document.querySelector<HTMLInputElement>('input[type=search]')!;
  Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,'value')!.set!.call(input,'标题 '+node);input.dispatchEvent(new w.Event('input',{bubbles:true}));
  await wait(()=>w.document.querySelectorAll('.shared-material').length===1);
  const frame=w.document.querySelector('iframe')!;const message=(type:string,id=node,source:Window=frame.contentWindow!)=>w.dispatchEvent(new w.MessageEvent('message',{source,data:{type,id}}));
  message('cheesecool:export',node,w as any);message('cheesecool:export','not-in-page');assert.equal(calls.length,0);
  message('cheesecool:share-neighborhood');await wait(()=>links.length===1);assert.equal(new URL(links[0]).searchParams.get('node'),node);assert.equal(new URL(links[0]).pathname,'/s/'+token);
  message('cheesecool:export');await wait(()=>copies.length===1);assert.equal(calls[0].url,'/api/collection-shares/'+token+'/reference?node='+node);assert.equal(calls[0].cache,'no-store');assert.equal(copies[0],formatBookmarkExport(expected));
  if(scenario==='nested'){assert.match(copies[0],/完整正文 c/);assert(!copies[0].includes('完整正文 d'),'do not recurse through second hops');}
  if(scenario==='large')assert.match(copies[0],/完整正文 far/);
  revoked=true;message('cheesecool:export');await wait(()=>w.document.querySelector('.reference-copy-feedback')?.textContent?.includes('分享已关闭')===true);assert.equal(copies.length,1,'never fall back to a stale or filtered local copy');assert.match(w.document.querySelector('.reference-copy-feedback')!.textContent!,/分享已关闭/);assert.equal(w.document.querySelector('.copy-fallback'),null);
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
