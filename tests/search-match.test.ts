import test from 'node:test';import assert from 'node:assert/strict';
import {explainContextMatch,explainSearchMatch}from'../lib/search-match';import{expandRetrievalQuery}from'../lib/knowledge-retrieval';
const base={title:'资料',tags:[],summary:'',ai_summary:null as string|null,content:'',notes:'',canonical_url:'https://example.com'};
const explain=(extra:Partial<typeof base>,query='马斯克')=>explainSearchMatch({...base,...extra},query,expandRetrievalQuery(query));
test('search explanations identify the actual saved matching field and prefer full query evidence over fragments',()=>{
 for(const [field,key]of[['标题','title'],['摘要','summary'],['正文','content'],['个人笔记','notes'],['来源链接','canonical_url']]as const){const reason=explain({[key]:'前文 马斯克 后文'});assert.equal(reason.field,field);assert.equal(reason.kind,'keyword');assert.equal(reason.excerpt.slice(reason.start,reason.end),'马斯克');}
 assert.equal(explainSearchMatch({...base,tags:['马斯克']},'马斯克',expandRetrievalQuery('马斯克')).field,'标签');
 assert.equal(explain({title:'马斯',content:'全文谈马斯克'}).field,'正文');
 const partial=explain({content:'只有斯克这个片段'});assert.equal(partial.kind,'partial');assert.equal(partial.term,'斯克');assert.match(partial.label,/分词/);
 const alias=explain({content:'使用交互动画设计按钮'},'动效');assert.equal(alias.kind,'expanded');assert.match(alias.label,/扩展词/);assert.equal(alias.excerpt.slice(alias.start,alias.end),alias.term);
});
test('search excerpts are bounded, preserve original case and emoji, and never invent a semantic explanation',()=>{
 const r=explain({content:'🙂'.repeat(300)+'马斯克'+'🧀'.repeat(300)});assert(r.excerpt.length<400);assert.match(r.excerpt,/…/);assert.equal(r.excerpt.slice(r.start,r.end),'马斯克');assert(!/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(r.excerpt));
 const english=explain({title:'React Hooks'},'react');assert.equal(english.excerpt.slice(english.start,english.end),'React');
 const none=explain({title:'没有关键词'});assert.equal(none.kind,'candidate');assert.equal(none.start,none.end);assert.match(none.label,/待判断/);assert(!none.label.includes('相似度'));const semantic=explainSearchMatch(base,'马斯克',expandRetrievalQuery('马斯克'),true);assert.equal(semantic.kind,'semantic');assert.match(semantic.label,/语义候选/);assert.match(semantic.excerpt,/不代表已验证/);
 const precedence=explain({summary:'马斯克',ai_summary:'另一条摘要'});assert.equal(precedence.kind,'candidate','match the SQL coalesce of AI/source summaries, not both');
 assert.equal(explain({title:'abc'},'a').kind,'candidate','SQL excludes one-character tokens');
});

test('AI context explains the actual scoped matched field instead of borrowing an unrelated title',()=>{const r=explainContextMatch({title:'UI 参考',matched_field:'annotation',excerpt:'我的阅读批注提到界面设计'},'ui','ui 用户界面 界面设计');assert.equal(r.field,'阅读批注');assert.equal(r.kind,'expanded');assert.equal(r.excerpt.slice(r.start,r.end),'界面设计');const original=explainContextMatch({title:'其他',matched_field:'original',excerpt:'Building a UI library'},'ui','ui 界面设计');assert.equal(original.field,'正文');assert.equal(original.kind,'keyword');assert.equal(original.excerpt.slice(original.start,original.end),'UI');});
