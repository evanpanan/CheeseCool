import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import ffmpeg from 'ffmpeg-static';
import {mp3Download} from '../lib/mp3-download';
import {lightvidDownloadOptions,lightvidAudioSource} from '../lib/lightvid';
import {mp3FormatId} from '../lib/video-download';
const run=promisify(execFile);
test('video-only provider offers MP3 without exposing media URLs',()=>{
 const info={title:'video',formats:[{id:'muxed',ext:'mp4',label:'原文件',audioOnly:false,url:'https://example.com/private.mp4'}]};
 const options=lightvidDownloadOptions(info);
 assert.equal(options.formats.find(f=>f.audioOnly)?.id,mp3FormatId);assert.equal(JSON.stringify(options).includes('https://'),false);
 assert.equal(lightvidAudioSource(info)?.id,'muxed');
});
test('extracts decodable MP3 from a muxed video, rejects silent video',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'mp3-test-'));try{
 const source=join(dir,'source.mp4'),out=join(dir,'audio.mp3');
 await run(ffmpeg!,['-v','error','-f','lavfi','-i','color=c=black:s=160x90:d=0.3','-f','lavfi','-i','sine=frequency=440:duration=0.3','-c:v','mpeg4','-c:a','aac','-shortest',source]);
 const media=await mp3Download(new Blob([await readFile(source)]).stream());
 assert.equal(media.type,'audio/mpeg');const bytes=Buffer.from(await new Response(media.body).arrayBuffer());assert.equal(bytes.length,media.size);assert.equal(bytes.subarray(0,3).toString(),'ID3');await writeFile(out,bytes);
 const probe=await run(ffmpeg!,['-hide_banner','-i',out,'-f','null','-']);assert.match(probe.stderr,/Audio: mp3/);assert.doesNotMatch(probe.stderr,/Video:/);
 const silent=join(dir,'silent.mp4');await run(ffmpeg!,['-v','error','-i',source,'-an','-c:v','copy',silent]);
 await assert.rejects(mp3Download(new Blob([await readFile(silent)]).stream()),/未能提取 MP3/);
 const abort=new AbortController();abort.abort();await assert.rejects(mp3Download(new Blob([await readFile(source)]).stream(),abort.signal));
 }finally{await rm(dir,{recursive:true,force:true});}
});
