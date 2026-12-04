import {mp3Download} from '@/lib/mp3-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {sourceXMedia} from '@/lib/x-media-source';
import {apiUser,apiFailure,jsonBody,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {resolveLightvid,lightvidMedia,lightvidDownloadOptions,lightvidAudioSource,lightvidFormatSizes} from '@/lib/lightvid';
import {downloadFilename,videoDownloadUrl,videoSourceUrl,mp3FormatId} from '@/lib/video-download';
export const maxDuration=300;
export async function POST(request:Request){try{
 const {db,user}=await apiUser(request,true),body=await jsonBody(request),id=bookmarkId(body.id);
 if(body.operation!=='prepare'&&body.operation!=='download')throw new ApiError(400,'下载操作无效');
 const {data:item,error}=await db.from('bookmarks').select('title,original_url,final_url,record_type,attributes').eq('id',id).eq('user_id',user.id).is('deleted_at',null).maybeSingle();
 if(error)throw error;if(!item)throw new ApiError(404,'芝士不存在');
 if(item.record_type&&item.record_type!=='web')throw new ApiError(400,'本地原件请通过原件入口下载');
 let source=videoDownloadUrl(item);
 if(!source&&needsXMediaInspection(item)){const candidate=videoSourceUrl(item.final_url||item.original_url);if(candidate&&await sourceXMedia(candidate)==='video')source=candidate;}
 if(!source)throw new ApiError(400,'这条芝士不是支持的视频链接');
 const info=await resolveLightvid(source,request.signal);
 if(body.operation==='prepare')return Response.json(lightvidDownloadOptions(await lightvidFormatSizes(info,request.signal)),{headers:{'Cache-Control':'private, no-store'}});
 const asMp3=body.format===mp3FormatId,format=asMp3?lightvidAudioSource(info):info.formats.find(f=>f.id===body.format);if(!format)throw new ApiError(409,'文件格式已变化，请重新读取下载选项');
 const original=await lightvidMedia(format,request.signal),media=asMp3?await mp3Download(original.body,request.signal):original,filename=downloadFilename(info.title||item.title,asMp3?'mp3':format.ext);
 return new Response(media.body,{headers:{'Content-Type':media.type,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(media.size?{'Content-Length':String(media.size)}:{})}});
 }catch(error){return apiFailure(error);}}
