/** Only media bound to this exact X post is evidence; quoted/recommended posts are excluded. */
export type XMediaKind='video'|'image'|'text'|'unknown';
export function xPostId(input:string){try{const u=new URL(input);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!/(^|\.)(x|twitter)\.com$/i.test(u.hostname))return null;return u.pathname.match(/^\/(?:[^/]+)\/status\/(\d{1,25})(?:\/|$)/)?.[1]||null;}catch{return null;}}
export function xMediaKind(value:unknown,id:string):XMediaKind{
 if(!value||typeof value!=='object')return 'unknown';const post=value as Record<string,any>;if(post.id_str!==id)return 'unknown';
 const media=Array.isArray(post.mediaDetails)?post.mediaDetails:[];
 for(const item of media){if(item?.type==='video'&&Array.isArray(item.video_info?.variants)&&item.video_info.variants.some((v:any)=>v?.content_type==='video/mp4'&&typeof v.url==='string'&&v.url.startsWith('https://')))return 'video';}
 if((!media.length||media.some((m:any)=>m?.type==='video'))&&post.video&&Array.isArray(post.video.variants)&&post.video.variants.some((v:any)=>v?.type==='video/mp4'&&typeof v.src==='string'&&v.src.startsWith('https://')))return 'video';
 if(media.some((m:any)=>m?.type==='photo')||Array.isArray(post.photos)&&post.photos.length)return 'image';
 if(media.some((m:any)=>m?.type==='video'||m?.type==='animated_gif')||post.video)return 'unknown';
 return post.__typename==='Tweet'&&typeof post.text==='string'?'text':'unknown';
}
export function needsXMediaInspection(item:{url?:string;original_url?:string;final_url?:string|null;record_type?:string;attributes?:Record<string,unknown>}){
 if(item.record_type&&item.record_type!=='web')return false;
 const quality=item.attributes?.capture_quality,kind=item.attributes?.source_media_kind||(quality&&typeof quality==='object'?(quality as Record<string,unknown>).media_kind:undefined);
 return !['video','image','text','audio'].includes(String(kind))&&Boolean(xPostId(item.final_url||item.original_url||item.url||''));
}
