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
 private source?:MediaStreamAudioSourceNode;
 finishPhrase(){this.node?.port.postMessage('finish');}
 private timeout?:ReturnType<typeof setTimeout>;
 private generation=0;
 private ready=false;
 private release(){
  this.source?.disconnect?.();
  this.source=undefined;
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
 async listen(lang:string,done:(text:string)=>void,fail:(reason:string)=>void,stage:(name:'loading'|'listening'|'decoding'|'speech'|'quiet')=>void){
  this.cancel();
  const token=this.generation;
  const valid=()=>token===this.generation;
  const error=(reason='model')=>{if(valid()){this.dispose();fail(reason);}};
  try{
   const desktop=desktopWebKit();
   stage('loading');
   const ctx=this.context??=new AudioContext();
   const worker=this.worker??=new Worker(base+'recognize.js',{type:'module'});
   const resume=ctx.resume();
   this.timeout=setTimeout(()=>error(),120000);
   worker.onerror=()=>error();
   const loaded=this.ready?Promise.resolve():Promise.all([
    ctx.audioWorklet.addModule(base+(desktop?'capture-desktop-1.js':'capture.js')),
    new Promise<void>(resolve=>{
     worker.onmessage=({data})=>{if(data.type==='ready')resolve();else error();};
     worker.postMessage({type:'load'});
    })
   ]);
   // Connect only when the model is ready. Avoid toggling the Safari input
   // track off and on while WebKit is establishing the capture session.
   const input=navigator.mediaDevices.getUserMedia({audio:desktop?{echoCancellation:true,autoGainControl:true}:{echoCancellation:true,noiseSuppression:true},video:false}).then(stream=>{
    if(!valid()){stream.getTracks().forEach(track=>track.stop());return;}
    this.stream=stream;
    if(!desktop)stream.getAudioTracks().forEach(track=>{track.enabled=false;});
    return stream;
   });
   const [stream]=await Promise.all([input,resume,loaded]);
   if(!valid()||!stream)return;
   this.ready=true;
   clearTimeout(this.timeout);
   const node=this.node=new AudioWorkletNode(ctx,'voice-capture');
   const watchdog=()=>{
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>error('audio-capture'),desktop?3500:30000);
   };
   watchdog();
   node.onprocessorerror=()=>error('audio-capture');
   node.port.onmessage=({data:pcm}:{data:Float32Array|'listening'|'speech'|'quiet'})=>{
    if(!valid()||node!==this.node)return;
    if(typeof pcm==='string'){
     watchdog();stage(pcm);return;
    }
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
    if(desktop){
     let peak=0;
     for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
     const gain=Math.min(50,.65/peak);
     if(gain>1)for(let i=0;i<samples.length;i++)samples[i]*=gain;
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
   this.source=ctx.createMediaStreamSource(stream);
   this.source.connect(node);
   node.connect(ctx.destination);
   if(!desktop)stage('listening');
  }catch(e){error(e instanceof Error&&e.name==='NotAllowedError'?'not-allowed':'model');}
 }
}
