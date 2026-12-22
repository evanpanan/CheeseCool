import {apiUser,privateApiFailure,ApiError,bookmarkId,jsonBody} from '@/lib/knowledge-api';
const columns='id,kind,content,updated_at';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:Request){
 try{
  const {db,user}=await apiUser(request);
  const {data,error}=await db.from('personal_memories').select(columns).eq('user_id',user.id).order('updated_at',{ascending:false});
  if(error)throw error;
  return Response.json({items:data},{headers});
 }catch(e){return privateApiFailure(e);}
}
export async function POST(request:Request){
 try{
  const {db,user}=await apiUser(request,true);
  const body=await jsonBody(request);
  const content=typeof body.content==='string'?body.content.trim():'';
  const kind=body.kind;
  if(body.action!=='delete'&&(!content||content.length>500||!['thought','decision','preference'].includes(kind)))throw new ApiError(400,'记忆内容或类型不正确');
  if(body.action==='create'){
   const {data,error}=await db.from('personal_memories').select('slot').eq('user_id',user.id);
   if(error)throw error;
   const taken=new Set(data.map(x=>x.slot));
   let slot=1;while(taken.has(slot))slot++;
   if(slot>80)throw new ApiError(409,'最多保存 80 条个人记忆');
   const result=await db.from('personal_memories').insert({slot,user_id:user.id,kind,content,id:bookmarkId(body.id)}).select(columns).single();
   if(result.error?.code==='23505')throw new ApiError(409,'记忆已变化，请刷新核对');
   if(result.error)throw result.error;
   return Response.json({item:result.data},{headers});
  }
  if(!['update','delete'].includes(body.action)||typeof body.updated_at!=='string')throw new ApiError(400,'操作无效');
  const table=db.from('personal_memories');
  const operation=body.action==='delete'?table.delete():table.update({kind,content,updated_at:new Date().toISOString()});
  const {data,error}=await operation.eq('user_id',user.id).eq('id',bookmarkId(body.id)).eq('updated_at',body.updated_at).select(columns).maybeSingle();
  if(error)throw error;
  if(!data)throw new ApiError(409,'记忆已变化，请刷新核对');
  return Response.json(body.action==='delete'?{ok:true}:{item:data},{headers});
 }catch(e){return privateApiFailure(e);}
}
