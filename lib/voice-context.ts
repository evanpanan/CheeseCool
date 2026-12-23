export type MemoryKind='preference'|'decision'|'thought';
export type Memory={id:string;content:string;kind:MemoryKind;updated_at:string};
export type VoiceLocale='zh-CN'|'en'|'ja';
export type VoiceSource={bookmark_id:string;chunk_id:string;title:string;quote:string;archive_url?:string};
export type VoiceTurn={question:string;answer:string;citations:VoiceSource[]};
export function spokenIntent(text:string):{kind:'ask'|'memory'|'note';text:string}{
 const memory=/^(?:请)?(?:帮我记住|请记住|记住|remember(?: that)?\b|覚えて)[\s，,：:]*/i;
 const note=/^(?:请)?(?:帮我记一下|记一下|记笔记|记录一下|take a note\b|メモして)[\s，,：:]*/i;
 const value=text.trim();
 if(/^(?:记住了(?:什么|哪些)|remember (?:what|when|why|how)\b|覚えてい(?:る|ますか))/i.test(value))return {kind:'ask',text:value};
 if(memory.test(value))return {kind:'memory',text:value.replace(memory,'')};
 if(note.test(value))return {kind:'note',text:value.replace(note,'')};
 return {kind:'ask',text:value};
}
// A short continuation can still be resolved when the query planner times out.
export function conversationTopic(question:string,history:{question:string}[]){
 const continuation=/^(?:还有呢|然后呢|为什么|继续|再说说|展开说说|详细一点|举个例子|那这个呢|what else|go on|why|tell me more|続けて|なぜ|もっと詳しく)[\s?？。!！.]*$/i;
 if(!continuation.test(question))return question;
 const topic=[...history].reverse().find(turn=>!continuation.test(turn.question.trim()));
 return topic?.question||question;
}

const normalize=(s:string)=>s.normalize('NFKC').toLowerCase();
const categories={
 preference:/偏好|喜好|喜欢|偏爱|\b(?:prefer|preferences?|like)\b|好み|好き/iu,
 decision:/决定|决策|敲定|\b(?:decisions?|decided?)\b|決定|決めた/iu,
 thought:/想法|观点|\b(?:ideas?|thoughts?)\b|考え/iu
};
function topicTerms(input:string){
 let text=normalize(input);
 for(const pattern of Object.values(categories))text=text.replace(new RegExp(pattern,'giu'),' ');
 text=text.replace(/还记得|记得|记住|记忆|关于|最近|了哪些|哪些|有什么|している|之前|有哪些|什么|我的|我们|我对|我在|你能|有没有|告诉我|做过|做了|方面|覚えて|について|私の|ですか|\b(?:do|did|you|my|me|the|an|what|are|is|was|were|of|about|on|in|for|to|and|have|any|remember|memories|memory|tell|which|that|please|recent|all)\b/gu,' ');
 const terms=new Set<string>();
 for(const word of text.match(/[a-z0-9]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)||[]){
  if(/^[a-z0-9]/.test(word))terms.add(word);
  else for(let i=0;i<word.length-1;i++)terms.add(word.slice(i,i+2));
 }
 return terms;
}
export function memoryMatches(input:string,rows:Memory[]){
 const terms=topicTerms(input);
 const kinds=(Object.keys(categories) as MemoryKind[]).filter(k=>categories[k].test(input));
 const recall=/记得|记住|记忆|\b(?:remember|memory|memories)\b|覚え/i.test(input);
 // A request for a specific topic must never be padded with unrelated recent memories.
 if(!terms.size&&!recall&&!kinds.length)return [];
 return rows.flatMap(row=>{
  const content=normalize(row.content),words=new Set(content.split(/[^a-z0-9]+/));
  let hits=0;
  for(const term of terms)if(/^[a-z0-9]/.test(term)?words.has(term):content.includes(term))hits++;
  const category=kinds.includes(row.kind);
  if(terms.size?!hits:kinds.length&&!category)return [];
  return [{row,score:hits*2+(category?3:0)}];
 }).sort((a,b)=>b.score-a.score||b.row.updated_at.localeCompare(a.row.updated_at)).slice(0,6).map(x=>x.row);
}
export function citationIds(items:VoiceSource[]){
 return [...new Set(items.map(x=>x.bookmark_id).filter(id=>!id.startsWith('memory:')))];
}

export function latestBookmarkQuestion(question:string,history:{question:string}[]){
 const clean=(text:string)=>text.normalize('NFKC').trim().replace(/[?。!.]+$/u,'').trim();
 const latest=(text:string)=>/^(?:请)?(?:帮我|告诉我)?(?:找出|看看|查一下)?(?:我|我的)?(?:最近|最新|最后|刚刚|刚才)(?:的)?(?:一条|一个|1条)?收藏(?:了|的)?(?:一条|一个|1条|那条)?(?:芝士|资料|内容|收藏)?(?:是|叫|的)?(?:什么|哪个|哪一个|哪条|哪一条|啥)?(?:呢|啊)?$/u.test(text.replace(/\s/g,''))||
  /^(?:what (?:is|was) my (?:latest|most recent) bookmark|what did i (?:last save|save last)|最後に保存したのは何|最近保存したものは何ですか)$/iu.test(text);
 const value=clean(question);
 return latest(value)||(/^(?:一条收藏|那一条|那条|最近那条)是(?:哪个|哪一个|什么)$/u.test(value)&&latest(clean(history.at(-1)?.question??'')));
}
