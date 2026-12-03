/** Shared UI contract. Media URLs stay server-side and are resolved afresh per download. */
export type VideoFormat={id:string;label:string;ext:string;audioOnly:boolean};
export type VideoDownloadInfo={title:string;formats:VideoFormat[]};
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
export function lightvidHandoff(input:string){
 const url=new URL('https://www.lightvid.app/video-downloader');
 const source=videoSourceUrl(input);if(source)url.searchParams.set('url',source);
 url.searchParams.set('from','cheesecool');return url.href;
}
export function downloadFilename(title:string,ext:string){return (title.replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g,'').trim().slice(0,100)||'芝士视频')+'.'+ext;}
