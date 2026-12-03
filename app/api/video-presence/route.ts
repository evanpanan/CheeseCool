import {apiUser,apiFailure,bookmarkId,jsonBody,ApiError} from '@/lib/knowledge-api';
import {videoDownloadUrl,videoSourceUrl} from '@/lib/video-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {sourceXMedia} from '@/lib/x-media-source';
export const maxDuration=20;
export async function POST(request:Request){try{
 const {db,user}=await apiUser(request,true),body=await jsonBody(request),id=bookmarkId(body.id);
 const {data:item,error}=await db.from('bookmarks').select('original_url,final_url,record_type,attributes').eq('id',id).eq('user_id',user.id).is('deleted_at',null).maybeSingle();
 if(error)throw error;if(!item)throw new ApiError(404,'芝士不存在');
 const confirmed=videoDownloadUrl(item);if(confirmed)return Response.json({video:true,url:confirmed},{headers:{'Cache-Control':'private,no-store'}});
 if(!needsXMediaInspection(item))return Response.json({video:false,url:null},{headers:{'Cache-Control':'private,no-store'}});
 const source=videoSourceUrl(item.final_url||item.original_url),kind=source?await sourceXMedia(source):'unknown';
 return Response.json({video:kind==='video',url:kind==='video'?source:null,kind},{headers:{'Cache-Control':'private,no-store'}});
 }catch(e){return apiFailure(e);}}
