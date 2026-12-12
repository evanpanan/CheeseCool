import {bookmarkMatchIndex} from './bookmark-search';
/** Evidence from the same saved fields and expanded terms used by bookmark search.
 * These private previews belong to the search session, never the public graph snapshot. */
export type SearchMatch={kind:'keyword'|'partial'|'expanded'|'semantic'|'candidate';field:string;term:string;excerpt:string;start:number;end:number;label:string};
type Source={displayTitle?:string;title:string;tags:string[];ai_summary:string|null;summary:string|null;content?:string|null;notes?:string|null;annotation?:string|null;canonical_url?:string|null};
export function explainSearchMatch(row:Source,query:string,expandedQuery:string,semantic=false):SearchMatch{
 const original=query.normalize('NFKC').toLowerCase().trim();
 const terms=[...new Set(expandedQuery.toLowerCase().slice(0,240).split(/[\s\p{P}]+/u).filter(t=>Array.from(t).length>1||/^[\u3400-\u4dbf\u4e00-\u9fff]$/u.test(t)))];
 const fields:[string,string][]=[['标题',row.title],['标题',row.displayTitle||''],['标签',(row.tags||[]).join(' ')],['摘要',row.ai_summary??row.summary??''],['正文',row.content||''],['个人笔记',row.notes||''],['阅读批注',row.annotation||''],['来源链接',row.canonical_url||'']];
 const matches=fields.flatMap(([field,text],order)=>terms.flatMap(term=>{
  const index=bookmarkMatchIndex(text,term);if(index<0)return[];
  const kind=term===original?'keyword':original.includes(term)?'partial':'expanded';
  return[{field,text,term,index,kind:kind as SearchMatch['kind'],order,priority:kind==='keyword'?0:kind==='partial'?1:2}];
 })).sort((a,b)=>a.priority-b.priority||b.term.length-a.term.length||a.order-b.order);
 const best=matches[0];
 if(!best&&semantic)return{kind:'semantic',field:'',term:'',excerpt:'按已保存内容的语义向量召回，未发现直接关键词命中；这不代表已验证主题关联，请结合原文判断。',start:0,end:0,label:'语义候选 · 无直接关键词命中'};
 if(!best)return{kind:'candidate',field:'',term:'',excerpt:'检索返回的相关候选，暂未找到可展示的关键词依据，请结合原文判断。',start:0,end:0,label:'相关候选 · 关联待判断'};
 const before=Array.from(best.text.slice(0,best.index)),after=Array.from(best.text.slice(best.index+best.term.length));
 const prefix=(before.length>42?'…':'')+before.slice(-42).join('');
 const excerpt=prefix+best.text.slice(best.index,best.index+best.term.length)+after.slice(0,100).join('')+(after.length>100?'…':'');
 return{kind:best.kind,field:best.field,term:best.term,excerpt,start:prefix.length,end:prefix.length+best.term.length,label:best.kind==='keyword'?best.field+'命中':best.kind==='partial'?'分词“'+best.term+'”命中'+best.field:'扩展词“'+best.term+'”命中'+best.field};
}

/** External context uses the actual matched field chosen by the scoped database query. */
export function explainContextMatch(item:{title?:string;excerpt?:string;matched_field?:string},query:string,expandedQuery:string){
 const source:Source={title:'',tags:[],summary:'',ai_summary:null};
 if(item.matched_field==='title')source.title=item.title||'';
 else if(item.matched_field==='original')source.content=item.excerpt||'';
 else if(item.matched_field==='summary')source.summary=item.excerpt||'';
 else if(item.matched_field==='notes')source.notes=item.excerpt||'';
 else if(item.matched_field==='annotation')source.annotation=item.excerpt||'';
 return explainSearchMatch(source,query,expandedQuery);
}
