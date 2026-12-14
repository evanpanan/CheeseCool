// Shared production controls, without a real account or database writes.
import {build} from 'esbuild';import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';import {createServer} from 'node:http';import {readFileSync} from 'node:fs';import assert from 'node:assert/strict';import {productDesignCss,productThemes} from '../lib/design-system';
const root=process.cwd();
const bundle=await build({stdin:{contents:`import React from'react';import{createRoot}from'react-dom/client';import{ProductSelect}from'./app/product-select';import{ProductDate}from'./app/product-date';import{ProductValidation}from'./app/product-validation';import{ProductFileInput}from'./app/product-file-input';function App(){const[tag,setTag]=React.useState('tag:0'),[provider,setProvider]=React.useState(''),[date,setDate]=React.useState('2024-02-29');return <><main className='knowledge-manager'><section className='km-ask'><h1>资料与服务设置</h1><form onSubmit={e=>{e.preventDefault();window.__saved={...Object.fromEntries(new FormData(e.currentTarget)),date};}}><label>按标签浏览<ProductSelect name='tag' aria-label='标签' value={tag} onChange={e=>setTag(e.target.value)}>{Array.from({length:1000},(_,i)=><option key={i} value={'tag:'+i}>{i===999?'界面设计与交互体验 · 中文长标签 🧀':'标签 '+i}</option>)}</ProductSelect></label><label>服务商<ProductSelect name='provider' aria-label='服务商' value={provider} onChange={e=>setProvider(e.target.value)} required><option value=''>请选择服务商</option><option value='a'>服务商 A</option><option value='b'>服务商 B</option></ProductSelect></label><div><p>记录日期</p><ProductDate value={date} onChange={setDate} required/></div><label><input name='notes' type='checkbox'/>包含我的笔记</label><label>导入原件<ProductFileInput/></label><progress max='100' value='42' aria-label='导入进度'/><details><summary>关于这些设置</summary><p>原始资料和个人笔记保持独立。</p></details><button type='submit'>保存设置</button></form></section></main><ProductValidation/></>}createRoot(document.getElementById('root')).render(<App/>);`,resolveDir:root,loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',minify:true,define:{'process.env.NODE_ENV':'"production"'}});
const css=['globals.css','appearance.css','product-system.css','manage/manage.css'].map(n=>readFileSync(root+'/app/'+n,'utf8').replace('@import "tailwindcss";','')).join('\n')+productDesignCss;
const server=createServer((_,res)=>{res.setHeader('Content-Type','text/html;charset=utf-8');res.end('<html data-theme="light"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}button,input,textarea{border:0;background:transparent;font:inherit;color:inherit}form{display:grid;gap:18px}h1{font-size:22px}'+css+'</style><div id="root"></div><script>'+bundle.outputFiles[0].text+'</script>');});
await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+(server.address()as any).port,browser=await puppeteer.launch({executablePath:await chromium.executablePath(),headless:true,args:['--no-sandbox']});
try{for(const width of [320,390,1280]){
 const page=await browser.newPage(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',async d=>{errors.push('native dialog: '+d.type());await d.dismiss();});await page.setViewport({width,height:width===320?568:844});await page.goto(origin);await page.waitForSelector('[aria-label="标签"].cc-select-trigger');
 assert(await page.$$eval('select',rows=>rows.every(el=>el.hidden&&getComputedStyle(el).display==='none')));assert.equal(await page.$('input[type=date]'),null);assert.equal(await page.$eval('input[type=checkbox]',el=>getComputedStyle(el).appearance),'none');
 if(width===390){
  const checkbox='input[type=checkbox]';
  await page.click(checkbox);
  for(const mode of ['dark','light'] as const){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,mode);
   assert(await page.$eval(checkbox,(el,theme)=>{
    const probe=document.createElement('span');
    probe.style.color=theme.accent;
    const fill=probe.style.color;
    probe.style.color=theme.onAccent;
    const mark=getComputedStyle(el,'::before');
    return getComputedStyle(el).backgroundColor===fill&&mark.borderBottomColor===probe.style.color&&mark.borderBottomWidth!=='0px';
   },productThemes[mode]),mode+' checkbox should use the contrasting mark');
  }
  await page.click(checkbox);
 }
 await page.click('[aria-label="标签"].cc-select-trigger');await page.waitForSelector('.cc-select-search');assert.equal(await page.$eval('.cc-select-search',el=>el===document.activeElement),false,'pointer opening must not summon the mobile keyboard');await page.type('.cc-select-search','中文长标签');await page.waitForFunction(()=>document.querySelectorAll('[role=option]').length===1);
 const menu=await page.$eval('.cc-select-menu',el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,top:r.top,bottom:r.bottom}});assert(menu.left>=0&&menu.right<=width&&menu.top>=0&&menu.bottom<=(width===320?568:844));await page.screenshot({path:'/tmp/product-controls-'+width+'-light.png',fullPage:true});
 await page.click('.cc-select-option[data-value="tag:999"]');await page.waitForFunction(()=>document.querySelector('[aria-label="标签"].cc-select-trigger')?.textContent?.includes('中文长标签'));
 await page.click('button[type=submit]');await page.waitForSelector('.cc-validation-message');assert.equal(await page.$eval('.cc-validation-message',el=>el.textContent),'请选择一项');assert.equal(await page.evaluate('window.__saved'),undefined);
 await page.click('[aria-label="服务商"].cc-select-trigger');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.waitForSelector('.cc-select-menu',{hidden:true});await page.click('button[type=submit]');await page.waitForFunction('window.__saved?.provider==="a"');assert.equal(await page.evaluate('window.__saved.tag'),'tag:999');assert.equal(await page.evaluate('window.__saved.date'),'2024-02-29');
 if(width===390){await page.evaluate(()=>document.documentElement.dataset.theme='dark');await page.click('[aria-label="标签"].cc-select-trigger');await page.waitForFunction(surface=>{
   const probe=document.createElement('span');
   probe.style.color=surface;
   const menu=document.querySelector('.cc-select-menu');
   return menu&&getComputedStyle(menu).backgroundColor===probe.style.color;
  },{},productThemes.dark.surface);await page.screenshot({path:'/tmp/product-controls-dark.png',fullPage:true});await page.keyboard.press('Escape');assert.equal(await page.$('.cc-select-menu'),null);}
 assert.equal(await page.evaluate('document.documentElement.scrollWidth>innerWidth'),false);assert.deepEqual(errors,[]);console.log('PASS',width,'custom menu/search/keyboard/validation/date/checkbox/upload; exact form values');await page.close();
}}finally{await browser.close();server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
