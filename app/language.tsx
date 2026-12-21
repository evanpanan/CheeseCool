'use client';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {language,languageKey,languages,type Language} from '@/lib/language';
import {translate} from '@/lib/messages';

const current=()=>language(document.documentElement.lang);
const server=()=>'zh-CN' as const;
function apply(value:Language){
 document.documentElement.lang=value;
 window.dispatchEvent(new Event(languageKey));
}
function subscribe(update:()=>void){
 window.addEventListener(languageKey,update);
 return ()=>window.removeEventListener(languageKey,update);
}
export function LanguageSync(){
 useEffect(()=>{
  function storage(e:StorageEvent){
   if(e.key===languageKey||e.key===null)apply(language(e.newValue));
  }
  window.addEventListener('storage',storage);
  return ()=>window.removeEventListener('storage',storage);
 },[]);
 return null;
}
export function useLanguage(){return useSyncExternalStore(subscribe,current,server);}
export function useText(){
 const locale=useLanguage();
 return (key:string)=>translate(key,locale);
}
export function LanguageSwitch({inline=false}:{inline?:boolean}){
 const locale=useLanguage(),[open,setOpen]=useState(false);
 const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!open)return;
  root.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});
  function outside(e:Event){if(!root.current?.contains(e.target as Node))setOpen(false);}
  document.addEventListener('pointerdown',outside);
  document.addEventListener('focusin',outside);
  return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside);};
 },[open]);
 const label=translate('语言',locale);
 return <div className={inline?'language-inline':'language-switch'} ref={root} onKeyDown={e=>{
  if(open&&e.key==='Escape'){e.stopPropagation();setOpen(false);trigger.current?.focus();}
 }}>
  {inline?<span>{label}</span>:<button type="button" ref={trigger} className="app-icon-button" aria-label={label} title={label} aria-expanded={open} onClick={()=>setOpen(!open)}>
   <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
  </button>}
  {(open||inline)&&<div className="language-options" role="group" aria-label={label}>
   {Object.entries(languages).map(([key,name])=><button key={key} lang={key} type="button" aria-pressed={locale===key} onClick={()=>{
    try{localStorage.setItem(languageKey,key);}catch{/* Still switch for this page. */}
    apply(language(key));setOpen(false);trigger.current?.focus();
   }}>{name}</button>)}
  </div>}
 </div>;
}
