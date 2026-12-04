'use client';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {trackOverlayViewport} from '@/lib/workspace-viewport';
import {exportLimit,formatBookmarkExport,type ExportBundle,type ExportMode} from '@/lib/bookmark-export';
import './title-editor.css';
import './bookmark-export.css';
export type ExportTarget={id:string;title:string};
export function BookmarkExport({item,candidates,initialMode,onClose}:{item:ExportTarget;candidates:ExportTarget[];initialMode:ExportMode;onClose:()=>void}){
 const[ready,setReady]=useState(false),[mode,setMode]=useState<ExportMode>(initialMode),[ids,setIds]=useState([item.id]),[includeOriginal,setIncludeOriginal]=useState(true),[includeNotes,setIncludeNotes]=useState(false),[goal,setGoal]=useState(''),[expanded,setExpanded]=useState(false),[query,setQuery]=useState('');
 const[bundle,setBundle]=useState<ExportBundle|null>(null),[loadedOptions,setLoadedOptions]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[retry,setRetry]=useState(0),[acting,setActing]=useState(false);
 const overlay=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),preview=useRef<HTMLTextAreaElement>(null),alive=useRef(true);const heading=useId(),previewLabel=useId(),selection=useId();
 const key=ids.join(','),requestKey=key+':'+includeOriginal+':'+includeNotes,canShare=ready&&typeof navigator.share==='function',text=useMemo(()=>bundle&&loadedOptions===requestKey?formatBookmarkExport(bundle,mode,goal):'',[bundle,mode,goal,loadedOptions,requestKey]);
 const choices=candidates.filter(candidate=>candidate.id!==item.id&&candidate.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0,20);
 useEffect(()=>{alive.current=true;setReady(true);return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(ready&&overlay.current)return trackOverlayViewport(window,document,overlay.current);},[ready]);
 useEffect(()=>{
  if(!ready)return;const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
  const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay.current).map(el=>({el,inert:el.inert}));background.forEach(({el})=>{el.inert=true;});document.body.style.overflow='hidden';panel.current?.focus({preventScroll:true});
  return()=>{background.forEach(({el,inert})=>{el.inert=inert;});document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[ready]);
 useEffect(()=>{
  const controller=new AbortController();let current=true;setLoading(true);setError('');setBundle(null);
  void fetch('/api/bookmark-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:key.split(','),includeOriginal,includeNotes}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])}).then(async response=>{
   const data=await response.json();if(!response.ok)throw Error(data.error||'资料暂时无法读取，请重试');
   if(!Array.isArray(data.items)||!Array.isArray(data.warnings)||data.warnings.some((value:unknown)=>typeof value!=='string')||data.items.length!==key.split(',').length||new Set(data.items.map((value:{id:string})=>value.id)).size!==key.split(',').length||data.items.some((value:{id:string;title:unknown;summary:unknown;scope:unknown;tags:unknown})=>!key.split(',').includes(value.id)||typeof value.title!=='string'||typeof value.summary!=='string'||typeof value.scope!=='string'||!Array.isArray(value.tags)))throw Error('资料内容发生变化，请重新读取');
   if(current){setBundle(data);setLoadedOptions(requestKey);}
  }).catch(e=>{if(current&&!controller.signal.aborted)setError(e instanceof Error&&e.name==='TimeoutError'?'资料读取超时，请重试':e instanceof Error&&e.name!=='TypeError'?e.message:'连接暂时失败，请重试');}).finally(()=>{if(current)setLoading(false);});
  return()=>{current=false;controller.abort();};
 },[key,includeOriginal,includeNotes,retry,requestKey]);
 useEffect(()=>{setNotice('');},[text,key,includeNotes,includeOriginal]);
 function select(id:string,checked:boolean){if(checked&&ids.length>=exportLimit){setNotice('一次最多选择 10 条芝士');return;}setIds(current=>checked?[...current,id]:current.filter(value=>value!==id));}
 async function copy(sharing=false){
  if(!text||loading||acting)return;setNotice('');setActing(true);
  try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText(text);if(alive.current)setNotice(sharing?'分享内容已复制':'已复制，可粘贴给 AI');}
  catch{if(alive.current){preview.current?.focus({preventScroll:true});preview.current?.select();setNotice('未能自动复制，已选中文本，请长按或按 Ctrl / ⌘ + C 复制');}}
  finally{if(alive.current)setActing(false);}
 }
 async function share(){
  if(!text||loading||acting)return;if(typeof navigator.share!=='function'){await copy(true);return;}
  setNotice('');setActing(true);
  try{await navigator.share({title:bundle?.items.length===1?bundle.items[0].title:'CheeseCool 资料包',text});if(alive.current)setNotice('已交给系统分享');}
  catch(e){if(alive.current&&!(e instanceof Error&&e.name==='AbortError'))setNotice('系统分享暂不可用，可复制资料或导出 Markdown');}
  finally{if(alive.current)setActing(false);}
 }
 function download(){if(!text)return;const blob=new Blob([text],{type:'text/markdown;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cheesecool-'+(mode==='ai'?'ai-reference':'share')+'.md';a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);setNotice('Markdown 文件已交给浏览器下载');}
 if(!ready)return null;
 return createPortal(<div ref={overlay} className="title-editor-overlay bookmark-export-overlay" onClick={e=>{if(e.target===e.currentTarget&&!acting)onClose();}}>
  <section ref={panel} className="title-editor-panel bookmark-export-panel" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={heading} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!acting)onClose();}
   if(e.key==='Tab'){const controls=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled)')].filter(el=>el.getClientRects().length>0),first=controls[0],last=controls.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
  }}>
   <header><h2 id={heading}>{mode==='ai'?'复制给 AI':'分享资料'}</h2><button type="button" className="title-editor-close app-icon-button" aria-label="关闭资料导出" disabled={acting} onClick={onClose}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header>
   <div className="bookmark-export-scroll">
    <p className="bookmark-export-context">{bundle?.items.find(value=>value.id===item.id)?.title||item.title}</p>
    <div className="bookmark-export-modes" aria-label="资料用途"><button type="button" aria-pressed={mode==='ai'} disabled={acting} onClick={()=>setMode('ai')}>给 AI 参考</button><button type="button" aria-pressed={mode==='share'} disabled={acting} onClick={()=>setMode('share')}>分享给别人</button></div>
    <div className="bookmark-export-options"><label><input type="checkbox" checked={includeOriginal} disabled={acting} onChange={e=>setIncludeOriginal(e.target.checked)}/>包含正文摘录</label><label><input type="checkbox" checked={includeNotes} disabled={acting} onChange={e=>setIncludeNotes(e.target.checked)}/>包含附加笔记</label></div>
    {includeNotes&&<p className="bookmark-export-private">已选择包含附加笔记，请在分享前核对。</p>}
    {candidates.length>1&&<div className="bookmark-export-selection"><button type="button" className="bookmark-export-disclosure" disabled={acting} aria-expanded={expanded} aria-controls={selection} onClick={()=>setExpanded(value=>!value)}>添加其他芝士 <span>已选 {ids.length} / {exportLimit}</span><span aria-hidden="true">{expanded?'−':'＋'}</span></button>{expanded&&<div id={selection}><label className="bookmark-export-search">搜索当前视图中的芝士<input type="search" disabled={acting} value={query} onChange={e=>setQuery(e.target.value)} placeholder="输入标题查找…"/></label><div className="bookmark-export-choices">{choices.map(candidate=><label key={candidate.id}><input type="checkbox" checked={ids.includes(candidate.id)} disabled={acting||!ids.includes(candidate.id)&&ids.length>=exportLimit} onChange={e=>select(candidate.id,e.target.checked)}/><span>{candidate.title}</span></label>)}{!choices.length&&<p>没有匹配的芝士</p>}</div><p className="bookmark-export-note">展示前 20 条匹配结果，可搜索更多；同选资料不代表已验证关联。</p></div>}</div>}
    {mode==='ai'&&<label className="bookmark-export-goal">你想让 AI 做什么 <span>可选</span><input disabled={acting} value={goal} maxLength={2000} placeholder="例如：参考这些资料，设计一个移动端页面" onChange={e=>setGoal(e.target.value)}/></label>}
    <div className="bookmark-export-preview-heading"><label id={previewLabel} htmlFor={previewLabel+'-text'}>内容预览</label><span>{loading?'正在读取…':Array.from(text).length.toLocaleString()+' 字符'}</span>{mode==='share'&&canShare&&<button type="button" className="app-icon-button bookmark-export-save" disabled={!text||loading||acting} aria-label="导出 Markdown 文件" title="导出 Markdown" onClick={download}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg></button>}</div>
    {error?<div className="bookmark-export-error" role="alert"><p>{error}</p><button type="button" className="app-action" onClick={()=>setRetry(value=>value+1)}>重新读取</button></div>:<textarea ref={preview} id={previewLabel+'-text'} className="bookmark-export-preview" aria-labelledby={previewLabel} readOnly value={loading?'正在整理所选资料…':text}/>}
   </div>
   <p className="bookmark-export-status" role="status">{notice}</p>
   <footer><button type="button" className="app-action" disabled={!text||loading||acting} onClick={()=>mode==='share'&&canShare?void copy(true):download()}>{mode==='share'&&canShare?'复制资料':'导出 Markdown'}</button><button type="button" className="app-action" data-emphasis="primary" disabled={!text||loading||acting} aria-busy={acting} onClick={()=>void(mode==='ai'?copy():share())}>{acting?'正在处理…':mode==='ai'?'复制给 AI':canShare?'分享资料':'复制资料'}</button></footer>
  </section>
 </div>,document.body);
}
