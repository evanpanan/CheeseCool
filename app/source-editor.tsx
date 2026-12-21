'use client';
import {useText} from '@/app/language';
import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './title-editor.css';
import './source-editor.css';
import {waitTranscript,requestTranscript,transcriptProgress,type TranscriptProgress} from '@/lib/transcript-client';
export type SourceEditorItem={id:string;title:string;url:string;video?:boolean};
export function SourceEditor({item,draft,onDraft,onClose,onSaved,titleDraft,onTitleDraft,mode='edit'}:{mode?:'supplement'|'notes'|'edit';titleDraft?:string;onTitleDraft?:(text:string)=>void;item:SourceEditorItem;draft:string;onDraft:(text:string)=>void;onClose:()=>void;onSaved:(data?:{id:string;title:string;title_edited_at:string;renamed?:boolean})=>void}){
  const tr=useText();

 const [mounted,setMounted]=useState(false),[value,setValue]=useState(draft),[title,setTitle]=useState(titleDraft??item.title),[busy,setBusy]=useState(false),[error,setError]=useState(''),[extracting,setExtracting]=useState(false),[transcriptNote,setTranscriptNote]=useState('');
 const overlay=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),field=useRef<HTMLTextAreaElement>(null),pending=useRef(false),alive=useRef(true),controller=useRef<AbortController|null>(null);
 const heading=useId(),label=useId(),help=useId(),errorId=useId(),isEdit=mode==='edit',isNotes=mode!=='supplement',limit=mode==='notes'?10000:500000,cleanTitle=title.replace(/\s+/gu,' ').trim(),titleCount=Array.from(cleanTitle).length,titleValid=!isEdit||title===item.title||(titleCount>0&&titleCount<=240),valid=titleValid&&(isNotes?value.length<=limit:value.trim().length>=8&&value.length<=limit);
 useEffect(()=>{alive.current=true;setMounted(true);return()=>{alive.current=false;controller.current?.abort();};},[]);
 useEffect(()=>{
  if(!mounted)return;
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay.current).map(el=>({el,inert:el.inert}));
  background.forEach(({el})=>{el.inert=true;});document.body.style.overflow='hidden';
  if(matchMedia('(pointer:coarse)').matches)panel.current?.focus({preventScroll:true});else field.current?.focus({preventScroll:true});
  return()=>{background.forEach(({el,inert})=>{el.inert=inert;});document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[mounted]);
 function received(data:TranscriptProgress){
  if(typeof data.text==='string'&&data.text.trim()){
   const next=value.trim().endsWith(data.text.trim())?value:value.trim()?value+'\n\n'+data.text:data.text;setValue(next);onDraft(next);
   setTranscriptNote(data.coverage==='partial'||data.status==='failed'||data.status==='cancelled'?'已追加部分文案，请核对缺失内容后保存。':data.coverage==='unknown'?'文案已提取，完整性尚未确认，请核对后保存。':'文案已提取，请核对后保存。');
  }else setTranscriptNote(data.status==='cancelled'?'转写已停止，原有草稿已保留。':'暂未提取到文案，原有草稿已保留。');
  if(data.error)setError(data.error);
 }
 async function extract(){
  if(pending.current)return;pending.current=true;setExtracting(true);setError('');setTranscriptNote('正在提交转写任务…关闭窗口后任务仍会继续，可再次提取查看结果。');const abort=new AbortController();controller.current=abort;
  try{const data=await waitTranscript(item.id,abort.signal,data=>{if(alive.current)setTranscriptNote(transcriptProgress(data));});if(alive.current&&!abort.signal.aborted)received(data);}
  catch(e){if(alive.current&&!abort.signal.aborted)setError(e instanceof Error&&e.name!=='TypeError'?e.message:'连接暂时失败，转写任务可能仍在继续，请再次提取查看。');}
  finally{if(controller.current===abort){pending.current=false;if(alive.current)setExtracting(false);}}
 }
 async function cancelTranscript(){
  controller.current?.abort();const abort=new AbortController();controller.current=abort;setError('');setTranscriptNote('正在停止转写…');
  try{const data=await requestTranscript(item.id,'cancel',abort.signal);if(alive.current)received(data);}
  catch(e){if(alive.current&&!abort.signal.aborted)setError(e instanceof Error?e.message:'停止结果尚未确认，请再次查询');}
  finally{if(controller.current===abort){pending.current=false;if(alive.current)setExtracting(false);}}
 }
 async function save(){
  if(pending.current)return;if(!valid){setError(!titleValid?(titleCount?'标题最多 240 个字':'标题不能为空'):value.length>limit?'内容超过长度限制':'请粘贴至少 8 个字符的原文');return;}
  pending.current=true;setBusy(true);setError('');const abort=new AbortController();controller.current=abort;
  try{
   const response=await fetch('/api/bookmarks/'+encodeURIComponent(item.id)+'/annotations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(isNotes?{operation:'notes',notes:value,...(isEdit&&title!==item.title?{title:cleanTitle}:{})}:{operation:'supplement',content:value}),signal:AbortSignal.any([abort.signal,AbortSignal.timeout(30000)])});
   const data=await response.json();if(!response.ok)throw Error(data.error||'内容未能保存，请重试');if(data.id!==item.id)throw Error('保存结果需要核对，请刷新后查看，当前草稿已保留');
   if(alive.current)onSaved(data);
  }catch(e){if(alive.current&&!abort.signal.aborted)setError(e instanceof Error?(e.name==='TimeoutError'?'保存超时，草稿已保留，请重试':e.name==='TypeError'?'连接暂时失败，草稿已保留，请重试':e.message):'内容未能保存，请重试');}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 if(!mounted)return null;
 return createPortal(<div ref={overlay} className="title-editor-overlay source-editor-overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={panel} className="title-editor-panel source-editor-panel" role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)onClose();}
   if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();void save();}
   if(e.key==='Tab'){const controls=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')],first=controls[0],last=controls.at(-1);if(!first){e.preventDefault();return;}if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  }}>
   <header><h2 id={heading}>{isEdit?tr("编辑标题与笔记"):isNotes?tr("我的笔记"):tr("补充原文")}</h2><button type="button" className="title-editor-close app-icon-button" aria-label={isEdit?tr("关闭编辑"):isNotes?'关闭我的笔记':'关闭补充原文'} disabled={busy} onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header>
   {!isEdit&&<p className="source-editor-context" title={item.title}>{item.title}</p>}
   <form onSubmit={e=>{e.preventDefault();void save();}}>
    {isEdit&&<div className="unified-title-field"><label htmlFor={heading+'-title'}>{tr("标题")}</label><input id={heading+'-title'} value={title} maxLength={1000} disabled={busy||extracting} onChange={e=>{setTitle(e.target.value);onTitleDraft?.(e.target.value);setError('');}}/><small>{titleCount} / 240</small></div>}
    {item.video&&(isEdit||!isNotes)&&<div className="source-transcript-tools"><button className="app-action" type="button" disabled={busy||extracting} aria-busy={extracting} onClick={()=>void extract()}><img src="/lightvid-mark.svg" width={16} height={16} alt=""/>{extracting?'正在提取文案…':tr("提取视频文案")}</button>{extracting&&<button className="app-action" type="button" onClick={()=>void cancelTranscript()}>{tr("停止转写")}</button>}<p role="status">{transcriptNote}</p></div>}
    <label id={label} htmlFor={heading+'-content'}>{isEdit?tr("我的笔记"):isNotes?tr("记录你的想法"):tr("补充内容")}</label>
    <textarea ref={field} id={heading+'-content'} aria-labelledby={label} aria-describedby={help+(error?' '+errorId:'')} aria-invalid={Boolean(error)} rows={9} placeholder={isNotes?tr("记录想法、补充正文，或粘贴视频文案…"):'粘贴你能阅读的正文、视频字幕或转写内容…'} value={value} disabled={busy||extracting} onChange={e=>{setValue(e.target.value);onDraft(e.target.value);setError('');}}/>
    <div className="title-editor-hint" id={help}><span>{isNotes?'默认私密，分享时可选择包含；保存不会重新读取链接':'追加到详情并保留日期，不重新读取链接'}</span><span data-invalid={value.length>limit}>{value.length.toLocaleString()} / {limit.toLocaleString()}</span></div>
    <p className="title-editor-error" id={errorId} role="alert">{error}</p>
    <footer><button type="button" className="app-action" disabled={busy} onClick={onClose}>{tr("取消")}</button><button type="submit" className="app-action" data-emphasis="primary" disabled={busy||extracting||!valid} aria-busy={busy}>{busy?tr("正在保存…"):isEdit?tr("保存"):isNotes?tr("保存笔记"):tr("添加补充")}</button></footer>
   </form>
  </section>
 </div>,document.body);
}
