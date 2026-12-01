import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceCommands} from '../lib/workspace-commands';
import {captureNoticeState} from '../lib/capture-notice';
const bookmark={id:'b',title:'React 动画实践',original_url:'https://example.org',final_url:null,platform:'web' as const,summary:'简介',ai_summary:null,tags:['交互设计'],status:'saved'};
test('commands group bookmarks, topics and actions while retaining full-library search',()=>{
 const catalog={bookmarks:[bookmark],topics:[{key:'tag:交互设计',label:'交互设计',size:52}]};
 const results=workspaceCommands('交互设计',catalog);assert.deepEqual(results.map(r=>r.type),['bookmark','topic','search']);assert.equal(results[0].value,'b');assert.equal(results[1].value,'tag:交互设计');
 assert(workspaceCommands('恢复画布',catalog).some(r=>r.value==='fit'));assert(workspaceCommands('恢复',catalog).some(r=>r.value==='restore'));assert(workspaceCommands('不存在的内容',catalog).some(r=>r.type==='search'));
 assert.deepEqual(workspaceCommands('',catalog),[]);assert.deepEqual(workspaceCommands('   ',catalog),[]);assert.deepEqual(workspaceCommands('https://example.org',catalog),[]);assert.deepEqual(workspaceCommands('看看这个 https://example.org',catalog),[]);assert(workspaceCommands('明暗',catalog).some(r=>r.value==='theme'));assert(workspaceCommands('Ｒｅａｃｔ',catalog).some(r=>r.type==='bookmark'));
});
test('capture progress reflects stored outcomes rather than elapsed success timers',()=>{
 assert.equal(captureNoticeState(bookmark).phase,'parsing');assert.equal(captureNoticeState({...bookmark,status:'extracted'}).phase,'parsing');assert.equal(captureNoticeState({...bookmark,status:'failed'}).phase,'error');assert.equal(captureNoticeState({...bookmark,status:'limited'}).phase,'waiting');
 assert.equal(captureNoticeState({...bookmark,status:'indexed',attributes:{capture_level:'video_metadata_only'}}).phase,'partial');assert.equal(captureNoticeState({...bookmark,status:'indexed',attributes:{capture_failure:'blocked'}}).phase,'partial');assert.equal(captureNoticeState({...bookmark,status:'indexed',ai_summary:'已整理的摘要'}).message,'整理完成，已更新芝士');
});
