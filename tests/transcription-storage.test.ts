import test from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import{readFile,readdir}from'node:fs/promises';
test('transcription mappings and full retained results are server-only and follow bookmark deletion',async()=>{
 const db=new PGlite();try{await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table public.bookmarks(id uuid primary key);');
 const migration=(await readdir('supabase/migrations')).find(f=>f.endsWith('_lightvid_transcriptions.sql'))!;await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 await db.exec("insert into auth.users values('00000000-0000-0000-0000-000000000001');insert into bookmarks values('00000000-0000-0000-0000-000000000002');set role service_role;");
 const text='保留完整结果，不覆盖原始资料。'.repeat(1000);await db.query("insert into video_transcriptions(user_id,bookmark_id,source_hash,task_id,task_result,finished_at) values('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','hash','opaque-task',$1,now())",[JSON.stringify({status:'completed',text})]);
 assert.equal((await db.query<any>('select task_result from video_transcriptions')).rows[0].task_result.text,text);
 for(const role of ['anon','authenticated']){await db.exec('reset role;set role '+role);await assert.rejects(db.query('select * from video_transcriptions'),/permission denied/);await assert.rejects(db.query("update video_transcriptions set task_id='forged'"),/permission denied/);}
 await db.exec("reset role;delete from bookmarks where id='00000000-0000-0000-0000-000000000002'");assert.equal((await db.query('select * from video_transcriptions')).rows.length,0);
 }finally{await db.close();}
});
