'use client';
import {useEffect,useRef,useState} from 'react';
import {useLanguage} from './language';
import {WorkspaceQuestion} from './workspace-question';
import {insightContext,type Finding} from '@/lib/connection-discoveries';

type Props={clues?:Finding[];owner:string;recent?:string;hidden:boolean;locate:(id:string)=>void};
export function ConnectionDiscoveries({owner,recent,hidden,locate,clues=[]}:Props){
 const locale=useLanguage();
 const t=(zh:string,en:string,ja:string)=>locale==='en'?en:locale==='ja'?ja:zh;
 const key='cheesecool:seen-connections:'+owner;
 const [seen,setSeen]=useState<string[]>(()=>{
  try{const ids=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(ids)?ids.filter(x=>typeof x==='string').slice(-100):[];}catch{return [];}
 });
 const [rows,setRows]=useState<Finding[]>([]);
 const [current,setCurrent]=useState<Finding>();
 const [research,setResearch]=useState<false|'pair'|'cluster'>(false);
 useEffect(()=>{
  if(!current||research)return;
  const frame=window.requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail:current.items.map(item=>item.id)})));
  return ()=>{window.cancelAnimationFrame(frame);window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail:[]}));};
 },[current,research]);
 const dialog=useRef<HTMLDialogElement>(null);
 const visible=[...rows,...clues].filter(row=>!seen.includes(row.id));
 const active=!!current;
 const pollUntil=useRef(0);
 useEffect(()=>{pollUntil.current=recent?Date.now()+15*60000:0;},[recent]);
 useEffect(()=>{
  if(active)return;
  let controller:AbortController|undefined,timer:number,last=0;
  async function refresh(){
   if(document.hidden||Date.now()-last<60000)return;
   last=Date.now();
   controller?.abort();
   const request=controller=new AbortController();
   try{
    const res=await fetch('/api/discoveries/connections'+(recent?'?recent='+encodeURIComponent(recent):''),{cache:'no-store',signal:request.signal});
    if(!res.ok){if(res.status===401&&!request.signal.aborted)setRows([]);return;}
    const data=await res.json();
    if(!request.signal.aborted&&Array.isArray(data.findings))setRows(data.findings);
   }catch{/* Optional suggestions never block the workspace. */}
   finally{
    if(!request.signal.aborted&&Date.now()<pollUntil.current){
     window.clearTimeout(timer);
     timer=window.setTimeout(refresh,90000);
    }
   }
  }
  timer=window.setTimeout(refresh,3000);
  document.addEventListener('visibilitychange',refresh);
  return ()=>{window.clearTimeout(timer);controller?.abort();document.removeEventListener('visibilitychange',refresh);};
 },[owner,recent,active]);
 useEffect(()=>{
  const el=dialog.current;
  if(!el||research)return;
  el.showModal();
  return ()=>el.close();
 },[active,research]);
 if(!current&&(hidden||!visible.length))return null;
 const name=t('洞察','Insights','インサイト');
 const labels={
  related:t('发现联系','Connection','関連する内容'),
  contradict:t('可能有分歧','Possible disagreement','見解の違い'),
  complement:t('可以结合使用','Complementary ideas','補い合う情報')
 };
 const prompts={
  related:t('这两份资料具体有哪些联系？请分别引用原文，说明共同点和适用范围。','How do these sources connect? Cite both and explain their scope.','両方の原文を引用し、共通点と適用範囲を説明してください。'),
  contradict:t('两份资料真的互相矛盾吗？对照原文，检查时间、前提和适用范围，并列出还需核实的地方。','Do these sources disagree? Cite both and check dates, assumptions, scope and unknowns.','両方を引用し、時期や前提、適用範囲を比べ、本当に矛盾するか検証してください。'),
  complement:t('把两份资料结合起来，可以尝试什么新做法？请引用各自的依据，区分事实和推断，并给出一个可验证的小实验。','What could we try by combining these sources? Cite each, separate facts from inference and propose one small experiment.','両方の根拠を引用し、事実と推論を区別して、組み合わせて試せる小さな実験を提案してください。')
 };
 if(!current)return <button className="finding-entry" aria-haspopup="dialog" onClick={()=>setCurrent(visible[0])}>
  <span aria-hidden="true">✧</span>{name}<b>{visible.length}</b>
 </button>;
 const context=insightContext(current,visible);
 if(research){
  const items=research==='cluster'?context.items:current.items;
  return <WorkspaceQuestion open graphFocus startInsight={research==='cluster'} scope={{ids:items.map(i=>i.id),items:items.map(({id,title})=>({id,title})),title:items.map(i=>i.title).join(' × ')}}
   draft={research==='pair'?prompts[current.kind]:''} onClose={()=>setResearch(false)}/>;
 }
 function dismiss(id:string){
  const next=[...seen,id].slice(-100);
  try{localStorage.setItem(key,JSON.stringify(next));}catch{}
  setSeen(next);setCurrent(visible.find(x=>x.id!==id));
 }
 const signal=current.signal;
 const term=signal?.term;
 const reason=!signal?current.reason:signal.type==='trail'
  ?t('「'+current.items[0].title+'」发布的《'+current.items[1].title+'》提到了 '+term+'。可以从这里追查，提及本身不能证明它是文章的研究对象。',
    current.items[0].title+' published “'+current.items[1].title+'”, which mentions '+term+'. A mention alone does not establish the main subject.',
    current.items[0].title+' の「'+current.items[1].title+'」に '+term+' が登場します。主題とは限りません。')
  :signal.type==='mention'
  ?t('一份资料的正文里出现了「'+term+'」。打开关联依据可以核对原文。','A saved text mentions '+term+'. Check the passage in the graph.','保存した本文に「'+term+'」が登場します。')
  :signal.type==='channel'?t('这篇文章发布在你收藏的「'+term+'」频道。','This article belongs to the saved channel '+term+'.','保存した「'+term+'」の配信記事です。')
  :signal.type==='handle'?t('两个平台的账号名都是「'+term+'」。可能属于同一人，尚需核对作者介绍。','Both profiles use '+term+'. Check the bios before assuming a shared owner.','両方のアカウント名は「'+term+'」です。同一人物かは未確認です。')
  :t('专栏和 X 账号的名称都包含「'+term+'」。可以核对双方简介是否互相引用，暂不能确认作者相同。','The newsletter and X handle share “'+term+'”. Check for cross-links before attributing them to one author.','ニュースレターと X に「'+term+'」が共通します。著者は未確認です。');
 const index=visible.findIndex(x=>x.id===current.id);
 return <dialog ref={dialog} className="finding-dialog" aria-label={name} onCancel={()=>setCurrent(undefined)} onKeyDown={e=>e.stopPropagation()}>
  <header><strong>{labels[current.kind]}</strong><small>{index+1} / {visible.length}</small>
   <button aria-label={t('关闭','Close','閉じる')} onClick={()=>setCurrent(undefined)}>×</button>
  </header>
  <section key={current.id}>
   <h3>{current.items.map(i=>i.title).join(" × ")}</h3>
   <small>{signal?t('星群线索 · 可核对','Graph clue · Verify sources','星群の手がかり'):t('AI 对照了两份资料，建议核对原文','AI comparison · Check both sources','AIによる比較 · 原文をご確認ください')}</small>
   <p>{reason}</p>
   {current.kind==='complement'&&<p className="finding-idea">{t('值得一试 · 把第一份资料的方法用于第二份资料的场景，需要验证哪些前提？','What would you need to verify before applying one source’s approach to the other’s context?','一方の方法をもう一方の状況で試すには、何を検証すべきでしょうか。')}</p>}
   {current.kind==='contradict'&&<p className="finding-idea">{t('待核实 · 两份原文是否在同一时间、同一前提下讨论同一件事？','Check whether the claims concern the same period and assumptions.','同じ時期、同じ前提の主張か確認してください。')}</p>}
   <button className="insight-scope" onClick={()=>setResearch('cluster')}>{t('生成星群洞察','Generate insights','インサイトを生成')} · {context.items.length} {t('份资料','sources','件')} →</button>
   {current.items.map(i=><article key={i.id}>
    <button onClick={()=>{setCurrent(undefined);locate(i.id);}}>{i.title} →</button>
    <blockquote>{i.quote}</blockquote>
    {i.hash&&<a href={'/document/'+encodeURIComponent(i.id)+'?version='+encodeURIComponent(i.hash)} target="_blank" rel="noopener noreferrer">{t('核对原文','Check source','原文を確認')} ↗</a>}
   </article>)}
   {context.connections.length>0&&<div className="insight-cross">
    <strong>{t('同一份资料还牵出这些线索','Other leads from the same source','同じ資料から見つかった手がかり')}</strong>
    {context.connections.map(row=><button key={row.id} onClick={()=>setCurrent(row)}>
     <small>{labels[row.kind]} · {row.items.map(i=>i.title).join(' × ')}</small>{row.reason}
    </button>)}
   </div>}

  </section>
  <footer>
   <button onClick={()=>dismiss(current.id)}>{t('不再提示','Dismiss','非表示')}</button>
   {visible.length>1&&<button onClick={()=>setCurrent(visible[(index+1)%visible.length])}>{t('下一条','Next','次へ')}</button>}
   {signal&&(signal.type==='trail'||current.items.some(i=>!i.hash))?<button className="finding-action" onClick={()=>{setCurrent(undefined);locate(current.items[signal.type==='trail'?1:0].id);}}>{t('查看关联','Show connection','関連を見る')}</button>:<button className="finding-action" onClick={()=>setResearch('pair')}>{current.kind==='complement'?t('探索新想法','Explore ideas','発想を広げる'):t('对比研究','Compare','比較する')}</button>}
  </footer>
 </dialog>;
}
