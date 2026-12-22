import {useText,useLanguage} from '@/app/language';
import {useEffect,useState,type ComponentProps} from 'react';
import {WorkspaceQuestion} from '../workspace-question';
import type {Material} from '@/lib/topic-research';

type Conversation=NonNullable<ComponentProps<typeof WorkspaceQuestion>['initial']>;
type Research={history:(Material&{updated_at:string})[];suggestions:(Material&{reason:string;term?:string;shared?:string})[]};

export function TopicResearch({ids,title,ready,disabled,add}:{ids:string[];title:string;ready:boolean;disabled:boolean;add:(item:Material)=>void}){
  const tr=useText(),locale=useLanguage();
 function reason(item:Research['suggestions'][number]){
  if(locale==='zh-CN')return item.reason;
  if(item.term)return locale==='en'?'Matches “'+item.term+'”':'一致「'+item.term+'」';
  if(item.shared)return (locale==='en'?'Shared tag · ':'共通タグ · ')+item.shared;
  return item.reason;
 }

 const id=ids[0];
 const [refresh,setRefresh]=useState(0),[data,setData]=useState<Research>(),[error,setError]=useState('');
 const [selected,setSelected]=useState<string>(),[session,setSession]=useState<Conversation|null>();
 useEffect(()=>{
  const visibility=()=>{if(!document.hidden)setRefresh(n=>n+1);};
  document.addEventListener('visibilitychange',visibility);
  return ()=>document.removeEventListener('visibilitychange',visibility);
 },[]);
 useEffect(()=>{
  const abort=new AbortController();
  setError('');
  fetch('/api/workspace/research?topic='+id,{cache:'no-store',signal:abort.signal})
   .then(async r=>{if(!r.ok)throw Error();return r.json();})
   .then(result=>{
    if(!Array.isArray(result?.suggestions)||!Array.isArray(result?.history))throw Error();
    if(!abort.signal.aborted)setData(result);
   })
   .catch(()=>{if(!abort.signal.aborted)setError('暂时无法更新专题记录');});
  return ()=>abort.abort();
 },[id,refresh]);
 useEffect(()=>{
  if(!selected||!ready)return;
  const abort=new AbortController();
  setError('');
  fetch('/api/knowledge?id='+selected,{cache:'no-store',signal:abort.signal})
   .then(async r=>{
    if(!r.ok)throw Error();
    const {conversation}=await r.json();
    if(conversation.id!==selected||!conversation.scope_ids?.includes(id))throw Error();
    if(!abort.signal.aborted)setSession(conversation);
   }).catch(()=>{if(!abort.signal.aborted)setError('无法打开这段对话，请刷新记录');})
   .finally(()=>{if(!abort.signal.aborted)setSelected(undefined);});
  return ()=>abort.abort();
 },[selected,id,ready]);
 const suggestions=data?.suggestions.filter(item=>!ids.includes(item.id))||[];
 return <section className="topic-research" aria-label="专题研究">
  <div><button className="app-action" disabled={!ready||!!selected} onClick={()=>setSession(null)}>{tr("研究专题 · 问 AI")}</button>
   <span>{ready?tr('研究笔记')+' · '+(ids.length-1)+' '+tr('条'):tr("保存后可继续研究")}</span>
   <button className="app-action" aria-label="刷新专题记录" onClick={()=>setRefresh(n=>n+1)}>{tr("刷新")}</button></div>
  {error&&<p role="alert">{error}</p>}
  {!!suggestions.length&&<details><summary>{tr("可能相关的新收藏 ·")} {suggestions.length}</summary>
   {suggestions.map(item=><div key={item.id}><span><a href={'/document/'+encodeURIComponent(item.id)} target="_blank" rel="noopener noreferrer">{item.title} ↗</a><small>{reason(item)}</small></span>
    <button className="app-action" disabled={disabled||ids.length>=201} onClick={()=>add(item)}>{tr("＋ 加入")}</button></div>)}
   <small>{tr("加入后请保存专题。最多引用 200 条。")}</small></details>}
  {!!data?.history.length&&<details><summary>{tr("最近的研究对话 ·")} {data.history.length}</summary>
   {data.history.map(h=><button className="topic-thread" key={h.id} disabled={!ready||!!selected} onClick={()=>setSelected(h.id)}>
    <span>{h.title}</span><small>{new Date(h.updated_at).toLocaleDateString()}</small></button>)}</details>}
  {session!==undefined&&<WorkspaceQuestion scope={{ids,title,topicId:id}} initial={session||undefined} open onClose={()=>{setSession(undefined);setRefresh(n=>n+1);}}/>}
 </section>;
}
