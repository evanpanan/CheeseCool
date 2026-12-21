import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {language,languageBootstrap,languageKey} from '../lib/language';
import {orbitLanguage} from '../lib/orbit-language';
import {translate} from '../lib/messages';

test('language preference loads before paint, handles blocked storage and ignores unsupported values',()=>{
 const dom=new JSDOM('<html lang="zh-CN">',{url:'https://example.org',runScripts:'outside-only'});
 const w=dom.window;
 w.localStorage.setItem(languageKey,'ja');w.eval(languageBootstrap);
 assert.equal(w.document.documentElement.lang,'ja');
 assert.equal(language('unknown'),'zh-CN');
 Object.defineProperty(w,'localStorage',{get(){throw Error('blocked')}});
 assert.doesNotThrow(()=>w.eval(languageBootstrap));
 assert.equal(translate('constructor','ja'),'constructor');
 dom.window.close();
});

test('language menu updates React text without unmounting fields and syncs tabs',async()=>{
 const bundle=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';
 import {LanguageSwitch,LanguageSync,useText} from './app/language';
 function App(){const tr=useText();return <><LanguageSync/><LanguageSwitch/><p>{tr('登录')}</p><input/></>}
 createRoot(document.querySelector('main')).render(<App/>);`,loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,format:'iife',define:{'process.env.NODE_ENV':'"production"'}});
 const dom=new JSDOM('<html lang="zh-CN"><main></main>',{url:'https://example.org',runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 const wait=async(check:()=>unknown)=>{for(let i=0;i<150;i++){if(check())return;await new Promise(r=>setTimeout(r,10));}assert.fail(d.body.textContent||'timeout');};
 try{
  w.eval(bundle.outputFiles[0].text);
  await wait(()=>d.querySelector('input'));
  d.querySelector('input')!.value='我的草稿';
  d.querySelector('button')!.click();
  await wait(()=>d.querySelector('button[lang=en]'));
  d.querySelector<HTMLButtonElement>('button[lang=en]')!.click();
  await wait(()=>d.querySelector('p')!.textContent==='Sign in');
  assert.equal(w.localStorage.getItem(languageKey),'en');
  w.dispatchEvent(new w.StorageEvent('storage',{key:languageKey,newValue:'ja'}));
  await wait(()=>d.querySelector('p')!.textContent==='ログイン');
  assert.equal(d.querySelector('input')!.value,'我的草稿');
 }finally{w.close();}
});

test('graph controls change in place including new details without modifying user text',async()=>{
 const dom=new JSDOM('<html lang="zh-CN"><button data-presentation="list">列表</button><button data-library-node="1">列表</button><p>打开原文</p>',{runScripts:'outside-only'});
 const w=dom.window,d=w.document;
 const change=(locale:string)=>w.dispatchEvent(new w.MessageEvent('message',{source:w as unknown as Window,data:{type:'cheesecool:language',locale}}));
 try{
  w.eval(orbitLanguage);
  change('en');
  assert.equal(d.querySelector('button')!.textContent,'List');
  assert.equal(d.querySelector('[data-library-node]')!.textContent,'列表');
  d.body.insertAdjacentHTML('beforeend','<a class="detail-action"><span>打开原文</span></a>');
  await new Promise(r=>setTimeout(r,10));
  assert.equal(d.querySelector('span')!.textContent,'Open source');
  change('ja');assert.equal(d.querySelector('span')!.textContent,'元ページ');
  change('zh-CN');assert.equal(d.querySelector('span')!.textContent,'打开原文');
  assert.equal(d.querySelector('p')!.textContent,'打开原文');
 }finally{w.close();}
});
