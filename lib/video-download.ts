/** Shared UI contract. Media URLs stay server-side and are resolved afresh per download. */
export type VideoFormat={id:string;label:string;ext:string;audioOnly:boolean;size?:number;sizeEstimated?:boolean;requiresConversion?:boolean};
export type VideoDownloadInfo={title:string;duration?:number;formats:VideoFormat[]};
export const mp3FormatId='cheesecool-mp3';
export const mp3Bitrate=192000;
export function estimateMp3Bytes(seconds:unknown){
 if(typeof seconds!=='number'||!Number.isFinite(seconds)||seconds<=0)return undefined;
 const bytes=Math.round(seconds*mp3Bitrate/8);return Number.isSafeInteger(bytes)&&bytes>0?bytes:undefined;
}
export const videoDownloadLimit=200*1024*1024;
export function videoSourceUrl(input:string):string|null{
 try{
  const u=new URL(input),h=u.hostname.toLowerCase().replace(/^www\./,'');
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password||u.port||u.href.length>4096)return null;
  const p=u.pathname;
  const supported=/(^|\.)youtu\.be$/.test(h)&&p.length>1||/(^|\.)youtube\.com$/.test(h)&&((p==='/watch'&&Boolean(u.searchParams.get('v')))||/^\/(shorts|live|embed)\/[^/]+/.test(p))
   ||/(^|\.)douyin\.com$/.test(h)&&(/^\/(video|note)\/\d+/.test(p)||h==='v.douyin.com'&&p.length>1)
   ||/(^|\.)iesdouyin\.com$/.test(h)&&/^\/share\/video\//.test(p)
   ||['xhslink.com','xhslink.cn','b23.tv','vm.tiktok.com','vt.tiktok.com'].includes(h)&&p.length>1
   ||(/(^|\.)xiaohongshu\.com$/.test(h)||/(^|\.)rednote\.com$/.test(h))&&/^\/(explore|discovery\/item)\/[^/]+/.test(p)
   ||/(^|\.)bilibili\.com$/.test(h)&&/^\/video\/[^/]+/.test(p)
   ||/(^|\.)tiktok\.com$/.test(h)&&/\/video\/\d+/.test(p)
   ||(/(^|\.)x\.com$/.test(h)||/(^|\.)twitter\.com$/.test(h))&&/\/status\/\d+/.test(p)
   ||/(^|\.)instagram\.com$/.test(h)&&/^\/(p|reel|reels|tv)\/[^/]+/.test(p)
   ||/(^|\.)kuaishou\.com$/.test(h)&&(/^\/short-video\/[^/]+/.test(p)||h==='v.kuaishou.com'&&p.length>1);
  return supported?u.href:null;
 }catch{return null;}
}
/** Platform support is not proof of video. Ambiguous posts and short links stay hidden. */
export function videoDownloadUrl(item:{url?:string;original_url?:string;final_url?:string|null;record_type?:string;attributes?:Record<string,unknown>}):string|null{
 if(item.record_type&&item.record_type!=='web')return null;
 const quality=item.attributes?.capture_quality;
 const kind=item.attributes?.source_media_kind||(quality&&typeof quality==='object'?(quality as Record<string,unknown>).media_kind:undefined);
 if(kind==='image'||kind==='text'||kind==='audio'||String(item.attributes?.capture_level||'').startsWith('homepage'))return null;
 for(const input of [item.final_url,item.original_url,item.url]){
  if(!input)continue;const source=videoSourceUrl(input);if(!source)continue;
  const u=new URL(source),h=u.hostname.toLowerCase().replace(/^www\./,''),p=u.pathname;
  // A known image-post route overrides legacy video-like capture labels.
  if(/(^|\.)douyin\.com$/.test(h)&&/^\/note\//.test(p))continue;
  if(kind==='video')return source;
  if(/(^|\.)youtu\.be$/.test(h)&&/^\/[\w-]{11}\/?$/.test(p)
   ||/(^|\.)youtube\.com$/.test(h)&&((p==='/watch'&&/^[\w-]{11}$/.test(u.searchParams.get('v')||''))||/^\/(shorts|live|embed)\/[\w-]{11}(?:\/|$)/.test(p))
   ||/(^|\.)douyin\.com$/.test(h)&&/^\/video\/\d{10,30}(?:\/|$)/.test(p)
   ||/(^|\.)iesdouyin\.com$/.test(h)&&/^\/share\/video\/\d{10,30}(?:\/|$)/.test(p)
   ||/(^|\.)bilibili\.com$/.test(h)&&/^\/video\/(BV[a-zA-Z0-9]+|av\d+)(?:\/|$)/.test(p)
   ||/(^|\.)tiktok\.com$/.test(h)&&/\/video\/\d+(?:\/|$)/.test(p)
   ||/(^|\.)instagram\.com$/.test(h)&&/^\/(reel|reels|tv)\/[^/]+/.test(p))return source;
 }
 return null;
}
export function lightvidHandoff(input:string){
 const url=new URL('https://www.lightvid.app/video-downloader');
 const source=videoSourceUrl(input);if(source)url.searchParams.set('url',source);
 url.searchParams.set('from','cheesecool');return url.href;
}
export function lightvidTranscriptHandoff(input:string){const url=new URL(lightvidHandoff(input));url.pathname='/video-to-text';return url.href;}
export function downloadFilename(title:string,ext:string){return (title.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,'').trim().slice(0,100)||'芝士视频')+'.'+ext;}

/** Unknown and converted sizes stay explicit rather than guessing from the resolution. */
export function videoFormatSize(format:VideoFormat){
 if(!format.size)return format.id===mp3FormatId&&format.requiresConversion!==false?'转换后确定大小':'大小暂不可用';
 const size=format.size<1024*1024?Math.max(1,Math.round(format.size/1024))+' KB':(format.size/1024/1024).toFixed(1)+' MB';
 return (format.sizeEstimated?'约 ':'')+size;
}

/** Media MIME matters to the iOS share sheet's Save Video action. */
export function downloadMediaType(format:VideoFormat,header:string|null){
 const type=(header||'').split(';')[0].trim();if(/^(video|audio)\//i.test(type))return type;
 const types:Record<string,string>={mp4:'video/mp4',mov:'video/quicktime',m4v:'video/mp4',webm:'video/webm',mkv:'video/x-matroska',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',opus:'audio/ogg',ogg:'audio/ogg'};
 return types[format.ext]||'application/octet-stream';
}
