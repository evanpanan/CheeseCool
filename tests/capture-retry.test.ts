import test from 'node:test';import assert from 'node:assert/strict';import {requestCaptureRetry} from '../lib/capture-retry';
import {captureNoticeState} from '../lib/capture-notice';
test('capture retries preserve originals by using retry vs versioned recapture consistently',async()=>{
 const calls:any[]=[];const request=(async(_url,init)=>{calls.push(JSON.parse(String(init?.body)));return Response.json({ok:true});})as typeof fetch;
 await requestCaptureRetry('a',false,request);await requestCaptureRetry('b',true,request);assert.deepEqual(calls,[{id:'a',operation:'retry'},{id:'b',operation:'recapture'}]);
 await assert.rejects(requestCaptureRetry('b',true,(async()=>Response.json({error:'任务正在处理中'},{status:409}))as typeof fetch),/任务正在处理中/);
 await assert.rejects(requestCaptureRetry('b',true,(async()=>{throw Error('offline')})as typeof fetch),/offline/);
});
test('capture status separates retained partial video, complete and retryable failure',()=>{
 const row:any={status:'indexed',attributes:{capture_level:'video_metadata_only'}};assert.equal(captureNoticeState(row).phase,'partial');assert.match(captureNoticeState({...row,status:'failed'}).message,/已保存.*保留/);assert.equal(captureNoticeState({...row,attributes:{},ai_summary:'摘要'}).phase,'complete');
});

test('network and non-JSON failures give a recoverable message without exposing browser errors',async()=>{
 await assert.rejects(requestCaptureRetry('a',false,(async()=>{throw new TypeError('Failed to fetch')})as typeof fetch),/连接暂时中断.*仍保留/);
 await assert.rejects(requestCaptureRetry('a',false,(async()=>new Response('<h1>Bad gateway</h1>',{status:502}))as typeof fetch),/已保存的资料仍保留/);
});
