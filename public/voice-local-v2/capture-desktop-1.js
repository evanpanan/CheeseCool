// Measure 20 ms windows rather than individual Web Audio render quanta.
// Only status events and the final utterance cross the worklet boundary.
class DesktopCapture extends AudioWorkletProcessor {
 constructor(){
  super();
  this.frames=new Float32Array(sampleRate*25);
  this.offset=this.last=this.voiced=this.power=this.count=this.reported=0;
  this.floor=0;
  this.confirmed=false;
  this.port.onmessage=()=>{if(this.confirmed&&!this.finished)this.finish();};
 }
 process(inputs){
  if(this.finished)return false;
  const channels=inputs[0];
  if(!channels?.[0]?.length)return true;
  // USB interfaces can deliver voice exclusively on the right channel.
  let samples=channels[0],power=-1;
  for(const channel of channels){
   let sum=0;
   for(let i=0;i<channel.length;i++)sum+=channel[i]*channel[i];
   if(sum>power){samples=channel;power=sum;}
  }
  if(this.offset+samples.length>this.frames.length)return this.finish();
  this.frames.set(samples,this.offset);
  this.offset+=samples.length;
  this.power+=power;
  this.count+=samples.length;
  if(this.count<sampleRate*.02)return true;
  const rms=Math.sqrt(this.power/this.count);
  // Track a slowly rising background and follow drops quickly. Compare against
  // the recent floor so that constant hum cannot keep a phrase open forever.
  if(!this.reported)this.floor=rms;
  this.floor+=(rms-this.floor)*(rms<this.floor ? .35 : .015);
  if(rms>Math.max(.00055,this.floor*2.2)){
   if(!this.voiced)this.start=Math.max(0,this.offset-Math.round(sampleRate*.35));
   this.voiced+=this.count;
   this.last=this.offset;
   if(!this.confirmed&&this.voiced>=sampleRate*.08){
    this.confirmed=true;
    this.port.postMessage('speech');
   }
  }else if(this.voiced&&this.offset-this.last>sampleRate*(this.confirmed ? .78 : .25)){
   if(this.confirmed)return this.finish();
   this.voiced=0;
  }
  this.power=this.count=0;
  if(!this.reported||this.offset-this.reported>=sampleRate*.5){
   this.reported=this.offset;
   this.port.postMessage(this.confirmed?'speech':this.offset>sampleRate*4?'quiet':'listening');
  }
  return true;
 }
 finish(){
  this.finished=true;
  const pcm=this.confirmed?this.frames.slice(this.start,this.offset):new Float32Array();
  this.port.postMessage(pcm,[pcm.buffer]);
  return false;
 }
}
registerProcessor('voice-capture',DesktopCapture);
