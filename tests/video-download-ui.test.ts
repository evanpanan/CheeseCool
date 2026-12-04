import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {JSDOM,VirtualConsole} from 'jsdom';

const bundle=build({stdin:{contents:`import React from 'react';import{createRoot}from'react-dom/client';import{VideoDownloadPanel}from'./app/video-download';createRoot(document.getElementById('root')).render(<VideoDownloadPanel item={{id:'test',title:'视频',url:'https://www.youtube.com/watch?v=jNQXAC9IVRw'}} onClose={()=>{}}/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',loader:{'.css':'empty'},define:{'process.env.NODE_ENV':'"production"'}});
async function fixture(mobile:boolean,shareable=true,audio?:{size?:number;requiresConversion:boolean}){
 const shared:File[][]=[],errors:string[]=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
 const dom=new JSDOM('<div id="root"></div>',{url:'https://cheese.test',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.matchMedia=()=>({matches:mobile,addEventListener(){},removeEventListener(){}}) as any;
  w.HTMLMediaElement.prototype.load=()=>{};
  w.URL.createObjectURL=()=> 'blob:https://cheese.test/video';w.URL.revokeObjectURL=()=>{};
  Object.defineProperty(w.navigator,'canShare',{value:()=>shareable});Object.defineProperty(w.navigator,'share',{value:async({files}:{files:File[]})=>{shared.push(files);}});
  w.fetch=(async(_input,init)=>JSON.parse(String(init?.body)).operation==='prepare'?Response.json({title:'视频',formats:[{id:'1080',label:'1080p · MP4',ext:'mp4',audioOnly:false,size:35000000},{id:'720',label:'720p · MP4',ext:'mp4',audioOnly:false,size:12000000},...(audio?[{id:'cheesecool-mp3',label:'MP3 音频',ext:'mp3',audioOnly:true,size:audio.size,sizeEstimated:true,requiresConversion:audio.requiresConversion}]:[])]}):new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'application/octet-stream','content-length':'3'}})) as typeof fetch;
 }});
 dom.window.eval((await bundle).outputFiles[0].text);
 async function wait(check:()=>boolean){for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}throw new Error('UI did not reach expected state');}
 const doc=dom.window.document;await wait(()=>!!doc.querySelector('.video-format-trigger'));
 function click(selector:string){const element=doc.querySelector<HTMLElement>(selector);assert.ok(element,selector);element.click();}
 return {dom,doc,shared,errors,click,wait};
}
test('resolution menu shows individual sizes; mobile save invokes file sharing instead of a file download',async()=>{
 const h=await fixture(true);try{
  assert.match(h.doc.querySelector('.video-format-trigger')!.textContent!,/33.4 MB/);h.click('.video-format-trigger');await h.wait(()=>!!h.doc.querySelector('[role=listbox]'));
  assert.match(h.doc.querySelectorAll('[role=option]')[1].textContent!,/11.4 MB/);h.click('[data-format-index="1"]');
  h.click('.video-download-primary');await h.wait(()=>!!h.doc.querySelector('.video-download-save'));
  const button=h.doc.querySelector<HTMLButtonElement>('.video-download-save .video-download-primary')!;assert.equal(button.tagName,'BUTTON');assert.match(button.textContent!,/保存到相册/);assert.equal(h.doc.querySelector('a[download]'),null);assert.equal(h.doc.querySelector('.video-download-share'),null);
  button.click();await h.wait(()=>h.shared.length===1);assert.equal(h.shared[0][0].type,'video/mp4');assert.equal(h.shared[0][0].size,3);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('desktop retains direct file saving; unsupported mobile sharing offers a player without claiming an album save',async()=>{
 for(const mobile of [false,true]){const h=await fixture(mobile,false);try{
  h.click('.video-download-primary');await h.wait(()=>!!h.doc.querySelector('.video-download-save'));
  const action=h.doc.querySelector<HTMLAnchorElement>('.video-download-save .video-download-primary')!;
  assert.equal(action.tagName,'A');assert.equal(action.hasAttribute('download'),!mobile);assert.match(action.textContent!,mobile?/打开视频/:/保存到本地/);assert.equal(h.doc.querySelector('.video-download-share'),null);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}}
});


test('audio shows its estimate before downloading and replaces it with the actual completed file size',async()=>{
 const h=await fixture(true,true,{size:2880000,requiresConversion:true});try{
  assert.match(h.doc.querySelector('.video-download-kinds button:last-child')!.textContent!,/约 2.7 MB/);
  h.click('.video-download-kinds button:last-child');await h.wait(()=>!!h.doc.querySelector('.video-format-single'));assert.match(h.doc.querySelector('.video-format-copy')!.textContent!,/约 2.7 MB/);
  h.click('.video-download-primary');await h.wait(()=>!!h.doc.querySelector('.video-download-save'));assert.doesNotMatch(h.doc.querySelector('.video-format-copy')!.textContent!,/约/);assert.match(h.doc.querySelector('.video-download-save button')!.textContent!,/保存音频/);assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
test('missing extractor duration reads owned media metadata and then shows the MP3 estimate',async()=>{
 const h=await fixture(true,true,{requiresConversion:true});try{
  await h.wait(()=>!!h.doc.querySelector('video'));const video=h.doc.querySelector('video')!;assert.match(video.src,/operation=metadata&id=test/);Object.defineProperty(video,'duration',{value:120});video.dispatchEvent(new h.dom.window.Event('loadedmetadata'));
  await h.wait(()=>!!h.doc.querySelector('.video-download-kinds small'));assert.match(h.doc.querySelector('.video-download-kinds small')!.textContent!,/约 2.7 MB/);assert.equal(h.doc.querySelector('video'),null,'duration probe stops as soon as metadata is known');assert.deepEqual(h.errors,[]);
 }finally{h.dom.window.close();}
});
