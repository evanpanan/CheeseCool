import {createRequire} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

async function setup(path:string){
 const calls:string[][]=[];
 const data=[{id:'00000000-0000-0000-0000-000000000001',kind:'thought',content:'饮食记录',updated_at:'2026-12-01'}];
 const db={
  auth:{getUser:async()=>({data:{user:{id:'owner'}}})},
  rpc:async(key:string)=>({data:key==='consume_knowledge_quota'}),
  from:(table:string)=>{
   calls.push([table]);
   const q={select:()=>q,order:()=>({data}),delete:()=>q,eq:(k:string,v:string)=>{calls.push([k,v]);return q;},maybeSingle:()=>({data:null})};
   return q;
  }
 };
 const mocks:Record<string,string>={
  supabase:'export async function database(){return db}',
  'advanced-retrieval':'export async function advancedRetrieve(db,question){return {sources:[],standalone:question}}',
  'site-ai':'export async function siteAiConfig(){return {chat:{}}}',
  ai:'export async function answerFromEvidence(q,sources){return {answer:"ok",citations:sources}}'
 };
 const out=await build({entryPoints:[path],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'mock',setup(b){
  b.onResolve({filter:/^(?:@\/lib\/|\.\/)(supabase|advanced-retrieval|site-ai|ai)$/},a=>({path:a.path.split('/').pop()!,namespace:'mock'}));
  b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path]}));
 }}]});
 const m={exports:{}};
 new Function('require','module','exports','db',out.outputFiles[0].text)(createRequire(import.meta.url),m,m.exports,db);
 const post=(body:object,origin='https://app.test')=>(m.exports as any).POST(new Request('https://app.test/api/voice',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)}));
 return {post,calls,data};
}
test('memory lookup requires explicit opt-in and scopes to authenticated owner',async()=>{
 const {post,calls}=await setup('app/api/voice/route.ts');
 const question='饮食记录';
 assert.equal((await post({question},'https://other.test')).status,403);
 const response=await post({question,useMemory:'true'});
 assert.match(response.headers.get('cache-control'),/no-store/);
 assert.deepEqual((await response.json()).citations,[]);
 assert.deepEqual(calls,[]);
 const result=await post({question,useMemory:true,user_id:'other'});
 assert.ok((await result.json()).citations[0].bookmark_id.startsWith('memory:'));
 assert.deepEqual(calls,[['personal_memories'],['user_id','owner']]);
});
test('stale memory deletes fail closed and check both owner and version',async()=>{
 const {post,calls,data}=await setup('app/api/voice/memories/route.ts');
 const {id,updated_at}=data[0];
 assert.equal((await post({action:'create',content:' ',kind:'thought',id})).status,400);
 assert.equal((await post({action:'delete',id,updated_at})).status,409);
 assert.deepEqual(calls,[['personal_memories'],['user_id','owner'],['id',id],['updated_at',updated_at]]);
});

import {synthesizeReply} from '../lib/voice-audio';
test('speech is opt-in, OpenAI only, drops citations and degrades to device playback',async t=>{
 const previous=process.env.VOICE_TTS_ENABLED;
 t.after(()=>{if(previous===undefined)delete process.env.VOICE_TTS_ENABLED;else process.env.VOICE_TTS_ENABLED=previous;});
 const signal=new AbortController().signal;
 const speak=(provider='openai')=>synthesizeReply('回答〔1〕','zh-CN',{key:'fake',provider},signal);
 const request=t.mock.method(globalThis,'fetch',async()=>new Response('mp3',{headers:{'content-type':'audio/mpeg'}}));
 process.env.VOICE_TTS_ENABLED='false';
 assert.equal(await speak(),undefined);
 process.env.VOICE_TTS_ENABLED='true';
 assert.equal(await speak('other'),undefined);
 assert.equal(request.mock.callCount(),0);
 assert.equal(await speak(),'bXAz');
 assert.equal(JSON.parse(String(request.mock.calls[0].arguments[1]?.body)).input,'回答');
 request.mock.mockImplementation(async()=>{throw new Error('offline');});
 assert.equal(await speak(),undefined);
});

import {streamVoiceReply} from '../lib/voice-audio';
import {readVoiceResponse} from '../app/voice-response';
test('voice stream sends citations before synthesis and tolerates split Unicode and missing audio',async()=>{
 const reply={answer:'星群🌠',citations:[]};
 let complete!:(audio:string)=>void;
 const response=streamVoiceReply(reply,new Promise(resolve=>{complete=resolve;}));
 const audio=await readVoiceResponse(response,data=>{
  assert.deepEqual(data,reply);
  complete('YWJj');
 });
 assert.equal(audio,'YWJj');
 const bytes=new TextEncoder().encode(JSON.stringify(reply)+'\n');
 const split=new Response(new ReadableStream({
  start(controller){
   for(const byte of bytes)controller.enqueue(Uint8Array.of(byte));
   controller.close();
  }
 }),{headers:response.headers});
 let seen=false;
 assert.equal(await readVoiceResponse(split,data=>{seen=true;assert.deepEqual(data,reply);}),undefined);
 assert.ok(seen);
});
