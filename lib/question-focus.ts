import {bookmarkMatchIndex,bookmarkSearchQuery} from './bookmark-search';

type SearchNode={id:string;title:string;display_title?:string;tags:string[];ai_summary?:string|null;summary?:string};
export function previewIds(question:string,nodes:SearchNode[],scope?:string[]){
 const text=question.normalize('NFKC').toLowerCase();
 const terms=bookmarkSearchQuery(text).split(' ').filter(Boolean);
 // Natural-language questions often contain a name without any word separators.
 const phrases=text.match(/[\u3400-\u9fff]+/gu)||[];
 const grams=new Set<string>();
 for(const phrase of phrases)for(let i=0;i+1<phrase.length;i++)grams.add(phrase.slice(i,i+2));
 for(const noise of ['什么','怎么','如何','帮我','我的','有没','没有','哪些','相关','介绍','一下','能否','这个','可以','问题','资料','关于','请问','知道','一个','多少','为什么'])grams.delete(noise);
 if(!terms.length&&!grams.size)return [];
 const allowed=scope?new Set(scope):null;
 const scored=[];
 for(const node of nodes){
  if(allowed&&!allowed.has(node.id))continue;
  const title=[node.display_title,node.title,...node.tags].join(' ').normalize('NFKC').toLowerCase();
  let score=0;
  for(const term of terms)if(bookmarkMatchIndex(title,term)>=0)score+=10;
  if(!score&&grams.size){
   for(const gram of grams)if(title.includes(gram))score++;
   if(score<2&&grams.size>1&&!node.tags.some(tag=>tag.length>=2&&grams.has(tag)))score=0;
  }
  if(!score&&terms.some(term=>term.length>1&&bookmarkMatchIndex((node.ai_summary||node.summary||'').slice(0,400),term)>=0))score=1;
  if(score)scored.push({id:node.id,score});
 }
 return scored.sort((a,b)=>b.score-a.score).slice(0,8).map(item=>item.id);
}
