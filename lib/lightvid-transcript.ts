import type {LightvidSubtitle} from './lightvid';
const limit=2*1024*1024;
const clean=(s:string)=>s.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').trim();
const seconds=(s:string)=>s.replace(',','.').split(':').reduce((n,v)=>n*60+Number(v),0);
/** Caption text only. Descriptions and titles never stand in for spoken content. */
export function parseVideoCaptions(raw:string,ext:string){
 const rows:{text:string;end:number}[]=[];
 if(ext==='json3'){
  const data=JSON.parse(raw);for(const e of Array.isArray(data.events)?data.events:[]){
   const text=clean((Array.isArray(e.segs)?e.segs:[]).map((s:{utf8?:unknown})=>typeof s.utf8==='string'?s.utf8:'').join('')),start=Number(e.tStartMs)/1000,end=start+Number(e.dDurationMs)/1000;
   if(text&&Number.isFinite(start)&&start>=0&&Number.isFinite(end)&&end>start)rows.push({text,end});
  }
 }else for(const cue of raw.replaceAll('\r','').split(/\n\s*\n/)){
  const lines=cue.split('\n'),at=lines.findIndex(l=>l.includes('-->')),time=lines[at]?.match(/([\d:]+[.,]\d+)\s*-->\s*([\d:]+[.,]\d+)/);if(!time)continue;
  const start=seconds(time[1]),end=seconds(time[2]),text=clean(lines.slice(at+1).join(' '));
  if(text&&Number.isFinite(start)&&start>=0&&Number.isFinite(end)&&end>start)rows.push({text,end});
 }
 return {text:rows.map(r=>r.text).join('\n'),end:rows.reduce((end,row)=>Math.max(end,row.end),0)};
}
export async function lightvidTranscript(info:{subtitles?:LightvidSubtitle[];language?:string;duration?:number},signal?:AbortSignal,fetcher:typeof fetch=fetch){
 // Match the spoken language when known. A single language is unambiguous when metadata is absent.
 const tracks=info.subtitles||[],languages=new Set(tracks.map(t=>t.language.split('-')[0])),language=info.language?.split('-')[0]||(languages.size===1?[...languages][0]:undefined);
 const candidates=tracks.filter(t=>language&&t.language.split('-')[0]===language).sort((a,b)=>Number(a.source!=='manual')-Number(b.source!=='manual')).slice(0,2);
 for(const track of candidates){try{
  const endpoint=new URL('https://www.lightvid.app/api/proxy');endpoint.searchParams.set('subtitle','1');endpoint.searchParams.set('url',track.url);
  const response=await fetcher(endpoint,{redirect:'error',cache:'no-store',signal:AbortSignal.any([AbortSignal.timeout(8000),...(signal?[signal]:[])])});
  if(!response.ok||!response.body){await response.body?.cancel();continue;}
  const reader=response.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let size=0;
  try{while(true){const next=await reader.read();if(next.done)break;size+=next.value.length;if(size>limit)throw Error('字幕过大');parts.push(next.value.slice());}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  const result=parseVideoCaptions(await new Blob(parts).text(),track.ext);if(!result.text||result.text.length>500000)continue;
  return {text:result.text,source:'lightvid-subtitles',coverage:info.duration?(result.end>=info.duration*.9?'complete':'partial'):'unknown',language:track.language};
 }catch(error){if(signal?.aborted)throw error;}}
 // Legacy subtitle-only path. Authorized ASR uses the asynchronous /api/video-transcript flow.
 return {text:'',source:'lightvid-subtitles',coverage:'none',handoff:true};
}
