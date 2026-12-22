import {apiUser,privateApiFailure,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {topicSuggestions} from '@/lib/topic-research';

export async function GET(request:Request){
 try{
  const {db,user}=await apiUser(request);
  const id=bookmarkId(new URL(request.url).searchParams.get('topic')).toLowerCase();
  const {data:topic,error}=await db.from('bookmarks').select('title,created_at,attributes')
   .eq('user_id',user.id).eq('id',id).is('deleted_at',null).maybeSingle();
  if(error)throw error;
  if(topic?.attributes?.workspace_kind!=='collection')throw new ApiError(404,'专题不可用');
  const attrs=topic.attributes;
  const ids=(attrs.workspace_refs||[]).slice(0,200).map((r:{target_id:string})=>r.target_id);
  const [history,members,recent]=await Promise.all([
   db.from('knowledge_conversations').select('id,title,updated_at').eq('user_id',user.id)
    .contains('scope_ids',[id]).order('updated_at',{ascending:false}).limit(30),
   ids.length?db.from('bookmarks').select('id,title,tags').eq('user_id',user.id)
    .in('id',ids).is('deleted_at',null):{data:[],error:null},
   db.from('bookmarks').select('id,title,tags').eq('user_id',user.id).is('deleted_at',null)
    .gt('created_at',topic.created_at).neq('record_type','note').neq('record_type','knowledge_note').order('created_at',{ascending:false}).order('id').limit(100)
  ]);
  if(history.error||members.error||recent.error)throw history.error||members.error||recent.error;
  const suggestions=topicSuggestions(attrs.workspace_query||topic.title,members.data||[],recent.data||[]);
  return Response.json({history:history.data,suggestions},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){return privateApiFailure(error);}
}
