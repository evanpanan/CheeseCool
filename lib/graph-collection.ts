import type {database} from './supabase';
import type {NetworkBookmark} from './knowledge-network';
export const graphLimit=2000;
const pageSize=500;
export async function loadGraphBookmarks(db:Awaited<ReturnType<typeof database>>,userId:string){
 const data:(NetworkBookmark&{created_at:string;processing_attempted_at:string|null})[]=[];
 for(let offset=0;offset<=graphLimit;offset+=pageSize){
  const page=await db.from('bookmarks')
   .select('id,title,title_edited_at,original_url,final_url,platform,summary,ai_summary,tags,status,source_hash,created_at,processing_attempted_at,record_type,attributes')
   .eq('user_id',userId).is('deleted_at',null)
   .order('created_at',{ascending:false}).order('id',{ascending:false})
   .range(offset,Math.min(graphLimit,offset+pageSize-1));
  if(page.error)return{data,error:page.error};
  data.push(...(page.data??[]));
  if(!page.data||page.data.length<pageSize)break;
 }
 return{data,error:null};
}
