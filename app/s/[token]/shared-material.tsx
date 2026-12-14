'use client';
import {useId,useState} from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {exportSourceUrl,sharedItemTitle,type ExportItem} from '@/lib/bookmark-export';
export function SharedProse({text}:{text:string}){return <div className="shared-prose"><Markdown remarkPlugins={[remarkGfm]} skipHtml components={{a:({href,children})=>{const url=exportSourceUrl(href);return url?<a href={url} target="_blank" rel="noopener noreferrer">{children}</a>:<span>{children}</span>;},img:({alt})=><span className="shared-image-label">{alt?'图片：'+alt:'来源图片'}</span>,h1:({children})=><h3>{children}</h3>,h2:({children})=><h3>{children}</h3>}}>{text}</Markdown></div>;}
export function SharedMaterial({item,index,referenceTitles,onReference}:{item:ExportItem;index:number;referenceTitles?:Map<string,string>;onReference?:(id:string)=>void}){
 const[expanded,setExpanded]=useState(false),bodyId=useId();const source=exportSourceUrl(item.url);let host='个人记录';if(source){try{host=new URL(source).hostname.replace(/^www\./,'');}catch{}}
 const sourceIntro=item.sourceSummary&&item.sourceSummary!==item.summary&&item.sourceSummary!==item.original?item.sourceSummary:'';
 const title=sharedItemTitle(item),sourceTitle=item.originalTitle||item.title;
 const partial=/部分|尚无|尚未|简介或元信息/.test(item.scope),originalTitle=sourceTitle!==title,more=Boolean(item.original||item.notes||sourceIntro||originalTitle||partial||title.length>80||(item.summary?.length||0)>320);
 return <article id={'shared-'+item.id} className="shared-material" data-expanded={expanded}>
  <div className="shared-material-meta"><span className="shared-material-number">{String(index+1).padStart(2,'0')}</span><span>{host}</span>{partial&&<span className="shared-scope-badge">部分资料</span>}</div>
  <h2 data-clamped={!expanded&&more}>{title}</h2>
  {!!item.tags.length&&<ul className="shared-material-tags" aria-label="标签">{item.tags.map(tag=><li key={tag}>{tag}</li>)}</ul>}
  {originalTitle&&<div className="shared-source-title"><span>来源标题</span><p>{sourceTitle}</p></div>}
  {item.summary?<div className="shared-material-summary" data-clamped={!expanded&&more}><h3 className="shared-content-label">{item.summaryKind==='ai'?'AI 整理摘要':'来源简介或摘录'}</h3><SharedProse text={item.summary}/></div>:<p className="shared-material-missing">尚未生成摘要，可查看已保存的正文或打开原文。</p>}
  <section id={bodyId} className="shared-material-body" hidden={!expanded||!(item.original||item.notes||sourceIntro||partial)} aria-label="完整资料">
   {partial&&<p className="shared-material-scope">{item.scope}</p>}
   {sourceIntro&&<div className="shared-source-intro"><h3 className="shared-content-label">来源简介</h3>{expanded?<SharedProse text={sourceIntro}/>:<div className="shared-reference-text">{sourceIntro}</div>}</div>}
   {item.original&&<><h3 className="shared-content-label">正文</h3>{expanded?<SharedProse text={item.original}/>:<div className="shared-reference-text">{item.original}</div>}</>}
   {item.notes&&<aside className="shared-material-notes"><h3 className="shared-content-label">附加笔记</h3>{expanded?<SharedProse text={item.notes}/>:<div className="shared-reference-text">{item.notes}</div>}</aside>}
  </section>
  {!!item.references?.length&&<section className="shared-material-notes" aria-label="用户引用与证据"><h3 className="shared-content-label">用户引用与证据</h3>{item.references.map((ref,index)=><div key={index}><a href={'#shared-'+ref.target} onClick={event=>{if(onReference&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();onReference(ref.target);}}}>{ref.relation==='support'?'支持':ref.relation==='contradict'?'反驳':'引用'} · {referenceTitles?.get(ref.target)||ref.target.replace('item-','资料 ')}</a>{ref.quote&&<blockquote>{ref.quote}</blockquote>}</div>)}</section>}
  <footer>{more&&<button type="button" className="app-action shared-read-action" data-size="small" aria-expanded={expanded} aria-controls={bodyId} onClick={event=>{setExpanded(!expanded);if(expanded)event.currentTarget.closest('article')?.scrollIntoView?.({block:'start'});}}>{expanded?'收起内容':item.original?'查看正文':item.notes||sourceIntro?'展开详情':originalTitle||title.length>80?'展开详情':partial?'查看资料范围':'展开摘要'}<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m6 8 4 4 4-4"/></svg></button>}{source&&<a className="app-action shared-source-action" data-size="small" data-emphasis="quiet" href={source} target="_blank" rel="noopener noreferrer">打开原文<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 14 14 6M6 6h8v8"/></svg></a>}</footer>
 </article>;
}
