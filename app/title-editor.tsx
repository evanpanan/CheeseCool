'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import './title-editor.css';
export type RenamedBookmark={id:string;title:string;title_edited_at:string};
export function TitleEditor({item,onClose,onSaved}:{item:{id:string;title:string};onClose:()=>void;onSaved:(item:RenamedBookmark)=>void}){
 const [mounted,setMounted]=useState(false),[value,setValue]=useState(item.title),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const overlay=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),input=useRef<HTMLTextAreaElement>(null),pending=useRef(false),alive=useRef(true),abort=useRef<AbortController|null>(null);
 const heading=useId(),label=useId(),help=useId(),errorId=useId();const clean=value.replace(/\s+/gu,' ').trim(),count=Array.from(clean).length,valid=count>0&&count<=240;
 useEffect(()=>{alive.current=true;setMounted(true);return()=>{alive.current=false;abort.current?.abort();};},[]);
 useEffect(()=>{
  if(!mounted)return;
  const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow,background=[...document.body.children].filter((e):e is HTMLElement=>e instanceof HTMLElement&&e!==overlay.current).map(el=>({el,inert:el.inert}));
  background.forEach(({el})=>{el.inert=true;});document.body.style.overflow='hidden';
  // Mobile keeps the sheet visible before the user chooses to summon the keyboard.
  if(!matchMedia('(pointer:coarse)').matches){input.current?.focus({preventScroll:true});input.current?.select();}else panel.current?.focus({preventScroll:true});
  return()=>{background.forEach(({el,inert})=>{el.inert=inert;});document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[mounted]);
 async function save(){
  if(pending.current)return;if(!valid){setError(count?'标题最多 240 个字':'标题不能为空');input.current?.focus();return;}
  if(clean===item.title){onClose();return;}
  pending.current=true;setBusy(true);setError('');const controller=new AbortController();abort.current=controller;
  try{const response=await fetch('/api/bookmarks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,operation:'rename',title:clean}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});const data=await response.json();if(!response.ok||!data.bookmark)throw Error(data.error||'标题未能保存，请重试');if(alive.current)onSaved(data.bookmark);}
  catch(e){if(alive.current&&!controller.signal.aborted){setError(e instanceof Error?(e.name==='TimeoutError'?'保存超时，请重试':e.name==='TypeError'?'连接暂时失败，请重试':e.message):'标题未能保存，请重试');input.current?.focus({preventScroll:true});}}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 if(!mounted)return null;
 return createPortal(<div ref={overlay} className="title-editor-overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} className="title-editor-panel" onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)onClose();}
   if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){e.preventDefault();void save();}
   if(e.key==='Tab'){const controls=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),textarea:not(:disabled)')],first=controls[0],last=controls.at(-1);if(!first){e.preventDefault();panel.current?.focus();return;}if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
  }}>
   <header><h2 id={heading}>修改标题</h2><button type="button" className="title-editor-close app-icon-button" aria-label="关闭标题编辑" disabled={busy} onClick={onClose}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="m6 6 12 12M6 18 18 6"/></svg></button></header>
   <label id={label} htmlFor={heading+'-input'}>芝士标题</label>
   <textarea ref={input} id={heading+'-input'} aria-labelledby={label} aria-describedby={help+(error?' '+errorId:'')} aria-invalid={Boolean(error)} rows={2} value={value} disabled={busy} onChange={e=>{setValue(e.target.value);setError('');}} enterKeyHint="done"/>
   <div className="title-editor-hint" id={help}><span>简短一点，在星群中更好找</span><span data-invalid={count>240}>{count} / 240</span></div>
   <p id={errorId} className="title-editor-error" role="alert">{error}</p>
   <footer><button type="button" className="app-action" disabled={busy} onClick={onClose}>取消</button><button type="button" className="app-action" data-emphasis="primary" disabled={busy||!valid} aria-busy={busy} onClick={()=>void save()}>{busy?'正在保存…':'保存标题'}</button></footer>
  </section>
 </div>,document.body);
}
