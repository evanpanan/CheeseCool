import test from'node:test';import assert from'node:assert/strict';import{PGlite}from'@electric-sql/pglite';import{readFile}from'node:fs/promises';
const owner='00000000-0000-0000-0000-000000000001',bookmark='00000000-0000-0000-0000-000000000002';
async function fixture(){const db=new PGlite();await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create table public.bookmarks(id uuid primary key);');for(const file of['20261204144447_lightvid_transcriptions.sql','20261205015715_fair_transcription_polling.sql'])await db.exec(await readFile('supabase/migrations/'+file,'utf8'));await db.exec(`insert into auth.users values('${owner}');insert into bookmarks values('${bookmark}');set role service_role;`);return db;}
const task=(status='processing',text='已取得的部分语音文本',seconds=90)=>({status,stage:'recognizing',text,processed_seconds:seconds,total_seconds:180,coverage:status==='completed'?'complete':'partial',source:'speech_recognition',language:'und',error:null});
async function add(db:PGlite,key:string,result:object|null=null){return(await db.query<any>('insert into video_transcriptions(user_id,bookmark_id,source_hash,task_id,task_result) values($1,$2,$3,$3,$4) returning id',[owner,bookmark,key,result?JSON.stringify(result):null])).rows[0].id as string;}
async function claim(db:PGlite){return(await db.query<any>('select * from claim_video_transcription_polls(10)')).rows;}

test('persistent polling rotates past ten failures, leases disjoint batches and recovers abandoned claims',async()=>{const db=await fixture();try{
 const ids=[];for(let i=0;i<12;i++)ids.push(await add(db,'upstream-'+i));
 const first=await claim(db);assert.equal(first.length,10);
 for(const row of first)await db.query('select fail_video_transcription_poll($1,$2,$3,$4)',[row.id,owner,row.poll_token,'POLL_UNAVAILABLE']);
 const next=await claim(db);assert.equal(next.length,2);assert(next.every(row=>!first.some(old=>old.id===row.id)),'later jobs are not starved by the oldest ten');assert.equal((await claim(db)).length,0);
 await db.exec("update video_transcriptions set next_poll_at=now()-interval '1 second',poll_lease_until=now()-interval '1 second'");
 const recovered=await claim(db);assert.equal(recovered.length,10);const other=await claim(db);assert.equal(other.length,2);assert(other.every(row=>!recovered.some(old=>old.id===row.id)),'overlapping workers cannot claim the same task');
 const replacement=recovered.find(row=>first.some(old=>old.id===row.id))!,stale=first.find(row=>row.id===replacement.id)!;
 assert.equal((await db.query<any>('select save_video_transcription_result($1,$2,$3,$4) ok',[replacement.id,owner,JSON.stringify(task()),stale.poll_token])).rows[0].ok,false);
 assert.equal((await db.query<any>('select fail_video_transcription_poll($1,$2,$3,$4) state',[replacement.id,owner,stale.poll_token,'NOT_FOUND'])).rows[0].state,null);
 for(const role of['anon','authenticated']){await db.exec('reset role;set role '+role);await assert.rejects(db.query('select * from claim_video_transcription_polls(10)'),/permission denied/);await assert.rejects(db.query('select save_video_transcription_result($1,$2,$3)',[ids[0],owner,JSON.stringify(task())]),/permission denied/);await assert.rejects(db.query('select fail_video_transcription_poll($1,$2,$3,$4)',[ids[0],owner,first[0].poll_token,'NOT_FOUND']),/permission denied/);}
 }finally{await db.close();}});

test('bounded transient backoff and permanent quarantine retain partial results without marking upstream jobs completed',async()=>{const db=await fixture();try{
 const id=await add(db,'temporary',task());
 for(let attempt=1;attempt<=6;attempt++){
  await db.query("update video_transcriptions set next_poll_at=now()-interval '1 second' where id=$1",[id]);const row=(await claim(db))[0];assert(row);
  const result=(await db.query<any>('select fail_video_transcription_poll($1,$2,$3,$4,false,900) state',[id,owner,row.poll_token,'HTTP_503'])).rows[0].state;
  assert.equal(result,attempt===6?'quarantined':'active');const saved=(await db.query<any>('select *,extract(epoch from next_poll_at-now()) seconds from video_transcriptions where id=$1',[id])).rows[0];assert.equal(saved.poll_failures,attempt);assert(saved.seconds>=899&&saved.seconds<=3601);assert.equal(saved.task_result.text,task().text);assert.equal(saved.finished_at,null);
 }
 await db.query("update video_transcriptions set next_poll_at=now()-interval '1 day' where id=$1",[id]);assert.equal((await claim(db)).length,0,'retry exhaustion is isolated');
 const permanent=await add(db,'gone',task()),row=(await claim(db))[0];assert.equal(row.id,permanent);assert.equal((await db.query<any>('select fail_video_transcription_poll($1,$2,$3,$4,true,0) state',[permanent,owner,row.poll_token,'NOT_FOUND'])).rows[0].state,'quarantined');
 const fresh=await add(db,'later');assert.equal((await claim(db))[0].id,fresh);
 assert.equal((await db.query<any>('select save_video_transcription_result($1,$2,$3) ok',[id,owner,JSON.stringify(task('completed','取回的完整转写',180))])).rows[0].ok,true,'manual status recovery can retain an existing task without submitting a new one');
 const restored=(await db.query<any>('select * from video_transcriptions where id=$1',[id])).rows[0];assert(restored.finished_at);assert.equal(restored.sync_state,'active');assert.equal(restored.poll_failures,0);assert.equal(restored.task_id,'temporary');
 }finally{await db.close();}});

test('atomic result retention protects partial text, monotonic progress and terminal results across foreground/background races',async()=>{const db=await fixture();try{
 const id=await add(db,'partial',task()),lease=(await claim(db))[0].poll_token;
 let result={...task('processing','',0),total_seconds:null};await db.query('select save_video_transcription_result($1,$2,$3)',[id,owner,JSON.stringify(result)]);
 let saved=(await db.query<any>('select * from video_transcriptions where id=$1',[id])).rows[0];assert.equal(saved.task_result.text,task().text);assert.equal(saved.task_result.processed_seconds,90);assert.equal(saved.task_result.total_seconds,180);
 assert.equal((await db.query<any>('select save_video_transcription_result($1,$2,$3,$4) ok',[id,owner,JSON.stringify(task('completed','陈旧 worker',180)),lease])).rows[0].ok,false,'foreground save fences the in-flight worker');
 const failed={...task('failed','',0),total_seconds:null,error:'上游停止但部分内容保留'};await db.query('select save_video_transcription_result($1,$2,$3)',[id,owner,JSON.stringify(failed)]);
 saved=(await db.query<any>('select * from video_transcriptions where id=$1',[id])).rows[0];assert.equal(saved.task_result.status,'failed');assert.equal(saved.task_result.text,task().text);assert.equal(saved.task_result.coverage,'partial');assert(saved.finished_at);assert.equal(saved.task_result.error,failed.error);
 assert.equal((await db.query<any>('select save_video_transcription_result($1,$2,$3) ok',[id,owner,JSON.stringify(task())])).rows[0].ok,false,'terminal results cannot be overwritten by stale processing responses');
 const id2=await add(db,'progress',task());await db.query('select save_video_transcription_result($1,$2,$3)',[id2,owner,JSON.stringify(task('processing','短片段',30))]);assert.equal((await db.query<any>('select task_result from video_transcriptions where id=$1',[id2])).rows[0].task_result.text,task().text);
 await db.query('select save_video_transcription_result($1,$2,$3)',[id2,owner,JSON.stringify(task('completed','真实完整结果',180))]);assert.equal((await db.query<any>('select task_result from video_transcriptions where id=$1',[id2])).rows[0].task_result.text,'真实完整结果');
 assert.equal((await db.query<any>('select save_video_transcription_result($1,$2,$3) ok',[id2,'00000000-0000-0000-0000-000000000099',JSON.stringify(task())])).rows[0].ok,false);
 }finally{await db.close();}});
