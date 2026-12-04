import {mkdtemp,stat,rm} from 'node:fs/promises';
import {createReadStream,createWriteStream} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable,Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import {ApiError} from './knowledge-api';
import {videoDownloadLimit,mp3Bitrate} from './video-download';
const run=promisify(execFile);
/** Convert locally downloaded media only. No provider URLs are passed to the decoder. */
export async function mp3Download(input:ReadableStream<Uint8Array>,signal?:AbortSignal){
 if(!ffmpegPath)throw new ApiError(503,'音频转换暂时不可用');
 const dir=await mkdtemp(join(tmpdir(),'cheesecool-mp3-')),source=join(dir,'source'),output=join(dir,'audio.mp3');
 const controller=new AbortController(),workSignal=AbortSignal.any([controller.signal,AbortSignal.timeout(210000),...(signal?[signal]:[])]);let exceeded=false,bytes=0;
 const cleanup=()=>rm(dir,{recursive:true,force:true});let sizeTimer:ReturnType<typeof setInterval>|undefined;
 try{
  await pipeline(Readable.fromWeb(input as import('node:stream/web').ReadableStream),new Transform({transform(chunk,_,done){bytes+=chunk.length;if(bytes>videoDownloadLimit)done(new ApiError(413,'文件超过 200 MB'));else done(null,chunk);}}),createWriteStream(source,{flags:'wx'}),{signal:workSignal});workSignal.throwIfAborted();
  sizeTimer=setInterval(()=>{void stat(output).then(s=>{if(s.size>videoDownloadLimit){exceeded=true;controller.abort();}}).catch(()=>{});},500);sizeTimer.unref();
  await run(ffmpegPath,['-hide_banner','-nostdin','-loglevel','error','-protocol_whitelist','file,pipe','-format_whitelist','mov,mp3,wav,ogg,flac,matroska,webm,aac,mpeg,mpegts','-i',source,'-map','0:a:0','-vn','-map_metadata','-1','-ac','2','-c:a','libmp3lame','-b:a',String(mp3Bitrate),'-id3v2_version','3','-y',output],{signal:workSignal,timeout:90000,maxBuffer:100000});
  clearInterval(sizeTimer);const info=await stat(output);if(!info.size)throw Error('empty audio');if(info.size>videoDownloadLimit)throw new ApiError(413,'音频文件超过 200 MB');
  const file=createReadStream(output);const cancel=()=>file.destroy(new Error('download cancelled'));signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
  let released=false;async function release(){if(released)return;released=true;signal?.removeEventListener('abort',cancel);await cleanup();}
  file.once('close',()=>{void release();});file.once('error',()=>{void release();});
  return{body:Readable.toWeb(file) as ReadableStream<Uint8Array>,type:'audio/mpeg',size:info.size};
 }catch(error){await cleanup();if(exceeded)throw new ApiError(413,'音频文件超过 200 MB');if(error instanceof ApiError)throw error;if(signal?.aborted)throw error;throw new ApiError(422,'未能提取 MP3 音频，请确认视频包含声音后重试');}
 finally{if(sizeTimer)clearInterval(sizeTimer);}
}
