type Recognition={
 lang:string;interimResults:boolean;continuous?:boolean;start():void;abort():void;
 onresult:(e:{results:ArrayLike<{0:{transcript:string};isFinal:boolean}>})=>void;
 onend:()=>void;onerror:(event?:{error?:string})=>void;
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
  if(this.playing)window.speechSynthesis.cancel();
  this.playing=false;
 }
 listen(lang:string,preview:(text:string)=>void,done:(text:string)=>void,fail:(reason?:string)=>void){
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
  const error=(event?:{error?:string})=>finish('',event?.error||'unavailable');
  try{
   const mic=this.recognition=new Type();
   mic.lang=lang;
   mic.interimResults=true;
   mic.continuous=false;
   mic.onresult=e=>{
    if(token!==this.generation)return;
    const parts=Array.from(e.results);
    const text=parts.map(x=>x[0].transcript).join('').trim();
    if(text&&parts.every(x=>x.isFinal)){finish(text);return;}
    if(text===transcript)return;
    transcript=text;
    preview(text);
    clearTimeout(this.silence);
    // Some mobile engines deliver interim results but delay both final and end.
    if(text)this.silence=setTimeout(()=>finish(text),1800);
   };
   mic.onerror=error;
   mic.onend=()=>finish(transcript);
   mic.start();
  }catch{error();}
 }
 request(){
  this.cancel();
  this.controller=new AbortController();
  return this.controller.signal;
 }
 speak(text:string,lang:string,done:()=>void,fail:()=>void,interrupt?:()=>void,caption?:(line:string)=>void){
  const token=this.generation;
  try{
   const audio=new SpeechSynthesisUtterance(text.replace(/〔\d+〕/g,''));
   audio.lang=lang;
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
