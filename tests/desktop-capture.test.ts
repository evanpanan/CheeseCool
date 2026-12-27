import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function capture(rate=48000,file="capture-desktop-1.js"){
 const events:(string|Float32Array)[]=[];
 let mic:any;
 class Processor{
  port={postMessage:(event:string|Float32Array)=>events.push(event)};
 }
 vm.runInNewContext(readFileSync('public/voice-local-v2/'+file,'utf8'),{
  sampleRate:rate,AudioWorkletProcessor:Processor,Float32Array,
  registerProcessor:(_:string,C:new()=>any)=>{mic=new C();}
 });
 function feed(seconds:number,level:number,right=false){
  const empty=new Float32Array(128);
  for(let block=0;block*128<rate*seconds;block++){
   const samples=Float32Array.from(empty,(_,i)=>level*Math.sin(2*Math.PI*300*(block*128+i)/rate));
   if(!mic.process([right?[empty,samples]:[samples]]))break;
  }
 }
 return {events,feed,finish:()=>mic.port.onmessage({data:'finish'})};
}
test('quiet right-channel speech triggers once and ends after a short pause',()=>{
 for(const rate of [44100,48000]){
  const {events,feed,finish}=capture(rate);
  feed(.4,0);feed(.8,.002,true);feed(1,0);
  finish();
  assert.ok(events.includes('speech'));
  const utterances=events.filter(e=>e instanceof Float32Array);
  assert.equal(utterances.length,1);
  assert.ok(utterances[0].length>rate&&utterances[0].length<rate*2.2);
 }
});
test('silence, a continuous fan and a single transient are not questions',()=>{
 const {events,feed}=capture();
 feed(4.8,.022);feed(.02,.18);feed(1,.022);
 assert.ok(events.includes('quiet'));
 assert.ok(!events.includes('speech'));
 assert.ok(events.every(e=>typeof e==='string'));
});
test('speech ends over constant background sound and manual finish works before silence',()=>{
 for(const manual of [true,false]){
  const {events,feed,finish}=capture();
  feed(.5,.02);feed(.8,.12);
  if(manual)finish();
  else feed(.95,.02);
  assert.ok(events.at(-1) instanceof Float32Array);
 }
});

test('mobile local capture signals onset before delivering a single recording',()=>{
 const {events,feed,finish}=capture(48000,'capture.js');
 feed(.3,.1);
 assert.deepEqual([...events],['speech']);
 finish();feed(1,0);finish();
 assert.equal(events.length,2);
 assert.ok(events[1] instanceof Float32Array);
});
