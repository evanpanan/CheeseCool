import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';

test('topic feed checks ownership and deletion, scopes history and limits newer bookmarks',async()=>{
 const topic='00000000-0000-0000-0000-000000000001';
 const queries:any[]=[];
 let visible=false;
 const db={from(table:string){
  const args:any={table};queries.push(args);
  const q:any={maybeSingle:()=>({data:visible?{title:'测试',created_at:'2026-01-02',attributes:{workspace_kind:'collection',workspace_refs:[]}}:null}),
   limit:(n:number)=>{args.limit=n;return {data:table==='bookmarks'?[{id:'new',title:'测试资料',tags:[]}]:[]};}};
  for(const method of ['select','eq','neq','contains','order','is','gt'])q[method]=(key:string,value:any)=>{args[method+'.'+key]=value;return q;};
  return q;
 }};
 const out=await build({entryPoints:['app/api/workspace/research/route.ts'],bundle:true,platform:'node',format:'cjs',write:false,
  plugins:[{name:'db',setup(b){
   b.onResolve({filter:/^\.\/supabase$/},()=>({path:'db',namespace:'mock'}));
   b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:'export const database=async()=>db'}));
  }}]});
 const mod={exports:{} as any};
 new Function('module','require','db',out.outputFiles[0].text)(mod,createRequire(import.meta.url),{
  ...db,auth:{getUser:async()=>({data:{user:{id:'owner'}}})}
 });
 const get=()=>mod.exports.GET(new Request('https://cheese.test/api/workspace/research?topic='+topic));
 assert.equal((await get()).status,404);
 assert.equal(queries.length,1);
 visible=true;
 const res=await get();
 assert.equal((await res.json()).suggestions[0].id,'new');
 assert.match(res.headers.get('cache-control'),/no-store/);
 assert.ok(queries.every(q=>q['eq.user_id']==='owner'));
 assert.ok(queries.filter(q=>q.table==='bookmarks').every(q=>q['is.deleted_at']===null));
 assert.deepEqual(queries[2]['contains.scope_ids'],[topic]);
 assert.equal(queries[3]['gt.created_at'],'2026-01-02');
 assert.equal(queries[3].limit,100);
});
