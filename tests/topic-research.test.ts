import test from 'node:test';
import assert from 'node:assert/strict';
import {withTopicUpdates,topicSuggestions,researchNote} from '../lib/topic-research';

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
test('saved topics flag newer matching captures without changing references or adding unrelated results',()=>{
 const created_at='2026-12-01T00:00:00Z';
 const topic={id:'topic',title:'项目',created_at,attributes:{workspace_kind:'collection',workspace_query:'UI',workspace_refs:[{target_id:'member'}]}};
 const note={...topic,id:'note',attributes:{workspace_kind:'note',workspace_query:'UI',workspace_refs:[]}};
 const capture={id:'new',created_at:'2026-12-02T12:00:00Z',title:'用户界面规范',tags:[]};
 const ignored=[{...capture,id:'member'},{...capture,created_at},{...capture,title:'Building'}];
 assert.deepEqual(withTopicUpdates([topic,note],ignored),[topic,note]);
 assert.deepEqual(withTopicUpdates([topic,note],[...ignored,capture]),[{...topic,hasUpdates:true},note]);
 assert.deepEqual(topic.attributes.workspace_refs,[{target_id:'member'}]);
 assert.equal(topicSuggestions('UI',[],[capture,capture]).length,1);
 assert.equal(topicSuggestions('UI',[],[capture])[0].term,'用户界面');
});
test('single Han terms match and suggestions remain bounded',()=>{
 const rows=Array.from({length:12},(_,i)=>({id:String(i),title:'牛吃草',tags:null}));
 assert.equal(topicSuggestions('牛',[],rows).length,8);
 assert.equal(topicSuggestions('ui',[],[{id:'a',title:'Required',tags:[]}]).length,0);
});
