import test from 'node:test';import assert from 'node:assert/strict';import{readFile,readdir}from'node:fs/promises';import{PGlite}from'@electric-sql/pglite';import{vector}from'@electric-sql/pglite/vector';import{expandRetrievalQuery}from'../lib/knowledge-retrieval';import{explainSearchMatch}from'../lib/search-match';
const migration='20261210141105_single_han_bookmark_search.sql';
test('a single Han character survives preprocessing and matching explanations without admitting Latin noise or empty queries',()=>{
 for(const query of ['牛',' 牛 ','牛？','金','㐀']){const expanded=expandRetrievalQuery(query);assert(expanded.trim());assert(expanded.includes(query.trim().replace('？','')));}
 assert.equal(expandRetrievalQuery('牛'),'牛');assert.equal(expandRetrievalQuery('a'),'');assert.equal(expandRetrievalQuery('🧀'),'');assert.equal(expandRetrievalQuery(' '),'');assert.match(expandRetrievalQuery('马斯克'),/马斯克/);assert.match(expandRetrievalQuery('UI组件'),/界面组件/);
 const reason=explainSearchMatch({title:'牛吃草长肌肉的原因',tags:[],ai_summary:null,summary:''},'牛',expandRetrievalQuery('牛'));assert.equal(reason.kind,'keyword');assert.equal(reason.field,'标题');assert.equal(reason.excerpt.slice(reason.start,reason.end),'牛');
});
test('SQL single-character recall fixes the reported title, finds body/tags/notes and retains owner/deleted guards, grants and result cap',async()=>{
 const db=new PGlite({extensions:{vector}}),owner='00000000-0000-0000-0000-000000000021',other='00000000-0000-0000-0000-000000000022';
 try{
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';grant usage on schema auth to authenticated,service_role;insert into auth.users values('${owner}'),('${other}');`);
  for(const f of (await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')&&f!==migration).sort())await db.exec(await readFile('supabase/migrations/'+f,'utf8'));
  const chosen:string[]=[];
  for(const [i,row]of[{title:'为什么牛只吃草就能长出一身肌肉呢？ #科普'},{title:'正文命中',content:'牛是反刍动物'},{title:'标签命中',tags:['牛科动物']},{title:'笔记命中',notes:'关于牛的记录'},{title:'无关文章'},{title:'牛的其他用户',user:other},{title:'牛的已删除资料',deleted:true},{title:'GPU 技术'}].entries()){
   const r=await db.query<{id:string}>("insert into bookmarks(user_id,original_url,canonical_url,platform,title,content,tags,notes,deleted_at)values($1,$2,$2,'web',$3,$4,$5,$6,$7) returning id",[row.user||owner,'https://example.org/han/'+i,row.title,row.content||'',row.tags||[],row.notes||'',row.deleted?new Date().toISOString():null]);if(i<4)chosen.push(r.rows[0].id);
  }
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${owner}';`);
  assert.equal((await db.query('select * from search_bookmarks_v2($1,null)',['牛'])).rows.length,0,'reproduce the old SQL filter');
  await db.exec('reset role');await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${owner}';`);
  const result=await db.query<{id:string}>('select * from search_bookmarks_v2($1,null)',[expandRetrievalQuery('牛')]);assert.deepEqual(new Set(result.rows.map(r=>r.id)),new Set(chosen));assert.equal(result.rows[0].id,chosen[0],'title still outranks body/tag/note matches under existing scoring');
  for(const query of ['', '   ', 'a', '🧀'])assert.equal((await db.query('select * from search_bookmarks_v2($1,null)',[query])).rows.length,0);
  assert.equal((await db.query('select * from search_bookmarks_v2($1,null)',['gpu'])).rows.length,1);
  await db.exec('reset role');await db.query("insert into bookmarks(user_id,original_url,canonical_url,platform,title)select $1,'https://example.org/cap/'||i,'https://example.org/cap/'||i,'web','牛资料'||i from generate_series(1,70)i",[owner]);
  await db.exec(`set role authenticated;set request.jwt.claim.sub='${owner}';`);assert.equal((await db.query('select * from search_bookmarks_v2($1,null)',['牛'])).rows.length,60);
  await db.exec('reset role;set role anon;');await assert.rejects(db.query('select * from search_bookmarks_v2($1,null)',['牛']),/permission denied/);
 }finally{await db.close();}
});
