import test from 'node:test';
import assert from 'node:assert/strict';
import {topicSuggestions,researchNote} from '../lib/topic-research';

test('recommendations explain matches, exclude members and avoid short substrings',()=>{
 const member={id:'1',title:'UI',tags:['界面设计']};
 const results=topicSuggestions('UI',[member,{...member,id:'2'}],[member,
  {id:'3',title:'building',tags:null},{id:'4',title:'UI规范',tags:null},
  {id:'5',title:'布局',tags:member.tags}]);
 assert.deepEqual(results.map(r=>[r.id,r.reason]),[['4','匹配「ui」'],['5','共同标签 · 界面设计']]);
});
test('preserve two citation numbers for a single source, link to topic and reject outsiders',()=>{
 const citation={bookmark_id:'1',title:'来源'};
 const turn={question:'为什么',answer:'结论〔1〕〔2〕',citations:[citation,citation]};
 const note=researchNote(turn,['1','2','3'],'2');
 assert.match(note.content,/〔1〕来源\n〔2〕来源/);
 assert.deepEqual(note.items.map(i=>i.id),['2','1']);
 assert.throws(()=>researchNote(turn,['2'],'2'),/超出/);
});
test('default labels from search and cluster actions do not cause false suggestions',()=>{
 const recent=[{id:'x',title:'有关联星群的搜索结果',tags:[]},{id:'y',title:'马斯克的新访谈',tags:null}];
 for(const title of ['马斯克 · 关联星群','“马斯克”的搜索结果','马斯克研究']){
  assert.deepEqual(topicSuggestions(title,[],recent).map(item=>item.id),['y']);
 }
});
