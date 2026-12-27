// Mono input, small rolling pre-roll so quiet initial consonants aren't lost.
class VoiceCapture extends AudioWorkletProcessor {
 constructor(){
  super();
  this.frames=new Float32Array(sampleRate*25);
  this.offset=this.last=this.voiced=0;
  this.port.onmessage=()=>{if(this.confirmed&&!this.finished)this.finish();};
 }
 process(inputs){
  if(this.finished)return false;
  const samples=inputs[0]?.[0];
  if(!samples?.length)return true;
  const end=this.offset+samples.length;
  if(end<=this.frames.length){
   this.frames.set(samples,this.offset);
   this.offset=end;
   let power=0;
   for(const s of samples)power+=s*s;
   if(power/samples.length>0.0001){
    if(!this.voiced)this.start=Math.max(0,end-Math.floor(sampleRate*.35));
    this.voiced+=samples.length;
    this.last=end;
    if(!this.confirmed&&this.voiced>=sampleRate*.15){
     this.confirmed=true;
     this.port.postMessage('speech');
    }
   }
   if(this.voiced&&end-this.last>sampleRate*.85){
    if(this.voiced>=sampleRate*.15)return this.finish();
    this.voiced=0;
   }
   return true;
  }
  return this.finish();
 }
 finish(){
  this.finished=true;
  const pcm=this.voiced<sampleRate*.15?new Float32Array():this.frames.slice(this.start,this.offset);
  this.port.postMessage(pcm,[pcm.buffer]);
  return false;
 }
}
registerProcessor('voice-capture',VoiceCapture);
