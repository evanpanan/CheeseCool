import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {translationPages,translationLimit} from '../lib/translation';
import {JSDOM} from 'jsdom';

test('translation pages preserve sentences and Unicode without splitting emoji',()=>{
 for(const text of ['a'.repeat(1799)+'🚀'.repeat(3000),'段落。\n'.repeat(1555),'test. '.repeat(1200)]){
  const pages=translationPages(text);
  assert.equal(pages.join(''),text);
  assert.ok(pages.every(p=>p.length<=translationLimit&&!/[\uD800-\uDBFF]$/.test(p)));
 }
 assert.deepEqual(translationPages('   '),[]);
});
test('translation route checks scope, version, language and quota before sending only the passage',async()=>{
 const out=await build({entryPoints:['app/api/translate/route.ts'],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'fixture',setup(b){
  b.onResolve({filter:/^(?:@\/lib\/|\.\/)(supabase|site-ai|ai)$/},a=>({path:a.path,namespace:'mock'}));
  b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`export const database=async()=>db,siteAiConfig=async()=>({chat:{provider:'openai'}}),requestAi=async(p,k,path,body)=>{calls.push(body);return {choices:[{message:{content:JSON.stringify({translation:'译文'})}}]}};`}));
 }}]});
 const id='00000000-0000-4000-8000-000000000001',calls:any[]=[];
 let visible=true,allowed=true;
 const db={auth:{getUser:async()=>({data:{user:{id:'me'}}})},rpc:async()=>({data:allowed}),from:(table:string)=>{
  const q:any={select:()=>q,is:()=>q,eq:(key:string,v:string)=>{if(key==='user_id')assert.equal(v,'me');return q;},maybeSingle:async()=>({data:visible?(table==='bookmarks'?{title:'hello',summary:'hello more',content:'hello world',source_hash:'a'.repeat(64)}:{extracted_content:'old version'}):null})};return q;
 }};
 const api=new Function('db','calls','module',out.outputFiles[0].text+';return module.exports;')(db,calls,{exports:{}});
 const post=(extra:object)=>api.POST(new Request('https://site.test/api/translate',{method:'POST',headers:{origin:'https://site.test'},body:JSON.stringify({id,field:'summary',target:'ja',text:'hello',...extra})}));
 assert.equal((await post({target:'invalid'})).status,400);
 assert.equal((await post({text:'unrelated'})).status,409);
 visible=false;assert.equal((await post({})).status,404);visible=true;
 allowed=false;assert.equal((await post({})).status,429);allowed=true;
 assert.equal(calls.length,0);
 const res=await post({});assert.equal((await res.json()).translation,'译文');
 assert.deepEqual(JSON.parse(calls[0].messages[1].content),{text:'hello'});
 assert.equal((await post({field:'content',hash:'b'.repeat(64),text:'old version'})).status,200);
});
test('language switching ignores late replies, renders plain text and reuses only session results',async()=>{
 const out=await build({stdin:{contents:`import {createRoot} from 'react-dom/client';import {TranslationReader} from './app/translation-reader';createRoot(document.body).render(<TranslationReader input={{id:'a',text:'Hello',field:'summary'}} close={()=>{}}/>)`,loader:'tsx',resolveDir:process.cwd()},jsx:'automatic',bundle:true,write:false,outdir:'out',define:{'process.env.NODE_ENV':'"production"'}});
 const dom=new JSDOM('<html lang="zh-CN"><body></body></html>',{runScripts:'outside-only',url:'https://example.org'});
 const w=dom.window as any,calls:any[]=[];
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
 w.fetch=(_url:string,options:any)=>new Promise(resolve=>calls.push({target:JSON.parse(options.body).target,reply:(translation:string)=>resolve({ok:true,json:async()=>({translation})})}));
 const wait=async(fn:()=>unknown)=>{for(let i=0;i<100&&!fn();i++)await new Promise(r=>setTimeout(r,20));assert.ok(fn());};
 try{
  w.eval(out.outputFiles[0].text);
  await wait(()=>calls.length===1);
  w.document.querySelector('button[lang=en]').click();await wait(()=>calls.length===2);
  calls[1].reply('<b>English</b>');calls[0].reply('late');
  await wait(()=>w.document.body.textContent.includes('<b>English</b>'));
  assert.equal(w.document.querySelector('b'),null);
  w.document.querySelector('button[lang=ja]').click();await wait(()=>calls.length===3);
  calls[2].reply('日本');await wait(()=>w.document.body.textContent.includes('日本')&&w.document.querySelector('p[lang=ja]'));
  w.document.querySelector('button[lang=en]').click();await wait(()=>w.document.querySelector('p[lang=en]'));
  assert.equal(calls.length,3);
 }finally{w.close();}
});
