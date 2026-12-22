import {apiUser,privateApiFailure} from '@/lib/knowledge-api';
import {connectionDiscoveries} from '@/lib/connection-discoveries';
import {relationPromptVersion} from '@/lib/knowledge-relations';

export async function GET(request:Request){
 try{
  const {db,user}=await apiUser(request);
  const since=new Date(Date.now()-7*86400000).toISOString();
  const {data:rows,error}=await db.from('bookmark_relation_analyses')
   .select('id,source_id,target_id,source_hash,target_hash,kind,reason,evidence')
   .eq('user_id',user.id).eq('prompt_version',relationPromptVersion)
   .eq('review_state','pending').neq('kind','none').gte('created_at',since)
   .order('created_at',{ascending:false}).limit(20);
  if(error)throw error;
  const headers={'Cache-Control':'private, no-store'};
  const ids=[...new Set(rows.flatMap(r=>[r.source_id,r.target_id]))];
  if(!ids.length)return Response.json({findings:[]},{headers});
  const {data:sources,error:sourceError}=await db.from('bookmarks')
   .select('id,title,title_edited_at,record_type,platform,tags,attributes,source_hash,original_url,final_url,created_at')
   .eq('user_id',user.id).is('deleted_at',null).in('id',ids);
  if(sourceError)throw sourceError;
  const recent=new URL(request.url).searchParams.get('recent')||undefined;
  return Response.json({findings:connectionDiscoveries(rows,sources,recent)},{headers});
 }catch(error){return privateApiFailure(error);}
}
