import {spokenText} from './voice-speech';

// Opt-in only, using the same service and key already selected for the answer.
export async function synthesizeReply(answer:string,locale:string,config:{provider:string;key:string},signal:AbortSignal){
 if(process.env.VOICE_TTS_ENABLED!=='true'||config.provider!=='openai'||!config.key||signal.aborted)return;
 const input=spokenText(answer);
 if(!input||input.length>1000)return;
 try{
  const language=locale==='ja'?'Japanese':locale==='en'?'English':'Mandarin Chinese';
  const res=await fetch('https://api.openai.com/v1/audio/speech',{
   method:'POST',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(5000)]),
   headers:{Authorization:'Bearer '+config.key,'Content-Type':'application/json'},
   body:JSON.stringify({model:'gpt-4o-mini-tts',voice:'marin',response_format:'mp3',input,
    instructions:'Speak in '+language+' as a thoughtful friend on a call. Use relaxed phrasing, subtle emphasis and short natural pauses. Read exactly the supplied text.'})
  });
  if(!res.ok||!res.headers.get('content-type')?.startsWith('audio/'))return;
  const bytes=await res.arrayBuffer();
  if(bytes.byteLength&&bytes.byteLength<=1024*1024)return Buffer.from(bytes).toString('base64');
 }catch{/* The client can always try system speech. */}
}

// Send evidence before rendering speech. Older clients continue to receive ordinary JSON.
export function streamVoiceReply(answer:object,speech:Promise<string|undefined>){
 const encoder=new TextEncoder();
 let cancelled=false;
 const body=new ReadableStream<Uint8Array>({
  async start(controller){
   controller.enqueue(encoder.encode(JSON.stringify(answer)+'\n'));
   const audio=await speech.catch(()=>undefined);
   if(cancelled)return;
   controller.enqueue(encoder.encode(JSON.stringify({audio})+'\n'));
   controller.close();
  },
  cancel(){cancelled=true;}
 });
 return new Response(body,{headers:{'Content-Type':'application/x-ndjson','Cache-Control':'private, no-store, no-transform'}});
}
