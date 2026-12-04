import {serviceDatabase} from './supabase';
import {transcriptionRequest,normalizeTranscript,transcriptFinished} from './lightvid-api';
/** Read already-submitted jobs only: scheduled result retention never creates billable tasks. */
export async function syncVideoTranscriptions(){
 if(!process.env.LIGHTVID_API_KEY)return{checked:0};const db=serviceDatabase();if(!db)return{checked:0};
 const{data,error}=await db.from('video_transcriptions').select('id,user_id,task_id').is('finished_at',null).not('task_id','is',null).order('created_at').limit(10);if(error)throw Error('Transcription task scan failed');
 let saved=0;for(let i=0;i<(data||[]).length;i+=2)await Promise.all(data!.slice(i,i+2).map(async task=>{try{
  const result=normalizeTranscript(await transcriptionRequest('GET',{task:task.task_id}));const updated=await db.from('video_transcriptions').update({task_result:result,finished_at:transcriptFinished(result)?new Date().toISOString():null}).eq('id',task.id).eq('user_id',task.user_id).is('finished_at',null);if(!updated.error)saved++;
 }catch{/* Retain the prior partial result; never retry with a fresh billable request key. */}}));return{checked:data?.length||0,saved};
}
