'use client';
import {useEffect,useRef,useState} from 'react';
import {desktopWebKit} from './local-listener';
import {VoiceCall} from './voice-call';
import {createPortal} from 'react-dom';
import {useLanguage} from './language';
import {VoiceSession,recognizer} from './voice-session';
import {citationIds,spokenIntent,type Memory,type MemoryKind,type VoiceTurn} from '@/lib/voice-context';

function focusSources(detail:string[]){
 window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail}));
}
async function api(url:string,body?:unknown,signal?:AbortSignal){
 const result=await fetch(url,{signal,cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await result.json();
 if(!result.ok)throw new Error(data.error||String(result.status));
 return data;
}
const memoryUrl='/api/voice/memories';
type VoiceProps={origin?:{x:number;y:number};owner?:string;onClose:(saved:boolean)=>void;onLocate:(id:string)=>void};
export function VoicePanel(props:VoiceProps){
 const [text,setText]=useState<string|null>(null);
 if(props.owner&&text===null&&(recognizer()||desktopWebKit()))return <VoiceCall origin={props.origin} owner={props.owner} onClose={()=>props.onClose(false)} onLocate={props.onLocate} onText={setText}/>;
 return <VoiceEditor {...props} initial={text||''}/>;
}
function VoiceEditor({onClose,onLocate,initial}:VoiceProps&{initial:string}){
 const intent=spokenIntent(initial);
 const locale=useLanguage(),lang=locale==='en'?'en-US':locale==='ja'?'ja-JP':locale;
 const t=(zh:string,en:string,ja:string)=>locale==='en'?en:locale==='ja'?ja:zh;
 const [session]=useState(()=>new VoiceSession());
 const dialog=useRef<HTMLDialogElement>(null),saved=useRef(false),draftId=useRef('');
 const [phase,setPhase]=useState<'idle'|'listening'|'thinking'|'speaking'>('idle');
 const [mode,setMode]=useState<'ask'|'note'|'memory'|'manage'>(intent.kind);
 const [draft,setDraft]=useState(intent.text),[title,setTitle]=useState(Array.from(intent.text).slice(0,36).join('')),[notice,setNotice]=useState('');
 const [handsFree,setHandsFree]=useState(false);
 const [useMemory,setUseMemory]=useState(false);
 const [turns,setTurns]=useState<VoiceTurn[]>([]);
 const [items,setItems]=useState<Memory[]>([]),[edit,setEdit]=useState<Memory>(),[remove,setRemove]=useState('');
 const [kind,setKind]=useState<MemoryKind>('thought'),[busy,setBusy]=useState(false);
 const last=turns.at(-1),canListen=!!recognizer();
 const labels={ask:t('提问','Ask','質問'),note:t('记笔记','Note','ノート'),memory:t('记住','Remember','記憶')};
 const kinds={thought:t('想法','Idea','考え'),preference:t('偏好','Preference','好み'),decision:t('决定','Decision','決定')};
 const cancel=t('取消','Cancel','キャンセル'),manageLabel=t('个人记忆','Memories','個人の記憶');
 const heading=t('与星群对话','Talk to your library','ライブラリと話す');
 useEffect(()=>{
  if(mode!=='ask')return;
  if(!draft.trim()||spokenIntent(draft).kind!=='ask'){
   focusSources(last?citationIds(last.citations):[]);
   return;
  }
  const timer=setTimeout(()=>window.dispatchEvent(new CustomEvent('cheesecool:question-preview',{detail:{question:draft}})),120);
  return ()=>clearTimeout(timer);
 },[draft,mode,last]);
 function stop(){session.cancel();setPhase('idle');}
 function reset(){setTurns([]);focusSources([]);}
 useEffect(()=>{
  const el=dialog.current!;
  el.showModal?.();
  const hide=()=>{if(document.hidden){session.cancel();setPhase('idle');}};
  document.addEventListener('visibilitychange',hide);
  return ()=>{document.removeEventListener('visibilitychange',hide);session.cancel();focusSources([]);el.close?.();};
 },[session]);
 function close(){if(!busy){stop();onClose(saved.current);}}
 function begin(next:'memory'|'note'|'ask',text:string,item?:Memory){
  stop();focusSources([]);setNotice('');setMode(next);setEdit(item);setKind(item?.kind||'thought');
  setDraft(text);setTitle(Array.from(text.split('\n')[0]).slice(0,36).join(''));draftId.current='';
 }
 function listen(history:VoiceTurn[]){
  setPhase('listening');setNotice('');setDraft('');
  session.listen(lang,setDraft,text=>{
   if(mode==='ask'&&/^(?:停止对话|结束对话|stop listening|会話を終了)[。.!！]?$/i.test(text)){
    stop();setDraft('');return;
   }
   const intent=mode==='ask'?spokenIntent(text):{kind:mode,text};
   if(intent.kind==='ask'&&intent.text.length<=240)void ask(intent.text,history,true);
   else if(mode==='ask'&&intent.kind!=='manage')begin(intent.kind,intent.text);
   else {setDraft(text);setPhase('idle');if(mode==='note'&&!title)setTitle(Array.from(text).slice(0,36).join(''));}
  },()=>{setPhase('idle');setNotice(t('未识别到语音，请检查麦克风权限或输入文字。','Check microphone access or type instead.','マイクの許可を確認するか、入力してください。'));});
 }
 async function ask(question:string,history:VoiceTurn[],spoken=false){
  const signal=session.request();
  setDraft(question);setPhase('thinking');setNotice('');
  try{
   const {answer,citations,audio}=await api('/api/voice',{question,speak:spoken&&!handsFree,history:history.map(({question,answer})=>({question,answer})),locale,useMemory},signal);
   if(signal.aborted)return;
   const next=[...history,{question,answer,citations}].slice(-3);
   setTurns(next);setDraft('');focusSources(citationIds(citations));
   if(spoken&&(audio||window.speechSynthesis)){
    setPhase('speaking');
    session.speak(answer,lang,()=>listen(next),()=>setPhase('idle'),handsFree?()=>listen(next):undefined,undefined,audio);
   }else setPhase('idle');
  }catch(e){if(!signal.aborted){setPhase('idle');setNotice(String((e as Error).message));}}
 }
 async function manage(){
  stop();focusSources([]);setMode('manage');setRemove('');setNotice('');setItems([]);
  const signal=session.request();
  try{const data=await api(memoryUrl,undefined,signal);if(!signal.aborted)setItems(data.items);}
  catch(e){if(!signal.aborted)setNotice((e as Error).message);}
 }
 async function save(deletion?:Memory){
  if(busy)return;
  setBusy(true);setNotice('');
  try{
   const id=draftId.current ||= crypto.randomUUID();
   if(mode==='note'){
    await api('/api/workspace',{kind:'note',id,version:0,title:title.trim(),content:draft,references:[],query:''});
    saved.current=true;
   }else{
    const item=deletion||edit;
    await api(memoryUrl,{action:deletion?'delete':edit?'update':'create',id:item?.id||id,updated_at:item?.updated_at,kind,content:deletion?undefined:draft});
    reset();
   }
   if(deletion||edit){begin('ask','');await manage();}
   else{begin('ask','');setNotice(mode==='note'?t('已保存到我的创作','Saved to your notes','ノートに保存しました'):t('已保存到个人记忆','Memory saved','記憶を保存しました'));}
  }catch(e){setNotice((e as Error).message);}
  finally{setBusy(false);}
 }
 function submit(){
  if(mode!=='ask')return void save();
  const intent=spokenIntent(draft);
  if(intent.kind!=='ask')begin(intent.kind,intent.text);
  else void ask(intent.text,turns);
 }
 const status=phase==='listening'?t('正在听 · 停止','Listening · Stop','聞き取り中 · 停止'):phase==='thinking'?t('正在查找 · 取消','Searching · Cancel','検索中 · 中止'):phase==='speaking'?t('打断并说话','Interrupt','割り込む'):t('开始说话','Speak','話す');
 const limit=mode==='ask'?240:mode==='memory'?500:500000;
 return createPortal(<dialog className="voice-panel" data-live={mode==="ask"&&phase!=="idle"} aria-label={heading} ref={dialog} onCancel={e=>{e.preventDefault();close();}} onKeyDown={e=>e.stopPropagation()}>
  <header><strong>{mode==='manage'?manageLabel:heading}</strong>
   <button disabled={busy||!!edit||!!draft.trim()} onClick={()=>mode==='manage'?begin('ask',''):manage()}>{mode==='manage'?t('返回','Back','戻る'):manageLabel}</button>
   <button disabled={busy} aria-label={t('关闭','Close','閉じる')} onClick={close}>×</button>
  </header>
  {mode==='manage'?<section>
   <p>{items.length} / 80 · {t('仅自己可见，不随星群分享','Private · excluded from shares','非公開・共有対象外')}</p>
   {items.map(item=><article key={item.id}><small>{kinds[item.kind]} · {item.updated_at.slice(0,10)}</small><p>{item.content}</p>
    {remove===item.id?<><button disabled={busy} onClick={()=>setRemove('')}>{cancel}</button><button disabled={busy} onClick={()=>save(item)}>{t('确认删除','Confirm deletion','削除を確定')}</button></>:<><button disabled={busy} onClick={()=>begin('memory',item.content,item)}>{t('编辑','Edit','編集')}</button><button disabled={busy} onClick={()=>setRemove(item.id)}>{t('删除','Delete','削除')}</button></>}
   </article>)}
  </section>:<>
  <nav>{(['ask','note','memory'] as const).map(key=><button key={key} disabled={busy||!!edit||phase!=='idle'} aria-pressed={mode===key} onClick={()=>begin(key,draft)}>{labels[key]}</button>)}</nav>
  {mode==='ask'&&last&&<section key={turns.map(x=>x.question).join()}>
   <small>{last.question}</small><p>{last.answer}</p>
   {last.citations.map((source,i)=>{
    const personal=source.bookmark_id.startsWith('memory:');
    return <details key={i}><summary>〔{i+1}〕 {personal?[manageLabel,kinds[source.title.split(' · ')[0] as MemoryKind],source.title.split(' · ')[1]].filter(Boolean).join(' · '):source.title}</summary><p>{source.quote}</p>
     {!personal&&<button onClick={()=>{close();onLocate(source.bookmark_id);}}>{t('定位芝士','Locate source','出典を表示')}</button>}
    </details>;
   })}
  </section>}
  {mode==='ask'&&<div className="voice-options">
  <button className="voice-option" disabled={phase!=='idle'} aria-pressed={useMemory} onClick={()=>{reset();setUseMemory(!useMemory);}}>{useMemory?'✓ ':''}{t('使用个人记忆','Use personal memories','個人の記憶を使用')}</button>
  {canListen&&!!window.speechSynthesis&&<button className="voice-option" disabled={phase!=='idle'} aria-pressed={handsFree} onClick={()=>setHandsFree(!handsFree)}>{handsFree?'✓ ':''}{t('语音打断','Voice interrupt','音声で中断')}</button>}
  {last&&<button disabled={phase!=='idle'} onClick={()=>{reset();setNotice('');}}>{t('新对话','New chat','新しい会話')}</button>}
  </div>}
  {mode==='ask'&&handsFree&&<small>{t('朗读时麦克风也会开启。说“等一下”，等显示“正在听”再提问。建议戴耳机。','Mic stays on during playback. Say “hold on”, then wait for Listening. Headphones recommended.','再生中もマイクがオンになります。「ちょっと待って」と言い、聞き取り中になったら質問してください。')}</small>}
  {mode==='ask'&&useMemory&&<small>{t('相关记忆将随问题发送给问答模型。','Relevant memories are sent to the model with your question.','関連する記憶は質問と一緒にモデルに送られます。')}</small>}
  {mode==='memory'&&<div>{(Object.keys(kinds) as MemoryKind[]).map(k=><button key={k} disabled={busy} aria-pressed={kind===k} onClick={()=>setKind(k)}>{kinds[k]}</button>)}</div>}
  {mode==='note'&&<input disabled={busy} aria-label={t('标题','Title','タイトル')} placeholder={t('标题','Title','タイトル')} value={title} onChange={e=>setTitle(e.target.value)}/>}
  <textarea rows={mode==='ask'?2:4} aria-label={labels[mode]} value={draft} disabled={busy} readOnly={phase==='listening'||phase==='thinking'} onFocus={()=>{if(phase==='speaking')stop();}} onChange={e=>{stop();setDraft(e.target.value);}} placeholder={t('输入文字，或说“记住…”“记一下…”','Type or say “Remember…” or “Take a note…”','入力、または「覚えて」「メモして」')} />
  <footer>
   {canListen&&(!draft||phase!=='idle')&&<button data-active={phase!=='idle'} onClick={()=>phase==='idle'||phase==='speaking'?listen(turns):stop()}>{status}</button>}
   {mode!=='ask'&&<button disabled={busy} onClick={()=>{begin('ask','');if(edit)void manage();}}>{cancel}</button>}
   {phase==='speaking'?<button onClick={stop}>{t('停止','Stop','停止')}</button>:<button className="voice-primary" disabled={busy||phase!=='idle'||!draft.trim()||draft.length>limit||(mode==='note'&&(!title.trim()||Array.from(title.trim()).length>240))} onClick={submit}>{mode==='ask'?labels.ask:t('确认保存','Save','保存')}</button>}
  </footer>
  <small>{draft.length>limit?draft.length+' / '+limit:canListen?t('回答后会继续听。可说“结束对话”停止。浏览器可能联网识别。本站不保存录音或本次对话。','Say “stop listening” after playback. Your browser may use online recognition. We do not save audio or chats.','読み上げ後は「会話を終了」で停止します。ブラウザはオンライン認識を使う場合があります。録音や会話は保存しません。'):t('当前浏览器不支持语音识别，可输入文字。','Voice unavailable. Type to continue.','音声認識非対応です。文字で入力できます。')}</small>
  </>}
  {notice&&<p role="status">{notice}</p>}
 </dialog>,document.body);
}
