import test from 'node:test';
import assert from 'node:assert/strict';
import {previewIds} from '../lib/question-focus';
test('preview uses the visible catalog and respects scoped questions and word boundaries',()=>{
 const items=[{id:'a',title:'Building',tags:[]},{id:'b',title:'界面设计',tags:[]},{id:'c',title:'马斯克的第一性原理',tags:[]}];
 assert.deepEqual(previewIds('UI',items),['b']);
 assert.deepEqual(previewIds('UI',items,['a']),[]);
 assert.deepEqual(previewIds('请问马斯克有什么观点',items),['c']);
 assert.deepEqual(previewIds('',items),[]);
});
