'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from './language';
import {Icon} from './icons';
import type {WorkspaceResult} from './actions';
import type {pastedLinks} from '@/lib/urls';

type Batch=ReturnType<typeof pastedLinks>;
type Result=NonNullable<WorkspaceResult['results']>[number];
export function LinkBatch({batch,save,close}:{batch:Batch;save:(form:FormData)=>Promise<WorkspaceResult>;close:(result?:Result,remaining?:string[])=>void}){
 const lang=useLanguage();
 const t=(zh:string,en:string,ja:string)=>lang==='en'?en:lang==='ja'?ja:zh;
 const dialog=useRef<HTMLDialogElement>(null);
 const [urls,setUrls]=useState(batch.urls);
 const [results,setResults]=useState<Record<string,Result>>({});
 const [busy,setBusy]=useState(false);
 const locked=useRef(false);
 const pending=urls.filter(url=>!results[url]?.ok&&!results[url]?.trashed);
 const done=Object.values(results);
 const started=busy||done.length>0;
 const capped=done.some(item=>item.quotaReached);
 const dismiss=()=>{if(!locked.current)close(done.find(r=>r.ok&&!r.duplicate)??done.find(r=>r.ok),pending);};
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal();
  el.querySelector<HTMLButtonElement>('.batch-submit')?.focus();
  return ()=>el.close();
 },[]);
 async function submit(){
  if(locked.current||!pending.length)return;
  locked.current=true;setBusy(true);
  try{
   for(let i=0;i<pending.length;i+=5){
    const group=pending.slice(i,i+5);
    const form=new FormData();
    for(const url of group)form.append('links',url);
    const response=await save(form);
    const updates=Object.fromEntries(group.map((url,j)=>[url,response.results?.[j]??{error:response.error}]));
    const limit=response.results?.find(item=>item.quotaReached);
    if(limit)for(const url of pending.slice(i+group.length))updates[url]=limit;
    setResults(prev=>({...prev,...updates}));
    if(limit)break;
   }
  }finally{locked.current=false;setBusy(false);}
 }
 return createPortal(<dialog ref={dialog} className="link-batch" aria-labelledby="batch-title"
  onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();dismiss();}}>
  <header><strong id="batch-title">{t('批量收藏','Save links','まとめて保存')} · {urls.length}</strong>
   <button type="button" disabled={busy} aria-label={t('关闭','Close','閉じる')} onClick={dismiss}><Icon name="close" size={18}/></button></header>
  <div className="batch-list">
   {urls.map(url=>{
    const item=results[url],link=new URL(url);
    return <div className="batch-item" key={url}>
     <Icon name="link" size={16}/>
     <div><strong>{link.hostname}</strong><small>{url}</small></div>
     {item?<span data-error={!item.ok}>{item.trashed?t('在回收站','In trash','ゴミ箱'):item.duplicate?t('已收藏','Already saved','保存済み'):item.ok?t('已添加','Added','追加済み'):item.quotaReached?t('今日已达上限','Daily limit','上限到達'):t('保存失败','Failed','失敗')}</span>
      :!started&&<button type="button" aria-label={t('移除','Remove','除外')+' '+url} onClick={()=>setUrls(list=>list.filter(x=>x!==url))}><Icon name="close" size={15}/></button>}
    </div>;
   })}
  </div>
  <footer>
   <small role="status">{started?t('已收藏','Saved','保存済み')+' '+done.filter(r=>r.ok).length+' / '+urls.length:
    [batch.duplicates?t('已合并重复链接','Duplicates merged','重複を統合')+' '+batch.duplicates:'',batch.invalid?t('已跳过无效链接','Invalid links skipped','無効なリンク')+' '+batch.invalid:''].filter(Boolean).join(' · ')||t('仅收藏链接，不保存周围文字','Only links are saved','リンクのみ保存')}</small>
   <button type="button" className="batch-submit" disabled={busy} onClick={pending.length&&!capped?submit:dismiss}>
    {busy?t('正在收藏…','Saving…','保存中…'):!pending.length||capped?t('完成','Done','完了'):started?t('重试失败项','Retry failed','再試行'):t('收藏全部','Save all','すべて保存')}
   </button>
  </footer>
 </dialog>,document.body);
}
