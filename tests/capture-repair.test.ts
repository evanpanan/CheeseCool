import test from 'node:test';import assert from 'node:assert/strict';import {readFile,readdir} from 'node:fs/promises';import {createHash} from 'node:crypto';import {PGlite} from '@electric-sql/pglite';import {vector} from '@electric-sql/pglite/vector';
test('historical audits are scoped, idempotent, preserve edits and archive before upgrading weak evidence',async()=>{
 const db=new PGlite({extensions:{vector}}),owner='00000000-0000-0000-0000-000000000081',other='00000000-0000-0000-0000-000000000082';
 try{
  await db.exec(`create role authenticated;create role anon;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';grant usage on schema auth to authenticated,service_role;insert into auth.users values('${owner}'),('${other}');`);
  for(const file of(await readdir('supabase/migrations')).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
  const add=async(user:string,name:string,edited=false)=>(await db.query<{id:string}>(`insert into public.bookmarks(user_id,original_url,canonical_url,platform,title,content,source_hash,attributes,title_edited_at) values($1,$2,$2,'web',$3,'A short old description','old-hash','{"capture_level":"homepage_metadata_only"}',$4) returning id`,[user,'https://'+name+'.example/',name,edited?new Date():null])).rows[0].id;
  const id=await add(owner,'original'),protectedId=await add(owner,'edited',true),foreign=await add(other,'foreign');
  assert.equal((await db.query<{n:number}>('select public.enqueue_capture_audits($1) n',[owner])).rows[0].n,1);
  assert.equal((await db.query<{n:number}>('select public.enqueue_capture_audits($1) n',[owner])).rows[0].n,0);
  assert.equal((await db.query<any>('select attributes from bookmarks where id=$1',[foreign])).rows[0].attributes.capture_audit_version,undefined);
  assert.equal((await db.query<any>('select attributes from bookmarks where id=$1',[protectedId])).rows[0].attributes.capture_audit_state,'protected');
  const task=(await db.query<any>('select * from public.claim_source_task($1)',[owner])).rows[0];assert.equal(task.bookmark_id,id);
  const content='Verified website identity and actual service capabilities. '.repeat(6),hash=createHash('sha256').update(content).digest('hex');
  const material={title:'Example real site',content,raw:content,source_url:'https://original.example/',completeness:'homepage',quality:{state:'usable',method:'browser'},truncated:false};
  assert.equal((await db.query<{r:string}>('select public.finish_capture_audit($1,$2,$3) r',[task.id,task.lease_token,JSON.stringify(material)])).rows[0].r,'updated');
  const record=(await db.query<any>('select * from bookmarks where id=$1',[id])).rows[0];assert.equal(record.source_hash,hash);assert.equal(record.attributes.capture_quality.method,'browser');
  assert.equal((await db.query<any>('select count(*)::int n from bookmark_sources where bookmark_id=$1',[id])).rows[0].n,2);
  assert.equal((await db.query<{r:string}>('select public.finish_capture_audit($1,$2,$3) r',[task.id,task.lease_token,JSON.stringify(material)])).rows[0].r,'superseded');
  await db.exec('set role anon');await assert.rejects(db.query('select public.enqueue_capture_audits(null)'));await db.exec('reset role');
 }finally{await db.close();}
});
