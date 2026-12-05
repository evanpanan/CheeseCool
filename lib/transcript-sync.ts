import {serviceDatabase} from './supabase';
import {transcriptionRequest,normalizeTranscript,TranscriptionRequestError} from './lightvid-api';
/** Only GET existing upstream jobs; fair persistent polling never creates billable tasks. */
export async function syncVideoTranscriptions(){
 if(!process.env.LIGHTVID_API_KEY)return{checked:0};const db=serviceDatabase();if(!db)return{checked:0};
 const claimed=await db.rpc('claim_video_transcription_polls',{batch_size:10});if(claimed.error)throw Error('Transcription poll claim failed');
 const tasks=(claimed.data||[]) as {id:string;user_id:string;task_id:string;poll_token:string}[];
 let saved=0,failed=0,quarantined=0;
 for(let i=0;i<tasks.length;i+=2){const outcomes=await Promise.allSettled(tasks.slice(i,i+2).map(async task=>{
  let result;try{result=normalizeTranscript(await transcriptionRequest('GET',{task:task.task_id}));}
  catch(error){const known=error instanceof TranscriptionRequestError;
   const update=await db.rpc('fail_video_transcription_poll',{record_id:task.id,owner_id:task.user_id,lease:task.poll_token,error_code:known?error.code:'POLL_UNAVAILABLE',permanent:known&&!error.retryable,retry_after_seconds:known?error.retryAfterSeconds:0});
   if(update.error)throw Error('Transcription poll failure checkpoint failed');
   if(update.data==='quarantined')quarantined++;if(update.data)failed++;return;
  }
  const update=await db.rpc('save_video_transcription_result',{record_id:task.id,owner_id:task.user_id,result,lease:task.poll_token});
  if(update.error)throw Error('Transcription result retention failed');if(update.data)saved++;
 }));const rejected=outcomes.find(outcome=>outcome.status==='rejected');if(rejected?.status==='rejected')throw rejected.reason;}
 return{checked:tasks.length,saved,failed,quarantined};
}
