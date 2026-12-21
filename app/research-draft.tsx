import {useText} from '@/app/language';
import {useState} from 'react';
import type {Material} from '@/lib/topic-research';

export type DraftSeed={title:string;content:string;items:Material[];kind:'note'|'collection'};
export function ResearchDraft({seed,back}:{seed:DraftSeed;back:()=>void}){
  const tr=useText();

 const topic=seed.kind==='collection';
 const [id]=useState(()=>crypto.randomUUID());
 const [title,setTitle]=useState(seed.title),[content,setContent]=useState(seed.content);
 const [selected,setSelected]=useState(()=>new Set(seed.items.map(m=>m.id)));
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
 const valid=title.trim()&&Array.from(title.trim()).length<=240&&selected.size>0&&selected.size<=200&&(topic||content.trim());
 async function save(){
  if(!valid||busy)return;
  setBusy(true);setError('');
  try{
   const references=Array.from(selected,target_id=>({target_id,relation:'reference'}));
   const response=await fetch('/api/workspace',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({id,title,kind:seed.kind,version:0,content,references,query:''})});
   const data=await response.json();
   if(!response.ok)throw Error(data.error||'保存失败，请重试');
   setSaved(true);
  }catch(e){setError(e instanceof Error?e.message:'无法保存，请重试');}
  finally{setBusy(false);}
 }
 const name=topic?tr("专题"):tr("芝士");
 return <>
  <header><h2 id="workspace-question-title">{saved?name+' · '+tr('已保存'):topic?tr("新建专题"):tr("编辑为新芝士")}</h2>
   <button className="app-action" disabled={busy} onClick={back}>{tr("返回问答")}</button></header>
  {saved?<div className="question-messages"><p>{title}</p><a className="app-action" href={'/write?id='+id}>{tr("打开")}{name} →</a></div>:
   <><div className="question-messages research-draft">
    <label>{tr("标题")}<input autoFocus disabled={busy} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    {Array.from(title.trim()).length>240&&<small>{tr("标题最多 240 字")}</small>}
    <label>{topic?tr("研究笔记（可选）"):tr("正文")}<textarea disabled={busy} rows={topic?3:10} value={content} onChange={e=>setContent(e.target.value)} placeholder="记录你想研究的问题…"/></label>
    <div>{topic?tr("专题资料"):tr("自动关联")} · {selected.size}
     {topic&&<button className="app-action" disabled={busy} onClick={()=>setSelected(new Set(selected.size?[]:seed.items.map(m=>m.id)))}>{selected.size?tr("清空选择"):tr("全选")}</button>}
    </div>
    {selected.size>200&&<small>{tr("最多保留 200 条，请缩小范围")}</small>}
    {seed.items.map(m=>topic?<button key={m.id} className="research-member" disabled={busy} aria-pressed={selected.has(m.id)} onClick={()=>{
     const next=new Set(selected);if(!next.delete(m.id))next.add(m.id);setSelected(next);
    }}><span>{selected.has(m.id)?'✓':'○'}</span>{m.title}</button>:<div key={m.id}>{m.title}</div>)}
   </div><div className="research-save">{error&&<p role="alert">{error}</p>}
    <button className="app-action" data-emphasis="primary" disabled={!valid||busy} onClick={save}>{busy?tr("保存中…"):tr('保存')+' '+name}</button></div></>}
 </>;
}
