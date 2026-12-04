import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import vm from'node:vm';
const id='00000000-0000-0000-0000-000000000002',owner='00000000-0000-0000-0000-000000000001';
async function fixture(){
 const state={row:{id,user_id:owner,title:'我的标题 🧀',original_url:'https://v.douyin.com/abc/',final_url:'https://www.douyin.com/video/7422259756443667775',canonical_url:'https://www.douyin.com/video/7422259756443667775',record_type:'web',deleted_at:null as string|null},calls:[] as any[],invalidated:[] as string[]};
 const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from(){const f:Record<string,unknown>={};const q:any={select:()=>q,eq:(k:string,v:unknown)=>{f[k]=v;return q;},maybeSingle:async()=>({data:f.id===state.row.id&&f.user_id===state.row.user_id?state.row:null,error:null})};return q;},rpc:async(name:string,args:unknown)=>{state.calls.push({name,args});return{data:id,error:null};}};
 const mocks:Record<string,string>={supabase:'export const database=async()=>globalThis.bridge.db;', 'knowledge-jobs':'export const runKnowledgeJobs=async()=>{};','next/server':'export const after=()=>{};','next/cache':'export const revalidatePath=p=>globalThis.bridge.state.invalidated.push(p);'};
 const bundle=await build({entryPoints:['app/api/capture/route.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'boundaries',setup(b){b.onResolve({filter:/.*/},a=>{const key=a.path.startsWith('next/')?a.path:a.path.split('/').pop()!;if(key in mocks)return{path:key,namespace:'mock'};});b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path]}));}}]});
 const context:any={module:{exports:{}},require,bridge:{db,state},Request,Response,URL,Buffer,console};context.exports=context.module.exports;vm.runInNewContext(bundle.outputFiles[0].text,context);
 return{state,post:(body:any)=>context.module.exports.POST(new Request('https://cheese.test/api/capture',{method:'POST',headers:{origin:'https://cheese.test'},body:JSON.stringify(body)}))};
}
test('supplement uses the owned bookmark identity and stored canonical URL, retaining raw pasted content',async()=>{
 const h=await fixture(),content='\n 用户粘贴的原文，不应该被裁剪或改写。\n  ';
 const response=await h.post({id,url:'https://unrelated.example.org/',title:'错误的客户端标题',content,html:''});assert.equal(response.status,200);assert.equal((await response.json()).id,id);
 assert.deepEqual(JSON.parse(JSON.stringify(h.state.calls)),[{name:'capture_browser_document',args:{source_url:h.state.row.final_url,canonical:h.state.row.canonical_url,source_title:h.state.row.title,source_text:content,source_html:content}}]);assert.deepEqual(h.state.invalidated,['/','/network','/manage']);
});
test('foreign, deleted and protected records cannot be supplemented; invalid content does not write',async()=>{
 const h=await fixture(),body={id,url:h.state.row.original_url,title:'标题',content:'这是一份完整的原始正文。',html:''};
 h.state.row.user_id='other';assert.equal((await h.post(body)).status,404);h.state.row.user_id=owner;
 h.state.row.deleted_at=new Date().toISOString();assert.equal((await h.post(body)).status,409);h.state.row.deleted_at=null;
 h.state.row.record_type='document';assert.equal((await h.post(body)).status,400);h.state.row.record_type='web';
 for(const content of ['', '   ', '少于八字','字'.repeat(500001)])assert.equal((await h.post({...body,content})).status,400);
 assert.equal(h.state.calls.length,0);
});
test('existing browser-extension capture requests without an ID remain compatible',async()=>{
 const h=await fixture();assert.equal((await h.post({url:'https://example.org/article',title:'原标题',content:'扩展采集到的完整正文内容。',html:'<p>扩展采集到的完整正文内容。</p>'})).status,200);assert.equal(h.state.calls[0].args.canonical,'https://example.org/article');
});
