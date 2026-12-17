// Fixture-only browser verification; no real account, provider request or database mutation.
import {build} from 'esbuild';
import {checkHeader} from './check-header.mts';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {productDesignCss} from '../lib/design-system';
async function readyGraph(page: import('puppeteer-core').Page) {
 await page.waitForFunction(()=>document.querySelector<HTMLIFrameElement>('iframe')?.style.visibility==='visible');
 return (await page.$('iframe'))!.contentFrame();
}
const layoutOnly=process.argv.includes('--layout-only');
const root=process.cwd(),token='a'.repeat(43),hash='a'.repeat(64);
const record=(n:number,title:string)=>({id:'00000000-0000-0000-0000-'+String(n).padStart(12,'0'),title,title_edited_at:'2026-12-01T00:00:00Z',original_url:'https://example.org/'+n,final_url:null,platform:'web',source_hash:hash,summary:'保存原始资料，保留自己的理解，让知识能够继续连接。'.repeat(12),ai_summary:null,tags:['设计'],status:'indexed',attributes:{}});
const first=record(1,'我的第一份资料'),own=[record(2,'我自己修改过的标题'),record(3,'新加入的设计资料')],base=[record(4,'原有的其他资料')];
const collection={title:'界面设计与知识整理',createdAt:'2026-12-11T16:30:00Z',exactLinks:true,rootId:'item-a',items:own.map((n,i)=>({id:i?'item-b':'item-a',title:i?'分享中的第二份资料':'分享中的原始标题',detailTitle:i?'分享中的第二份资料':'分享中的原始标题',titleEdited:true,url:n.original_url,tags:['设计'],summary:n.summary,summaryKind:'source',original:'原文资料保留，用户可以在自己的副本里继续整理。',scope:'已采集的正文',recordType:'web'})),relations:[{source:'item-a',target:'item-b',kind:'manual',score:1}],warnings:[]};
const out=await build({stdin:{contents:`import React,{useState}from'react';import{createRoot}from'react-dom/client';import{CaptureShell}from'./app/capture-shell';import{NetworkExplorer}from'./app/network/network-explorer';import{SharedCollection}from'./app/s/[token]/shared-collection';window.__first=${JSON.stringify(first)};window.__collection=${JSON.stringify(collection)};function App(){const[rows,setRows]=useState(new URLSearchParams(location.search).has('empty')?[]:${JSON.stringify(base)});window.__refresh=()=>{if(window.__savedRows)setRows(window.__savedRows)};if(location.pathname.startsWith('/s/'))return <SharedCollection token='${token}' collection={window.__collection} root='item-a' signedIn/>;return <CaptureShell userId='fixture' account={{email:'fixture@example.test',displayName:'体验测试'}}><NetworkExplorer bookmarks={rows} edges={[]}/></CaptureShell>}createRoot(document.getElementById('root')).render(<App/>);`,resolveDir:root,loader:'tsx'},bundle:true,write:false,outfile:'/tmp/recipient-fixture.js',platform:'browser',jsx:'automatic',minify:true,tsconfig:root+'/tsconfig.json',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'browser-services',setup(b){b.onResolve({filter:/^next\/(link|navigation)$|^\.\/actions$/},a=>({path:a.path,namespace:'stub'}));b.onLoad({filter:/.*/,namespace:'stub'},a=>({resolveDir:root,contents:a.path==='next/navigation'?`const router={refresh(){window.__refresh?.()},push(url){location.assign(url)}};export function useRouter(){return router}`:a.path==='./actions'?`export async function submitWorkspace(_,form){window.__submitted=(window.__submitted||0)+1;window.__savedRows=[window.__first];return{kind:'save',ok:true,id:window.__first.id}}`:`import React from'react';export default function Link(p){return React.createElement('a',p,p.children)}`}));}}]});
const js=out.outputFiles.find(f=>f.path.endsWith('.js'))!.text,css=['globals.css','appearance.css','interaction.css','intelligence.css','header-controls.css','account-menu.css','product-system.css','workspace-interactions.css','mobile-app.css'].map(name=>readFileSync(root+'/app/'+name,'utf8').replace('@import "tailwindcss";','')).join('\n')+productDesignCss+(out.outputFiles.find(f=>f.path.endsWith('.css'))?.text||'');
let imports=0,landings=0,resumeNext=1;
const server=createServer(async(req,res)=>{const url=new URL(req.url!,'http://localhost');const json=(data:unknown)=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
 if(url.pathname==='/api/collection-imports'){landings++;json({title:collection.title,bookmarks:own,edges:[{source_id:own[0].id,target_id:own[1].id,kind:'manual',score:1}],total:2});return;}
 if(url.pathname.endsWith('/import')){if(req.method==='GET'){json({next:resumeNext,completed:resumeNext,total:2,done:resumeNext===2,readyToFinish:false});return;}let raw='';for await(const c of req)raw+=c;const payload=JSON.parse(raw);assert.equal(payload.root,'item-a');assert.equal(payload.start,1);resumeNext=2;imports++;json({next:2,total:2,done:true,added:1,duplicates:1});return;}
 if(url.pathname.includes('/annotations')){json({id:url.pathname.split('/')[3],notes:'',supplements:[],next:0,hasMore:false});return;}
 if(url.pathname.startsWith('/api/')){res.statusCode=204;res.end();return;}
 if(url.pathname==='/cheesecool-logo.svg'){res.setHeader('Content-Type','image/svg+xml');res.end(readFileSync(root+'/public/cheesecool-logo.svg'));return;}
 res.setHeader('Content-Type','text/html; charset=utf-8');if(url.pathname.startsWith('/document/')){res.end('<a id="back" href="/">返回星群</a>');return;}
 res.end('<!doctype html><html data-theme="light"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>*{box-sizing:border-box}body{margin:0}a{color:inherit;text-decoration:none}button,input,textarea{font:inherit;color:inherit;border:0;background:transparent}button{cursor:pointer}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}'+css+'</style><div id="root"></div><script>'+js.replace(/<\/script/gi,'<\\/script')+'</script></html>');
});
await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const origin='http://127.0.0.1:'+(server.address()as{port:number}).port;
const browser=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{
 const errors:string[]=[],page=await browser.newPage();page.on('pageerror',e=>errors.push(e.message));await page.setViewport({width:320,height:568});await page.goto(origin+'/?empty=1');await page.waitForSelector('.first-capture-start');
 const geometry=await page.$eval('.first-capture-start',el=>{const a=el.getBoundingClientRect(),b=document.querySelector('input[name=url]')!.getBoundingClientRect();return{buttonBottom:a.bottom,inputTop:b.top,overflow:document.documentElement.scrollWidth>innerWidth}});assert(!geometry.overflow);assert(geometry.buttonBottom<geometry.inputTop,'onboarding action must stay above the mobile composer');await page.screenshot({path:'/tmp/first-capture-320.png',fullPage:true});
 assert.equal(await page.$eval('.workspace-create',el=>el.getAttribute('aria-label')),'新建芝士与专题');assert.equal(await page.$eval('.workspace-create',el=>el.textContent?.trim()),'');assert.equal(await page.$eval('.composer-action-label',el=>el.textContent),'搜索');await page.click('.first-capture-start');await page.waitForFunction('document.activeElement===document.querySelector("input[name=url]")');assert.equal(await page.evaluate(()=>(window as any).__submitted||0),0);await page.type('input[name=url]','https://example.org/1');assert.equal(await page.$eval('.composer-action-label',el=>el.textContent),'收藏');await page.keyboard.press('Enter');await page.waitForSelector('.first-capture-notice');await page.waitForSelector('iframe');await page.$eval('.capture-notice',el=>[...el.querySelectorAll('button')].find(n=>n.textContent==='打开看看')!.click());let frame=await(await page.$('iframe'))!.contentFrame();assert(frame);await frame.waitForFunction('selected?.id==='+JSON.stringify(first.id));assert.equal(await frame.$eval('.panel',el=>(el as HTMLElement).dataset.detent),'peek');assert.equal(await page.$('.first-capture-notice'),null);assert.deepEqual(errors,[]);console.log('PASS first capture → saved notice → half-screen reading at 320px');
 await page.setViewport({width:361,height:700});
 await checkHeader(page);
 await page.close();
 for(const width of [320,390,1280]){
  resumeNext=1;const p=await browser.newPage();p.on('pageerror',e=>errors.push(e.message));await p.setViewport({width,height:width===320?568:844});await p.goto(origin+'/?empty=1');await p.waitForSelector('.first-capture-start');assert(await p.$eval('.workspace-topbar',el=>{const boxes=[...el.querySelectorAll('.workspace-brand,.workspace-header-actions>a,.workspace-header-actions>button,.workspace-header-actions>.account-menu')].map(n=>n.getBoundingClientRect());return boxes.every(r=>r.left>=(innerWidth<=650?12:0)&&r.right<=innerWidth-(innerWidth<=650?12:0))&&boxes.every((r,i)=>boxes.every((o,j)=>i===j||r.right<=o.left+1||o.right<=r.left+1));}),'header entries must not overlap at '+width);for(const theme of ['light','dark']){
   await p.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await checkHeader(p);
   const create=await p.$eval('.workspace-create',el=>{const r=el.getBoundingClientRect();return{width:r.width,height:r.height,text:el.textContent?.trim(),href:el.getAttribute('href'),label:el.getAttribute('aria-label')};});
   assert.deepEqual(create,{width:44,height:44,text:'',href:'/write',label:'新建芝士与专题'});
   await p.click('.account-trigger');
   await p.waitForSelector('.account-panel[open]');
   assert.deepEqual(await p.$eval('[data-account-heading]',el=>({focused:document.activeElement===el,outline:getComputedStyle(el).outlineStyle})),{focused:true,outline:'none'},'pointer open: no ring on dialog title');
   await p.keyboard.press('Escape');await p.waitForSelector('.account-panel[open]',{hidden:true});
   await p.focus('.account-trigger');await p.keyboard.press('Enter');await p.waitForSelector('.account-panel[open]');
   assert.equal(await p.$eval('[data-account-heading]',el=>getComputedStyle(el).outlineStyle),'none','keyboard open: no ring on static title');
   await p.keyboard.press('Tab');
   assert(await p.$eval('.account-panel-header button',el=>document.activeElement===el&&el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'),'Tab keeps an indicator on the close control');
   await p.keyboard.press('Escape');await p.waitForSelector('.account-panel[open]',{hidden:true});
   await p.waitForFunction(()=>document.activeElement===document.querySelector('.account-trigger'));
  }
  const search='input[name=url]';
  if(width>650){
   const compact=()=>p.waitForFunction(()=>document.querySelector('.capture-field')!.getBoundingClientRect().width<=260 && !document.querySelector('.add-button')!.getClientRects().length);
   const wide=()=>p.waitForFunction(()=>document.querySelector('.capture-field')!.getBoundingClientRect().width>500 && document.querySelector('.add-button')!.getClientRects().length>0);
   await compact();
   await p.hover(search);await wide();
   await p.mouse.move(1,1);await compact();
   await p.click(search);await wide();
   await p.mouse.move(1,1);
   assert(await p.$eval('.unified-input',form=>form.dataset.expanded==='true'));
   await p.click('.composer-fold');await compact();
  }else{
   assert(await p.$eval('.capture-field',field=>field.getBoundingClientRect().width===innerWidth-24 && field.querySelector('.add-button')!.getClientRects().length>0));
  }
  await p.click('.appearance-switch');
  assert(await p.$eval('.capture-field',el=>document.documentElement.dataset.theme==='light' &&
   !el.getAnimations().some(animation=>animation instanceof CSSTransition && animation.transitionProperty==='background-color')),
   'the input surface must switch with its text');
  await checkHeader(p);
  await p.screenshot({path:'/tmp/ui-home-'+width+'.png',fullPage:true});if(width===390){await p.evaluate(()=>document.documentElement.dataset.theme='dark');await p.screenshot({path:'/tmp/ui-home-dark.png',fullPage:true});}await p.goto(origin+'/s/'+token+'?node=item-a');await p.waitForSelector('.shared-collection-actions');
  await checkHeader(p);
  await p.click('.appearance-switch');
  await checkHeader(p);
  await p.click('.appearance-switch');
  await p.waitForFunction(()=>document.querySelector('.shared-collection-actions button[data-emphasis=primary]')?.textContent?.includes('继续加入'));assert(await p.$eval('main',()=>document.documentElement.scrollWidth<=innerWidth));const initialFrame=await p.$eval('iframe',el=>el.getBoundingClientRect().height);assert(initialFrame>=(width<=650?(width===320?568:844)*.5:150),'shared graph must retain half of the mobile viewport at '+width);await p.screenshot({path:'/tmp/shared-recipient-'+width+'.png',fullPage:true});if(layoutOnly){assert.deepEqual(errors,[]);console.log('PASS',width,'header spacing, icon-only entry, account focus, recipient browsing space');await p.close();continue;}
  if(width>650){
   for(const view of ['list','graph']){
    await p.hover('.shared-view [data-view='+view+']');
    await p.waitForSelector('.shared-collection[data-view='+view+']',{timeout:3000});
   }
  }
  await p.click('.shared-collection-actions button[data-emphasis=primary]');await p.waitForSelector('.shared-collection-actions a[data-emphasis=primary]');const importsBeforeReload=imports;await p.reload();await p.waitForSelector('.shared-collection-actions a[data-emphasis=primary]');assert.equal(imports,importsBeforeReload,'reading a completed receipt cannot import again');await p.click('.shared-collection-actions a[data-emphasis=primary]');await p.waitForFunction('location.search.includes("collection=")');frame=await readyGraph(p);assert(frame);await frame.waitForFunction('typeof resultKind!=="undefined"&&resultKind==="import"&&searchIds?.size===2');await p.waitForFunction('getComputedStyle(document.querySelector("iframe")).visibility==="visible"');assert.equal(await frame.$eval('.detail-header h2',el=>el.textContent),collection.title);assert.equal(await frame.evaluate('byId.get('+JSON.stringify(own[0].id)+').label'),own[0].title);if(width<=650)assert(await frame.$eval('.search-result-list',el=>el.clientHeight>=44),'half-screen results must retain a usable reading area');await frame.locator('[data-search-node]').click();await frame.waitForSelector('[data-read-source]');await frame.locator('[data-read-source]').click();await p.waitForSelector('#back');await Promise.all([p.waitForNavigation(),p.click('#back')]);frame=await readyGraph(p);assert(frame);await frame.waitForFunction('typeof resultKind!=="undefined"&&resultKind==="import"&&selected?.id==='+JSON.stringify(own[0].id));await p.reload();frame=await readyGraph(p);assert(frame);await frame.waitForFunction('typeof resultKind!=="undefined"&&resultKind==="import"&&selected?.id==='+JSON.stringify(own[0].id));await p.screenshot({path:'/tmp/imported-constellation-'+width+'.png',fullPage:true});await frame.click('[data-search-back]');await frame.waitForSelector('[data-search-clear]');await frame.click('[data-search-clear]');await frame.waitForFunction('resultKind==="search"&&query===""');assert.equal(new URL(p.url()).searchParams.has('collection'),false);assert.deepEqual(errors,[]);console.log('PASS',width,'restore server progress → resume → reload completed receipt → own constellation → reader → return → all records');await p.close();
 }
 if(!layoutOnly){assert.equal(imports,3);assert(landings>=9);}
}finally{await browser.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}
