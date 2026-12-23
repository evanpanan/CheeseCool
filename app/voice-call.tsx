'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from './language';
import {layoutLabels,voiceLayouts} from '@/lib/voice-layout';
import {readVoiceResponse} from './voice-response';
import {LocalListener} from './local-listener';
import {VoicePicker} from './voice-picker';
import {deviceVoiceSession,voiceKey,recognizer,speechIssue} from './voice-session';
import {CallOrb,type CallPhase} from './call-orb';
import {citationIds,spokenIntent,type VoiceTurn} from '@/lib/voice-context';
import {readCalls,storeCalls} from '@/lib/call-records';

type Props={origin?:{x:number;y:number};owner:string;onClose:()=>void;onLocate:(id:string)=>void;onText:(text:string)=>void};
const paths={
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
 muted:'M3 3l18 18M9 9v3a3 3 0 0 0 4.5 2.6M9.6 3.2A3 3 0 0 1 15 5v5M5 10v2a7 7 0 0 0 11.9 5M19 10v2l-.2 1.5M12 19v3',
 end:'M2 14c0-7 20-7 20 0v2q0 1-1 1l-4-1q-1 0-1-1v-2q-4-1.5-8 0v2q0 1-1 1l-4 1q-1 0-1-1Z',
 keys:'M3 5h18q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V6q0-1 1-1ZM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
};
function Glyph({name}:{name:keyof typeof paths}){
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}
function focus(ids:string[]){window.dispatchEvent(new CustomEvent('cheesecool:voice-focus',{detail:ids}));}

export function VoiceCall({origin,owner,onClose,onLocate,onText}:Props){
 const locale=useLanguage(),lang=locale==='en'?'en-US':locale==='ja'?'ja-JP':locale;
 const t=(zh:string,en:string,ja:string)=>locale==='en'?en:locale==='ja'?ja:zh;
 const [session]=useState(()=>deviceVoiceSession(owner,lang));
 const [picking,setPicking]=useState(false);
 const resumeAfterPicker=useRef(false);
 function closePicker(id?:string){
  if(id!==undefined){
   session.voiceId=id;
   try{localStorage.setItem(voiceKey(owner,lang),id);}catch{/* Keep the choice for this call. */}
  }
  setPicking(false);
  if(resumeAfterPicker.current&&!document.hidden)timer.current=setTimeout(listen,0);
 }
 const [phase,setPhase]=useState<CallPhase>('listening');
 const [heard,setHeard]=useState(''),[reply,setReply]=useState(''),[notice,setNotice]=useState('');
 const [records,setRecords]=useState(()=>readCalls(owner));
 const [review,setReview]=useState(false),[selected,setSelected]=useState('');
 const [seconds,setSeconds]=useState(0);
 const [line,setLine]=useState('');
 const dialog=useRef<HTMLDialogElement>(null),caption=useRef<HTMLDivElement>(null);
 const turns=useRef<VoiceTurn[]>([]),started=useRef(Date.now()),timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const sequence=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const local=useRef<LocalListener|null>(null);
 const [offerLocal,setOfferLocal]=useState(false);
 const [localStatus,setLocalStatus]=useState('');
 const [receiving,setReceiving]=useState(false);
 const listenSince=useRef(0),emptyEnds=useRef(0);
 const active=records.find(x=>x.id===selected);
 const historyLabel=t('通话记录','Call history','通話履歴');
 const keyboard=t('转文字','Text','文字入力');
 const paused=phase==='paused',interrupt=phase==='speaking'||phase==='thinking';
 const control=paused?t('继续说','Resume','再開'):interrupt?t('打断','Interrupt','割り込む'):t('静音','Mute','ミュート');
 const status={paused:t('已暂停','Paused','一時停止'),speaking:t('正在回答','Speaking','応答中'),thinking:t('正在查找芝士','Searching your library','ライブラリを検索中'),listening:t('正在听','Listening','聞き取り中')};
 function cancel(){
  local.current?.cancel();session.cancel();clearTimeout(timer.current);clearTimeout(sequence.current);
 }
 function pause(){
  local.current?.dispose();cancel();setLocalStatus('');setLine('');setPhase('paused');
 }
 function archive(){
  local.current?.dispose();local.current=null;setOfferLocal(false);
  cancel();
  const list=turns.current;
  if(!list.length)return;
  const entry={id:crypto.randomUUID(),time:started.current,turns:list};
  const next=[entry,...readCalls(owner)].slice(0,10);
  turns.current=[];
  setRecords(next);setSelected(entry.id);
  if(!storeCalls(owner,next))setNotice(t('记录仅在本次窗口中可见','History available only in this window','履歴はこの画面でのみ表示されます'));
 }
 function end(showList=false){
  setNotice('');focus([]);archive();
  if(showList)setSelected('');
  setReview(true);
 }
 function type(text=''){focus([]);archive();onText(text);}
 function emptyLayout(){
  clearTimeout(sequence.current);
  focus([]);
  setReply(t('当前没有可排列的芝士','No nodes in this view','表示できるノードがありません'));
 }
 function listen(retried=false,continuing=false){
  if(!continuing){listenSince.current=performance.now();emptyEnds.current=0;}
  cancel();setReceiving(false);setPhase('listening');setLine('');setNotice('');setHeard('');
  setOfferLocal(false);setLocalStatus('');
  const received=(text:string)=>{
   setLocalStatus('');
   clearTimeout(sequence.current);
   if(/^(?:停止对话|结束对话|挂断|stop listening|end call|会話を終了)[。.!！]?$/i.test(text)){end();return;}
   const layouts=voiceLayouts(text);
   if(layouts.length){
    // Keep listening through the entire animation. New speech supersedes queued shapes.
    listen();
    const show=(i:number)=>{
     const layout=layouts[i],detail={layout,accepted:false};
     window.dispatchEvent(new CustomEvent('cheesecool:voice-layout',{detail}));
     if(!detail.accepted){emptyLayout();return;}
     const [zh,en,ja]=layoutLabels[layout];
     setReply(t('已切换为'+zh,en,ja+'に切り替えました'));
     if(i+1<layouts.length)sequence.current=setTimeout(()=>show(i+1),1300);
    };
    show(0);return;
   }
   if(spokenIntent(text).kind!=='ask'||text.length>240){type(text);return;}
   void ask(text);
  };
  if(local.current){
   void local.current.listen(lang,received,reason=>{
    if(reason!=='no-speech')local.current=null;
    pause();
    setNotice(reason==='model'?t('本机识别未能启动，请检查网络或设备。','Device recognition unavailable. Check your connection or device.','端末内認識を開始できません。'):speechIssue(reason,t));
   },stage=>{
    setReceiving(stage==='listening');
    setLocalStatus(stage==='loading'?t('正在准备本机识别…','Preparing on-device speech…','端末内認識を準備中…'):stage==='decoding'?t('本机识别中…','Transcribing on device…','端末で認識中…'):t('正在听 · 本机','Listening · On device','聞き取り中 · 端末内'));
   });
   return;
  }
  session.listen(lang,text=>{if(text)clearTimeout(sequence.current);setHeard(text);},received,reason=>{
   setReceiving(false);
   if(!retried&&!document.hidden&&(reason==='network'||reason==='busy'||reason==='aborted'||reason==='unsupported-mode'||reason==='unavailable')){
    setNotice(t('正在重新连接语音…','Reconnecting…','再接続中…'));
    timer.current=setTimeout(()=>{if(!document.hidden)listen(true,true);else pause();},650);
    return;
   }
   // Use wall time for silence. A burst of empty end events isn't user inactivity.
   if((reason==='no-speech'||reason==='early-end')&&!document.hidden){
    const elapsed=performance.now()-listenSince.current;
    const count=++emptyEnds.current;
    if(elapsed<30000&&count<=8){
     const delay=reason==='early-end'?Math.min(1600,250*count):400;
     timer.current=setTimeout(()=>{if(!document.hidden)listen(retried,true);else pause();},delay);
     return;
    }
   }
   pause();
   if(['aborted','busy','unavailable','early-end','unsupported-mode','service-not-allowed','network'].includes(reason||'')&&
     typeof Worker!=='undefined'&&typeof AudioWorkletNode!=='undefined'&&typeof navigator.mediaDevices?.getUserMedia==='function'){
    setOfferLocal(true);setHeard('');setReply('');
    setNotice(t('浏览器识别中断，可改用本机识别。','Browser speech stopped. Try on-device recognition.','ブラウザの認識が停止しました。端末内認識をお試しください。'));
    return;
   }
   setNotice(reason==='no-speech'?t('需要时点继续说','Resume when ready','再開するときにタップ'):speechIssue(reason,t));
  },()=>setReceiving(true));
 }
 async function ask(question:string){
  const signal=session.request();
  setHeard(question);setReply('');setPhase('thinking');
  try{
   const res=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal,
    body:JSON.stringify({question,locale,stream:true,speak:!session.voiceId,useMemory:false,history:turns.current.slice(-3).map(({question,answer})=>({question,answer}))})});
   if(!res.ok)throw Error((await res.json()).error||t('连接暂时中断','Connection interrupted','接続できません'));
   let answer='';
   const audio=await readVoiceResponse(res,data=>{
    if(signal.aborted)return;
    answer=data.answer;
    turns.current.push({question,answer,citations:data.citations});
    setReply(answer);setHeard('');setPhase('speaking');
    focus(citationIds(data.citations));
   });
   if(signal.aborted)return;
   session.speak(answer,lang,listen,()=>{
    pause();setNotice(t('朗读不可用，可查看字幕','Playback unavailable. Captions are visible.','音声を再生できません。字幕をご覧ください。'));
   },undefined,setLine,audio);
  }catch(e){
   if(signal.aborted)return;
   pause();setNotice((e as Error).message);
  }
 }
 function start(){
  started.current=Date.now();setSeconds(0);setReply('');setReview(false);setSelected('');
  listen();
 }
 useLayoutEffect(()=>{
  window.addEventListener('cheesecool:layout-empty',emptyLayout);
  const el=dialog.current!;el.showModal?.();el.focus({preventScroll:true});
  const hide=()=>{if(document.hidden)pause();};
  document.addEventListener('visibilitychange',hide);
  let mounted=true;
  const begin=()=>{if(mounted){if(!document.hidden)listen();else pause();}};
  if(/Apple/i.test(navigator.vendor)&&navigator.userActivation?.isActive)begin();
  else queueMicrotask(begin);
  return ()=>{mounted=false;window.removeEventListener('cheesecool:layout-empty',emptyLayout);cancel();document.removeEventListener('visibilitychange',hide);el.close?.();focus([]);};
 },[]);
 useEffect(()=>{
  if(review)return;
  const tick=setInterval(()=>setSeconds(Math.floor((Date.now()-started.current)/1000)),1000);
  return ()=>clearInterval(tick);
 },[review]);
 useEffect(()=>{
  if(review)return;
  if(caption.current)caption.current.scrollTop=heard?caption.current.scrollHeight:0;
  if(!heard||voiceLayouts(heard).length||spokenIntent(heard).kind!=='ask')return;
  const delay=setTimeout(()=>window.dispatchEvent(new CustomEvent('cheesecool:question-preview',{detail:{question:heard}})),110);
  return ()=>clearTimeout(delay);
 },[heard,review]);
 function remove(){
  const next=readCalls(owner).filter(r=>r.id!==selected);
  if(!storeCalls(owner,next)){setNotice(t('删除失败，请重试','Could not delete','削除できません'));return;}
  setRecords(next);setSelected('');setNotice('');
 }
 const clock=[Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
 return createPortal(<dialog ref={dialog} className="voice-panel voice-call" data-review={review} data-phase={phase}
  aria-label={review?historyLabel:t('与星群对话','Voice call','音声通話')} onKeyDown={e=>e.stopPropagation()}
  onCancel={e=>{e.preventDefault();if(picking)closePicker();else if(review)onClose();else end();}}>
  {review?<><header>
   {active&&<button onClick={()=>setSelected('')}>‹ {historyLabel}</button>}
   <strong>{active?new Date(active.time).toLocaleString(locale):historyLabel}</strong>
   <button aria-label={t('关闭','Close','閉じる')} onClick={onClose}>×</button>
  </header>
  <section className="call-transcript" key={selected}>
   {active?active.turns.map((turn,i)=><article key={i}>
    <strong>{turn.question}</strong><p>{turn.answer}</p>
    {turn.citations.map((c,j)=><details key={j}><summary>〔{j+1}〕 {c.title}</summary><p>{c.quote}</p>
     <button onClick={()=>{onClose();onLocate(c.bookmark_id);}}>{t('定位芝士','Show source','出典を表示')}</button></details>)}
   </article>):records.length?records.map(record=><button key={record.id} onClick={()=>setSelected(record.id)}><b>{record.turns[0]?.question}</b><small>{new Date(record.time).toLocaleString(locale)}</small></button>):<p>{t('还没有已完成的问答','No completed turns yet','完了した会話はありません')}</p>}
  </section>
  <small>{notice||t('本浏览器保留最近 10 次文字记录，不保存录音。','Last 10 transcripts in this browser. No recordings.','このブラウザに直近10件のテキストを保存。録音は保存しません。')}</small>
  <footer>{active&&<button onClick={remove}>{t('删除记录','Delete','削除')}</button>}
   {recognizer()&&<button className="voice-primary" onClick={start}>{t('再次通话','Call again','もう一度話す')}</button>}</footer>
  </>:<>
   <div className="call-stage"><CallOrb origin={origin} phase={phase} signal={heard||line||reply}/></div>
   <div className="call-dock">
    {picking?<VoicePicker lang={lang} selected={session.voiceId} t={t} close={closePicker}/>:<>
    <div className="call-status"><span aria-hidden="true"><i/><i/><i/><i/><i/></span><strong role="status">{localStatus||(phase==='listening'&&!receiving?t('正在连接麦克风','Connecting microphone','マイクに接続中'):status[phase])}</strong><time>{clock}</time>
     <button className="call-tone" onClick={()=>{resumeAfterPicker.current=!paused;pause();setPicking(true);}}>{t('音色','Voice','声')}</button></div>
    <div ref={caption} className="call-caption" aria-live="polite">{heard||line||reply||notice||t('问问你的收藏，或说「把星群变成银河系」','Ask about your library or say “Turn the stars into a galaxy”','コレクションについて質問するか「星群を銀河にして」と話してください')}</div>
    {offerLocal&&<div className="local-offer">
     <small>{t('首次下载约 64 MB · 仅发送识别后的问题文字','First download ~64 MB · Only question text is sent','初回約64 MB・質問のテキストのみ送信')}</small>
     <button className="voice-primary" onClick={()=>{local.current=new LocalListener();listen();}}>{t('启用本机识别','Use on-device recognition','端末内認識を使う')}</button>
    </div>}
    <div className="call-controls">
     <button onClick={()=>type(heard)}><Glyph name="keys"/>{keyboard}</button>
     <button onClick={()=>{if(paused||interrupt){listen();}else pause();}}><Glyph name={paused?'muted':'mic'}/>{control}</button>
     <button className="call-end" onClick={()=>end()}><Glyph name="end"/>{t('挂断','End','終了')}</button>
     <button onClick={()=>end(true)}><Glyph name="history"/>{turns.current.length?t('结束回看','End & review','終了・履歴'):historyLabel}</button>
    </div>
    <small>{notice&&(heard||reply)?notice:local.current?t('录音不上传 · 回答由知识库生成','Audio stays on this device','音声は端末内で処理されます'):t('浏览器可能联网识别 · 文字记录仅保存在本机','Recognition may use the network · Transcripts on this device','オンライン音声認識 · 履歴は端末内のみ')}</small>
    </>}
   </div>
  </>}
 </dialog>,document.body);
}
