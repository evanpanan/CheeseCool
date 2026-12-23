import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import{createRequire}from'node:module';import{build}from'esbuild';
const require=createRequire(import.meta.url);
const code=build({entryPoints:['app/actions.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'search-boundary',setup(b){const stubs:Record<string,string>={'next/cache':'export const revalidatePath=()=>{}','next/server':'export const after=()=>{}','next/navigation':'export const redirect=()=>{throw Error("login")}','@/lib/supabase':'export const database=async()=>bridge.db','@/lib/ai':'export const embed=async()=>bridge.vector','@/lib/site-ai':'export const siteAiConfig=async()=>({embedding:{space:"test"}})','@/lib/knowledge-jobs':'export const runKnowledgeJobs=async()=>{}'};b.onResolve({filter:/.*/},a=>a.path in stubs?{path:a.path,namespace:'stub'}:undefined);b.onLoad({filter:/.*/,namespace:'stub'},a=>({contents:stubs[a.path]}));}}]});
test('search returns exact matching evidence without exposing the complete source, notes or canonical tracking URL',async()=>{
 const rows=[{id:'one',title:'笔记',summary:'',ai_summary:null,tags:[],content:'无关正文不应传给浏览器',notes:'私密前缀'.repeat(100)+'马斯克与牛相关的笔记'+'私密后缀'.repeat(100),canonical_url:'https://example.org/?private=marker',original_url:'https://example.org/',final_url:null,platform:'web',status:'indexed'},{id:'two',title:'另一条语义候选',summary:'无关键词',ai_summary:null,tags:[],content:'没有关键词的完整正文',notes:'另一条私人笔记',canonical_url:'https://example.org/two'}];
 const calls:any[]=[];const bridge={vector:[.1,.2],db:{auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(name:string,args:any)=>{calls.push({name,args});return{data:[{id:'one'},{id:'two'}],error:null}},from:(table:string)=>{const chain:any={};for(const key of ['select','is','in','or','order','range'])chain[key]=(...args:any[])=>{calls.push({table,key,args});return chain;};chain.then=(resolve:any)=>Promise.resolve({data:table==='bookmarks'?rows:[],error:null}).then(resolve);return chain;}}};
 const c:any={module:{exports:{}},require,bridge,console,Buffer,URL,Request,Response,FormData,process};c.exports=c.module.exports;vm.runInNewContext((await code).outputFiles[0].text,c);const form=new FormData();form.set('url','马斯克');const result=await c.module.exports.submitWorkspace({},form);
 assert.equal(result.ok,true);assert.equal(result.query,'马斯克');assert.equal(result.searchReasons.one.field,'个人笔记');assert.equal(result.searchReasons.one.excerpt.slice(result.searchReasons.one.start,result.searchReasons.one.end),'马斯克');assert(result.searchReasons.one.excerpt.length<400);
 assert.equal(result.searchReasons.two.kind,'semantic');assert.equal(result.bookmarks.length,2);
 for(const row of result.bookmarks){assert.equal(row.content,undefined);assert.equal(row.notes,undefined);assert.equal(row.canonical_url,undefined);assert.equal(row.searchReasons,undefined);}
 const serialized=JSON.stringify(result);assert(!serialized.includes('无关正文不应传给浏览器'));assert(!serialized.includes('另一条私人笔记'));assert(!serialized.includes('private=marker'));
 form.set('url','牛');const single=await c.module.exports.submitWorkspace({},form);assert.equal(single.query,'牛');assert.equal(single.searchReasons.one.kind,'keyword');assert.equal(single.searchReasons.one.excerpt.slice(single.searchReasons.one.start,single.searchReasons.one.end),'牛');assert.equal(calls.filter(c=>c.name==='search_bookmarks_v2').at(-1).args.query_text,'牛');
 assert.equal(calls[0].name,'search_bookmarks_v2');assert.match(calls[0].args.query_text,/马斯克/);assert(calls.some(c=>c.table==='bookmarks'&&c.key==='is'&&c.args[0]==='deleted_at'));
});

test('duplicate capture offers recovery for a deleted record without changing it',async()=>{
 const row={id:'trash',deleted_at:'2026-12-10'};
 let conflict=false;
 const query={upsert(){conflict=true;return this;},select(){return this;},eq(){return this;},async maybeSingle(){return {data:conflict?null:row,error:null};}};
 const bridge={db:{auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async()=>({data:true}),from(){conflict=false;return query;}}};
 const c:any={module:{exports:{}},require,bridge,console,Buffer,URL,Request,Response,FormData,process};
 c.exports=c.module.exports;vm.runInNewContext((await code).outputFiles[0].text,c);
 const form=new FormData();form.set('url','https://example.org/article');
 const result=await c.module.exports.submitWorkspace({},form);
 assert.equal(result.trashed,true);assert.equal(result.id,'trash');assert(!result.ok);
 assert.equal(row.deleted_at,'2026-12-10');
});

test('batch saves validate each URL, preserve conflicts and isolate write failures',async()=>{
 let quota=0;
 const bridge={db:{
  auth:{getUser:async()=>({data:{user:{id:'owner'}}})},
  rpc:async()=>{quota++;return {data:true};},
  from(){
   let key='',insert=false;
   return {
    upsert(row:{canonical_url:string},options:{ignoreDuplicates:boolean}){
     assert.ok(options.ignoreDuplicates);key=row.canonical_url;insert=true;return this;
    },
    eq(_:string,value:string){key=value;return this;},select(){return this;},
    async maybeSingle(){
     if(key.includes('fail'))throw Error('lost connection');
     if(insert)return {data:key.includes('new')?{id:'new'}:null};
     return {data:{id:'old',deleted_at:key.includes('trash')?'2026-12-10':null}};
    }
   };
  }
 }};
 const c:any={module:{exports:{}},require,bridge,console,Buffer,URL,Request,Response,FormData,process};
 c.exports=c.module.exports;vm.runInNewContext((await code).outputFiles[0].text,c);
 const form=new FormData();
 for(const url of ['https://old.example','https://trash.example','https://fail.example','file:///invalid','https://new.example'])form.append('links',url);
 const {results}=await c.module.exports.submitWorkspace({},form);
 assert.equal(quota,4);assert.equal(results[0].duplicate,true);assert.equal(results[1].trashed,true);
 assert.ok(results[2].error);assert.ok(results[3].error);assert.equal(results[4].id,'new');
 form.append('links','https://six.example');
 assert.ok((await c.module.exports.submitWorkspace({},form)).error);assert.equal(quota,4);
});
