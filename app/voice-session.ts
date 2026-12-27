import {preferredVoice,deviceSpeech} from '@/lib/voice-speech';
type Recognition={
 lang:string;interimResults:boolean;continuous?:boolean;start():void;abort():void;
 onresult:(e:{results:ArrayLike<{0:{transcript:string};isFinal:boolean}>})=>void;
 onspeechstart?:()=>void;onspeechend?:()=>void;
 onaudiostart?:()=>void;onend:()=>void;onerror:(event?:{error?:string})=>void;
};
export function recognizer(){
 const browser=window as Window & {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
 return browser.SpeechRecognition||browser.webkitSpeechRecognition;
}

// A turn owns its microphone, request and playback. Cancel invalidates late callbacks.
export class VoiceSession{
 private generation=0;
 private recognition?:Recognition;
 private controller?:AbortController;
 private silence?:ReturnType<typeof setTimeout>;
 private playing=false;
 private held=false;
 // Briefly yield on speech onset. Only a verified transcript discards the turn.
 hold(){
  if(!this.playing||this.held)return;
  if(this.playback)this.playback.pause();
  else if(typeof window.speechSynthesis?.pause==='function'&&typeof window.speechSynthesis?.resume==='function')window.speechSynthesis.pause();
  else return;
  this.held=true;
 }
 resume(){
  if(!this.held)return;
  this.held=false;
  if(this.playback){const player=this.playback;void player.play().catch(()=>player.onerror?.(new Event('error')));}
  else window.speechSynthesis?.resume?.();
 }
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
  if(this.held){this.held=false;window.speechSynthesis?.resume?.();}
 }
 listen(lang:string,preview:(text:string)=>void,done:(text:string)=>void,fail:(reason?:string)=>void,ready?:()=>void,onSpeech?:()=>void){
  this.cancel();
  const Type=recognizer();
  if(!Type)return fail();
  const token=this.generation;
  let transcript='';
  const finish=(text:string,reason='no-speech')=>{
   if(token!==this.generation)return;
   this.cancel();
   if(text)done(text);else fail(reason);
  };
  // The engine is already stopping. Re-aborting it on WebKit can interrupt
  // the following session. Ignore late events from a previous microphone.
  const terminal=(text:string,reason?:string)=>{
   if(token!==this.generation)return;
   this.recognition=undefined;
   finish(text,reason);
  };
  try{
   const mic=this.recognition=new Type();
   mic.lang=lang;
   mic.interimResults=true;
   mic.continuous=false;
   let started=false;
   mic.onaudiostart=()=>{
    if(token!==this.generation||started)return;
    started=true;
    ready?.();
   };
   // Shorten the fallback only when the browser detects a pause after
   // a complete sentence. New speech cancels it even before the next interim.
   let ended=false;
   const settle=()=>{
    clearTimeout(this.silence);
    if(!transcript)return;
    const complete=/[。！？!?]$/.test(transcript);
    this.silence=setTimeout(()=>finish(transcript),ended&&complete?550:1800);
   };
   mic.onspeechstart=()=>{
    if(token!==this.generation)return;
    onSpeech?.();
    ended=false;
    clearTimeout(this.silence);
   };
   mic.onspeechend=()=>{
    if(token!==this.generation)return;
    ended=true;
    settle();
   };
   mic.onresult=e=>{
    if(token!==this.generation)return;
    mic.onaudiostart?.();
    const parts=Array.from(e.results);
    const text=parts.map(x=>x[0].transcript).join('').trim();
    if(text&&parts.every(x=>x.isFinal)){finish(text);return;}
    if(text===transcript)return;
    transcript=text;
    preview(text);
    settle();
   };
   mic.onerror=e=>terminal('',e?.error||'unavailable');
   mic.onend=()=>terminal(transcript);
   mic.start();
  }catch(e){
   const name=(e as {name?:string})?.name;
   terminal('',name==='NotAllowedError'?'not-allowed':name==='InvalidStateError'||name==='AbortError'?'aborted':'unavailable');
  }
 }
 request(){
  this.cancel();
  this.controller=new AbortController();
  return this.controller.signal;
 }
 speak(text:string,lang:string,done:()=>void,fail:()=>void,interrupt?:()=>void,caption?:(line:string)=>void,mp3?:string){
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
   // Query only at playback. A device returning no voices can still speak.
   try{
    const preferred=preferredVoice(window.speechSynthesis.getVoices?.()||[],lang);
    if(preferred)audio.voice=preferred;
   }catch{/* Use the system default. */}
   audio.rate=lang.startsWith('zh')?.98:1;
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
   audio.onstart=()=>{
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
   audio.onerror=()=>finish(fail);
   this.playing=true;
   window.speechSynthesis.speak(audio);
  }catch{this.stopMonitor();this.playing=false;fail();}
 }
}
