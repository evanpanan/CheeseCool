// Synthetic fixtures only: exercise the production canvas/list runtime without an account or DB writes.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import {buildNetwork,type NetworkBookmark} from '../lib/knowledge-network';
import {orbitDocument} from '../lib/orbit-document';

const rows=(size:number):NetworkBookmark[]=>Array.from({length:size},(_,i)=>({id:String(i),title:'资料 '+i,original_url:'https://example.invalid/'+i,final_url:null,platform:'web',summary:'用于验证大库的来源简介',ai_summary:null,status:'indexed',tags:['共同主题','分类'+i%10]}));
const timings=[];
for(const size of [200,2000,4000]){const start=performance.now(),graph=buildNetwork(rows(size),[]);assert.equal(graph.nodes.length,size);assert(graph.nodes.every(n=>n.connections.length<=2));timings.push({records:size,build_ms:Math.round(performance.now()-start),links:graph.links.length});}
const graph=buildNetwork(rows(2000),[]),doc=orbitDocument.replace('__PAYLOAD__','window.__cheesecool='+JSON.stringify(graph)+';');
const server=createServer((req,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end(req.url==='/canvas'?doc:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{border:0;width:100vw;height:100dvh}</style><iframe src="/canvas"></iframe><script>window.messages=[];addEventListener("message",e=>{messages.push(e.data);if(e.data.type==="cheesecool:ready")e.source.postMessage({type:"cheesecool:state",mode:"light",query:"",focus:"",paused:true},"*")});</script>');});
await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+(server.address()as any).port;
const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{for(const width of [320,390,1280]){
 const page=await browser.newPage();await page.setViewport({width,height:844});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);const frame=await(await page.waitForSelector('iframe'))!.contentFrame();assert(frame);await frame.waitForFunction('typeof navigationSnapshot==="function"');
 await frame.evaluate('setLibraryMode("list")');assert.equal(await frame.$$eval('[data-library-node]',nodes=>nodes.length),30);await frame.click('[data-library-page="1"]');
 const stable=await frame.evaluate(`(()=>{const list=document.getElementById('material-list'),row=list.querySelector('[data-library-node]'),scope=libraryNodes();row.focus();list.scrollTop=120;const started=performance.now();for(let i=0;i<20;i++)renderPanel();return{ms:Math.round(performance.now()-started),same:row===list.querySelector('[data-library-node]'),focus:document.activeElement===row,scope:scope===libraryNodes(),scroll:list.scrollTop,page:libraryPage};})()`);
 assert(stable.same&&stable.focus&&stable.scope&&stable.scroll===120&&stable.page===1,JSON.stringify(stable));
 await frame.click('[data-library-share]');await page.waitForFunction('messages.some(m=>m.type==="cheesecool:share-library")');assert.equal(await page.evaluate('messages.find(m=>m.type==="cheesecool:share-library").ids.length'),2000);
 const updated=await frame.evaluate(`(()=>{const list=document.getElementById('material-list'),row=list.querySelector('[data-library-node]'),id=row.dataset.libraryNode,graph=structuredClone(payload);graph.nodes.find(n=>n.id===id).detail_title='手动标题仍然正确';dispatchEvent(new MessageEvent('message',{source:parent,data:{type:'cheesecool:graph',graph}}));return{title:list.querySelector('strong').textContent,page:libraryPage,rows:list.querySelectorAll('[data-library-node]').length,overflow:document.documentElement.scrollWidth>innerWidth};})()`);
 assert.equal(updated.title,'手动标题仍然正确');assert.equal(updated.page,1);assert.equal(updated.rows,30);assert.equal(updated.overflow,false);assert.deepEqual(errors,[]);console.log('PASS '+width+'px · 2,000 records · stable list/focus/scroll · full-scope sharing · refreshed title; 20 unchanged renders '+stable.ms+'ms');await page.close();
 }
 console.log(JSON.stringify({scope:'synthetic-local-not-production-load',graph_build:timings},null,2));
}finally{await browser.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}
