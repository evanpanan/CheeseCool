import test from 'node:test';import assert from 'node:assert/strict';
import {extractHtml,extract} from '../lib/extract';import {captureQuality} from '../lib/capture-quality';
import {publicTarget} from '../lib/render-proxy';import {publicReadRequest,publicNoteMarkup,publicPageUrl} from '../lib/render-source';
const shell='<title>商店</title><meta name="description" content="AI 订阅与工具"><div id="root"></div>';
const page=(url:URL,text:string)=>({url,text,notModified:false,etag:undefined,lastModified:undefined});
test('weak static pages automatically render, run normal extraction and archive only selected evidence',async()=>{
 let renders=0;const url=new URL('https://example.org/');
 const rendered='<title>Example Shop</title><main><h1>AI subscription service</h1><p>'+('Specific public product capabilities and availability. '.repeat(5))+'</p></main><script>const privateSession="not-archive";</script>';
 const result=await extract(url,undefined,async u=>page(u,shell),async(u,accept)=>{renders++;assert(accept(rendered,u));return {url:u,text:rendered};});
 assert.equal(renders,1);assert.equal(result.quality?.method,'browser');assert.equal(result.quality?.state,'usable');assert.equal(result.data?.title,'Example Shop');assert(!result.source?.raw.includes('privateSession'));
 const good=await extract(url,undefined,async u=>page(u,rendered),async()=>{throw Error('must not render a good static page')});assert.equal(good.quality?.method,'http');
});
test('browser failures keep honest metadata; login and mismatched social pages cannot become successful captures',async()=>{
 const url=new URL('https://example.org/');const metadata=await extract(url,undefined,async u=>page(u,shell),async()=>{throw Error('temporary browser failure')});assert(metadata.data);assert.equal(metadata.quality?.state,'metadata');assert.equal(metadata.quality?.render_failure,'render_failed');
 const social=new URL('https://www.douyin.com/video/7711579596365319443');const result=await extract(social,undefined,async u=>page(u,'<title>抖音</title>'),async(u,accept)=>{const text='<title>登录</title><main><p>'+('platform description '.repeat(20))+'</p></main>';assert(!accept(text,u));return {url:u,text};});assert.equal(result.data,null);
 assert.equal(captureQuality({title:'短推文',content:'Hello',capture_scope:'public_embed'}).state,'usable');
});
test('renderer egress rejects private addresses, non-web ports and scrubs transient source access tokens',async()=>{
 for(const host of ['127.0.0.1','localhost','169.254.169.254','0.0.0.0','[::1]'])await assert.rejects(publicTarget(host,443));
 await assert.rejects(publicTarget('example.org',8080));
 assert.equal(publicPageUrl('https://www.xiaohongshu.com/explore/123?xsec_token=private&xsec_source=pc').search,'?xsec_source=pc');
});

test('published runtime note state is bound, escaped and excludes unrelated browser data',()=>{
 const id='69eafcd90000000020000804',html=publicNoteMarkup({id,title:'真实笔记',desc:'运行时加载的正文 </script><img src=x>',author:'作者'});
 const result=extractHtml(html,new URL('https://www.xiaohongshu.com/explore/'+id));assert.equal(result.capture,'social_post_partial');assert(result.content.includes('运行时加载的正文'));assert(!html.includes('</script><img'));assert.equal(publicNoteMarkup({id:'other',title:'bad',desc:'bad',author:''}),'');
});

test('only a target-bound public note read may use POST; account and write operations remain blocked',()=>{
 const id='69eafcd90000000020000804',body=JSON.stringify({source_note_id:id});
 assert(publicReadRequest('POST',new URL('https://edith.xiaohongshu.com/api/sns/web/v1/feed'),body,id));
 for(const url of ['https://evil.example/api/sns/web/v1/feed','https://edith.xiaohongshu.com/api/sns/web/v1/comment/post'])assert(!publicReadRequest('POST',new URL(url),body,id));
 assert(!publicReadRequest('POST',new URL('https://edith.xiaohongshu.com/api/sns/web/v1/feed'),body,'other'));
});
