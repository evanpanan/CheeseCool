import test from 'node:test';import assert from 'node:assert/strict';import{build}from'esbuild';import vm from'node:vm';
const id='00000000-0000-0000-0000-000000000002',userId='00000000-0000-0000-0000-000000000001';
async function fixture(){
 const state={user:{id:userId} as {id:string}|null,owner:userId,converted:0,mediaRequests:0,range:''};
 const db={auth:{getUser:async()=>({data:{user:state.user}})},from(){const filters:Record<string,unknown>={};const q:any={select:()=>q,eq:(key:string,value:unknown)=>{filters[key]=value;return q;},is:()=>q,maybeSingle:async()=>({error:null,data:filters.id===id&&filters.user_id===state.owner?{title:'视频',original_url:'https://www.youtube.com/watch?v=jNQXAC9IVRw',record_type:'web',attributes:{}}:null})};return q;}};
 const mocks:Record<string,string>={supabase:'export const database=async()=>globalThis.bridge.db;', 'mp3-download':'export const mp3Download=async()=>{globalThis.bridge.state.converted++;throw Error("native MP3 must not be re-encoded")};','x-media-source':'export const sourceXMedia=async()=>"text";'};
 const output=await build({entryPoints:['app/api/video-download/route.ts'],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'boundaries',setup(b){b.onResolve({filter:/.*/},a=>{const key=a.path.split('/').pop()!;if(key in mocks)return{path:key,namespace:'mock'};});b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path]}));}}]});
 const fetcher=(async(input:any,init?:RequestInit)=>{const url=new URL(String(input));assert.equal(url.origin,'https://www.lightvid.app');if(url.pathname==='/api/extract')return Response.json({ok:true,data:{title:'视频',formats:[{id:'v',label:'720p',ext:'mp4',audioOnly:false,url:'https://cdn.example.org/v.mp4',filesize:50000000},{id:'a',label:'MP3',ext:'mp3',audioOnly:true,url:'https://cdn.example.org/a.mp3',filesize:900000}]}});assert.equal(url.pathname,'/api/proxy');state.mediaRequests++;state.range=new Headers(init?.headers).get('range')||'';return new Response(new Uint8Array([1,2,3]),{status:state.range?206:200,headers:{'content-type':'audio/mpeg','content-length':'3',...(state.range?{'content-range':'bytes 0-2/900000'}:{})}});}) as typeof fetch;
 const context:any={module:{exports:{}},require,bridge:{db,state},Request,Response,URL,AbortSignal,ReadableStream,Headers,fetch:fetcher,console};context.exports=context.module.exports;vm.runInNewContext(output.outputFiles[0].text,context);return{api:context.module.exports,state};
}
test('native MP3 keeps its exact size and downloads without conversion',async()=>{
 const h=await fixture();const post=(operation:string)=>h.api.POST(new Request('https://cheese.test/api/video-download',{method:'POST',headers:{origin:'https://cheese.test'},body:JSON.stringify({id,operation,format:'cheesecool-mp3'})}));
 const prepared=await(await post('prepare')).json(),audio=prepared.formats.find((f:any)=>f.audioOnly);assert.equal(audio.size,900000);assert.equal(audio.requiresConversion,false);assert.equal(audio.sizeEstimated,undefined);
 const downloaded=await post('download');assert.equal(downloaded.status,200);assert.equal(downloaded.headers.get('content-type'),'audio/mpeg');assert.equal((await downloaded.arrayBuffer()).byteLength,3);assert.equal(h.state.converted,0);
});
test('metadata reads remain authenticated, owner-scoped and range-limited',async()=>{
 const h=await fixture();const get=(range='bytes=0-2')=>h.api.GET(new Request('https://cheese.test/api/video-download?operation=metadata&id='+id,{headers:{Range:range}}));
 const response=await get();assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),'bytes 0-2/900000');assert.equal(response.headers.get('cross-origin-resource-policy'),'same-origin');assert.equal((await response.arrayBuffer()).byteLength,3);assert.equal(h.state.range,'bytes=0-2');
 assert.equal((await get('bytes=0-2,4-6')).status,416);assert.equal(h.state.mediaRequests,1);
 h.state.owner='other';assert.equal((await get()).status,404);assert.equal(h.state.mediaRequests,1);
 h.state.user=null;assert.equal((await get()).status,401);assert.equal(h.state.mediaRequests,1);
});

test('transcript extraction shares video ownership and origin validation, returns no media URLs and writes nothing',async()=>{
 const h=await fixture();const post=(origin='https://cheese.test')=>h.api.POST(new Request('https://cheese.test/api/video-download',{method:'POST',headers:{origin},body:JSON.stringify({id,operation:'transcript'})}));
 let response=await post();assert.equal(response.status,200);assert.deepEqual(await response.json(),{text:'',source:'lightvid-subtitles',coverage:'none',handoff:true});assert.equal(h.state.mediaRequests,0);assert.equal((await post('https://other.test')).status,403);
 h.state.owner='other';assert.equal((await post()).status,404);h.state.user=null;assert.equal((await post()).status,401);
});
