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
