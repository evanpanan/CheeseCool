import {lightvidTranscript} from '@/lib/lightvid-transcript';
import {mp3Download} from '@/lib/mp3-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {sourceXMedia} from '@/lib/x-media-source';
import {apiUser,apiFailure,jsonBody,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {resolveLightvid,lightvidMedia,lightvidDownloadOptions,lightvidAudioSource,lightvidFormatSizes} from '@/lib/lightvid';
import {downloadMediaType,downloadFilename,videoDownloadUrl,videoSourceUrl,mp3FormatId} from '@/lib/video-download';
export const maxDuration=300;
export async function POST(request:Request){try{
 const {db,user}=await apiUser(request,true),body=await jsonBody(request),id=bookmarkId(body.id);
 if(body.operation!=='prepare'&&body.operation!=='download'&&body.operation!=='transcript')throw new ApiError(400,'下载操作无效');
 const info=await ownedVideo({db,user},id,request.signal);
 if(body.operation==='transcript')return Response.json(await lightvidTranscript(info,request.signal),{headers:{'Cache-Control':'private, no-store'}});
 if(body.operation==='prepare')return Response.json(lightvidDownloadOptions(await lightvidFormatSizes(info,request.signal)),{headers:{'Cache-Control':'private, no-store'}});
 const asMp3=body.format===mp3FormatId,format=asMp3?lightvidAudioSource(info):info.formats.find(f=>f.id===body.format);if(!format)throw new ApiError(409,'文件格式已变化，请重新读取下载选项');
 const original=await lightvidMedia(format,request.signal),media=asMp3&&!(format.audioOnly&&format.ext==='mp3')?await mp3Download(original.body,request.signal):original,filename=downloadFilename(info.title,asMp3?'mp3':format.ext);
 return new Response(media.body,{headers:{'Content-Type':downloadMediaType(format,media.type),'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',...(media.size?{'Content-Length':String(media.size)}:{})}});
 }catch(error){return apiFailure(error);}}

async function ownedVideo({db,user}:Awaited<ReturnType<typeof apiUser>>,id:string,signal:AbortSignal){
 const {data:item,error}=await db.from('bookmarks').select('title,original_url,final_url,record_type,attributes').eq('id',id).eq('user_id',user.id).is('deleted_at',null).maybeSingle();
 if(error)throw error;if(!item)throw new ApiError(404,'芝士不存在');
 if(item.record_type&&item.record_type!=='web')throw new ApiError(400,'本地原件请通过原件入口下载');
 let source=videoDownloadUrl(item);
 if(!source&&needsXMediaInspection(item)){const candidate=videoSourceUrl(item.final_url||item.original_url);if(candidate&&await sourceXMedia(candidate)==='video')source=candidate;}
 if(!source)throw new ApiError(400,'这条芝士不是支持的视频链接');
 const info=await resolveLightvid(source,signal);
 return {...info,title:info.title||item.title};
}
/** Authenticated, same-origin metadata reader. Range requests let the browser read duration without downloading the whole video. */
export async function GET(request:Request){try{
 const owner=await apiUser(request),params=new URL(request.url).searchParams;
 if(params.get('operation')!=='metadata')throw new ApiError(400,'媒体读取操作无效');
 const info=await ownedVideo(owner,bookmarkId(params.get('id')),request.signal),format=lightvidAudioSource(info);
 if(!format)throw new ApiError(422,'没有可读取的音视频文件');
 const media=await lightvidMedia(format,request.signal,fetch,request.headers.get('range')||undefined);
 return new Response(media.body,{status:media.status,headers:{'Content-Type':downloadMediaType(format,media.type),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Accept-Ranges':'bytes',...(media.size?{'Content-Length':String(media.size)}:{}),...(media.contentRange?{'Content-Range':media.contentRange}:{})}});
 }catch(error){return apiFailure(error);}}
