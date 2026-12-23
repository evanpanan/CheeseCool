import {preferredVoice,deviceSpeech} from '@/lib/voice-speech';
type Recognition={
 lang:string;interimResults:boolean;continuous?:boolean;start():void;abort():void;
 onresult:(e:{results:ArrayLike<{0:{transcript:string};isFinal:boolean}>})=>void;
 onaudiostart?:()=>void;onspeechstart?:()=>void;onspeechend?:()=>void;
 onend:()=>void;onerror:(event?:{error?:string})=>void;
};
export function recognizer(){
 const browser=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
 return browser.SpeechRecognition||browser.webkitSpeechRecognition;
}

// A turn owns its microphone, request and playback. Cancel invalidates late callbacks.
export class VoiceSession{
 voiceId='';
 allowFallback=true;
 private generation=0;
 private singlePhrase=false;
 private recognition?:Recognition;
 private controller?:AbortController;
 private silence?:ReturnType<typeof setTimeout>;
 private playing=false;
 private playback?:HTMLAudioElement;
 private monitor?:Recognition;
 private stopMonitor(){
  const mic=this.monitor;
  this.monitor=undefined;
  mic?.abort();
 }
 // Only an explicit, isolated command may interrupt playback. Never forward
 // transcripts captured during playback as questions or write commands.
 private monitorPlayback(lang:string,answer:string,interrupt:()=>void){
  const Type=recognizer();
  if(!Type)return;
  try{
   const mic=this.monitor=new Type();
   mic.lang=lang;
   mic.interimResults=true;
   mic.continuous=true;
   const command=lang.startsWith('zh')?'等一下':lang.startsWith('ja')?'ちょっと待って':'hold on';
   const clean=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
   if(clean(answer).includes(clean(command))){this.monitor=undefined;return;}
   mic.onresult=e=>{
    if(mic!==this.monitor||!this.playing)return;
    const text=Array.from(e.results).at(-1)?.[0].transcript||'';
    if(clean(text)!==clean(command))return;
    this.cancel();
    interrupt();
   };
   mic.onend=mic.onerror=()=>{if(this.monitor===mic)this.monitor=undefined;};
   mic.start();
  }catch{this.monitor=undefined;}
 }
 cancel(){
  this.generation++;
  clearTimeout(this.silence);
  this.stopMonitor();
  this.recognition?.abort();
  this.recognition=undefined;
  this.controller?.abort();
  this.controller=undefined;
  if(this.playback){
   this.playback.pause();
   this.playback=undefined;
  }else if(this.playing)window.speechSynthesis?.cancel();
  this.playing=false;
 }
 listen(lang:string,preview:(text:string)=>void,done:(text:string)=>void,fail:(reason?:string)=>void,ready?:()=>void){
  this.cancel();
  window.speechSynthesis?.getVoices?.();
  const Type=recognizer();
  if(!Type)return fail();
  const token=this.generation;
  // WebKit can finalize a short phrase while the caller is still speaking.
  // Only calls opt in. Dictation keeps its immediate final-result behavior.
  const continuous=!!ready&&!this.singlePhrase&&/Apple/i.test(navigator.vendor);
  let transcript='',speaking=false,final=false;
  const started=performance.now();
  const finish=(text:string,reason='no-speech')=>{
   if(token!==this.generation)return;
   if(continuous&&!text&&['early-end','aborted','busy','unavailable','unsupported-mode'].includes(reason)){
    // Keep the simpler recognizer for the remainder of this call.
    this.singlePhrase=true;
   }
   this.cancel();
   if(text)done(text);else fail(reason);
  };
  const error=(event?:{error?:string})=>{
   if(token!==this.generation)return;
   const reason=event?.error||'unavailable';
   if(reason==='no-speech'&&final&&transcript){finish(transcript);return;}
   finish('',reason);
  };
  const settle=()=>{
   clearTimeout(this.silence);
   if(!transcript)return;
   // While the engine reports speech, allow for slow interim updates.
   // A watchdog still handles engines that omit speechend.
   const delay=speaking?(final?1800:6000):(final?750:1800);
   this.silence=setTimeout(()=>finish(transcript),delay);
  };
  try{
   const mic=this.recognition=new Type();
   mic.lang=lang;
   mic.interimResults=true;
   mic.continuous=continuous;
   mic.onaudiostart=()=>{if(token===this.generation)ready?.();};
   mic.onspeechstart=()=>{
    if(token!==this.generation)return;
    ready?.();speaking=true;final=false;settle();
   };
   mic.onspeechend=()=>{
    if(token!==this.generation)return;
    speaking=false;settle();
   };
   mic.onresult=e=>{
    if(token!==this.generation)return;
    const parts=Array.from(e.results);
    const text=parts.map(x=>x[0].transcript).join('').trim();
    if(!text)return;
    ready?.();
    const complete=parts.every(x=>x.isFinal);
    if(complete&&!continuous){finish(text);return;}
    if(text===transcript&&final===complete)return;
    transcript=text;final=complete;
    preview(text);
    settle();
   };
   mic.onerror=event=>{
    if(token!==this.generation)return;
    // Web Speech errors are terminal. Aborting here can interrupt the next capture.
    this.recognition=undefined;
    error(event);
   };
   mic.onend=()=>{
    if(token!==this.generation)return;
    // A naturally ended recognizer must not be aborted a second time.
    this.recognition=undefined;
    finish(transcript,!transcript&&performance.now()-started<1500?'early-end':'no-speech');
   };
   mic.start();
  }catch(e){
   this.recognition=undefined;
   const name=e instanceof Error?e.name:'';
   error({error:name==='NotAllowedError'||name==='SecurityError'?'not-allowed':
    name==='NotSupportedError'?'unsupported-mode':name==='InvalidStateError'?'busy':name==='NetworkError'?'network':
    name==='NotFoundError'||name==='NotReadableError'?'audio-capture':'unavailable'});
  }
 }
 request(){
  this.cancel();
  this.controller=new AbortController();
  return this.controller.signal;
 }
 speak(text:string,lang:string,done:()=>void,fail:()=>void,interrupt?:()=>void,caption?:(line:string)=>void,mp3?:string,systemFallback=false){
  const token=this.generation;
  try{
   if(mp3&&typeof Audio!=='undefined'&&!interrupt){
    try{
     const player=this.playback=new Audio('data:audio/mpeg;base64,'+mp3);
     this.playing=true;
     const finish=(success:boolean)=>{
      if(this.playback!==player||token!==this.generation)return;
      this.playback=undefined;this.playing=false;
      if(success){this.generation++;done();}
      else this.speak(text,lang,done,fail,interrupt,caption);
     };
     player.onended=()=>finish(true);
     player.onerror=()=>finish(false);
     void player.play().catch(()=>finish(false));
     return;
    }catch{this.playback=undefined;this.playing=false;}
   }
   const audio=new SpeechSynthesisUtterance(deviceSpeech(text,lang));
   audio.lang=lang;
   const preferred=!systemFallback&&preferredVoice(window.speechSynthesis.getVoices?.()||[],lang,this.voiceId);
   if(preferred)audio.voice=preferred;
   // Leave neural voices at their native cadence. Slow dense Mandarin only slightly.
   const dense=/[0-9]{4}|[A-Z] [A-Z]/.test(audio.text);
   audio.rate=lang.startsWith('zh')&&dense?.95:1;
   // Boundary events are optional. Without them the full answer stays visible.
   if(caption){
    const lines=audio.text?.match(/[^。！？.!?，,、；;\n]+[。！？.!?，,、；;\n]*|[。！？.!?，,、；;\n]+/gu)||[];
    let index=0,start=0;
    audio.onboundary=event=>{
     if(token!==this.generation||!this.playing)return;
     while(index<lines.length-1&&event.charIndex>=start+lines[index].length)start+=lines[index++].length;
     if(lines[index]?.trim())caption(lines[index].trim());
    };
   }
   let started=false;
   audio.onstart=()=>{
    started=true;
    if(interrupt&&token===this.generation&&this.playing)this.monitorPlayback(lang,text,interrupt);
   };
   const finish=(next:()=>void)=>{
    if(token!==this.generation)return;
    this.stopMonitor();
    this.playing=false;
    this.generation++;
    next();
   };
   audio.onend=()=>finish(done);
   audio.onerror=event=>{
    // A missing voice may still be in the browser's cached list. Never replay
    // a partial answer or silently substitute another voice during a preview.
    if(preferred&&!started&&this.allowFallback&&['voice-unavailable','network','synthesis-failed'].includes(event?.error)){
     finish(()=>this.speak(text,lang,done,fail,interrupt,caption,undefined,true));
    }else finish(fail);
   };
   this.playing=true;
   window.speechSynthesis.speak(audio);
  }catch{this.stopMonitor();this.playing=false;fail();}
 }
}

export function deviceVoiceSession(owner:string|undefined,lang:string){
 const session=new VoiceSession();
 try{if(owner)session.voiceId=localStorage.getItem(voiceKey(owner,lang))||'';}catch{/* Storage unavailable. */}
 return session;
}
export function voiceKey(owner:string,lang:string){return 'cheesecool:voice:'+owner+':'+lang;}

export function speechIssue(reason:string|undefined,t:(zh:string,en:string,ja:string)=>string){
 switch(reason){
  case 'not-allowed':
   return t('请在网站设置中允许麦克风权限，再点麦克风重试。已允许时，请检查系统语音识别权限。','Allow microphone access in site settings. If already allowed, check system speech recognition.','サイトのマイク権限と端末の音声認識の許可を確認してください。');
  case 'service-not-allowed':
   return t('浏览器未允许语音识别。请检查系统语音识别设置，或转为文字。','Speech recognition is blocked. Check system speech settings or use text.','音声認識が制限されています。設定を確認するか文字を使ってください。');
  case 'audio-capture':
   return t('无法使用麦克风，请检查输入设备和系统权限。','Check the microphone input and system access.','マイクの入力とシステム設定を確認してください。');
  case 'network':
   return t('语音识别连接中断，请检查网络后重试。','Speech connection lost. Check your network and retry.','音声認識が切断されました。通信を確認してください。');
  case 'language-not-supported':
   return t('浏览器不支持当前识别语言，请切换语言或转为文字。','Choose a supported language or use text.','対応する言語に変更するか文字を使ってください。');
  case 'aborted':
  case 'early-end':
  case 'unavailable':
  case 'unsupported-mode':
  case 'busy':
   if(/Apple/i.test(navigator.vendor))return t('Safari 未能保持语音识别。请检查系统的 Siri 和听写是否可用，或转文字使用键盘听写。','Safari could not keep listening. Check Siri and Dictation, or use keyboard dictation in Text.','Siri と音声入力を確認するか、文字入力でキーボードの音声入力を使ってください。')+' ('+reason+')';
   return t('语音识别未能持续，请重试或转文字。','Speech recognition stopped. Retry or use text.','認識が停止しました。もう一度お試しください。')+' ('+reason+')';
  case 'no-speech':
   return t('没有听清，请再说一次。','No speech detected. Please try again.','もう一度話してください。');
  default:
   return t('语音识别已中断，请重试或转为文字。','Speech interrupted. Retry or switch to text.','音声認識が中断されました。再試行するか文字を使ってください。');
 }
}
