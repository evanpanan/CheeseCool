import {libraryTags,libraryTagKey,libraryTagArray} from './library-tags';
import type {database} from './supabase';
import {ApiError,bookmarkId} from './knowledge-api';
import {bookmarkDisplayTitle,detailTitle} from './display-title';
import type {NetworkBookmark} from './knowledge-network';

export const libraryPageSize=30;
export const libraryColumns='id,title,title_edited_at,original_url,final_url,platform,summary,ai_summary,tags,status,source_hash,created_at,processing_attempted_at,record_type,attributes';
type Cursor={at:string;time:string;id:string;tag?:string};
const timestamp=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.test(v)&&Number.isFinite(Date.parse(v))&&v.slice(0,4)!=='0000'&&new Date(v.slice(0,19)+'Z').toISOString().slice(0,19)===v.slice(0,19);
export function readLibraryCursor(raw:string):Cursor{
 try{if(!raw||raw.length>900||!/^[A-Za-z0-9_-]+$/.test(raw))throw Error();const value=JSON.parse(Buffer.from(raw,'base64url').toString());if(!timestamp(value.at)||!timestamp(value.time)||Date.parse(value.time)>Date.parse(value.at))throw Error();return{at:value.at,time:value.time,id:bookmarkId(value.id),...(value.tag?{tag:libraryTagKey(value.tag)}:{})};}catch{throw new ApiError(400,'分页位置已失效，请从第一页重新浏览');}
}
const encode=(value:Cursor)=>Buffer.from(JSON.stringify(value)).toString('base64url');
function present(row:NetworkBookmark&{created_at:string}){return{...row,detail_title:detailTitle({...row,display_title:bookmarkDisplayTitle(row)})};}
export async function libraryPage(db:Awaited<ReturnType<typeof database>>,userId:string,params:URLSearchParams){
 if(params.get('facets')==='tags'){const{tags}=await libraryTags(db);return{tags};}
 const tag=libraryTagKey(params.get('tag'));
 const id=params.get('id');if(id!==null){const {data,error}=await db.from('bookmarks').select(libraryColumns).eq('user_id',userId).eq('id',bookmarkId(id)).is('deleted_at',null).maybeSingle();if(error)throw error;if(!data)throw new ApiError(404,'这条芝士已删除或不可用');return{item:present(data)};}
 const raw=params.get('cursor'),direction=params.get('direction')||'next';if(!['next','previous'].includes(direction)||!raw&&direction==='previous')throw new ApiError(400,'分页方向无效');
 const cursor=raw?readLibraryCursor(raw):null;if(cursor&&(cursor.tag||'')!==tag)throw new ApiError(400,'筛选范围已变化，请从第一页重新浏览');const at=cursor?.at||new Date().toISOString(),back=direction==='previous';
 let query=db.from('bookmarks').select(libraryColumns).eq('user_id',userId).is('deleted_at',null).lte('created_at',back?at:cursor?.time||at);
 if(tag){const{variants}=await libraryTags(db),values=libraryTagArray(variants.get(tag)||[]);if(values.length>7000)throw new ApiError(413,'该标签的历史写法过多，请使用搜索查找资料');query=tag==='untagged'?query.containedBy('tags',values):query.overlaps('tags',values);}
 if(back&&cursor)query=query.gte('created_at',cursor.time);
 if(cursor){const compare=back?'gt':'lt';query=query.or('created_at.'+compare+'.'+cursor.time+',and(created_at.eq.'+cursor.time+',id.'+compare+'.'+cursor.id+')');}
 const {data,error}=await query.order('created_at',{ascending:back}).order('id',{ascending:back}).limit(libraryPageSize+1);if(error)throw error;
 const rows=(data||[]).slice(0,libraryPageSize);if(back)rows.reverse();const more=(data?.length||0)>libraryPageSize,first=rows[0],last=rows.at(-1);
 return{items:rows.map(present),previous:first&&(back?more:!!cursor)?encode({at,time:first.created_at,id:first.id,...(tag?{tag}:{})}):null,next:last&&(back?!!cursor:more)?encode({at,time:last.created_at,id:last.id,...(tag?{tag}:{})}):null};
}
