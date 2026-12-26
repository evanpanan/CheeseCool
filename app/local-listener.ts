// Only used during an explicit voice call. Audio never leaves this device.
export function deviceCapable(){
 return typeof navigator.mediaDevices?.getUserMedia==='function'&&typeof window.AudioContext==='function'
  &&typeof window.AudioWorkletNode==='function'&&typeof window.Worker==='function'&&typeof WebAssembly==='object';
}
export function desktopWebKit(){
 const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
 return /Apple/i.test(navigator.vendor)&&!navigator.maxTouchPoints&&!connection?.saveData&&deviceCapable();
}
const base='/voice-local-v2/';
export class LocalListener{
 private worker?:Worker;
 private context?:AudioContext;
 private stream?:MediaStream;
 private node?:AudioWorkletNode;
 private timeout?:ReturnType<typeof setTimeout>;
 private generation=0;
 private ready=false;
 private release(){
  this.node?.port.close();
  this.node?.disconnect();
  this.node=undefined;
  this.stream?.getTracks().forEach(track=>track.stop());
  this.stream=undefined;
 }
 cancel(){
  this.generation++;
  clearTimeout(this.timeout);
  this.release();
 }
 dispose(){
  this.cancel();
  this.worker?.terminate();this.worker=undefined;
  void this.context?.close().catch(()=>{});
  this.context=undefined;this.ready=false;
 }
 async listen(lang:string,done:(text:string)=>void,fail:(reason:string)=>void,stage:(name:'loading'|'listening'|'decoding')=>void){
  this.cancel();
  const token=this.generation;
  const valid=()=>token===this.generation;
  const error=(reason='model')=>{if(valid()){this.dispose();fail(reason);}};
  try{
   stage('loading');
   const ctx=this.context??=new AudioContext();
   const worker=this.worker??=new Worker(base+'recognize.js',{type:'module'});
   const resume=ctx.resume();
   this.timeout=setTimeout(()=>error(),120000);
   worker.onerror=()=>error();
   const loaded=this.ready?Promise.resolve():Promise.all([
    ctx.audioWorklet.addModule(base+'capture.js'),
    new Promise<void>(resolve=>{
     worker.onmessage=({data})=>{if(data.type==='ready')resolve();else error();};
     worker.postMessage({type:'load'});
    })
   ]);
   // Request input on the user's gesture. Keep the track disabled until the model is ready.
   const input=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false}).then(stream=>{
    if(!valid()){stream.getTracks().forEach(track=>track.stop());return;}
    this.stream=stream;
    stream.getAudioTracks().forEach(track=>{track.enabled=false;});
    return stream;
   });
   const [stream]=await Promise.all([input,resume,loaded]);
   if(!valid()||!stream)return;
   this.ready=true;
   clearTimeout(this.timeout);
   const node=this.node=new AudioWorkletNode(ctx,'voice-capture');
   this.timeout=setTimeout(()=>error('audio-capture'),30000);
   node.onprocessorerror=()=>error('audio-capture');
   node.port.onmessage=({data:pcm}:{data:Float32Array})=>{
    if(!valid()||node!==this.node)return;
    this.release();clearTimeout(this.timeout);
    if(!pcm.length){this.cancel();fail('no-speech');return;}
    stage('decoding');
    this.timeout=setTimeout(()=>error(),45000);
    const ratio=ctx.sampleRate/16000;
    const samples=new Float32Array(Math.floor(pcm.length/ratio));
    for(let i=0;i<samples.length;i++){
     const start=Math.floor(i*ratio),end=Math.max(start+1,Math.floor((i+1)*ratio));
     let total=0;
     for(let j=start;j<end;j++)total+=pcm[j];
     samples[i]=total/(end-start);
    }
    worker.onmessage=({data})=>{
     if(!valid())return;
     if(data.type!=='text'){error();return;}
     this.cancel();
     if(data.text)done(data.text);else fail('no-speech');
    };
    worker.postMessage({samples,lang},[samples.buffer]);
   };
   stream.getAudioTracks().forEach(track=>{track.enabled=true;});
   ctx.createMediaStreamSource(stream).connect(node);
   node.connect(ctx.destination);
   stage('listening');
  }catch(e){error(e instanceof Error&&e.name==='NotAllowedError'?'not-allowed':'model');}
 }
}
