'use client';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useLanguage} from './language';
import {callInput,deviceSpeech} from '@/lib/voice-speech';
import {layoutLabels,layoutCommand} from '@/lib/voice-layout';
import {lines} from '@/lib/voice-stream';
import {LocalListener,desktopWebKit,deviceCapable} from './local-listener';
import {VoiceSession,recognizer} from './voice-session';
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
 // Input must survive both the response request and cancellation of playback.
 const [session]=useState(()=>new VoiceSession());
 const [input]=useState(()=>new VoiceSession());
 const responding=useRef(false),inputActive=useRef(false);
 const echo=useRef({spoken:'',until:0});
 const holdTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function yieldToSpeaker(){
  if(!responding.current)return;
  session.hold();
  clearTimeout(holdTimer.current);
  holdTimer.current=setTimeout(()=>session.resume(),local.current?6000:2000);
 }
 function stopAnswer(){
  clearTimeout(holdTimer.current);
  responding.current=false;
  echo.current.until=performance.now()+1100;
  session.cancel();
  setPhase('listening');setStage('');setReply('');setLine('');setHeard('');
 }
 function userSpeech(text:string,final:boolean){
  const recent=responding.current||performance.now()<echo.current.until;
  return callInput(text,recent?echo.current.spoken:'',final);
 }
 function interruptAnswer(){
  stopAnswer();
  if(!inputActive.current)listen();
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
 const selection=useRef<{ids?:string[];topic?:string}>({});
 const local=useRef<LocalListener|null>(null);
 const deviceKey='cheesecool:device-voice:'+owner;
 function preferDevice(){
  try{return sessionStorage.getItem(deviceKey)==='1';}catch{return false;}
 }
 function rememberDevice(enabled:boolean){
  try{if(enabled)sessionStorage.setItem(deviceKey,'1');else sessionStorage.removeItem(deviceKey);}catch{}
 }
 const [phrase,setPhrase]=useState(false);
 const [inputHint,setInputHint]=useState('');
 const [offerLocal,setOfferLocal]=useState(false);
 const [stage,setStage]=useState(t('正在连接麦克风','Connecting microphone','マイクに接続中'));
 const active=records.find(x=>x.id===selected);
 const historyLabel=t('通话记录','Call history','通話履歴');
 const keyboard=t('转文字','Text','文字入力');
 const paused=phase==='paused',interrupt=phase==='speaking'||phase==='thinking';
 const control=paused?t('继续说','Resume','再開'):interrupt?t('打断','Interrupt','割り込む'):t('静音','Mute','ミュート');
 const status={paused:t('已暂停','Paused','一時停止'),speaking:t('正在回答','Speaking','応答中'),thinking:t('正在查找芝士','Searching your library','ライブラリを検索中'),listening:t('正在听','Listening','聞き取り中')};
 function cancel(){
  setPhrase(false);setInputHint('');
  responding.current=false;inputActive.current=false;echo.current={spoken:'',until:0};
  clearTimeout(holdTimer.current);input.cancel();local.current?.cancel();session.cancel();clearTimeout(timer.current);clearTimeout(sequence.current);
 }
 function pause(){
  local.current?.dispose();cancel();setStage('');setLine('');setPhase('paused');
 }
 function archive(){
  cancel();
  local.current?.dispose();local.current=null;setOfferLocal(false);
  selection.current={};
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
 function listen(){
  cancel();
  if(!local.current&&deviceCapable()&&(preferDevice()||(!recognizer()&&desktopWebKit())))local.current=new LocalListener();
  connect(performance.now(),0);
 }
 function connect(since:number,attempts:number){
  if(document.hidden){pause();return;}
  inputActive.current=true;
  if(!responding.current){setPhase('listening');setLine('');setNotice('');setHeard('');}
  setOfferLocal(false);
  const received=(raw:string)=>{
   inputActive.current=false;
   clearTimeout(timer.current);
   const text=userSpeech(raw,true);
   if(!text){session.resume();connect(performance.now(),0);return;}
   if(responding.current)stopAnswer();
   setPhrase(false);setInputHint('');
   setStage('');
   clearTimeout(sequence.current);
   if(/^(?:停止对话|结束对话|挂断|stop listening|end call|会話を終了)[。.!！]?$/i.test(text)){end();return;}
   const last=turns.current.at(-1);
   const command=layoutCommand(text,last&&{question:last.question,ids:citationIds(last.citations)});
   const {layouts}=command;
   if(layouts.length){
    const continuing=command.reference||/^(?:再|然后|接着)/u.test(text);
    if(!continuing||command.topic||(!command.reference&&command.ids)){
     selection.current={ids:command.ids,topic:command.topic};
    }else if(command.reference&&!selection.current.ids&&!selection.current.topic){
     selection.current={ids:command.ids};
    }
    // Keep listening through the entire animation. New speech supersedes queued shapes.
    listen();
    const show=(i:number)=>{
     const layout=layouts[i];
     if(layout==='reset')selection.current={};
     const detail={layout,...selection.current,accepted:false};
     window.dispatchEvent(new CustomEvent('cheesecool:voice-layout',{detail}));
     if(!detail.accepted){emptyLayout();return;}
     const [zh,en,ja]=layoutLabels[layout];
     setReply(t('已切换为'+zh,en,ja+'に切り替えました'));
     if(i+1<layouts.length)sequence.current=setTimeout(()=>show(i+1),1300);
    };
    show(0);return;
   }
   if(spokenIntent(text).kind!=='ask'||text.length>240){type(text);return;}
   selection.current={};
   void ask(text);
  };
  // Some WebKit builds reject simultaneous playback and recognition.
  // Keep the answer playing and fall back to a fresh listen when it ends.
  const duringAnswer=(reason?:string)=>{
   inputActive.current=false;
   if(!responding.current)return false;
   session.resume();
   if(!document.hidden&&attempts<2&&['aborted','network','no-speech','timeout'].includes(reason||'')){
    timer.current=setTimeout(()=>{if(responding.current)connect(since,attempts+1);},400);
   }
   return true;
  };
  if(local.current){
   void local.current.listen(lang,received,reason=>{
    if(duringAnswer(reason))return;
    if(reason==='no-speech'&&performance.now()-since<45000&&attempts===0&&!document.hidden){
     connect(since,1);return;
    }
    if(reason!=='no-speech'){local.current=null;rememberDevice(false);}
    pause();
    setNotice(reason==='no-speech'?t('没有听到声音，点继续说','No speech detected. Tap Resume.','音声がありません。再開してください')
     :reason==='not-allowed'?t('请检查麦克风权限','Check microphone access','マイクの権限を確認してください')
     :reason==='audio-capture'?t('没有收到麦克风音频，请检查声音输入设备后点继续说','No microphone signal. Check your sound input and resume.','入力機器を確認して再開してください')
     :t('本机识别未能启动，请检查设备或网络','Check device and network for local recognition','端末とネットワークを確認してください'));
   },state=>{
    if(responding.current){
     if(state==='speech'||state==='decoding')yieldToSpeaker();
     return;
    }
    if(state==='listening'&&!preferDevice())rememberDevice(true);
    setPhrase(state==='speech');
    setInputHint(state==='quiet'?t('还没听到声音，请检查 Mac「系统设置 → 声音 → 输入」的设备和音量','Check the device and level in System Settings → Sound → Input','システム設定 → サウンド → 入力を確認してください'):'');
    setStage(state==='loading'?t('正在准备本机识别','Preparing on-device recognition','端末内認識を準備中')
    :state==='speech'?t('听到你了','Hearing you','音声を検出')
    :state==='decoding'?t('本机识别中','Transcribing on device','端末内認識中'):t('正在听 · 本机','Listening on device','端末で聞き取り中'));
   });
   return;
  }
  let audioAt:number|undefined;
  if(!responding.current)setStage(t('正在连接麦克风','Connecting microphone','マイクに接続中'));
  const failed=(reason?:string)=>{
   clearTimeout(timer.current);
   if(duringAnswer(reason))return;
   // A real silence timeout is different from WebKit ending before capture.
   const idle=reason==='no-speech'&&audioAt!==undefined&&performance.now()-audioAt>=2000;
   const transient=reason==='no-speech'||reason==='aborted'||reason==='network';
   // A second Web Speech start cannot restore a lost user gesture.
   // Switch inside the same call, never after denial, mute or backgrounding.
   if(!idle&&!document.hidden&&desktopWebKit()&&
     (transient||reason==='timeout'||reason==='unavailable'||reason==='service-not-allowed')){
    local.current=new LocalListener();
    connect(performance.now(),0);return;
   }
   if(transient&&!document.hidden&&(idle||attempts===0)&&performance.now()-since<45000){
    setStage(t('正在连接麦克风','Connecting microphone','マイクに接続中'));
    timer.current=setTimeout(()=>connect(since,idle?0:1),idle?150:450);
    return;
   }
   pause();
   if(!idle&&reason!=='not-allowed'&&reason!=='audio-capture'){
    setOfferLocal(deviceCapable());
   }
   if(reason==='no-speech'&&!idle)reason='unavailable';
   setNotice(reason==='no-speech'?t('需要时点继续说','Resume when ready','再開するときにタップ')
    :reason==='not-allowed'?t('请检查麦克风权限，或转为文字','Check microphone access or switch to text','マイクを確認するか、文字入力に切り替えてください')
    :reason==='audio-capture'?t('麦克风不可用，请检查输入设备','Check your microphone input','マイクの入力を確認してください')
    :reason==='network'?t('语音服务连接失败，请检查网络','Check your network connection','ネットワーク接続を確認してください')
    :t('语音识别暂时不可用，请重试或转文字','Speech recognition unavailable. Retry or type.','音声認識を再試行するか、文字入力に切り替えてください'));
  };
  timer.current=setTimeout(()=>{input.cancel();failed('timeout');},12000);
  input.listen(lang,raw=>{
   const text=userSpeech(raw,false);
   if(!text){if(raw.trim().length>=2)session.resume();return;}
   if(responding.current)stopAnswer();
   clearTimeout(sequence.current);setHeard(text);
  },received,failed,()=>{
   clearTimeout(timer.current);
   audioAt=performance.now();
   setStage('');
  },yieldToSpeaker);
 }
 async function ask(question:string){
  const signal=session.request();
  responding.current=true;
  if(performance.now()>echo.current.until)echo.current={spoken:'',until:0};
  connect(performance.now(),0);
  if(signal.aborted)return;
  setHeard(question);setReply('');setPhase('thinking');
  try{
   const res=await fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',signal,
    body:JSON.stringify({question,locale,stream:true,speak:false,useMemory:false,history:turns.current.slice(-3).map(({question,answer})=>({question,answer}))})});
   const interrupted=t('连接暂时中断','Connection interrupted','接続できません');
   if(!res.ok)throw Error((await res.json()).error||interrupted);
   const pending:string[]=[];
   let playing=false,complete=false,accepted='';
   function play(audio?:string){
    if(signal.aborted||playing)return;
    const sentence=pending.shift();
    if(!sentence){
     if(complete){
      responding.current=false;echo.current.until=performance.now()+1100;
      if(inputActive.current){setPhase('listening');setStage('');setHeard('');setLine('');}
      else listen();
     }
     else setPhase('thinking');
     return;
    }
    playing=true;
    echo.current.spoken=(echo.current.spoken+' '+deviceSpeech(sentence,lang)).slice(-1600);
    setLine('');setReply(sentence);setHeard('');setPhase('speaking');
    session.speak(sentence,lang,()=>{playing=false;play();},()=>{
     pause();setNotice(t('朗读不可用，可查看字幕','Playback unavailable. Captions are visible.','音声を再生できません。字幕をご覧ください。'));
    },undefined,setLine,audio);
   }
   function accept(data:Omit<VoiceTurn,'question'>&{audio?:string},final:boolean){
    if(signal.aborted)return;
    if(!data.answer.startsWith(accepted))throw Error(interrupted);
    const next=data.answer.slice(accepted.length).trim();
    if(next){
     accepted=data.answer;
     pending.push(next);
     focus(citationIds(data.citations));
    }
    if(final){
     complete=true;
     turns.current.push({question,answer:data.answer,citations:data.citations});
    }
    play(data.audio);
   }
   if(res.headers?.get('content-type')?.includes('application/x-ndjson')&&res.body){
    for await(const line of lines(res.body)){
     if(signal.aborted)return;
     const record=JSON.parse(line);
     if(record.done){accept(record.done,true);return;}
     if(!record.part)throw Error(interrupted);
     accept(record.part,false);
    }
    throw Error(interrupted);
   }
   accept(await res.json(),true);
  }catch(e){
   if(signal.aborted)return;
   pause();setNotice((e as Error).message);
  }
 }
 function start(){
  started.current=Date.now();setSeconds(0);setReply('');setReview(false);setSelected('');
  listen();
 }
 useEffect(()=>{
  window.addEventListener('cheesecool:layout-empty',emptyLayout);
  const el=dialog.current!;el.showModal?.();el.focus({preventScroll:true});
  const hide=()=>{if(document.hidden)pause();};
  document.addEventListener('visibilitychange',hide);
  // Keep startup in the current task without double-starting on Strict Mode remount.
  let mounted=true;
  if(process.env.NODE_ENV==='production'&&/Apple/i.test(navigator.vendor))listen();
  else queueMicrotask(()=>{if(mounted)listen();});
  return ()=>{mounted=false;local.current?.dispose();window.removeEventListener('cheesecool:layout-empty',emptyLayout);cancel();document.removeEventListener('visibilitychange',hide);el.close?.();focus([]);};
 },[]);
 useEffect(()=>{
  if(review)return;
  const tick=setInterval(()=>setSeconds(Math.floor((Date.now()-started.current)/1000)),1000);
  return ()=>clearInterval(tick);
 },[review]);
 useEffect(()=>{
  if(review)return;
  if(caption.current)caption.current.scrollTop=heard?caption.current.scrollHeight:0;
  if(!heard||layoutCommand(heard).layouts.length||spokenIntent(heard).kind!=='ask')return;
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
  onCancel={e=>{e.preventDefault();if(review)onClose();else end();}}>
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
   {(recognizer()||desktopWebKit())&&<button className="voice-primary" onClick={start}>{t('再次通话','Call again','もう一度話す')}</button>}</footer>
  </>:<>
   <div className="call-stage"><CallOrb origin={origin} phase={phase} signal={heard||line||reply}/></div>
   <div className="call-dock">
    <div className="call-status"><span aria-hidden="true"><i/><i/><i/><i/><i/></span><strong role="status">{stage||status[phase]}</strong><time>{clock}</time></div>
    <div ref={caption} className="call-caption" aria-live="polite">{phrase?<button type="button" className="call-finish" onClick={()=>local.current?.finishPhrase()}>{t('说完了','Done speaking','話し終わりました')}</button>:inputHint||notice||heard||line||reply||(stage?'':t('想聊点什么？','What’s on your mind?','何について話しますか？'))}</div>
    {offerLocal&&<div className="local-offer">
     <small>{t('首次下载约 64 MB · 仅发送识别后的问题文字','First download ~64 MB · Only question text is sent','初回約64 MB・質問のテキストのみ送信')}</small>
     <button className="voice-primary" onClick={()=>{local.current=new LocalListener();listen();}}>{t('启用本机识别','Use on-device recognition','端末内認識を使う')}</button>
    </div>}
    <div className="call-controls">
     <button onClick={()=>type(heard)}><Glyph name="keys"/>{keyboard}</button>
     <button onClick={()=>{if(paused)listen();else if(interrupt)interruptAnswer();else pause();}}><Glyph name={paused?'muted':'mic'}/>{control}</button>
     <button className="call-end" onClick={()=>end()}><Glyph name="end"/>{t('挂断','End','終了')}</button>
     <button onClick={()=>end(true)}><Glyph name="history"/>{turns.current.length?t('结束回看','End & review','終了・履歴'):historyLabel}</button>
    </div>
    <small>{local.current?t('音频仅在本机处理','Audio stays on this device','音声は端末内で処理されます'):t('浏览器可能联网识别 · 文字记录仅保存在本机','Recognition may use the network · Transcripts on this device','オンライン音声認識 · 履歴は端末内のみ')}</small>
   </div>
  </>}
 </dialog>,document.body);
}
