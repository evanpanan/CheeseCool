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
 const terms=subject.normalize('NFKC').toLowerCase().match(/[\p{Script=Han}]{2,}|[a-z0-9]{2,}/gu)||[];
 const results=[];
 for(const item of recent){
  if(existing.has(item.id))continue;
  const text=[item.title,...item.tags||[]].join(' ').normalize('NFKC').toLowerCase();
  const term=terms.find(t=>!['专题','星群','研究','资料'].includes(t)&&
    (/^[a-z0-9]/.test(t)?text.split(/[^a-z0-9]+/).includes(t):text.includes(t)));
  const shared=(item.tags||[]).find(tag=>tag!=='未分类'&&(tagCounts.get(tag)||0)>=Math.max(2,members.length/3));
  if(term||shared)results.push({id:item.id,title:item.title,reason:term?'匹配「'+term+'」':'共同标签 · '+shared,score:term?2:1});
 }
 return results.sort((a,b)=>b.score-a.score).slice(0,8);
}
