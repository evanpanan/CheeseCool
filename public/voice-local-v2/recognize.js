import {env,pipeline} from './transformers.min.js';

const base=new URL('./',import.meta.url).href;
env.allowLocalModels=true;
env.allowRemoteModels=false;
env.localModelPath='/voice-local-v2/';
env.backends.onnx.wasm.wasmPaths=base;
env.backends.onnx.wasm.numThreads=1;

let model;
self.onmessage=async({data})=>{
 try{
  if(data.type==='load'){
   model=await pipeline('automatic-speech-recognition','whisper-tiny',{device:'wasm',dtype:'q8'});
   self.postMessage({type:'ready'});
   return;
  }
  const result=await model(data.samples,{language:data.lang.split('-')[0],task:'transcribe',max_new_tokens:128,do_sample:false});
  self.postMessage({type:'text',text:result.text.trim()});
 }catch{
  self.postMessage({type:'failed'});
 }
};
