import test from 'node:test';import assert from 'node:assert/strict';
import {transcriptionRequest,normalizeTranscript,transcriptFinished} from '../lib/lightvid-api';
test('authorized API keeps bearer credentials on the fixed server endpoint, uses stable keys, and ignores foreign status URLs',async()=>{
 const oldKey=process.env.LIGHTVID_API_KEY,oldBase=process.env.LIGHTVID_API_BASE_URL;process.env.LIGHTVID_API_KEY='test-secret';process.env.LIGHTVID_API_BASE_URL='https://www.lightvid.app/api/v1';
 try{const calls:any[]=[];const fetcher=(async(url,init)=>{calls.push({url,init});return Response.json({id:'opaque.task',status_url:'https://evil.test/leak',status:'queued'});})as typeof fetch;
 await transcriptionRequest('POST',{url:'https://youtu.be/jNQXAC9IVRw',key:'stable-bookmark-key'},undefined,fetcher);await transcriptionRequest('GET',{task:'opaque.task'},undefined,fetcher);await transcriptionRequest('DELETE',{task:'opaque.task'},undefined,fetcher);
 assert.equal(calls[0].url,'https://www.lightvid.app/api/v1/transcriptions');assert.equal(calls[0].init.headers.Authorization,'Bearer test-secret');assert.equal(calls[0].init.headers['Idempotency-Key'],'stable-bookmark-key');assert.equal(calls[0].init.redirect,'error');assert(!('Origin'in calls[0].init.headers));assert.equal(calls[1].url,'https://www.lightvid.app/api/v1/transcriptions/opaque.task');assert.equal(calls[2].init.method,'DELETE');
 process.env.LIGHTVID_API_BASE_URL='https://evil.test/api/v1';await assert.rejects(transcriptionRequest('GET',{task:'x'},undefined,fetcher),/尚未配置/);assert.equal(calls.length,3);
 }finally{if(oldKey===undefined)delete process.env.LIGHTVID_API_KEY;else process.env.LIGHTVID_API_KEY=oldKey;if(oldBase===undefined)delete process.env.LIGHTVID_API_BASE_URL;else process.env.LIGHTVID_API_BASE_URL=oldBase;}
});
test('normalization retains genuine partial text and progress, never creates timestamps, language or description transcript',()=>{
 const task=normalizeTranscript({status:'failed',stage:'recognizing',processed_seconds:90,total_seconds:170,result:{text:'已完成音轨的真实文案',source:'speech_recognition',language:'und',coverage:{status:'partial',ranges:[{start:0,end:90}]}},error:{code:'BILLING_OUTCOME_UNKNOWN',message:'unsafe raw provider secret'}});
 assert.equal(task.text,'已完成音轨的真实文案');assert.equal(task.coverage,'partial');assert.equal(task.processed_seconds,90);assert.equal(task.total_seconds,170);assert.equal(task.language,'und');assert(transcriptFinished(task));assert(!JSON.stringify(task).includes('secret'));assert(!('segments'in task));assert.match(task.error!,/勿重复/);
 assert.equal(normalizeTranscript({status:'processing',processed_seconds:0,total_seconds:null,title:'不是文案',description:'不是文案'}).text,'');assert.throws(()=>normalizeTranscript({status:'completed',result:{text:'x'.repeat(500001)}}),/超出/);
});
