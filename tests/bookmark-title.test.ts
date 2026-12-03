import test from 'node:test';import assert from 'node:assert/strict';
import {bookmarkTitle} from '../lib/bookmark-title';import {buildNetwork} from '../lib/knowledge-network';
test('title edits reject empty and oversized values and normalize whitespace',()=>{
 assert.equal(bookmarkTitle('  我的\n新标题  '),'我的 新标题');assert.throws(()=>bookmarkTitle('   '));assert.throws(()=>bookmarkTitle(null));assert.throws(()=>bookmarkTitle('字'.repeat(241)));assert.equal(Array.from(bookmarkTitle('🧀'.repeat(240))).length,240);
});
test('custom titles bypass homepage cleanup and generated semantic aliases',()=>{
 const row={id:'record',title:'Home 我的官网',title_edited_at:new Date().toISOString(),original_url:'https://example.org',final_url:null,platform:'web' as const,summary:'',ai_summary:null,tags:['设计'],status:'indexed',attributes:{capture_level:'homepage',node_title:{text:'AI 标题',original_title:'Home 我的官网'}}};
 const node=buildNetwork([row],[]).nodes[0];assert.equal(node.display_title,'Home 我的官网');assert.equal(node.title,row.title);
 const long='我自己写的标题，后半句也要保存，不能被模型重新总结成其他意思';const custom=buildNetwork([{...row,title:long}],[]).nodes[0];assert.equal(custom.title,long);assert.ok(custom.display_title.endsWith('…'));assert.ok(long.startsWith(custom.display_title.slice(0,-1)));
});

test('detail heading and editor share an alias while retaining the archived title',()=>{
 const title='dissolve — 精选交互动效与前端组件设计灵感';
 const row={id:'record',title,original_url:'https://example.org',final_url:null,platform:'web' as const,summary:'',ai_summary:null,tags:['设计'],status:'indexed',source_hash:'v1'};
 const node=buildNetwork([row],[]).nodes[0];assert.equal(node.detail_title,'dissolve');assert.equal(node.title,title);
 const ai=buildNetwork([{...row,attributes:{node_title:{text:'我的动效库',source_hash:'v1',original_title:title}}}],[]).nodes[0];assert.equal(ai.detail_title,'我的动效库');
 const manual=buildNetwork([{...row,title:'我的 YouTube 研究 | 收藏',title_edited_at:new Date().toISOString()}],[]).nodes[0];assert.equal(manual.detail_title,'我的 YouTube 研究 | 收藏');
 assert.equal(buildNetwork([{...row,title:'YouTube'}],[]).nodes[0].detail_title,'YouTube 视频');
});
