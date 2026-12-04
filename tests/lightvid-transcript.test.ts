import test from 'node:test';import assert from 'node:assert/strict';
import {parseVideoCaptions,lightvidTranscript} from '../lib/lightvid-transcript';
import {resolveLightvid} from '../lib/lightvid';
const vtt='WEBVTT\n\n00:00:00.000 --> 00:00:04.000\n<b>真实语音</b> &amp; 字幕\n\n00:00:04.000 --> 00:00:10.000\n第二段内容。';
const track={url:'https://caption.example.org/sub.vtt',ext:'vtt',language:'zh-CN',source:'manual'};
test('VTT/SRT/JSON3 preserve spoken text without descriptions or fabricated timing',()=>{
 assert.equal(parseVideoCaptions(vtt,'vtt').text,'真实语音 & 字幕\n第二段内容。');assert.equal(parseVideoCaptions(vtt.replaceAll('.',','),'srt').end,10);
 assert.equal(parseVideoCaptions(JSON.stringify({events:[{tStartMs:0,dDurationMs:2000,segs:[{utf8:'原始文案'}]},{tStartMs:-1,dDurationMs:2,segs:[{utf8:'无效'}]}]}),'json3').text,'原始文案');
 assert.equal(parseVideoCaptions('网页描述、标题都不是字幕','vtt').text,'');
});
test('provider keeps validated subtitle tracks and spoken language server side',async()=>{
 const info=await resolveLightvid('https://youtu.be/jNQXAC9IVRw',undefined,(async()=>Response.json({ok:true,data:{metadata:{language:'zh',duration:10},subtitles:[track,{...track,url:'http://private/sub'},{...track,ext:'html'}],formats:[{id:'v',label:'MP4',audioOnly:false,ext:'mp4',url:'https://cdn.example.org/v.mp4'}]}})) as typeof fetch);
 assert.equal(info.subtitles?.length,1);assert.equal(info.language,'zh');
});
test('captions go only through trusted LightVid subtitle proxy, prefer original language, and report coverage',async()=>{
 const calls:string[]=[];const fetcher=(async(input,init)=>{const u=new URL(String(input));calls.push(u.href);assert.equal(u.origin,'https://www.lightvid.app');assert.equal(u.pathname,'/api/proxy');assert.equal(u.searchParams.get('subtitle'),'1');assert.equal(init?.redirect,'error');assert.equal(new Headers(init?.headers).has('origin'),false);return new Response(vtt);}) as typeof fetch;
 const info={subtitles:[{...track,language:'en',source:'automatic'},track],language:'zh',duration:10};
 assert.equal((await lightvidTranscript(info,undefined,fetcher)).coverage,'complete');assert.equal(calls.length,1);assert.equal((await lightvidTranscript({...info,duration:30},undefined,fetcher)).coverage,'partial');assert.equal((await lightvidTranscript({...info,duration:undefined},undefined,fetcher)).coverage,'unknown');
});
test('missing, ambiguous, invalid or oversized subtitles offer handoff and never call paid ASR with a spoofed origin',async()=>{
 let calls=0;const fetcher=(async(input)=>{calls++;assert(!String(input).includes('/transcribe'));return new Response('x'.repeat(2*1024*1024+1));}) as typeof fetch;
 assert.equal((await lightvidTranscript({},undefined,fetcher)).handoff,true);assert.equal(calls,0);
 assert.equal((await lightvidTranscript({subtitles:[track,{...track,language:'en'}]},undefined,fetcher)).handoff,true);assert.equal(calls,0);
 assert.equal((await lightvidTranscript({subtitles:[track]},undefined,fetcher)).handoff,true);assert.equal(calls,1);
 const controller=new AbortController();controller.abort();await assert.rejects(lightvidTranscript({subtitles:[track]},controller.signal,(async()=>{throw Error('cancelled');}) as typeof fetch),/cancelled/);
});
