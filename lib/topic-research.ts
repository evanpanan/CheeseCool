import {bookmarkMatchIndex,bookmarkSearchQuery} from './bookmark-search';
export type Material={id:string;title:string};
export type ResearchAnswer={question:string;answer:string;citations:{bookmark_id:string;title:string}[]};

export function researchNote(turn:ResearchAnswer,scope:string[],topicId?:string){
 const allowed=new Set(scope);
 const sources=new Map<string,string>();
 if(topicId&&allowed.has(topicId))sources.set(topicId,'所属专题');
 const lines=turn.citations.map(({bookmark_id,title},i)=>{
  if(!allowed.has(bookmark_id))throw Error('引用超出当前研究范围');
  sources.set(bookmark_id,title);
  return '〔'+(i+1)+'〕'+title;
 });
 return {title:turn.question,content:[turn.answer,...(lines.length?['引用来源\n'+lines.join('\n')]:[])].join('\n\n'),
  items:Array.from(sources,([id,title])=>({id,title}))};
}

type Tagged=Material&{tags:string[]|null};
export function topicSuggestions(query:string,members:Tagged[],recent:Tagged[]){
 const existing=new Set(members.map(m=>m.id));
 const tagCounts=new Map<string,number>();
 for(const m of members)for(const tag of new Set(m.tags||[]))tagCounts.set(tag,(tagCounts.get(tag)||0)+1);
 const subject=query.replace(/^“(.+)”的搜索结果$/u,'$1').replace(/ · 关联星群$/u,'').replace(/(?:专题研究|研究专题|研究|专题)$/u,'');
 const terms=bookmarkSearchQuery(subject).split(' ').filter(t=>t&&!['专题','星群','研究','资料'].includes(t));
 const results=[];
 for(const item of recent){
  if(existing.has(item.id))continue;
  const text=[item.title,...item.tags||[]].join(' ').normalize('NFKC').toLowerCase();
  const match=terms.find(t=>bookmarkMatchIndex(text,t)>=0);
  const shared=(item.tags||[]).find(tag=>tag!=='未分类'&&(tagCounts.get(tag)||0)>=Math.max(2,members.length/3));
  const term=shared&&match&&bookmarkMatchIndex(item.title.normalize('NFKC'),match)<0?undefined:match;
  if(term||shared){
   existing.add(item.id);
   results.push({id:item.id,title:item.title,reason:term?'匹配「'+term+'」':'共同标签 · '+shared,term,shared,score:match?2:1});
  }
 }
 return results.sort((a,b)=>b.score-a.score).slice(0,8);
}

// One recent window per library page. The list only flags direct matches,
// while the open topic can also explain weaker matches from member tags.
type TopicRow=Material&{created_at:string;attributes?:Record<string,unknown>|null};
export function withTopicUpdates<T extends TopicRow>(page:T[],recent:(Tagged&{created_at:string})[]){
 return page.map(item=>{
  const attrs=item.attributes;
  if(attrs?.workspace_kind!=='collection')return item;
  const refs=Array.isArray(attrs.workspace_refs)?attrs.workspace_refs:[];
  const members=refs.slice(0,200).map(ref=>({id:ref?.target_id,title:'',tags:null}));
  const query=typeof attrs.workspace_query==='string'&&attrs.workspace_query.trim()||item.title;
  const newer=recent.filter(r=>r.id!==item.id&&Date.parse(r.created_at)>Date.parse(item.created_at));
  return topicSuggestions(query,members,newer).length?{...item,hasUpdates:true}:item;
 });
}
