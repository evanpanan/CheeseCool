'use client';
import {useEffect,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {requestCaptureRetry,captureStateStamp} from '@/lib/capture-retry';
import {useWorkspaceActivity} from './workspace-activity';
import {captureNoticeState} from '@/lib/capture-notice';
import {AiSignal} from './ai-signal';
type Notice={trashed?:boolean;token:string;id?:string;title:string;phase:string;message:string;created:number};
export function CaptureNotifications(){
 const router=useRouter(),retrying=useRef(new Set<string>()),retryBaseline=useRef(new Map<string,{stamp:string;started:number}>());
 const {catalog,locateBookmark,firstCaptureId}=useWorkspaceActivity();
 const [notices,setNotices]=useState<Notice[]>([]),[expanded,setExpanded]=useState(false),[held,setHeld]=useState(false);
 const tray=useRef<HTMLElement>(null);
 const noticeIds=notices.map(n=>n.id||'').join(',');
 const stillParsing=notices.some(n=>n.phase==='parsing');
 useEffect(()=>{if(!stillParsing)return;const timer=setInterval(()=>setNotices(old=>old.map(n=>n.phase==='parsing'&&Date.now()-n.created>90000?{...n,phase:'waiting',message:'已保存，仍在等待后台处理'}:n)),10000);return()=>clearInterval(timer)},[stillParsing]);
 useEffect(()=>{function receive(event:Event){const d=(event as CustomEvent).detail;if(!d||typeof d.token!=='string')return;
  if(d.phase==='saving'){setNotices(old=>[{token:d.token,title:String(d.url||'链接'),phase:'saving',message:'正在保存链接',created:Date.now()},...old].slice(0,8));setExpanded(true);}
  else if(d.phase==='result')setNotices(old=>old.map(n=>n.token===d.token?{...n,id:d.id,trashed:d.trashed,phase:d.error?'error':d.duplicate?'complete':'parsing',message:d.error|| (d.duplicate?'已在芝士库，可直接定位':'已保存，正在读取内容')}:n));
 }window.addEventListener('cheesecool:capture',receive);return()=>window.removeEventListener('cheesecool:capture',receive)},[]);
 useEffect(()=>{const byId=new Map(catalog.bookmarks.map(n=>[n.id,n]));setNotices(old=>{let changed=false;const next=old.map(n=>{const item=n.id&&byId.get(n.id);if(n.trashed||!item||n.phase==='saving'||retrying.current.has(n.token))return n;const baseline=retryBaseline.current.get(n.token);if(baseline&&Date.now()-baseline.started<90000&&baseline.stamp===captureStateStamp(item))return n;if(baseline)retryBaseline.current.delete(n.token);const state=captureNoticeState(item);if(n.title===item.title&&n.phase===state.phase&&n.message===state.message)return n;changed=true;return{...n,title:item.title,...state}});return changed?next:old});},[catalog.bookmarks,noticeIds]);
 useEffect(()=>{if(!expanded||held)return;const t=setTimeout(()=>setExpanded(false),firstCaptureId?12000:5000);return()=>clearTimeout(t)},[expanded,held,notices.length,firstCaptureId]);
 useEffect(()=>{function keyboard(e:KeyboardEvent){if(e.altKey&&e.key.toLowerCase()==='t'){e.preventDefault();if(document.querySelector('dialog[open],[aria-modal="true"]'))return;setExpanded(true);requestAnimationFrame(()=>tray.current?.querySelector<HTMLButtonElement>('button')?.focus())}if(e.key==='Escape'&&tray.current?.contains(document.activeElement)){setExpanded(false);tray.current.querySelector<HTMLButtonElement>('.notice-trigger')?.focus()}}window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard)},[]);
 async function retry(n:Notice){
  if(!n.id||retrying.current.has(n.token))return;retrying.current.add(n.token);
  const item=catalog.bookmarks.find(b=>b.id===n.id);retryBaseline.current.set(n.token,{stamp:captureStateStamp(item),started:Date.now()});
  setNotices(old=>old.map(row=>row.token===n.token?{...row,phase:'saving',message:'正在提交重试…'}:row));
  try{await requestCaptureRetry(n.id,Boolean(item?.source_hash));setNotices(old=>old.map(row=>row.token===n.token?{...row,phase:'parsing',message:'已提交，正在重新读取',created:Date.now()}:row));router.refresh();}
  catch(error){retryBaseline.current.delete(n.token);setNotices(old=>old.map(row=>row.token===n.token?{...row,phase:'error',message:error instanceof Error&&error.name!=='TimeoutError'?error.message:'连接暂时中断，已保存的资料仍保留，可重试'}:row));}
  finally{retrying.current.delete(n.token);}
 }
 async function restore(n:Notice){
  if(!n.id||retrying.current.has(n.token))return;
  retrying.current.add(n.token);
  const update=(patch:Partial<Notice>)=>setNotices(old=>old.map(row=>row.token===n.token?{...row,...patch}:row));
  update({phase:'saving',message:'正在恢复…'});
  try{
   const res=await fetch('/api/bookmarks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:n.id,operation:'restore'}),signal:AbortSignal.timeout(20000)});
   if(!res.ok)throw Error();
   update({phase:'complete',trashed:false,message:'已恢复到芝士库'});
   router.refresh();locateBookmark(n.id);
  }catch{update({phase:'error',message:'暂时无法恢复，请重试'});}
  finally{retrying.current.delete(n.token);}
 }
 if(!notices.length)return null;
 const pending=notices.filter(n=>['saving','parsing'].includes(n.phase)).length;
 return <section ref={tray} className="capture-notices" data-expanded={expanded} aria-label="收藏处理通知" onPointerEnter={()=>setHeld(true)} onPointerLeave={()=>setHeld(false)} onFocusCapture={()=>setHeld(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null))setHeld(false)}}>
  <button type="button" className="notice-trigger" aria-expanded={expanded} aria-controls="capture-notice-list" onClick={()=>setExpanded(v=>!v)}><AiSignal size={17} state={pending?'thinking':notices.some(n=>n.phase==='error')?'error':notices.every(n=>n.phase==='complete')?'done':'connected'}/>{pending?pending+' 条正在处理':'收藏动态'}<span>{notices.length}</span></button>
  <div id="capture-notice-list" hidden={!expanded} className="notice-list">{notices.map(n=><article className="capture-notice" key={n.token} data-phase={n.phase}>
   <button type="button" className="notice-dismiss" aria-label={'关闭通知：'+n.title} onClick={()=>setNotices(old=>old.filter(x=>x.token!==n.token))}>×</button>
   {firstCaptureId&&n.id===firstCaptureId&&<span className="first-capture-notice">第一条芝士已保存</span>}<strong title={n.title}>{n.title}</strong><p role="status">{n.message}</p><div>{n.trashed?<button type="button" disabled={n.phase==="saving"} onClick={()=>void restore(n)}>恢复并打开</button>:n.id&&<button type="button" onClick={()=>{locateBookmark(n.id!);setExpanded(false)}}>{n.id===firstCaptureId?'打开看看':'定位芝士'}</button>}{!n.trashed&&n.id&&['error','partial','waiting'].includes(n.phase)&&<button type="button" onClick={()=>void retry(n)}>重新读取</button>}</div>
  </article>)}</div>
 </section>;
}
