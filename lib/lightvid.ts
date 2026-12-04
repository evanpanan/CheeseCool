import {ApiError} from './knowledge-api';
import {videoSourceUrl,type VideoDownloadInfo,videoDownloadLimit,mp3FormatId,estimateMp3Bytes} from './video-download';
const origin='https://www.lightvid.app';
type ResolvedFormat=VideoDownloadInfo['formats'][number]&{url:string};
export type LightvidSubtitle={url:string;language:string;ext:string;source:string};
type ResolvedInfo={title:string;duration?:number;formats:ResolvedFormat[];subtitles?:LightvidSubtitle[];language?:string};
export async function resolveLightvid(source:string,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<ResolvedInfo>{
 const url=videoSourceUrl(source);if(!url)throw new ApiError(400,'请使用单个公开视频链接');
 const response=await fetcher(origin+'/api/extract',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url}),cache:'no-store',redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(45000),...(signal?[signal]:[])])});
 const raw=await response.text();if(raw.length>250000)throw new ApiError(502,'视频解析结果过大');
 let result;try{result=JSON.parse(raw);}catch{throw new ApiError(502,'视频解析暂时不可用，请稍后重试');}
 if(!response.ok||result?.ok!==true)throw new ApiError(422,'暂时无法获取下载文件。');
 const data=result.data;
 if(data?.type==='image')throw new ApiError(422,'这条链接是图文内容，不支持视频下载');
 const formats:ResolvedFormat[]=[];
 for(const item of Array.isArray(data?.formats)?data.formats.slice(0,16):[]){
  if(typeof item?.id!=='string'||item.id.length>160||typeof item.label!=='string'||typeof item.ext!=='string'||!/^(mp4|mov|webm|mkv|m4v|mp3|m4a|ogg|opus|wav|flac|aac)$/.test(item.ext)||typeof item.audioOnly!=='boolean')continue;
  try{const media=new URL(item.url);if(media.protocol!=='https:'||media.username||media.password||media.port||media.href.length>16384)continue;
   // LightVid web uses filesizeApprox; keep the raw yt-dlp alias for compatibility.
   const exact=positiveSize(item.filesize)??(item.sizeEstimated?undefined:positiveSize(item.size)),approx=positiveSize(item.filesizeApprox)??positiveSize(item.filesize_approx)??(item.sizeEstimated?positiveSize(item.size):undefined);
   if(!formats.some(f=>f.id===item.id))formats.push({id:item.id,label:item.label.slice(0,80),ext:item.ext,audioOnly:item.audioOnly,url:media.href,...(exact?{size:exact}:approx?{size:approx,sizeEstimated:true}:{})});
  }catch{/* Invalid provider formats never become download targets. */}
 }
 if(!formats.length)throw new ApiError(422,'没有可直接下载的音视频文件');
 const duration=data.metadata?.duration??data.duration;
 const subtitles:LightvidSubtitle[]=(Array.isArray(data.subtitles)?data.subtitles:[]).slice(0,64).filter((t:LightvidSubtitle)=>{try{const u=new URL(t.url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.href.length<=16384&&typeof t.language==='string'&&['vtt','srt','json3'].includes(t.ext);}catch{return false;}});
 return {subtitles,language:typeof data.metadata?.language==='string'?data.metadata.language:undefined,title:typeof data.title==='string'?data.title.slice(0,240):'芝士视频',...(typeof duration==='number'&&Number.isFinite(duration)&&duration>0?{duration}:{}),formats};
}
export async function lightvidMedia(format:ResolvedFormat,signal?:AbortSignal,fetcher:typeof fetch=fetch,range?:string){
 if(range&&(range.length>90||!/^bytes=(?:\d+-\d*|-\d+)$/.test(range)))throw new ApiError(416,'媒体读取范围无效');
 const endpoint=new URL('/api/proxy',origin);endpoint.searchParams.set('url',format.url);
 const response=await fetcher(endpoint,{...(range?{headers:{Range:range}}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(110000),...(signal?[signal]:[])])});
 const type=response.headers.get('content-type')||'',size=Number(response.headers.get('content-length')||0);
 if(!response.ok||!response.body||! /^(video\/|audio\/|application\/octet-stream)/i.test(type)){await response.body?.cancel();throw new ApiError(502,'下载未能完成，请重试');}
 if(size>videoDownloadLimit){await response.body.cancel();throw new ApiError(413,'文件超过 200 MB');}
 let bytes=0;const reader=response.body.getReader();
 const body=new ReadableStream<Uint8Array>({async pull(controller){try{const next=await reader.read();if(next.done){controller.close();return;}bytes+=next.value.byteLength;if(bytes>videoDownloadLimit){await reader.cancel();throw new Error('文件超过 200 MB');}controller.enqueue(next.value);}catch(error){controller.error(error);}},cancel:reason=>reader.cancel(reason)});
 return {body,type,size,status:response.status,contentRange:response.headers.get('content-range')};
}

export function lightvidDownloadOptions(info:ResolvedInfo){
 const native=info.formats.find(f=>f.audioOnly&&f.ext==='mp3'),estimate=estimateMp3Bytes(info.duration);
 const size=native?.size?{size:native.size,...(native.sizeEstimated?{sizeEstimated:true}:{})}:!native&&estimate?{size:estimate,sizeEstimated:true}:{};
 return {title:info.title,...(info.duration?{duration:info.duration}:{}),formats:[...info.formats.filter(f=>!f.audioOnly).map(({url,...format})=>format),{id:mp3FormatId,label:'MP3 音频',ext:'mp3',audioOnly:true,requiresConversion:!native,...size}]};
}
export function lightvidAudioSource(info:ResolvedInfo){return info.formats.find(f=>f.audioOnly&&f.ext==='mp3')||info.formats.find(f=>f.audioOnly)||info.formats.filter(f=>!f.audioOnly).at(-1);}

function positiveSize(value:unknown){return typeof value==='number'&&Number.isSafeInteger(value)&&value>0?value:undefined;}
/** Probe through the existing trusted proxy, never the untrusted media URL. HEAD transfers no media body. */
export async function lightvidFormatSizes(info:ResolvedInfo,signal?:AbortSignal,fetcher:typeof fetch=fetch){
 const pending=info.formats.filter(f=>!f.size&&(!f.audioOnly||f.ext==='mp3'));let index=0;
 await Promise.all(Array.from({length:Math.min(3,pending.length)},async()=>{
  while(index<pending.length){const format=pending[index++];
   try{
    const endpoint=new URL('/api/proxy',origin);endpoint.searchParams.set('url',format.url);
    const response=await fetcher(endpoint,{method:'HEAD',cache:'no-store',redirect:'error',signal:AbortSignal.any([AbortSignal.timeout(4000),...(signal?[signal]:[])])});
    try{if(response.ok&&/^(video\/|audio\/|application\/octet-stream)/i.test(response.headers.get('content-type')||'')){
     const raw=response.headers.get('content-length')||'';if(/^\d+$/.test(raw)){const size=positiveSize(Number(raw));if(size)format.size=size;}
    }}finally{await response.body?.cancel();}
   }catch{if(signal?.aborted)throw signal.reason;/* Optional size discovery must not block an otherwise valid download. */}
  }
 }));return info;
}
