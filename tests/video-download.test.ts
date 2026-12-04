import test from 'node:test';import assert from 'node:assert/strict';
import {videoSourceUrl,videoDownloadUrl,lightvidHandoff,downloadFilename,videoDownloadLimit} from '../lib/video-download';
import {resolveLightvid,lightvidMedia} from '../lib/lightvid';
const source='https://www.youtube.com/watch?v=jNQXAC9IVRw';
const format={id:'18',label:'360p · MP4',ext:'mp4',audioOnly:false,url:'https://cdn.example.org/video.mp4'};
function provider(data:unknown,ok=true){return (async()=>Response.json({ok,data})) as typeof fetch;}
test('only supported individual works get an action; spoofed domains, homepages and credentials do not',()=>{
 for(const url of [source,'https://v.douyin.com/abc/','http://xhslink.com/a/abc','https://www.xiaohongshu.com/explore/123?xsec_token=keep','https://x.com/user/status/123','https://www.bilibili.com/video/BV123','https://www.instagram.com/reel/123/'])assert.ok(videoSourceUrl(url),url);
 for(const url of ['https://youtube.com','https://youtube.com/@user','https://youtube.com.evil.org/watch?v=123','https://evil.org/youtube.com','javascript:alert(1)','https://user:password@youtube.com/watch?v=1','https://127.0.0.1/video','https://github.com/a/b'])assert.equal(videoSourceUrl(url),null,url);
 const url=new URL(lightvidHandoff('https://www.xiaohongshu.com/explore/123?xsec_token=keep&xsec_source=pc'));assert.equal(url.searchParams.get('from'),'cheesecool');assert.match(url.searchParams.get('url')!,/xsec_token=keep&xsec_source=pc/);
 assert.equal(downloadFilename('测试\r\n/视频','mp4'),'测试视频.mp4');
});
test('provider preserves actual formats and rejects unsafe and unsupported targets',async()=>{
 let target='';const fetcher=(async(url,init)=>{target=String(url);assert.equal(init?.method,'POST');assert.deepEqual(JSON.parse(String(init?.body)),{url:source});return Response.json({ok:true,data:{title:'视频',formats:[format,{...format,id:'audio',audioOnly:true,ext:'m4a'},{...format,id:'bad',url:'http://cdn.example.org/video.mp4'},{...format,id:'html',ext:'html'}]}});}) as typeof fetch;
 const result=await resolveLightvid(source,undefined,fetcher);assert.equal(target,'https://www.lightvid.app/api/extract');assert.equal(result.formats.length,2);assert.equal(result.formats[1].ext,'m4a');
 await assert.rejects(resolveLightvid(source,undefined,provider({type:'image'})),/图文/);
 await assert.rejects(resolveLightvid(source,undefined,provider({},false)),/无法获取下载文件/);
 await assert.rejects(resolveLightvid('https://localhost/private',undefined,fetcher),/单个公开视频/);
});
test('media streams only through LightVid, rejects nonmedia and applies bounded transfer',async()=>{
 const fetcher=(async(url)=>{const u=new URL(String(url));assert.equal(u.origin,'https://www.lightvid.app');assert.equal(u.pathname,'/api/proxy');assert.equal(u.searchParams.get('url'),format.url);return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'video/mp4','content-length':'3'}});}) as typeof fetch;
 const media=await lightvidMedia(format,undefined,fetcher);assert.deepEqual([...new Uint8Array(await new Response(media.body).arrayBuffer())],[1,2,3]);
 await assert.rejects(lightvidMedia(format,undefined,(async()=>new Response('login',{headers:{'content-type':'text/html'}})) as typeof fetch),/下载未能完成/);
 await assert.rejects(lightvidMedia(format,undefined,(async()=>new Response('big',{headers:{'content-type':'video/mp4','content-length':String(videoDownloadLimit+1)}})) as typeof fetch),/200 MB/);
});

test('download entry requires video evidence, not merely a supported social platform',()=>{
 const mixed=['https://www.xiaohongshu.com/explore/64a123456789abcdef012345','https://xhslink.cn/a/123','https://v.douyin.com/abc/','https://www.douyin.com/note/7525082444551310602','https://x.com/user/status/123','https://www.instagram.com/p/123/','https://b23.tv/abc'];
 for(const original_url of mixed)assert.equal(videoDownloadUrl({original_url}),null,original_url);
 for(const original_url of [source,'https://www.douyin.com/video/7422259756443667775','https://www.bilibili.com/video/BV1xx411c7mD','https://www.instagram.com/reel/123/'])assert.ok(videoDownloadUrl({original_url}),original_url);
 const original_url=mixed[0];assert.equal(videoDownloadUrl({original_url,attributes:{capture_quality:{media_kind:'image'}}}),null);
 assert.equal(videoDownloadUrl({original_url,attributes:{capture_quality:{media_kind:'video'}}}),original_url);
 assert.equal(videoDownloadUrl({original_url:source,attributes:{source_media_kind:'image'}}),null);
 assert.equal(videoDownloadUrl({original_url:source,record_type:'note'}),null);
 assert.equal(videoDownloadUrl({original_url:mixed[2],final_url:'https://www.douyin.com/video/7422259756443667775'}),'https://www.douyin.com/video/7422259756443667775');
});

test('format sizes retain exact and estimated provider values and never expose media URLs',async()=>{
 const {lightvidDownloadOptions}=await import('../lib/lightvid');const {videoFormatSize}=await import('../lib/video-download');
 const info=await resolveLightvid(source,undefined,provider({formats:[{...format,filesize:35*1024*1024},{...format,id:'720',filesize_approx:12*1024*1024},{...format,id:'unknown',size:-1}]}));
 const options=lightvidDownloadOptions(info);
 assert.equal(videoFormatSize(options.formats[0]),'35.0 MB');assert.equal(videoFormatSize(options.formats[1]),'约 12.0 MB');assert.equal(videoFormatSize(options.formats[2]),'大小暂不可用');assert.equal(videoFormatSize(options.formats.at(-1)!),'转换后确定大小');
 assert.ok(options.formats.every(f=>!('url'in f)));
});
test('missing format sizes use bounded trusted-proxy HEAD requests and size failures do not block downloading',async()=>{
 const {lightvidFormatSizes}=await import('../lib/lightvid');
 const info=await resolveLightvid(source,undefined,provider({formats:[{...format,id:'known',size:123},{...format,id:'head'},{...format,id:'unavailable'},{...format,id:'html'},{...format,id:'compressed'}]}));let calls=0;
 await lightvidFormatSizes(info,undefined,(async(input,init)=>{
  calls++;assert.equal(init?.method,'HEAD');const u=new URL(String(input));assert.equal(u.origin,'https://www.lightvid.app');assert.equal(u.pathname,'/api/proxy');
  if(calls===1)return new Response(null,{headers:{'content-type':'video/mp4','content-length':'2048'}});
  if(calls===2)throw new Error('HEAD unavailable');
  if(calls===3)return new Response(null,{headers:{'content-type':'text/html','content-length':'999'}});
  return new Response(null,{headers:{'content-type':'video/mp4','content-length':'0'}});
 }) as typeof fetch);
 assert.equal(calls,4);assert.equal(info.formats[0].size,123);assert.equal(info.formats[1].size,2048);assert.ok(info.formats.slice(2).every(f=>f.size===undefined));
});


test('LightVid deployed contract preserves camel-case filesizeApprox before any HEAD fallback',async()=>{
 const {lightvidFormatSizes,lightvidDownloadOptions}=await import('../lib/lightvid');const {videoFormatSize}=await import('../lib/video-download');
 // Mirrors video-compressor/api/extract.py and src/lib/download-format-size.ts in LightVid.
 const result=await resolveLightvid(source,undefined,provider({type:'video',title:'新版解析',formats:[
  {...format,id:'1080',label:'1080p · MP4',filesize:36909875,filesizeApprox:40000000},
  {...format,id:'720',label:'720p · MP4',filesize:null,filesizeApprox:18979225},
  {...format,id:'360',label:'360p · MP4',filesize:0,filesizeApprox:6396313},
  {...format,id:'legacy',filesize_approx:1048576}
 ]}));
 let probes=0;await lightvidFormatSizes(result,undefined,(async()=>{probes++;throw new Error('unexpected HEAD request');}) as typeof fetch);assert.equal(probes,0,'LightVid sizes must be used without re-probing media');
 const options=lightvidDownloadOptions(result);
 assert.equal(options.formats[0].size,36909875);assert.equal(options.formats[0].sizeEstimated,undefined);assert.equal(videoFormatSize(options.formats[0]),'35.2 MB');
 assert.equal(options.formats[1].size,18979225);assert.equal(options.formats[1].sizeEstimated,true);assert.equal(videoFormatSize(options.formats[1]),'约 18.1 MB');
 assert.equal(videoFormatSize(options.formats[2]),'约 6.1 MB');assert.equal(videoFormatSize(options.formats[3]),'约 1.0 MB');
});
