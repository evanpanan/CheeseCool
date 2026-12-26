'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {languages,type Language} from '@/lib/language';
import {translationPages} from '@/lib/translation';
import {useLanguage} from './language';
import './translation-reader.css';

export type TranslationInput={id:string;text:string;field:'summary'|'title'|'content';hash?:string|null};
type Props={input:TranslationInput;close:()=>void};
export function TranslationReader(props:Props){
 const {id,field,hash}=props.input;
 return <TranslationSession key={[id,field,hash].join('/')} {...props}/>;
}
function TranslationSession({input,close}:Props){
 const locale=useLanguage();
 const t=(zh:string,en:string,ja:string)=>locale==='en'?en:locale==='ja'?ja:zh;
 const pages=useMemo(()=>translationPages(input.text),[input.text]);
 const [page,setPage]=useState(0),[target,setTarget]=useState<Language>(locale);
 const [retry,setRetry]=useState(0),[result,setResult]=useState<{key:string;value?:string;error?:number}>();
 const cache=useRef(new Map<string,string>()),dialog=useRef<HTMLDialogElement>(null),body=useRef<HTMLElement>(null);
 const text=pages[page],key=target+'/'+page+'/'+text;
 useEffect(()=>{
  const el=dialog.current!,overflow=document.body.style.overflow;
  el.showModal();document.body.style.overflow='hidden';
  return ()=>{el.close();document.body.style.overflow=overflow;};
 },[]);
 useEffect(()=>{
  body.current!.scrollTop=0;
  const value=cache.current.get(key);
  if(value){setResult({key,value});return;}
  const controller=new AbortController();
  setResult(undefined);
  const timer=setTimeout(async()=>{
   try{
    const response=await fetch('/api/translate',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({...input,text,target}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(50000)])});
    if(!response.ok)throw response.status;
    const {translation}=await response.json();
    if(controller.signal.aborted)return;
    cache.current.set(key,translation);setResult({key,value:translation});
   }catch(error){if(!controller.signal.aborted)setResult({key,error:typeof error==='number'?error:500});}
  },160);
  return ()=>{clearTimeout(timer);controller.abort();};
 },[input.id,input.field,input.hash,key,text,target,retry]);
 const view=result?.key===key?result:null;
 const error=view?.error;
 return <dialog ref={dialog} className="translation-sheet" aria-labelledby="translation-title" onCancel={close}
  onKeyDown={e=>e.stopPropagation()} onClick={e=>{if(e.target===dialog.current)close();}}>
  <div>
   <header><h2 id="translation-title">{t('翻译','Translate','翻訳')}</h2>
    <button className="app-icon-button" aria-label={t('关闭','Close','閉じる')} onClick={close}>×</button></header>
   <nav className="app-segmented" aria-label={t('目标语言','Target language','翻訳先')}>
    {(Object.keys(languages) as Language[]).map(lang=><button key={lang} lang={lang} aria-pressed={target===lang} onClick={()=>setTarget(lang)}>{languages[lang]}</button>)}
   </nav>
   <section ref={body}>
    <div aria-live="polite">{error?<p role="alert">{error===429?t('本小时 AI 额度已用完','Hourly AI quota reached','時間ごとの上限に達しました'):error===503?t('尚未配置 AI 服务','AI service unavailable','AI サービス未設定'):error===409||error===404?t('资料已变化，请重新打开','Reopen the updated source','資料を開き直してください'):t('翻译未完成','Translation failed','翻訳できませんでした')} <button className="app-action" onClick={()=>setRetry(n=>n+1)}>{t('重试','Retry','再試行')}</button></p>:
     view?.value?<p lang={target} dir="auto">{view.value}</p>:<p role="status">{t('正在翻译…','Translating…','翻訳中…')}</p>}</div>
    <h3>{t('原文','Original','原文')}</h3><p dir="auto">{text}</p>
   </section>
   <footer>{pages.length>1?<><button className="app-action" disabled={!page} onClick={()=>setPage(page-1)}>{t('上一段','Previous','前へ')}</button>
    <span>{page+1} / {pages.length}</span><button className="app-action" disabled={page===pages.length-1} onClick={()=>setPage(page+1)}>{t('下一段','Next','次へ')}</button></>:t('AI 翻译 · 原文保持不变','AI translation · Original unchanged','AI 翻訳 · 原文は変更されません')}</footer>
  </div>
 </dialog>;
}
