import type {database} from './supabase';
import {ApiError} from './knowledge-api';
import {libraryTagPredicate} from './library-tags';

type DB=Awaited<ReturnType<typeof database>>;
function exactCount(value:number|null){
 if(value===null||!Number.isSafeInteger(value)||value<0)throw new ApiError(503,'暂时无法统计资料数量');
 return value;
}

/** Share setup needs counts, never bookmark bodies, notes or snapshot contents. */
export async function collectionSummary(db:DB,userId:string,tag=''){
 const totalResult=await db.from('bookmarks').select('id',{count:'exact',head:true}).eq('user_id',userId).is('deleted_at',null);
 if(totalResult.error)throw totalResult.error;
 const total=exactCount(totalResult.count),groups:{key:string;label:string;count:number}[]=[];
 if(tag){
  const predicate=await libraryTagPredicate(db,tag);
  let query=db.from('bookmarks').select('id',{count:'exact',head:true}).eq('user_id',userId).is('deleted_at',null);
  query=predicate.key==='untagged'?query.containedBy('tags',predicate.values):query.overlaps('tags',predicate.values);
  const result=await query;
  if(result.error)throw result.error;
  groups.push({key:predicate.key,label:predicate.label,count:exactCount(result.count)});
 }
 return{total,groups};
}

/** Only enumerate matching IDs; unrelated bodies and notes never enter the material budget. */
export async function collectionTagIds(db:DB,userId:string,tag:string){
 const predicate=await libraryTagPredicate(db,tag),ids:string[]=[];
 let after='';
 for(;;){
  let query=db.from('bookmarks').select('id').eq('user_id',userId).is('deleted_at',null);
  query=predicate.key==='untagged'?query.containedBy('tags',predicate.values):query.overlaps('tags',predicate.values);
  if(after)query=query.gt('id',after);
  const {data,error}=await query.order('id').limit(500);
  if(error)throw error;
  const next=(data||[]).map(row=>row.id);
  ids.push(...next);
  if(ids.length>10000)throw new ApiError(413,'所选标签超过单次 10000 条处理范围，请选择较小的星群');
  if(next.length<500)return ids;
  const last=next.at(-1)!;
  if(last<=after)throw new ApiError(503,'资料分页异常，请重试');
  after=last;
 }
}
