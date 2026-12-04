'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './title-editor.css';
import './source-editor.css';
import {lightvidTranscriptHandoff} from '@/lib/video-download';
export type SourceEditorItem={id:string;title:string;url:string;video?:boolean};
export function SourceEditor({item,draft,onDraft,onClose,onSaved}:{item:SourceEditorItem;draft:string;onDraft:(text:string)=>void;onClose:()=>void;onSaved:()=>void}){
 const [mounted,setMounted]=useState(false),[value,setValue]=useState(draft),[busy,setBusy]=useState(false),[error,setError]=useState(''),[extracting,setExtracting]=useState(false),[transcriptNote,setTranscriptNote]=useState(''),[handoff,setHandoff]=useState(false);
 const overlay=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),field=useRef<HTMLTextAreaElement>(null),pending=useRef(false),alive=useRef(true),controller=useRef<AbortController|null>(null);
 const heading=useId(),label=useId(),help=useId(),errorId=useId(),valid=value.trim().length>=8&&value.length<=500000;
 useEffect(()=>{alive.current=true;setMounted(true);return()=>{alive.current=false;controller.current?.abort();};},[]);
 useEffect(()=>{
  if(!mounted)return;
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay.current).map(el=>({el,inert:el.inert}));
  background.forEach(({el})=>{el.inert=true;});document.body.style.overflow='hidden';
  if(matchMedia('(pointer:coarse)').matches)panel.current?.focus({preventScroll:true});else field.current?.focus({preventScroll:true});
  return()=>{background.forEach(({el,inert})=>{el.inert=inert;});document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[mounted]);
 async function extract(){
  if(pending.current)return;pending.current=true;setExtracting(true);setError('');setHandoff(false);const abort=new AbortController();controller.current=abort;
  try{
   const response=await fetch('/api/video-download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'transcript'}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(65000)])});
   const data=await response.json();if(!response.ok)throw Error(data.error||'文案提取失败，请重试');
   if(!alive.current)return;
   if(typeof data.text==='string'&&data.text.trim()){
    // Keep the user's draft intact; extraction never saves or replaces existing source automatically.
    const next=value.trim().endsWith(data.text.trim())?value:value.trim()?value+'\n\n'+data.text:data.text;setValue(next);onDraft(next);
    setTranscriptNote(data.coverage==='partial'?'已追加部分字幕，请核对缺失内容后保存。':data.coverage==='unknown'?'字幕已提取，完整性尚未确认，请核对后保存。':'字幕已提取，请核对后保存。');
   }else{setHandoff(true);setTranscriptNote('未找到可读取的字幕，可前往轻影转写语音，再将文案粘贴到这里。');}
  }catch(e){if(alive.current&&!abort.signal.aborted)setError(e instanceof Error&&e.name!=='TypeError'?e.message:'提取暂时失败，请重试');}
  finally{pending.current=false;if(alive.current)setExtracting(false);}
 }
 async function save(){
  if(pending.current)return;if(!valid){setError(value.length>500000?'正文最多 50 万字符':'请粘贴至少 8 个字符的原文');return;}
  pending.current=true;setBusy(true);setError('');const abort=new AbortController();controller.current=abort;
  try{
   const response=await fetch('/api/capture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,url:item.url,title:item.title,content:value,html:''}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(30000)])});
   const data=await response.json();if(!response.ok)throw Error(data.error||'原文未能保存，请重试');if(data.id!==item.id)throw Error('保存结果需要核对，请刷新后查看，当前草稿已保留');
   if(alive.current)onSaved();
  }catch(e){if(alive.current&&!abort.signal.aborted)setError(e instanceof Error?(e.name==='TimeoutError'?'保存超时，草稿已保留，请重试':e.name==='TypeError'?'连接暂时失败，草稿已保留，请重试':e.message):'原文未能保存，请重试');}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 if(!mounted)return null;
 return createPortal(<div ref={overlay} className="title-editor-overlay source-editor-overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={panel} className="title-editor-panel source-editor-panel" role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)onClose();}
   if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();void save();}
   if(e.key==='Tab'){const controls=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),textarea:not(:disabled),a[href]')],first=controls[0],last=controls.at(-1);if(!first){e.preventDefault();return;}if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  }}>
   <header><h2 id={heading}>补充原文</h2><button type="button" className="title-editor-close app-icon-button" aria-label="关闭补充原文" disabled={busy} onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header>
   <p className="source-editor-context" title={item.title}>{item.title}</p>
   <form onSubmit={e=>{e.preventDefault();void save();}}>
    {item.video&&<div className="source-transcript-tools"><button className="app-action" type="button" disabled={busy||extracting} aria-busy={extracting} onClick={()=>void extract()}><img src="/lightvid-mark.svg" width={16} height={16} alt=""/>{extracting?'正在提取字幕…':'提取视频文案'}</button>{handoff&&<a href={lightvidTranscriptHandoff(item.url)} target="_blank" rel="noopener noreferrer">前往轻影转写 ↗</a>}<p role="status">{transcriptNote}</p></div>}
    <label id={label} htmlFor={heading+'-content'}>原文内容</label>
    <textarea ref={field} id={heading+'-content'} aria-labelledby={label} aria-describedby={help+(error?' '+errorId:'')} aria-invalid={Boolean(error)} rows={9} placeholder="粘贴你能阅读的正文、视频字幕或转写内容…" value={value} disabled={busy||extracting} onChange={e=>{setValue(e.target.value);onDraft(e.target.value);setError('');}}/>
    <div className="title-editor-hint" id={help}><span>保存后更新摘要与关联</span><span data-invalid={value.length>500000}>{value.length.toLocaleString()} / 500,000</span></div>
    <p className="title-editor-error" id={errorId} role="alert">{error}</p>
    <footer><button type="button" className="app-action" disabled={busy} onClick={onClose}>取消</button><button type="submit" className="app-action" data-emphasis="primary" disabled={busy||extracting||!valid} aria-busy={busy}>{busy?'正在保存…':'保存原文'}</button></footer>
   </form>
  </section>
 </div>,document.body);
}
