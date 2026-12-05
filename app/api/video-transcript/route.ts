import {createHash} from 'node:crypto';
import {apiUser,apiFailure,jsonBody,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {serviceDatabase} from '@/lib/supabase';
import {videoDownloadUrl,videoSourceUrl} from '@/lib/video-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {sourceXMedia} from '@/lib/x-media-source';
import {transcriptionRequest,normalizeTranscript,transcriptFinished,type TranscriptTask} from '@/lib/lightvid-api';
export const maxDuration=60;
export async function POST(request:Request){try{
 const{db,user}=await apiUser(request,true),body=await jsonBody(request),id=bookmarkId(body.id);
 if(!['start','status','cancel'].includes(body.operation))throw new ApiError(400,'转写操作无效');
 const{data:item,error}=await db.from('bookmarks').select('original_url,final_url,record_type,attributes').eq('id',id).eq('user_id',user.id).is('deleted_at',null).maybeSingle();if(error)throw error;if(!item)throw new ApiError(404,'芝士不存在');
 if(item.record_type&&item.record_type!=='web')throw new ApiError(400,'请选择视频作品链接');
 let source=videoDownloadUrl(item);if(!source&&needsXMediaInspection(item)){const candidate=videoSourceUrl(item.final_url||item.original_url);if(candidate&&await sourceXMedia(candidate)==='video')source=candidate;}
 if(!source)throw new ApiError(400,'这条芝士不是支持的视频作品');
 const service=serviceDatabase();if(!service)throw new ApiError(503,'转写任务存储暂不可用');
 const hash=createHash('sha256').update(source).digest('hex');
 const read=()=>service.from('video_transcriptions').select('id,task_id,task_result,created_at').eq('user_id',user.id).eq('bookmark_id',id).eq('source_hash',hash).maybeSingle();
 let found=await read();if(found.error)throw found.error;
 if(!found.data){if(body.operation!=='start')return Response.json({status:'idle'},{headers:{'Cache-Control':'private, no-store'}});
  const inserted=await service.from('video_transcriptions').upsert({user_id:user.id,bookmark_id:id,source_hash:hash},{onConflict:'user_id,bookmark_id,source_hash',ignoreDuplicates:true});if(inserted.error)throw inserted.error;found=await read();if(found.error)throw found.error;}
 const task=found.data!;
 const cached=task.task_result as TranscriptTask|null;
 if(cached&&transcriptFinished(cached))return Response.json(cached,{headers:{'Cache-Control':'private, no-store'}});
 if(!task.task_id){
  if(body.operation==='cancel')throw new ApiError(409,'任务提交结果尚未确认，请先查询任务后再取消');
  if(Date.now()-Date.parse(task.created_at)>23*60*60*1000)throw new ApiError(409,'原任务提交已超出安全重试窗口，请联系管理员，避免重复计费');
  const key='cheesecool-'+createHash('sha256').update(user.id+':'+id).digest('hex');
  const created=await transcriptionRequest('POST',{url:source,key},request.signal);
  if(typeof created.id!=='string'||!created.id||created.id.length>4096)throw new ApiError(502,'轻影未返回有效任务编号');
  task.task_id=created.id;const saved=await service.from('video_transcriptions').update({task_id:created.id}).eq('id',task.id).eq('user_id',user.id);if(saved.error)throw saved.error;
 }
 let raw;try{raw=await transcriptionRequest(body.operation==='cancel'?'DELETE':'GET',{task:task.task_id},request.signal);}catch(error){
  if(cached?.text)return Response.json({...cached,status:'failed',coverage:'partial',error:(error instanceof ApiError?error.message:'原任务查询暂未完成')+'；已保留部分文案，可继续查询原任务'},{headers:{'Cache-Control':'private, no-store'}});
  throw error;
 }
 const result=normalizeTranscript(raw);
 const saved=await service.rpc('save_video_transcription_result',{record_id:task.id,owner_id:user.id,result});if(saved.error)throw saved.error;
 const latest=await read();if(latest.error)throw latest.error;
 return Response.json(latest.data?.task_result||result,{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return apiFailure(error);}}
