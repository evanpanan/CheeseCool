'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {downloadFilename,lightvidHandoff,videoDownloadLimit,videoDownloadUrl,type VideoDownloadInfo} from '@/lib/video-download';
import './video-download.css';
function LightvidBrand(){return <span className="lightvid-brand"><img src="/lightvid-mark.svg" width={14} height={14} alt=""/>LightVid</span>;}
type Target={id:string;title:string;url:string;attributes?:Record<string,unknown>;record_type?:string};
export function VideoDownloadButton({item}:{item:Target}){
 const [open,setOpen]=useState(false);
 if(!videoDownloadUrl(item))return null;
 return <><button type="button" className="video-download-trigger" onClick={()=>setOpen(true)}>下载视频</button>{open&&<VideoDownloadPanel item={item} onClose={()=>setOpen(false)}/>}</>;
}
export function VideoDownloadPanel({item,onClose}:{item:Target;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),abort=useRef<AbortController|null>(null),objectUrl=useRef('');
 const heading=useId(),[info,setInfo]=useState<VideoDownloadInfo|null>(null),[selected,setSelected]=useState(''),[kind,setKind]=useState<'video'|'audio'>('video');
 const [phase,setPhase]=useState<'loading'|'ready'|'downloading'|'prepared'|'error'>('loading'),[error,setError]=useState(''),[progress,setProgress]=useState(0);
 const [file,setFile]=useState<File|null>(null),[fileUrl,setFileUrl]=useState(''),[shareable,setShareable]=useState(false);
 async function prepare(){
  abort.current?.abort();const controller=new AbortController();abort.current=controller;setPhase('loading');setError('');
  try{const response=await fetch('/api/video-download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'prepare'}),signal:controller.signal});const data=await response.json();if(!response.ok)throw Error(data.error||'暂时无法获取下载文件');if(controller.signal.aborted)return;
   setInfo(data);const first=data.formats.find((f:VideoDownloadInfo['formats'][number])=>!f.audioOnly)||data.formats[0];setSelected(first.id);setKind(first.audioOnly?'audio':'video');setPhase('ready');
  }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'读取失败，请重试');setPhase('error');}}
 }
 useEffect(()=>{
  const element=dialog.current;element?.showModal();void prepare();
  return ()=>{abort.current?.abort();if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);element?.close();};
 // A panel belongs to one immutable bookmark; changing bookmarks mounts a new panel.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 function clearFile(){if(objectUrl.current)URL.revokeObjectURL(objectUrl.current);objectUrl.current='';setFile(null);setFileUrl('');}
 function choose(value:'video'|'audio'){clearFile();setKind(value);setSelected(info?.formats.find(f=>f.audioOnly===(value==='audio'))?.id||'');setPhase('ready');setError('');}
 async function download(){
  clearFile();const controller=new AbortController();abort.current=controller;setPhase('downloading');setProgress(0);setError('');
  try{
   const response=await fetch('/api/video-download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'download',format:selected}),signal:controller.signal});
   if(!response.ok){const data=await response.json();throw Error(data.error||'下载未能完成');}if(!response.body)throw Error('没有读取到文件');
   const total=Number(response.headers.get('content-length')||0),reader=response.body.getReader(),parts:Uint8Array<ArrayBuffer>[]=[];let received=0;
   while(true){const next=await reader.read();if(next.done)break;received+=next.value.byteLength;if(received>videoDownloadLimit){await reader.cancel();throw Error('文件超过 200 MB，请前往 LightVid 处理');}parts.push(new Uint8Array(next.value));setProgress(total?Math.min(100,Math.round(received/total*100)):-Math.round(received/1024/1024));}
   if(controller.signal.aborted)return;if(!received)throw Error('文件为空，请重试');
   const format=info?.formats.find(f=>f.id===selected);if(!format)throw Error('请重新选择格式');
   const value=new File(parts,downloadFilename(info?.title||item.title,format.ext),{type:response.headers.get('content-type')||'application/octet-stream'});
   objectUrl.current=URL.createObjectURL(value);setFileUrl(objectUrl.current);setFile(value);setShareable(Boolean(navigator.canShare?.({files:[value]})));setPhase('prepared');
  }catch(e){if(!controller.signal.aborted){setError(e instanceof Error?e.message:'下载未能完成，请重试');setPhase('ready');}}
 }
 async function share(){if(!file)return;try{await navigator.share({files:[file],title:file.name});}catch(e){if(!(e instanceof Error&&e.name==='AbortError'))setError('系统分享未能打开，请使用“保存到设备”。');}}
 const formats=info?.formats.filter(f=>f.audioOnly===(kind==='audio'))||[],busy=phase==='loading'||phase==='downloading';
 return <dialog ref={dialog} className="video-download-panel" aria-labelledby={heading} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}}} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)onClose();}}}>
  <header><div><span className="video-download-eyebrow">芝士 · 视频</span><h2 id={heading}>下载视频</h2></div><button type="button" className="video-download-close" aria-label="关闭下载" onClick={onClose}>×</button></header>
  <p className="video-download-title">{info?.title||item.title}</p>
  {phase==='loading'?<p className="video-download-state" role="status">正在读取可下载文件…</p>:<>
   {info&&<><div className="video-download-kinds" role="group" aria-label="下载类型"><button type="button" aria-pressed={kind==='video'} disabled={busy} onClick={()=>choose('video')}>视频</button><button type="button" aria-pressed={kind==='audio'} disabled={busy} onClick={()=>choose('audio')}>音频</button></div>
    {formats.length>0?<label className="video-download-format">文件格式<select value={selected} disabled={busy} onChange={e=>{clearFile();setSelected(e.target.value);setPhase('ready');}}>{formats.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>:<p className="video-download-state">{kind==='audio'?'这个来源没有独立音频文件。':'这个来源没有可直接下载的完整视频。'}</p>}
   </>}
   {error&&<p className="video-download-error" role="alert">{phase==='error'?'暂时无法获取下载文件。':error.replace(/(?:可|请)前往.*$/,'').trim()}</p>}
   {phase==='error'&&<div className="video-download-recovery"><a className="video-download-primary" href={lightvidHandoff(item.url)} target="_blank" rel="noopener noreferrer">前往 <LightvidBrand/> ↗</a><button type="button" onClick={()=>void prepare()}>重试</button></div>}
   {phase==='downloading'?<div className="video-download-progress" role="status"><p>正在准备文件{progress>0?` · ${progress}%`:progress<0?` · ${-progress} MB`: '…'}</p>{progress>0&&<progress max={100} value={progress}/>}<button type="button" onClick={()=>{abort.current?.abort();setPhase('ready');}}>取消下载</button></div>:phase==='prepared'?<div className="video-download-save"><p role="status">文件已准备，选择保存方式。</p><a className="video-download-primary" href={fileUrl} download={file?.name}>保存到设备</a>{shareable&&<button type="button" onClick={()=>void share()}>系统分享 / 存储到文件</button>}</div>:formats.length>0&&<button type="button" className="video-download-primary" onClick={()=>void download()}>准备{kind==='audio'?'音频':'视频'}下载</button>}
  </>}
  {phase!=='error'&&<footer><a className="video-download-credit" href={lightvidHandoff(item.url)} target="_blank" rel="noopener noreferrer">由 <LightvidBrand/> 提供支持 ↗</a></footer>}
 </dialog>;
}
