import test from'node:test';import assert from'node:assert/strict';import{xPostId,xMediaKind,needsXMediaInspection}from'../lib/x-media';import{readXMedia}from'../lib/x-media-source';import{extract}from'../lib/extract';
const id='2128320552461054401',url='https://x.com/niumoney/status/'+id+'?s=20';
const video={__typename:'Tweet',id_str:id,text:'包含视频的帖子',mediaDetails:[{type:'video',video_info:{variants:[{content_type:'video/mp4',url:'https://video.twimg.com/clip.mp4'}]}}]};
test('X video detection requires a playable attachment on the exact requested post',()=>{
 assert.equal(xPostId(url),id);assert.equal(xPostId('https://x.com.attacker.test/name/status/'+id),null);assert.equal(xPostId('https://user:pw@x.com/name/status/'+id),null);
 assert.equal(xMediaKind(video,id),'video');assert.equal(xMediaKind({...video,id_str:'other'},id),'unknown');
 assert.equal(xMediaKind({__typename:'Tweet',id_str:id,text:'只有文字',quoted_tweet:video},id),'text');
 assert.equal(xMediaKind({__typename:'Tweet',id_str:id,text:'图文',mediaDetails:[{type:'photo'}]},id),'image');
 assert.equal(xMediaKind({...video,mediaDetails:[{type:'video',video_info:{variants:[]}}]},id),'unknown');
 assert(needsXMediaInspection({url}));assert(!needsXMediaInspection({url,attributes:{source_media_kind:'image'}}));assert(!needsXMediaInspection({url:'https://github.com/user/repo'}));
});
test('media reader uses a bounded official endpoint and capture preserves video evidence without inventing transcript',async()=>{
 let requested='';const reader=async(u:URL)=>{requested=u.href;return {url:u,text:JSON.stringify(video),notModified:false,etag:undefined,lastModified:undefined};};
 assert.equal(await readXMedia(id,reader),'video');assert.equal(new URL(requested).origin,'https://cdn.syndication.twimg.com');assert.equal(new URL(requested).searchParams.get('id'),id);
 const capture=await extract(new URL(url),undefined,async u=>({url:u,text:u.hostname==='publish.twitter.com'?JSON.stringify({html:'<blockquote><p>只读到帖子的文字描述</p></blockquote>'}):u.hostname==='cdn.syndication.twimg.com'?JSON.stringify(video):'<title>X</title>',notModified:false,etag:undefined,lastModified:undefined}));
 assert.equal(capture.quality?.media_kind,'video');assert.equal(capture.completeness,'public_embed');assert.equal(capture.data?.content,'只读到帖子的文字描述');
});
