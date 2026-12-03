import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import vm from 'node:vm';

const owner='00000000-0000-0000-0000-000000000001';
const id='00000000-0000-0000-0000-000000000002';
// Execute the real route and processing code; replace only framework, database and remote services.
async function harness(){
 const tables:Record<string,any[]>={bookmarks:[{id,user_id:owner,title:'原始网站标题',title_edited_at:null,deleted_at:null,original_url:'https://example.org/',record_type:'web',attributes:{},tags:[],content:'原始正文',source_hash:'v1',ai_summary:null}]};
 const writes:{table:string;patch:any}[]=[];const invalidated:string[]=[];
 const db:any={auth:{getUser:async()=>({data:{user:{id:owner}}})},rpc:async(name:string,args:any)=>{if(name==='create_knowledge_record'){tables.bookmarks.push({id,user_id:owner,title:args.record_title,original_url:'record:'+id,content:args.record_content,deleted_at:null});(tables.bookmark_sources??=[]).push({bookmark_id:id,source_hash:'restored',raw_content:args.record_raw,metadata:{title:args.record_title}});return {data:id,error:null};}return {data:true,error:null};},from(table:string){
  let patch:any,mode='read',one=false;const filters:((r:any)=>boolean)[]=[];
  const query:any={select:()=>query,order:()=>query,range:()=>query,limit:()=>query,
   eq:(key:string,value:any)=>{filters.push(r=>r[key]===value);return query;},
   is:(key:string,value:any)=>{filters.push(r=>(r[key]??null)===value);return query;},
   maybeSingle:()=>{one=true;return query;},single:()=>{one=true;return query;},
   update:(value:any)=>{mode='update';patch=value;return query;},
   insert:(value:any)=>{mode='insert';patch=value;return query;},
   upsert:(value:any)=>{mode='upsert';patch=value;return query;},
   then(resolve:any,reject:any){try{
    const all=tables[table]??=[];let selected=all.filter(r=>filters.every(f=>f(r)));
    if(mode!=='read'){
     writes.push({table,patch:structuredClone(patch)});
     if(mode==='update')selected.forEach(r=>Object.assign(r,structuredClone(patch)));
     else for(const value of Array.isArray(patch)?patch:[patch]){
      const existing=mode==='upsert'&&all.find(r=>table==='bookmark_sources'?r.bookmark_id===value.bookmark_id&&r.source_hash===value.source_hash:false);
      if(!existing)all.push({id, user_id:owner,...structuredClone(value)});
     }
     if(mode!=='update')selected=all;
    }
    resolve({data:structuredClone(one?selected[0]??null:selected),error:null,count:selected.length});
   }catch(e){reject(e);}}
  };return query;
 }};
 const bridge={db,invalidated,extract:async()=>({data:{title:'重新抓取的网站标题',content:'重新抓取的真实正文',source_hash:'v2',summary:'来源简介'},final_url:'https://example.org/',platform:'web',completeness:'article',source:{raw:'<article>重新抓取的真实正文</article>'}})};
 const mocks:Record<string,string>={
  'next/cache':'export const revalidatePath=p=>globalThis.bridge.invalidated.push(p);',
  'next/server':'export const after=()=>{};',
  'supabase':'export const database=async()=>globalThis.bridge.db;export const serviceDatabase=()=>globalThis.bridge.db;',
  'source-lifecycle':'export const runSourceTasks=async()=>{};',
  'knowledge-jobs':'export const runKnowledgeJobs=async()=>{};',
  'original-files':'export const readOriginalBuffer=async()=>{throw Error("unexpected attachment");};',
  'asset-processing':'export class AssetError extends Error{};export const extractAsset=async()=>{throw Error("unexpected asset");};',
  'linked-originals':'export const captureLinkedOriginal=async()=>false;',
  'extract':'export const extract=(...args)=>globalThis.bridge.extract(...args);',
  'ai':'export const understand=async()=>({summary:"AI 整理摘要",tags:["AI 标签"],evidence:[]});export const embed=async()=>[];export const embedMany=async()=>[];',
  'site-ai':'export const siteAiConfig=async()=>({chat:{provider:"test",model:"test"},embedding:null});'
 };
 const result=await build({stdin:{contents:"export {GET,POST} from './app/api/bookmarks/route';export {processBookmark} from './lib/bookmark-processing';",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'service-boundaries',setup(b){b.onResolve({filter:/.*/},args=>{const key=args.path.startsWith('next/')?args.path:args.path.split('/').pop()!;if(key in mocks)return {path:key,namespace:'mock'};});b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path],loader:'js'}));}}]});
 const context:any={module:{exports:{}},bridge,require,Response,Request,URL,Buffer,TextEncoder,ReadableStream,console};context.exports=context.module.exports;
 vm.runInNewContext(result.outputFiles[0].text,context);
 const api=context.module.exports;
 return {tables,writes,invalidated,api,db,post:(body:any)=>api.POST(new Request('https://cheese.test/api/bookmarks',{method:'POST',headers:{origin:'https://cheese.test','content-type':'application/json'},body:JSON.stringify({id,...body})})),read:()=>api.GET(new Request('https://cheese.test/api/bookmarks?id='+id))};
}

test('rename and legacy update share Unicode validation, persist on reload and leave originals intact',async()=>{
 const h=await harness();
 h.tables.bookmark_sources=[{bookmark_id:id,source_hash:'v1',raw_content:'<p>未经改写的原始资料</p>',metadata:{title:'原始网站标题'}}];
 const originalSources=structuredClone(h.tables.bookmark_sources);
 for(const operation of ['rename','update']){
  for(const [input,expected] of [['  中文\t\n标题\u3000测试  ','中文 标题 测试'],['中'.repeat(240),'中'.repeat(240)],['🧀'.repeat(240),'🧀'.repeat(240)],['字'.repeat(239)+'🧀','字'.repeat(239)+'🧀']]){
   const response=await h.post({operation,title:input});assert.equal(response.status,200);
   const refreshed=await (await h.read()).json();assert.equal(refreshed.bookmark.title,expected);
   const saved=h.tables.bookmarks[0];assert.ok(saved.title_edited_at);assert.equal(saved.title_edited_at,saved.user_edited_at);
   assert.equal(saved.content,'原始正文');assert.deepEqual(saved.attributes,{});assert.deepEqual(h.tables.bookmark_sources,originalSources);
  }
  for(const title of ['', ' \t\n\u3000 ',null,123,'中'.repeat(241),'🧀'.repeat(241),'字'.repeat(240)+'🧀']){
   const before=structuredClone(h.tables),count=h.writes.length;
   const response=await h.post({operation,title,notes:'不应部分保存'});assert.equal(response.status,400);
   assert.deepEqual(h.tables,before);assert.equal(h.writes.length,count);
  }
 }
 assert.deepEqual([...new Set(h.invalidated)].sort(),['/','/manage','/network']);
 const before={...h.tables.bookmarks[0]};assert.equal((await h.post({operation:'update',notes:'仅修改笔记'})).status,200);
 assert.equal(h.tables.bookmarks[0].title,before.title);assert.equal(h.tables.bookmarks[0].title_edited_at,before.title_edited_at);
 h.tables.bookmarks[0].deleted_at=new Date().toISOString();
 for(const operation of ['rename','update'])assert.equal((await h.post({operation,title:'回收站标题'})).status,409);
});

test('recapture and AI processing keep the manual title while archiving the actual source title',async()=>{
 const h=await harness(),title='我的中文资料 🧀🚀';
 assert.equal((await h.post({operation:'update',title})).status,200);
 const editedAt=h.tables.bookmarks[0].title_edited_at;
 Object.assign(h.tables.bookmarks[0],{content:null,source_hash:null});
 await h.api.processBookmark(h.db,id);
 assert.equal((await (await h.read()).json()).bookmark.title,title);
 assert.equal(h.tables.bookmarks[0].title_edited_at,editedAt);
 assert.equal(h.tables.bookmarks[0].ai_summary,'AI 整理摘要');
 assert.equal(h.tables.bookmark_sources[0].metadata.title,'重新抓取的网站标题');
 assert.equal(h.tables.bookmark_sources[0].raw_content,'<article>重新抓取的真实正文</article>');
});

test('legacy JSON restoration preserves the complete manual Unicode title and original snapshot',async()=>{
 const h=await harness(),title='🧀'.repeat(240);h.tables.bookmarks=[];
 const response=await h.post({operation:'import',bookmarks:[{id,title,original_url:'https://example.org/',content:'备份正文'}],sources:[{bookmark_id:id,extracted_content:'备份正文',raw_content:'<p>原始资料</p>',metadata:{title:'原始网页标题'}}]});
 assert.equal(response.status,200);assert.equal((await (await h.read()).json()).bookmark.title,title);
 assert.ok(h.tables.bookmarks[0].title_edited_at);assert.equal(h.tables.bookmark_sources[0].raw_content,'<p>原始资料</p>');
 const exported=await (await h.api.GET(new Request('https://cheese.test/api/bookmarks?format=export'))).json();assert.equal(exported.bookmarks[0].title,title);
});


test('legacy personal-record restoration also keeps all 240 Emoji and the original document',async()=>{
 const h=await harness(),title='🧀'.repeat(240);h.tables.bookmarks=[];
 const response=await h.post({operation:'import',bookmarks:[{title,record_type:'note',content:'本人笔记原文'}],sources:[{extracted_content:'本人笔记原文',raw_content:'本人笔记原件'}]});
 assert.equal(response.status,200);assert.equal((await (await h.read()).json()).bookmark.title,title);
 assert.ok(h.tables.bookmarks[0].title_edited_at);assert.equal(h.tables.bookmark_sources[0].raw_content,'本人笔记原件');
});
