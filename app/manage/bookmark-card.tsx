'use client';
import {useText} from '@/app/language';
import Link from 'next/link';
import {CopyAiButton} from '../copy-ai';
import {exportSourceUrl} from '@/lib/bookmark-export';
export type ManagedBookmark={id:string;title:string;original_url:string;tags:string[];notes:string;status:string};
type DraftValues={title:string;tags:string;notes:string};
export type BookmarkDraft=DraftValues&{base?:DraftValues};
export type BookmarkDetail={bookmark:ManagedBookmark;assets:{id:string;filename:string}[];sources:{id:string;origin:string;captured_at:string;source_url:string;extracted_content:string;truncated:boolean}[];derivations:{id:string;provider:string;model:string;created_at:string;source_hash:string;origin:string;evidence:string[]}[]};
export const bookmarkDraft=(row:ManagedBookmark):BookmarkDraft=>({title:row.title,tags:row.tags.join('，'),notes:row.notes||''});
export function draftChanged(row:ManagedBookmark,draft:BookmarkDraft){return JSON.stringify(draft.base||bookmarkDraft(row))!==JSON.stringify({title:draft.title,tags:draft.tags,notes:draft.notes});}
export function rebaseBookmarkDraft(row:ManagedBookmark,draft:BookmarkDraft):BookmarkDraft{const base=draft.base||bookmarkDraft(row),next=bookmarkDraft(row);return{title:draft.title===base.title?next.title:draft.title,tags:draft.tags===base.tags?next.tags:draft.tags,notes:draft.notes===base.notes?next.notes:draft.notes,base:next};}
const statuses:Record<string,string>={saved:'等待整理',extracted:'等待整理',indexed:'已整理',limited:'读取受限',failed:'需重试'};
function sourceLabel(value:string){const url=exportSourceUrl(value);if(!url)return'个人记录或上传资料';try{return new URL(url).hostname.replace(/^www\./,'');}catch{return'已保存资料';}}
function dateLabel(value:string){const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short'}).format(date):'日期未记录';}
export function BookmarkCard({row,trash,busy,editing,draft,onDraft,onEdit,onSave,onDiscard,onAction,inspecting,detail,inspectLoading,inspectError,feedback}:{row:ManagedBookmark;trash:boolean;busy:boolean;editing:boolean;draft:BookmarkDraft;onDraft:(value:BookmarkDraft)=>void;onEdit:()=>void;onSave:()=>void;onDiscard:()=>void;onAction:(action:'delete'|'restore'|'recapture'|'inspect')=>void;inspecting:boolean;detail:BookmarkDetail|null;inspectLoading:boolean;inspectError:string;feedback?:{kind:'error'|'success';text:string}}){
  const tr=useText();

 const changed=draftChanged(row,draft),external=exportSourceUrl(row.original_url),editor='edit-'+row.id,provenance='source-'+row.id;
 return <article className="km-bookmark" aria-label={row.title}>
  <div className="km-item-heading"><div><>{trash?<strong className="km-title">{row.title}</strong>:<Link className="km-title" href={'/document/'+encodeURIComponent(row.id)}>{row.title}</Link>}</><p className="km-domain">{sourceLabel(row.original_url)}</p></div><span className="km-state" data-state={row.status}>{trash?'已移入回收站':statuses[row.status]||tr("已保存")}</span></div>
  {!!row.tags.length&&<div className="km-tags" aria-label={tr("标签")}>{row.tags.map((tag,i)=><span key={i}>{tag}</span>)}</div>}
  {changed&&!trash&&<p className="km-draft-mark" role="status">{tr("有尚未保存的修改")}</p>}
  <div className="km-row-actions">{trash?<button type="button" className="app-action" data-emphasis="primary" disabled={busy} onClick={()=>onAction('restore')}>{tr("恢复收藏")}</button>:<>
   <button type="button" className="app-action" data-emphasis={editing?"secondary":"primary"} aria-expanded={editing} aria-controls={editor} disabled={busy} onClick={onEdit}>{editing?'收起编辑':tr("编辑")}</button>
   <button type="button" className="app-action" aria-expanded={inspecting} aria-controls={provenance} disabled={busy} onClick={()=>onAction('inspect')}>{tr("来源与版本")}</button>
   {external&&<button type="button" className="app-action" data-emphasis="quiet" disabled={busy} onClick={()=>onAction('recapture')}>{tr("重新采集")}</button>}
   <button type="button" disabled={busy} className="km-delete app-action" data-emphasis="destructive" onClick={()=>onAction('delete')}>{tr("移入回收站")}</button>
  </>}</div>
  {!trash&&editing&&<form id={editor} className="km-editor" aria-label={'编辑 '+row.title} onSubmit={e=>{e.preventDefault();onSave();}}>
   <label>{tr("标题")}<input value={draft.title} disabled={busy} onChange={e=>onDraft({...draft,title:e.target.value})}/><small className="km-title-count">{Array.from(draft.title.replace(/\s+/gu,' ').trim()).length} / 240</small></label>
   <label>{tr("标签")}<input value={draft.tags} disabled={busy} onChange={e=>onDraft({...draft,tags:e.target.value})} placeholder="多个标签用逗号分隔"/></label>
   <label>{tr("我的笔记")}<textarea value={draft.notes} disabled={busy} maxLength={500000} rows={4} onChange={e=>onDraft({...draft,notes:e.target.value})}/></label>
   <div className="km-row-actions"><button className="app-action" data-emphasis="primary" disabled={busy||!changed} type="submit">{busy?tr("正在保存…"):'保存修改'}</button><button type="button" className="app-action" disabled={busy} onClick={onDiscard}>{tr("取消修改")}</button></div>
  </form>}
  {feedback&&<p className={feedback.kind==='error'?'error':'km-notice'} role={feedback.kind==='error'?'alert':'status'}>{feedback.text}</p>}
  {!trash&&inspecting&&<section className="km-provenance" id={provenance} aria-label={'来源与版本：'+row.title} aria-busy={inspectLoading}>
   <h3>{tr("来源与版本")}</h3>{inspectLoading&&<p role="status">正在读取来源…</p>}{inspectError&&<p className="error" role="alert">{inspectError} <button type="button" className="app-action" onClick={()=>onAction('inspect')}>{tr("重试读取")}</button></p>}
   {detail&&<>{detail.assets?.map(asset=><p key={asset.id}><a href={'/api/assets?id='+encodeURIComponent(asset.id)}>下载原件 · {asset.filename}</a></p>)}{!detail.sources.length&&!detail.derivations.length&&!detail.assets?.length&&<p className="km-notice">暂未保存来源版本。</p>}
   {detail.sources.map(source=><details key={source.id}><summary>{dateLabel(source.captured_at)} · {source.origin==='import'?'导入资料':source.origin==='legacy'?'历史提取文本':source.origin==='user'?'本人原件或提取文本':'网页存档'}{source.truncated?' · 已截断':''}</summary>{exportSourceUrl(source.source_url)&&<a href={exportSourceUrl(source.source_url)} target="_blank" rel="noopener noreferrer">{tr("打开来源")}</a>}<pre>{source.extracted_content}</pre></details>)}
   {detail.derivations.map(version=><div className="km-version" key={version.id}><strong>{version.origin==='legacy'?'历史整理结果（模型信息未记录）':`${version.origin==='import'?'导入版本 · ':''}${version.provider} · ${version.model}`}</strong><p>{dateLabel(version.created_at)}</p>{version.evidence.map((quote,i)=><blockquote key={i}>{quote}</blockquote>)}</div>)}</>}
  </section>}
  {!trash&&<div className="km-item-links"><CopyAiButton label={<span>复制本条给 AI<small>{tr("含笔记与批注")}</small></span>} scope={{kind:'items',ids:[row.id]}}/>{external&&<a className="app-action" data-emphasis="quiet" href={external} target="_blank" rel="noopener noreferrer">打开原文 ↗</a>}</div>}
 </article>;
}
