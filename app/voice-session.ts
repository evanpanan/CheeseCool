type Recognition={
 lang:string;interimResults:boolean;start():void;abort():void;
 onresult:(e:{results:ArrayLike<{0:{transcript:string};isFinal:boolean}>})=>void;
 onend:()=>void;onerror:()=>void;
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
 private playing=false;
 cancel(){
  this.generation++;
  this.recognition?.abort();
  this.recognition=undefined;
  this.controller?.abort();
  this.controller=undefined;
  if(this.playing)window.speechSynthesis.cancel();
  this.playing=false;
 }
 listen(lang:string,preview:(text:string)=>void,done:(text:string)=>void,fail:()=>void){
  this.cancel();
  const Type=recognizer();
  if(!Type)return fail();
  const token=this.generation;
  let final='';
  const error=()=>{if(token===this.generation){this.cancel();fail();}};
  try{
   const mic=this.recognition=new Type();
   mic.lang=lang;
   mic.interimResults=true;
   mic.onresult=e=>{
    if(token!==this.generation)return;
    const parts=Array.from(e.results);
    final=parts.filter(x=>x.isFinal).map(x=>x[0].transcript).join('').trim();
    preview(parts.map(x=>x[0].transcript).join(''));
   };
   mic.onerror=error;
   mic.onend=()=>{
    if(token!==this.generation)return;
    this.recognition=undefined;
    this.generation++;
    if(final)done(final);else fail();
   };
   mic.start();
  }catch{error();}
 }
 request(){
  this.cancel();
  this.controller=new AbortController();
  return this.controller.signal;
 }
 speak(text:string,lang:string,done:()=>void,fail:()=>void){
  const token=this.generation;
  try{
   const audio=new SpeechSynthesisUtterance(text.replace(/〔\d+〕/g,''));
   audio.lang=lang;
   const finish=(next:()=>void)=>{
    if(token!==this.generation)return;
    this.playing=false;
    this.generation++;
    next();
   };
   audio.onend=()=>finish(done);
   audio.onerror=()=>finish(fail);
   this.playing=true;
   window.speechSynthesis.speak(audio);
  }catch{this.playing=false;fail();}
 }
}
