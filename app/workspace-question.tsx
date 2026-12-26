'use client';
import {useText} from '@/app/language';
import {useEffect,useRef,useState} from 'react';
import {ResearchDraft,type DraftSeed} from './research-draft';
import {researchNote,type Material} from '@/lib/topic-research';
import ReactMarkdown from 'react-markdown';
import {createPortal} from 'react-dom';
import {trackOverlayViewport} from '@/lib/workspace-viewport';
import './workspace-question.css';
export type QuestionScope={ids:string[];title:string;items?:Material[];topicId?:string};
type Citation={chunk_id:string;bookmark_id:string;title:string;quote:string;archive_url?:string};
type Turn={question:string;answer:string;citations:Citation[]};
const researchPrompts=[
 ['梳理脉络','请按主题梳理这些资料的核心问题和主要结论，标出各条资料之间的联系并引用依据。'],
 ['比较观点','请比较这些资料的共识与分歧，列出各自的原文依据，并指出还缺少哪些证据。'],
 ['提炼新想法','请结合这些资料提出值得进一步验证的新想法。区分原文事实和你的推断，并给出验证方法。']
] as const;
export function WorkspaceQuestion({scope,open,onClose,draft,onDraft,initial,graphFocus=false,startInsight=false}:{startInsight?:boolean;graphFocus?:boolean;initial?:{id:string;version:number;turns:Turn[];scope_ids:string[]};scope:QuestionScope;open:boolean;onClose:()=>void;draft?:string;onDraft?:(text:string)=>void}){
  const tr=useText();

 const [insightMode,setInsightMode]=useState(false);
 const [seed,setSeed]=useState<DraftSeed|null>(null);
 const [archived,setArchived]=useState(()=>!!initial&&[...initial.scope_ids].sort().join()!==[...scope.ids].sort().join());
 const [turns,setTurns]=useState<Turn[]>(initial?.turns||[]),[question,setQuestion]=useState(draft||''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[conflict,setConflict]=useState(false),[thread,setThread]=useState<{id:string;version:number}|null>(initial?{id:initial.id,version:initial.version}:null);
 const root=useRef<HTMLDivElement>(null),field=useRef<HTMLTextAreaElement>(null),request=useRef<AbortController|null>(null),generation=useRef(0),previousFocus=useRef<HTMLElement|null>(null),messages=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!graphFocus||!open)return;
  const focus=(ids:string[])=>window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail:ids}));
  if(question.trim()){
   const timer=setTimeout(()=>window.dispatchEvent(new CustomEvent('cheesecool:question-preview',{detail:{question,scope:scope.ids}})),120);
   return ()=>clearTimeout(timer);
  }
  if(turns.length)focus(turns.at(-1)!.citations.map(c=>c.bookmark_id));
  else window.dispatchEvent(new CustomEvent('cheesecool:question-preview',{detail:{scope:scope.ids,question:''}}));
 },[graphFocus,open,turns,question,scope.ids]);
 useEffect(()=>{
  if(graphFocus&&open)return ()=>{window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail:[]}));};
 },[graphFocus,open]);
 useEffect(()=>()=>{generation.current++;request.current?.abort();},[]);
 useEffect(()=>{
  if(!open||!root.current)return;
  previousFocus.current=document.activeElement as HTMLElement;
  const background=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==root.current).map(el=>({el,inert:el.inert}));
  const overflow=document.body.style.overflow;
  background.forEach(({el})=>{el.inert=true;});
  document.body.style.overflow='hidden';
  const stop=trackOverlayViewport(window,document,root.current);
  if(!startInsight&&!(scope.ids.length>1&&window.matchMedia?.('(max-width:650px)').matches))field.current?.focus({preventScroll:true});
  return()=>{
   stop();background.forEach(({el,inert})=>{el.inert=inert;});
   document.body.style.overflow=overflow;
   previousFocus.current?.focus?.({preventScroll:true});
  };
 },[open]);
 useEffect(()=>{messages.current?.scrollTo({top:insightMode&&turns.length===1&&!busy?0:messages.current.scrollHeight,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});},[turns.length,busy]);
 async function ask(insight=false){
  const prompt=insight?tr('综合这些资料，哪些联系容易被忽略？核对分歧、证据缺口和下一步验证方法。'):question.trim();
  if(archived||request.current||!prompt)return;
  if(!thread)setInsightMode(insight);
  const text=prompt,token=++generation.current,controller=new AbortController();request.current=controller;setBusy(true);setError('');setConflict(false);
  try{const response=await fetch('/api/knowledge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:text,...(insight?{operation:'insight'}:{}),scope_ids:scope.ids,...(thread?{conversation_id:thread.id,expected_version:thread.version}:{})}),signal:AbortSignal.any([controller.signal,AbortSignal.timeout(125000)])});const data=await response.json();if(!response.ok){if(response.status===409&&thread)setConflict(true);throw Error(response.status===503&&String(data.error).includes('配置模型')?'AI 问答暂未启用，你的资料仍可正常阅读。':data.error||'回答暂未完成');}if(generation.current!==token)return;setTurns(old=>[...old,{question:text,answer:data.answer,citations:data.citations}]);setThread({id:data.conversation_id,version:data.version});setQuestion('');onDraft?.('');}
  catch(e){if(generation.current===token)setError(e instanceof Error&&!['TypeError','TimeoutError','SyntaxError'].includes(e.name)?e.message:'连接暂时中断，问题已保留，可以重试');}
  finally{if(generation.current===token){request.current=null;setBusy(false);}}
 }
 // Only the explicit discovery action opts in. Deferring one tick cancels
 // the probe mount under Strict Mode before it consumes a question.
 useEffect(()=>{
  if(!startInsight||!open||scope.ids.length<2)return;
  const timer=window.setTimeout(()=>void ask(true),0);
  return ()=>window.clearTimeout(timer);
 },[startInsight,open]);
 async function reload(){
  if(!thread||request.current)return;const controller=new AbortController(),token=++generation.current;request.current=controller;setBusy(true);
  try{const response=await fetch('/api/knowledge?id='+encodeURIComponent(thread.id),{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]),cache:'no-store'});const data=await response.json();if(generation.current!==token)return;if(!response.ok)throw Error(data.error||'暂时无法读取对话');if(JSON.stringify([...(data.conversation.scope_ids||[])].sort())!==JSON.stringify([...scope.ids].sort()))throw Error('对话范围不一致，请返回资料后重新打开');setTurns(data.conversation.turns);setThread({id:thread.id,version:data.conversation.version});setConflict(false);setError('已载入最新对话，你的问题仍保留。');}
  catch(e){if(generation.current===token)setError(e instanceof Error?e.message:'暂时无法读取对话');}
  finally{if(generation.current===token){request.current=null;setBusy(false);}}
 }
 function stop(){generation.current++;request.current?.abort();request.current=null;setBusy(false);setError('已停止等待，问题已保留。后台可能仍在完成本轮回答，可在内容管理的问答历史中查看。');}
 if(!open)return null;
 return createPortal(<div ref={root} className="workspace-question-overlay" data-graph-focus={graphFocus} onClick={e=>{if(!seed&&e.target===e.currentTarget)onClose();}}><section className="workspace-question" role="dialog" aria-modal="true" aria-labelledby="workspace-question-title" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();if(!seed)onClose();}if(e.key==='Tab'){const items=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),textarea,input,a,summary')],first=items[0],last=items.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
 {seed?<ResearchDraft seed={seed} back={()=>setSeed(null)}/>:<>
 <header><div><h2 id="workspace-question-title">{insightMode?tr("星群洞察"):tr("问 AI")}</h2><p title={scope.title}>{scope.title}</p></div><div className="question-header-actions">{thread&&<button type="button" className="app-action" disabled={busy} onClick={()=>{setArchived(false);setInsightMode(false);setTurns([]);setThread(null);setError('');setConflict(false);field.current?.focus();}}>{tr("新对话")}</button>}<button className="app-icon-button" aria-label={tr("返回资料")} onClick={onClose}>×</button></div></header>
 <div className="question-scope">{archived?tr("专题资料已变化，这段对话仅供回顾。点击「新对话」使用当前资料。"):<>{tr("仅使用所选")} {scope.ids.length} {tr("条资料的已采集正文")}</>}
  {scope.items?.length===scope.ids.length&&<button className="app-action" disabled={busy} onClick={()=>setSeed({kind:'collection',items:scope.items!,title:scope.title,content:''})}>{tr("存为专题")}</button>}</div>
 <div className="question-messages" ref={messages} aria-live="polite">{!turns.length&&!busy&&<div className="question-empty"><h3>{tr("从这些资料继续思考")}</h3><p>{tr("可以提炼要点、比较观点，或核对一个具体问题。回答会附上可查证的原文片段。")}</p>
 {scope.ids.length>1&&!busy&&!question.trim()&&<button type="button" className="insight-start app-action" onClick={()=>void ask(true)}>
   <span aria-hidden="true">✧</span><span>{tr('生成星群洞察')}<small>{tr('对照原文，找出隐藏联系、分歧与待验证的问题')}</small></span><span aria-hidden="true">→</span>
 </button>}
 {scope.ids.length>1&&!question&&!busy&&<div className="research-prompts">
   {researchPrompts.map(([label,text])=><button type="button" className="app-action" key={label} onClick={()=>{
     setQuestion(tr(text));onDraft?.(tr(text));field.current?.focus();
   }}>{tr(label)}</button>)}
 </div>}
 </div>}{turns.map((turn,i)=><article key={i}><h3>{turn.question}</h3><div className="question-answer">{turn.answer.split(/\n\n/).map((paragraph,k)=>{
   const suffix=paragraph.match(/(?:〔\d+〕)+$/)?.[0]||'';
   const refs=Array.from(suffix.matchAll(/〔(\d+)〕/g),m=>Number(m[1])-1);
   if(!refs.length||refs.some(n=>!turn.citations[n]))return <ReactMarkdown key={k} components={{a:({children})=><span>{children}</span>}}>{paragraph}</ReactMarkdown>;
   return <p key={k}>{paragraph.slice(0,-suffix.length)}{refs.map((n,j)=><button key={j} className="question-ref" aria-label={'查看依据 '+(n+1)} onClick={e=>{
     const source=e.currentTarget.closest('article')?.querySelectorAll<HTMLDetailsElement>('.question-citations details')[n];
     if(source){source.open=true;source.querySelector('summary')?.focus();source.scrollIntoView?.({block:'nearest'});}
   }}>{n+1}</button>)}</p>;
 })}</div>{!!turn.citations.length&&<div className="question-citations" aria-label="引用原文">{turn.citations.map((citation,n)=><details key={citation.chunk_id+':'+n}><summary><span>{n+1}</span>{citation.title}</summary><blockquote>{citation.quote}</blockquote>{citation.archive_url&&/^\/document\/[a-f\d-]+\?version=[a-f\d]{64}$/i.test(citation.archive_url)&&<a href={citation.archive_url+'&from=workspace'}>{tr("阅读全文与批注 ↗")}</a>}</details>)}<small>{tr("引用了")} {new Set(turn.citations.map(c=>c.bookmark_id)).size}  / {archived?initial?.scope_ids.length:scope.ids.length} {tr("份资料，回答依据检索到的原文片段")}</small></div>}{!archived&&turn.citations.length>0&&turn.citations.every(c=>scope.ids.includes(c.bookmark_id))&&<button className="app-action" disabled={busy} onClick={()=>setSeed({kind:'note',...researchNote(turn,scope.ids,scope.topicId),...(insightMode&&i===0?{title:(tr("星群洞察")+" · "+scope.title).slice(0,240)}:{})})}>{insightMode?tr("保存为芝士"):tr("编辑为新芝士")}</button>}</article>)}{busy&&<p className="question-working" role="status">{tr("正在所选资料中检索并核对原文…")}</p>}</div>
 {!archived&&<form onSubmit={e=>{e.preventDefault();void ask();}}>{error&&<p className="question-error" role="alert">{error}</p>}{conflict&&<button type="button" className="app-action" disabled={busy} onClick={()=>void reload()}>{tr("载入最新对话")}</button>}<label className="sr-only" htmlFor="workspace-question-input">{turns.length?tr("继续追问"):tr("你的问题")}</label><textarea ref={field} id="workspace-question-input" value={question} onChange={e=>{setQuestion(e.target.value);onDraft?.(e.target.value);}} maxLength={240} rows={3} disabled={busy} placeholder={turns.length?tr("继续围绕这些资料追问…"):tr("你想了解什么？")} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.nativeEvent.keyCode!==229){e.preventDefault();void ask();}}}/><footer><span>{tr("答案以引用原文为依据")}</span>{busy?<button type="button" className="app-action" onClick={stop}>{tr("停止等待")}</button>:<button className="app-action" data-emphasis="primary" disabled={!question.trim()}>{tr("发送")}</button>}</footer></form>}
 </>}
 </section></div>,document.body);
}
