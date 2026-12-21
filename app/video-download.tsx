'use client';
import {useText} from '@/app/language';
import {useEffect,useId,useRef,useState,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {mp3FormatId,estimateMp3Bytes,downloadMediaType,videoFormatSize,downloadFilename,lightvidHandoff,videoDownloadLimit,videoDownloadUrl,type VideoDownloadInfo,type VideoFormat} from '@/lib/video-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {requestVideoPresence} from '@/lib/video-presence-client';
import {AiSignal} from './ai-signal';
import './video-download.css';
function LightvidBrand(){return <span className="lightvid-brand"><img src="/lightvid-mark.svg" width={14} height={14} alt=""/>LightVid</span>;}
function DownloadGlyph({name}:{name:'download'|'video'|'audio'|'check'|'chevron'|'close'|'file'|'arrow'|'alert'}){
 return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{
 name==='download'?<><path d="M12 3v12m-5-5 5 5 5-5M5 16v4h14v-4"/></>:name==='video'?<><rect x="3" y="5" width="13" height="14" rx="3"/><path d="m16 10 5-3v10l-5-3"/></>:name==='audio'?<><path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/></>:name==='check'?<path d="m5 12 4.5 4.5L19 7"/>:name==='chevron'?<path d="m7 10 5 5 5-5"/>:name==='close'?<path d="m6 6 12 12M18 6 6 18"/>:name==='arrow'?<path d="M6 18 18 6M6 6h12v12"/>:name==='alert'?<><circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/></>:<><path d="M14 3H6v18h12V7zM14 3v5h4M9 12h6m-6 4h6"/></>}
 </svg>;
}
function fileSize(bytes:number){return bytes<1024*1024?Math.max(1,Math.round(bytes/1024))+' KB':(bytes/1024/1024).toFixed(1)+' MB';}
function FormatPicker({formats,value,disabled,onChange}:{formats:VideoFormat[];value:string;disabled:boolean;onChange:(id:string)=>void}){
  const tr=useText();

 const [open,setOpen]=useState(false),[active,setActive]=useState(0);const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),list=useId(),label=useId();
 const selected=formats.find(f=>f.id===value)||formats[0];
 useEffect(()=>{if(!open)return;function outside(e:PointerEvent){if(!root.current?.contains(e.target as Node))setOpen(false);}document.addEventListener('pointerdown',outside);return()=>document.removeEventListener('pointerdown',outside);},[open]);
 useEffect(()=>{if(open)root.current?.querySelector<HTMLButtonElement>('[data-format-index="'+active+'"]')?.focus();},[open,active]);
 // The menu participates in panel layout; reveal its full scroll area even in short windows.
 useEffect(()=>{if(open)root.current?.querySelector<HTMLElement>('[role=listbox]')?.scrollIntoView?.({block:'nearest'});},[open]);
 function choose(id:string){onChange(id);setOpen(false);trigger.current?.focus();}
 const description=<><span className="video-format-icon"><DownloadGlyph name={selected.audioOnly?'audio':'file'}/></span><span className="video-format-copy"><strong>{selected.label}</strong><small>{selected.audioOnly?tr("音频文件"):tr("视频文件")} · {selected.ext.toUpperCase()} · {videoFormatSize(selected)}</small></span></>;
 return <div ref={root} className="video-format-picker"><span id={label} className="video-download-label">{tr("文件格式")}{formats.length>1&&<small>{formats.length} {tr("种可选")}</small>}</span>
  {formats.length===1?<div className="video-format-single">{description}<span className="video-format-check"><DownloadGlyph name="check"/></span></div>:<>
   <button type="button" className="video-format-trigger" ref={trigger} aria-haspopup="listbox" aria-expanded={open} aria-controls={list} aria-labelledby={label+' '+list+'-value'} disabled={disabled} onClick={()=>{setActive(Math.max(0,formats.findIndex(f=>f.id===value)));setOpen(v=>!v);}} onKeyDown={e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setActive(Math.max(0,formats.findIndex(f=>f.id===value)));setOpen(true);}}}><span id={list+'-value'} className="video-format-value">{description}</span><DownloadGlyph name="chevron"/></button>
   {open&&<div id={list} role="listbox" aria-labelledby={label} className="video-format-options" onKeyDown={e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);trigger.current?.focus();}
    else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();setActive(i=>e.key==='Home'?0:e.key==='End'?formats.length-1:(i+(e.key==='ArrowDown'?1:-1)+formats.length)%formats.length);}
    else if(e.key==='Tab')setOpen(false);
   }}>{formats.map((f,index)=><button type="button" role="option" key={f.id} data-format-index={index} aria-selected={value===f.id} tabIndex={active===index?0:-1} onFocus={()=>setActive(index)} onClick={()=>choose(f.id)}><span className="video-format-option-copy"><strong>{f.label}</strong><small>{videoFormatSize(f)}</small></span>{value===f.id&&<DownloadGlyph name="check"/>}</button>)}</div>}
  </>}
 </div>;
}
type Target={id:string;title:string;url:string;attributes?:Record<string,unknown>;record_type?:string};
export function VideoDownloadButton({item}:{item:Target}){
  const tr=useText();

 const [open,setOpen]=useState(false),[verified,setVerified]=useState('');const slot=useRef<HTMLSpanElement>(null);
 const known=videoDownloadUrl(item),inspect=needsXMediaInspection(item),key=item.id+':'+item.url;
 useEffect(()=>{if(known||!inspect)return;let alive=true;const element=slot.current?.closest('article')||slot.current;if(!element)return;
  const observer=new IntersectionObserver(entries=>{if(!entries.some(e=>e.isIntersecting))return;observer.disconnect();void requestVideoPresence(item.id,item.url).then(result=>{if(alive&&result.video)setVerified(key);});},{rootMargin:'100px'});observer.observe(element);return()=>{alive=false;observer.disconnect();};
 },[known,inspect,key,item.id,item.url]);
 if(!known&&(!inspect||verified!==key))return inspect?<span ref={slot} className="video-download-slot"/>:null;
 return <><button type="button" className="video-download-trigger app-action" onClick={()=>setOpen(true)}><DownloadGlyph name="download"/>{tr("下载视频")}</button>{open&&<VideoDownloadPanel item={item} onClose={()=>setOpen(false)}/>}</>;
}
export function VideoDownloadPanel({item,onClose,onTranscript}:{item:Target;onClose:()=>void;onTranscript?:()=>void}){
  const tr=useText();

 const panel=useRef<HTMLElement>(null),overlay=useRef<HTMLDivElement>(null),abort=useRef<AbortController|null>(null),objectUrl=useRef(''),closeTimer=useRef<ReturnType<typeof setTimeout>|null>(null),close=useRef(onClose);
 const sheetTouch=useRef<{id:number;y:number}|null>(null);
 close.current=onClose;
 const heading=useId(),description=useId(),[mounted,setMounted]=useState(false),[closing,setClosing]=useState(false),[info,setInfo]=useState<VideoDownloadInfo|null>(null),[selected,setSelected]=useState(''),[kind,setKind]=useState<'video'|'audio'>('video');
 const [phase,setPhase]=useState<'loading'|'ready'|'downloading'|'prepared'|'error'>('loading'),[error,setError]=useState(''),[received,setReceived]=useState(0),[total,setTotal]=useState(0);
 const [file,setFile]=useState<File|null>(null),[fileUrl,setFileUrl]=useState(''),[shareable,setShareable]=useState(false),[mobile,setMobile]=useState(false);
 function dismiss(){if(closeTimer.current!==null)return;abort.current?.abort();setClosing(true);closeTimer.current=setTimeout(()=>close.current(),window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:160);}
 async function prepare(){
  abort.current?.abort();const controller=new AbortController();abort.current=controller;setPhase('loading');setError('');
  try{const response=await fetch('/api/video-download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'prepare'}),signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error||tr("暂时无法获取下载文件"));if(controller.signal.aborted)return;
   setInfo(data);const first=data.formats.find((f:VideoFormat)=>!f.audioOnly)||data.formats[0];setSelected(first.id);setKind(first.audioOnly?'audio':'video');setPhase('ready');
  }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'读取失败，请重试');setPhase('error');}}
 }
 useEffect(()=>{setMobile(matchMedia('(hover: none) and (pointer: coarse)').matches);setMounted(true);},[]);
 useEffect(()=>{
  if(!mounted)return;
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay.current).map(el=>({el,inert:el.inert}));
  for(const {el} of background)el.inert=true;document.body.style.overflow='hidden';panel.current?.focus({preventScroll:true});void prepare();
  return ()=>{abort.current?.abort();if(closeTimer.current)clearTimeout(closeTimer.current);if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);for(const {el,inert} of background)el.inert=inert;document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
 // The parent keys each panel to a single bookmark; only the portal mount begins its lifecycle.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[mounted]);
 useEffect(()=>{if(mounted&&panel.current&&!panel.current.contains(document.activeElement))panel.current.focus({preventScroll:true});},[phase,mounted]);
 // LightVid also derives MP3 estimates from media duration when the extractor has no duration.
 const mp3=info?.formats.find(f=>f.id===mp3FormatId);
 useEffect(()=>{
  if(!mounted||!mp3||mp3.size||mp3.requiresConversion===false)return;
  const media=document.createElement('video');media.preload='metadata';media.muted=true;media.playsInline=true;media.hidden=true;
  let finished=false;const timer=setTimeout(cleanup,12000);
  function cleanup(){if(finished)return;finished=true;clearTimeout(timer);media.onloadedmetadata=null;media.onerror=null;media.removeAttribute('src');media.load();media.remove();}
  media.onloadedmetadata=()=>{const seconds=media.duration,bytes=estimateMp3Bytes(seconds);if(bytes)setInfo(current=>current?{...current,duration:seconds,formats:current.formats.map(f=>f.id===mp3FormatId&&!f.size?{...f,size:bytes,sizeEstimated:true}:f)}:current);cleanup();};
  media.onerror=cleanup;media.src='/api/video-download?operation=metadata&id='+encodeURIComponent(item.id);panel.current?.appendChild(media);media.load();return cleanup;
 },[mounted,mp3?.size,mp3?.requiresConversion,item.id,Boolean(mp3)]);
 function clearFile(){if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setFile(null);setFileUrl('');}
 function choose(value:'video'|'audio'){if(value===kind)return;clearFile();setKind(value);setSelected(info?.formats.find(f=>f.audioOnly===(value==='audio'))?.id||'');setPhase('ready');setError('');}
 async function download(){
  clearFile();const controller=new AbortController();abort.current=controller;setPhase('downloading');setReceived(0);setTotal(0);setError('');
  try{
   const response=await fetch('/api/video-download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'download',format:selected}),signal:controller.signal});
   if(!response.ok){const data=await response.json();throw Error(data.error||'下载未能完成');}if(!response.body)throw Error('没有读取到文件');
   setTotal(Number(response.headers.get('content-length')||0));const reader=response.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let bytes=0;
   while(true){const next=await reader.read();if(next.done)break;bytes+=next.value.byteLength;if(bytes>videoDownloadLimit){await reader.cancel();throw Error('文件超过 200 MB');}parts.push(new Uint8Array(next.value));setReceived(bytes);}
   if(controller.signal.aborted)return;if(!bytes)throw Error('文件为空，请重试');
   const format=info?.formats.find(f=>f.id===selected);if(!format)throw Error('请重新选择格式');
   const value=new File(parts,downloadFilename(info?.title||item.title,format.ext),{type:downloadMediaType(format,response.headers.get('content-type'))});
   objectUrl.current=URL.createObjectURL(value);setFileUrl(objectUrl.current);setFile(value);setShareable(Boolean(navigator.canShare?.({files:[value]})));setInfo(current=>current?{...current,formats:current.formats.map(f=>f.id===selected?{...f,size:value.size,sizeEstimated:false}:f)}:current);setPhase('prepared');
  }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'下载未能完成，请重试');setPhase('ready');}}
 }
 async function share(){if(!file)return;setError('');try{await navigator.share({files:[file],title:file.name});}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setError(kind==='video'?'未能打开系统保存面板，请重试。打开后选择“存储视频”保存到相册。':'未能打开系统保存面板，请重试。');}}
 const formats=info?.formats.filter(f=>f.audioOnly===(kind==='audio'))||[],busy=phase==='loading'||phase==='downloading',progress=total>0?Math.min(100,Math.round(received/total*100)):undefined;
 if(!mounted)return null;
 return createPortal(<div ref={overlay} className="video-download-overlay" data-closing={closing} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
  <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={heading} aria-describedby={description} tabIndex={-1} className="video-download-panel" data-phase={phase} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}
   if(e.key==='Tab'){
    const controls=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length>0),first=controls[0],last=controls.at(-1);
    if(!first){e.preventDefault();return;}if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  }}>
   <header onPointerDown={e=>{if(e.pointerType==='touch'&&!((e.target as HTMLElement).closest('button'))){sheetTouch.current={id:e.pointerId,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);}}} onPointerUp={e=>{const start=sheetTouch.current;sheetTouch.current=null;if(start?.id===e.pointerId&&e.clientY-start.y>65)dismiss();}} onPointerCancel={()=>{sheetTouch.current=null;}}><div className="video-download-heading"><span className="video-download-emblem"><DownloadGlyph name="download"/></span><h2 id={heading}>{kind==='audio'?tr("下载音频"):tr("下载视频")}</h2></div><button type="button" className="video-download-close app-icon-button" aria-label="关闭下载" onClick={dismiss}><DownloadGlyph name="close"/></button></header>
   <p id={description} className="video-download-title" title={info?.title||item.title}>{info?.title||item.title}</p>
   <div className="video-download-content" aria-busy={busy}>
    {phase==='loading'?<div className="video-download-loading"><div className="video-download-state" role="status"><AiSignal state="thinking" size={22}/><span>{tr("正在读取视频")}<small>{tr("查找可用的下载格式")}</small></span></div><div className="video-download-skeleton" aria-hidden="true"><i/><i/></div></div>:phase==='error'?<div className="video-download-failure"><div className="video-download-state" role="alert"><span className="video-download-state-icon"><DownloadGlyph name="alert"/></span><span>{tr("暂时无法获取下载文件")}</span></div><div className="video-download-recovery"><a className="video-download-primary" href={lightvidHandoff(item.url)} target="_blank" rel="noopener noreferrer">{tr("前往")} <LightvidBrand/><DownloadGlyph name="arrow"/></a><button type="button" className="video-download-secondary" onClick={()=>void prepare()}>{tr("重试")}</button></div></div>:<>
     {info&&<><div className="video-download-kinds" role="group" aria-label="下载类型" data-kind={kind}><i aria-hidden="true"/><button type="button" aria-pressed={kind==='video'} disabled={busy} onClick={()=>choose('video')}><DownloadGlyph name="video"/>{tr("视频")}</button><button type="button" aria-pressed={kind==='audio'} disabled={busy} onClick={()=>choose('audio')}><DownloadGlyph name="audio"/>{tr("音频")}{mp3?.size&&<small>{videoFormatSize(mp3)}</small>}</button></div>
      {formats.length>0?<FormatPicker key={kind} formats={formats} value={selected} disabled={busy} onChange={id=>{clearFile();setSelected(id);setPhase('ready');setError('');}}/>:<p className="video-download-empty">{kind==='audio'?tr("这个来源没有独立音频文件。"):tr("这个来源没有可直接下载的完整视频。")}</p>}
     </>}
     {error&&<p className="video-download-error" role="alert">{error.replace(/(?:可|请)前往.*$/,'').trim()}</p>}
     <div className="video-download-actions" key={phase}>
      {phase==='downloading'?<div className="video-download-progress"><div className="video-download-transfer"><AiSignal state="thinking" size={20}/><span role="status">{received?tr("正在传输文件"):kind==='audio'?tr("正在提取 MP3 音频"):tr("正在连接视频来源")}<small>{received?fileSize(received)+(total?' / '+fileSize(total):''):kind==='audio'?tr("提取完成后即可保存到本地"):tr("正在建立下载连接")}</small></span><b>{progress!==undefined?progress+'%':''}</b></div><div role="progressbar" aria-label="文件传输进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="video-download-track" data-indeterminate={progress===undefined}><i style={{'--download-progress':(progress||0)+'%'} as CSSProperties}/></div><button type="button" className="video-download-cancel" onClick={()=>{abort.current?.abort();setPhase('ready');}}>{tr("取消下载")}</button></div>:phase==='prepared'?<div className="video-download-save"><div className="video-download-complete" role="status"><span><DownloadGlyph name="check"/></span><div>{tr("下载完成")}<small>{file?fileSize(file.size)+' · '+file.name.split('.').at(-1)?.toUpperCase():''}</small></div></div>{mobile&&shareable?<button type="button" className="video-download-primary" onClick={()=>void share()}><DownloadGlyph name="download"/>{kind==='video'?tr("保存到相册"):tr("保存音频")}</button>:mobile&&kind==='video'?<><a className="video-download-primary" href={fileUrl} target="_blank" rel="noopener noreferrer"><DownloadGlyph name="video"/>{tr("打开视频")}</a><p className="video-download-error" role="status">{tr("当前浏览器不支持系统相册分享。打开视频后，可使用浏览器的分享菜单保存。")}</p></>:<a className="video-download-primary" href={fileUrl} download={file?.name}><DownloadGlyph name="download"/>{tr("保存到本地")}</a>}</div>:formats.length>0&&<button type="button" className="video-download-primary" onClick={()=>void download()}><DownloadGlyph name="download"/>{tr("下载")}{kind==='audio'?tr("音频"):tr("视频")}</button>}
     </div>
    </>}
   </div>
   {onTranscript&&<button type="button" className="video-download-secondary" disabled={phase==='downloading'} onClick={onTranscript}>{tr("提取视频文案")}</button>}
   {phase!=='error'&&<footer><a className="video-download-credit" href={lightvidHandoff(item.url)} target="_blank" rel="noopener noreferrer">{tr("由")} <LightvidBrand/> {tr("提供支持")}<DownloadGlyph name="arrow"/></a></footer>}
  </section>
 </div>,document.body);
}
