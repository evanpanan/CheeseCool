'use client';
import {useText} from '@/app/language';
import {useLayoutEffect,useEffect,useId,useRef,useState,useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {getShareCategories,getServerShareCategories,subscribeShareCategories} from '@/lib/share-categories';
import {trackOverlayViewport} from '@/lib/workspace-viewport';
import {requestLibraryTags} from '@/lib/library-client';
import {shareHumanLink} from '@/lib/share-link';
import {CopyAiButton} from './copy-ai';
import type {CollectionScope} from '@/lib/bookmark-export';
import './title-editor.css';
import './collection-sharing.css';

type SharedLink={id:string;token:string;url:string;title:string;item_count:number;revoked_at:string|null};
type Summary={total:number;groups:{key:string;label:string;count?:number}[];shares:SharedLink[]};
type Selection={scope:CollectionScope;title:string;count?:number;items?:{id:string;title:string}[]};
function Glyph({name}:{name:'share'|'link'|'copy'|'check'|'close'|'chevron'|'off'|'arrow'|'spinner'|'network'}){
 const paths={share:'M12 15V3m-4 4 4-4 4 4M8 11H5v10h14V11h-3',link:'m10 13 4-4m-6 6-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 2 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0',copy:'M8 8h12v13H8zM16 8V3H3v13h5',check:'m5 12 4 4L19 6',close:'m6 6 12 12M6 18 18 6',chevron:'m8 10 4 4 4-4',off:'m3 3 18 18M9 15l-1 1a4 4 0 0 1-6-6l3-3m10 2 1-1a4 4 0 0 1 6 6l-3 3M8 8l8 8',arrow:'M7 17 17 7M7 7h10v10',spinner:'M20 12a8 8 0 1 1-8-8',network:'m6 7 6 5 6-7M12 12l6 6M6 7l-2 12'};
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/>{name==='network'&&<><circle cx="6" cy="7" r="2.2"/><circle cx="12" cy="12" r="2.8"/><circle cx="18" cy="5" r="2"/><circle cx="18" cy="18" r="2"/><circle cx="4" cy="19" r="1.6"/></>}</svg>;
}
export function CollectionShareButton(){
  const tr=useText();
const[open,setOpen]=useState(false);return <><button className="header-control collection-share-trigger" type="button" aria-label={tr("分享芝士星群")} title="分享星群" onClick={()=>setOpen(true)}><Glyph name="share"/></button>{open&&<CollectionSharePanel onClose={()=>setOpen(false)}/>}</>;}

export function CollectionSharePanel({onClose,selection}:{onClose:()=>void;selection?:Selection}){
  const tr=useText();

 const[recipient,setRecipient]=useState<'people'|'ai'|'manage'>('people'),[data,setData]=useState<Summary|null>(null),[key,setKey]=useState(selection?'selection':'all');
 const[tagOptions,setTagOptions]=useState<{key:string;label:string;count?:number}[]>([]),[tagLoading,setTagLoading]=useState(false),[tagError,setTagError]=useState(''),[loadError,setLoadError]=useState(false);
 const[notes,setNotes]=useState(false),[busy,setBusy]=useState(false),[operation,setOperation]=useState<'create'|'revoke'|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[url,setUrl]=useState(''),[notice,setNotice]=useState(''),[copiedUrl,setCopiedUrl]=useState('');
 const[tagChoice,setTagChoice]=useState<string|null>(null);
 const[scopeOpen,setScopeOpen]=useState(false),[preview,setPreview]=useState(false),[confirm,setConfirm]=useState<string|null>(null),[info,setInfo]=useState(false),[manual,setManual]=useState('');
 const scroll=useRef<HTMLDivElement>(null),panel=useRef<HTMLElement>(null),overlay=useRef<HTMLDivElement>(null),alive=useRef(true),locked=useRef(false),fetchVersion=useRef(0),summaryLoaded=useRef(false),tagsLoaded=useRef(false),countedTag=useRef(''),manualField=useRef<HTMLInputElement>(null),urlField=useRef<HTMLInputElement>(null),scopeTrigger=useRef<HTMLButtonElement>(null),heading=useId(),scopeId=useId(),previewId=useId(),infoId=useId();
 const categories=useSyncExternalStore(subscribeShareCategories,getShareCategories,getServerShareCategories),category=tagChoice===key?undefined:categories.find(c=>c.scope.kind==='category'&&c.scope.key===key);
 const previewSelection=key==='selection'?selection:category,selectionCategory=selection?.scope.kind==='category'?selection.scope.key:undefined;
 const scope:CollectionScope=key==='selection'&&selection?selection.scope:key==='all'?{kind:'all'}:category?category.scope:{kind:'tag',key};
 const requestedTag=scope.kind==='tag'?scope.key:'';
 const selectionCount=selection?.scope.kind==='tag'?(countedTag.current===(selection.scope as {key:string}).key?data?.groups.find(g=>g.key===(selection.scope as {key:string}).key)?.count??0:undefined):selection?.count;
 const count=key==='selection'?selectionCount:key==='all'?(summaryLoaded.current?data?.total:undefined):category?.count??(countedTag.current===requestedTag?data?.groups.find(g=>g.key===key)?.count:undefined);
 const title=key==='selection'?(selection?.scope.kind==='tag'?data?.groups.find(g=>g.key===(selection.scope as {key:string}).key)?.label||selection.title:selection?.title):key==='all'?tr("整个芝士星群"):category?category.title:data?.groups.find(g=>g.key===key)?.label||'选择组别';
 const scopeLabel=key==='selection'?(selection?.scope.kind==='category'?tr("当前分类"):selection?.scope.kind==='items'?tr("搜索结果星群"):selection?.scope.kind==='tag'?tr("当前标签"):tr("当前关联星群")):key==='all'?tr("全部芝士"):category?tr("分类星群"):tr("标签星群");
 const shares=data?.shares.filter(s=>!s.revoked_at)||[];
 async function reload(historyOnly=recipient==='manage'){const version=++fetchVersion.current;setLoading(true);setLoadError(false);try{const query=historyOnly?'?mode=manage':requestedTag?'?tag='+encodeURIComponent(requestedTag):'',r=await fetch('/api/collection-shares'+query,{cache:'no-store'}),d=await r.json().catch(()=>{throw Error('分享资料暂时无法读取，请重试');});if(!r.ok)throw Error(d.error||'无法读取星群');if(!Array.isArray(d.shares)||!historyOnly&&(!Number.isSafeInteger(d.total)||d.total<0||!Array.isArray(d.groups)))throw Error('分享资料返回异常，请重试');if(alive.current&&version===fetchVersion.current){if(historyOnly)setData(old=>({...(old||{total:0,groups:[]}),shares:d.shares}));else{summaryLoaded.current=true;countedTag.current=requestedTag;setData(d);}}}catch(e){if(alive.current&&version===fetchVersion.current){setLoadError(true);throw e;}}finally{if(alive.current&&version===fetchVersion.current)setLoading(false);}}
 async function readTags(){setTagLoading(true);setTagError('');try{const tags=await requestLibraryTags(AbortSignal.timeout(30000));if(alive.current){tagsLoaded.current=true;setTagOptions(tags);}}catch{if(alive.current)setTagError('标签暂时无法读取，可重试');}finally{if(alive.current)setTagLoading(false);}}
 useEffect(()=>{
  alive.current=true;
  const previous=document.activeElement as HTMLElement|null,background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay.current).map(el=>({el,inert:el.inert})),overflow=document.body.style.overflow;
  background.forEach(x=>{x.el.inert=true;});document.body.style.overflow='hidden';panel.current?.focus({preventScroll:true});
  const stop=overlay.current?trackOverlayViewport(window,document,overlay.current):()=>{};
  return()=>{alive.current=false;stop();document.body.style.overflow=overflow;background.forEach(x=>{x.el.inert=x.inert;});if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[]);
 useEffect(()=>{void reload(false).catch(e=>{if(alive.current)setError(e.message);});},[requestedTag]);
 useEffect(()=>{if(scopeOpen&&!categories.length&&(!selection||selection.scope.kind==='category')&&!tagsLoaded.current&&!tagLoading&&!tagError)void readTags();},[scopeOpen,categories,selection,tagOptions.length,tagLoading,tagError]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(timer);},[notice]);
 useLayoutEffect(()=>{if(manual){manualField.current?.focus();manualField.current?.select();}},[manual]);
 function selectTab(next:'people'|'ai'|'manage'){setRecipient(next);setConfirm(null);setManual('');setNotice('');setScopeOpen(false);setError('');if(next==='manage'||!summaryLoaded.current||countedTag.current!==requestedTag||loadError)void reload(next==='manage').catch(e=>{if(alive.current)setError(e.message);});if(scroll.current)scroll.current.scrollTop=0;}
 function choose(next:string,kind?:'tag'|'category'){setNotes(false);setTagChoice(kind==='tag'?next:null);setKey(next);setUrl('');setNotice('');setError('');setPreview(false);setScopeOpen(false);scopeTrigger.current?.focus({preventScroll:true});}
 async function copyUrl(value=url){setManual('');setCopiedUrl('');setNotice('');try{await navigator.clipboard.writeText(value);if(alive.current){setManual('');setCopiedUrl(value);setNotice('链接已复制');}}catch{if(!alive.current)return;const field=urlField.current;if(field?.isConnected&&field.value===value){field.focus();field.select();}else setManual(value);setNotice('请长按或使用快捷键复制链接');}}
 async function create(){
  if(locked.current)return;locked.current=true;setBusy(true);setOperation('create');setError('');setNotice('');
  try{const r=await fetch('/api/collection-shares',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope,includeNotes:notes,...(key==='selection'&&selection?.scope.kind==='items'?{title:Array.from(selection.title).slice(0,240).join('')}:{})})}),d=await r.json();if(!r.ok)throw Error(d.error||'创建失败，请重试');if(alive.current){setUrl(d.url);void reload().catch(()=>{if(alive.current)setNotice('链接已创建，管理列表稍后更新');});}}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'创建失败，请重试');}
  finally{locked.current=false;if(alive.current){setBusy(false);setOperation(null);}}
 }
 async function revoke(share:SharedLink){
  if(locked.current)return;locked.current=true;setBusy(true);setOperation('revoke');setError('');
  try{const r=await fetch('/api/collection-shares',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'revoke',id:share.id})}),d=await r.json();if(!r.ok)throw Error(d.error||'停用失败，请重试');if(alive.current){if(url===share.url)setUrl('');setManual(old=>old===share.url?'':old);setCopiedUrl(old=>old===share.url?'':old);setData(old=>old?{...old,shares:old.shares.filter(s=>s.id!==share.id)}:old);setConfirm(null);setNotice('链接已停用');}}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'停用失败，请重试');}
  finally{locked.current=false;if(alive.current){setBusy(false);setOperation(null);}}
 }
 return createPortal(<div ref={overlay} className="title-editor-overlay collection-share-overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
  <section ref={panel} className="title-editor-panel collection-share-panel" role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} onKeyDown={e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(scopeOpen){setScopeOpen(false);scopeTrigger.current?.focus();}else if(confirm)setConfirm(null);else if(!busy)onClose();}
   if(e.key==='Tab'){const es=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),a[href]')],first=es[0],last=es.at(-1);if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
  }}>
   <header><h2 id={heading}>{tr("分享芝士星群")}</h2><button type="button" className="title-editor-close app-icon-button" disabled={busy} aria-label="关闭分享" onClick={onClose}><Glyph name="close"/></button></header>
   <div className="collection-recipient app-segmented" role="tablist" aria-label="分享方式" onKeyDown={e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;const tabs=[...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')],index=tabs.indexOf(document.activeElement as HTMLButtonElement);if(index<0)return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].click();tabs[next].focus();}}>{([['people','分享给人'],['ai','复制给 AI'],['manage','分享管理']] as const).map(([value,label])=><button key={value} id={heading+'-tab-'+value} role="tab" type="button" disabled={busy} aria-selected={recipient===value} aria-controls={heading+'-content'} tabIndex={recipient===value?0:-1} onClick={()=>selectTab(value)}>{tr(label)}</button>)}</div>
   <div ref={scroll} className="collection-share-scroll" id={heading+'-content'} role="tabpanel" aria-labelledby={heading+'-tab-'+recipient}>
    {recipient!=='manage'&&<>
    <div className="collection-section-label">{tr("分享范围")}<button ref={scopeTrigger} type="button" disabled={busy} aria-expanded={scopeOpen} aria-controls={scopeId} onClick={()=>setScopeOpen(!scopeOpen)}>{tr("调整范围")}<Glyph name="chevron"/></button></div>
    <div className="collection-scope-card"><span className="collection-network-mark"><Glyph name="network"/></span><div><h3>{title}</h3><p>{scopeLabel}<span>·</span>{count===undefined?(error?tr("数量暂不可用"):tr("正在读取…")):count+' 条芝士'}</p></div></div>
    {scopeOpen&&<div id={scopeId} className="collection-scope-list" aria-label="选择分享范围">{selection&&<button disabled={busy} aria-pressed={key==='selection'} onClick={()=>choose('selection')}><span>{selection.scope.kind==='category'?tr("当前分类"):selection.scope.kind==='items'?tr("搜索结果星群"):selection.scope.kind==='tag'?tr("当前标签"):tr("当前关联星群")}<small>{selectionCount??'—'} {tr("条")}</small></span>{key==='selection'&&<Glyph name="check"/>}</button>}<button disabled={busy} aria-pressed={key==='all'} onClick={()=>choose('all')}><span>{tr("整个芝士星群")}<small>{data?.total??'—'} {tr("条")}</small></span>{key==='all'&&<Glyph name="check"/>}</button>{(!selection||selection.scope.kind==='category')&&(categories.length?categories.map(c=>({key:c.scope.kind==='category'?c.scope.key:'',label:c.title,count:c.count})):tagOptions.length?tagOptions:data?.groups||[]).filter(g=>g.key!==selectionCategory).map(g=><button disabled={busy} key={g.key} aria-pressed={key===g.key&&(categories.length?tagChoice!==key:tagChoice===key)} onClick={()=>choose(g.key,categories.length?'category':'tag')}><span>{g.label}<small>{g.count===undefined?tr("按标签筛选"):g.count+' 条'}</small></span>{key===g.key&&(categories.length?tagChoice!==key:tagChoice===key)&&<Glyph name="check"/>}</button>)}</div>}
    {scopeOpen&&!categories.length&&<>{tagLoading&&<p className="collection-loading" role="status">{tr("正在读取标签…")}</p>}{tagError&&<p className="collection-error" role="alert">{tagError} <button type="button" onClick={()=>void readTags()}>{tr("重试标签")}</button></p>}</>}
    {!!previewSelection?.items?.length&&!(recipient==='people'&&url)&&<div className="collection-selection-items"><button type="button" className="collection-disclosure" aria-expanded={preview} aria-controls={previewId} onClick={()=>setPreview(!preview)}>{tr("查看")} {previewSelection.count} {tr("条内容")}<Glyph name="chevron"/></button>{preview&&<ul id={previewId}>{previewSelection.items?.map((item,i)=><li key={item.id}><span>{String(i+1).padStart(2,'0')}</span>{item.title}</li>)}</ul>}</div>}
    {recipient==='ai'?<p className="collection-ai-caption">{tr("复制标题、摘要、正文、个人笔记和来源链接，粘贴给 AI。")}</p>:<>
     {!url&&<div className="collection-note-choice"><div><span id={heading+'-notes'}>{tr("包含我的笔记")}</span><p>{notes?tr("将附带此范围的笔记、批注与历史补充"):tr("个人笔记、阅读批注与历史补充默认不分享")}{tr("。范围内的自建芝士和专题正文会分享。")}</p></div><button type="button" className="collection-switch" role="switch" aria-checked={notes} aria-labelledby={heading+'-notes'} disabled={busy} onClick={()=>{setNotes(!notes);setUrl('');}}><i/></button></div>}
     {url&&<div className="collection-created"><div className="collection-created-heading"><span role="status"><Glyph name="check"/>{notice==='链接已复制'&&copiedUrl===url?tr("链接已复制"):tr("链接已就绪")}</span><a href={url} target="_blank" rel="noopener noreferrer">{tr("预览")}<Glyph name="arrow"/></a></div><div className="collection-url-row"><input ref={urlField} aria-label={tr("分享链接")} readOnly value={url} onFocus={e=>e.currentTarget.select()}/><button type="button" className="collection-icon-action app-icon-button" aria-label={tr("复制链接")} onClick={()=>void copyUrl()}><Glyph name={notice==='链接已复制'&&copiedUrl===url?'check':'copy'}/></button></div><p className="collection-ready-meta">{notes?tr("已包含我的笔记"):tr("不包含个人笔记")}</p></div>}
     <div className="collection-share-info"><button type="button" aria-expanded={info} aria-controls={infoId} onClick={()=>setInfo(!info)}>{tr("关于分享")}<Glyph name="chevron"/></button>{info&&<p id={infoId}>{tr("链接保留创建时的资料，后续收藏不会自动加入。包含文字和原文链接，不包含附件文件。你可随时停用链接，已经收藏的副本不受影响。")}</p>}</div>

    </>}
    </>}
    {recipient==='manage'&&<section className="collection-management" aria-label={tr("已分享的星群")}><div className="collection-management-heading"><h3>{tr("已分享的星群")}</h3><span>{data?shares.length+' 个有效链接':tr("正在读取…")}</span></div><p className="collection-management-help">{tr("查看已发布的星群，复制链接或随时停用。")}</p>{!!shares.length&&<div className="collection-existing">{shares.map(share=><div className="collection-history-item" key={share.id}><div className="collection-history-row"><div><a href={share.url} target="_blank" rel="noopener noreferrer">{share.title}</a><small>{share.item_count} {tr("条芝士")}</small></div><button type="button" className="collection-icon-action app-icon-button" disabled={busy} aria-label={'复制链接：'+share.title} onClick={()=>void copyUrl(share.url)}><Glyph name="copy"/></button><button type="button" className="collection-icon-action app-icon-button" disabled={busy} aria-label={'停用链接：'+share.title} onClick={()=>setConfirm(confirm===share.id?null:share.id)}><Glyph name="off"/></button></div>{confirm===share.id&&<div className="collection-revoke"><p>{tr("停用这个链接？已收藏的副本会保留。")}</p><button type="button" className="app-action" disabled={busy} onClick={()=>setConfirm(null)}>{tr("取消")}</button><button type="button" className="app-action" data-emphasis="confirm-destructive" disabled={busy} onClick={()=>void revoke(share)} aria-busy={busy}>{busy?tr("正在停用…"):tr("停用")}</button></div>}</div>)}</div>}{!loading&&!error&&!shares.length&&<div className="collection-management-empty"><Glyph name="link"/><h3>{tr("还没有分享链接")}</h3><p>{tr("创建链接后，可在这里统一管理。")}</p><button type="button" className="app-action" onClick={()=>selectTab('people')}>{tr("去创建分享")}</button></div>}</section>}
    {manual&&<input ref={manualField} className="collection-manual-link" aria-label="手动复制分享链接" value={manual} readOnly onFocus={e=>e.currentTarget.select()}/>}
    {loading&&!data&&(!selection||recipient==='manage')&&<p className="collection-loading" role="status">{recipient==='manage'?tr("正在读取分享链接…"):tr("正在读取芝士…")}</p>}
    {error&&<div className="collection-error" role="alert"><p>{error}</p>{(loadError||!data)&&<button type="button" onClick={()=>{setError('');void reload().catch(e=>setError(e.message));}}>{tr("重新读取")}</button>}</div>}
    <p className="collection-notice" role="status">{recipient==='people'&&notice==='链接已复制'&&copiedUrl===url?'':notice}</p>
   </div>
   {recipient!=='manage'&&<footer>{recipient==='people'&&<p>{count!==undefined?count+" 条 · ":""}{notes?tr("含笔记与批注"):tr("不含个人笔记")} {tr("· 有链接即可浏览和收藏")}</p>}{recipient==='ai'?<CopyAiButton scope={scope} className="app-action collection-primary"/>:<button type="button" className="app-action collection-primary" data-emphasis="primary" disabled={!count||busy} aria-busy={busy} onClick={()=>void (url?shareHumanLink(url,title||tr("芝士星群"),navigator.share?.bind(navigator),copyUrl):create())}><Glyph name={busy?'spinner':url?'share':'link'}/>{busy?(operation==='revoke'?tr("正在停用链接…"):tr("正在生成链接…")):url?tr("分享链接"):tr("创建分享链接")}</button>}</footer>}
  </section>
 </div>,document.body);
}
