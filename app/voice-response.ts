import type {VoiceTurn} from '@/lib/voice-context';

type Reply=Pick<VoiceTurn,'answer'|'citations'>;
export async function readVoiceResponse(response:Response,onAnswer:(answer:Reply)=>void):Promise<string|undefined>{
 if(!response.body||!response.headers.get('content-type')?.includes('application/x-ndjson')){
  const data=await response.json();
  onAnswer(data);
  return data.audio;
 }
 const reader=response.body.getReader(),decoder=new TextDecoder();
 let buffer='',answered=false;
 try{
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   buffer+=decoder.decode(value,{stream:true});
   let end:number;
   while((end=buffer.indexOf('\n'))>=0){
    const record=JSON.parse(buffer.slice(0,end));
    buffer=buffer.slice(end+1);
    if(answered)return typeof record.audio==='string'?record.audio:undefined;
    onAnswer(record);
    answered=true;
   }
  }
  if(!answered)throw Error('Missing voice answer');
 }catch(error){
  // Interrupted audio delivery must not discard a completed answer.
  if(!answered)throw error;
 }finally{
  void reader.cancel().catch(()=>{});
  reader.releaseLock();
 }
}
