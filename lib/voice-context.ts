export type MemoryKind='preference'|'decision'|'thought';
export type Memory={id:string;content:string;kind:MemoryKind;updated_at:string};
export type VoiceLocale='zh-CN'|'en'|'ja';
export type VoiceSource={bookmark_id:string;chunk_id:string;title:string;quote:string;archive_url?:string};
export type VoiceTurn={question:string;answer:string;citations:VoiceSource[]};
export function spokenIntent(text:string):{kind:'ask'|'memory'|'note';text:string}{
 const memory=/^(?:请)?(?:帮我记住|请记住|记住|remember(?: that)?\b|覚えて)[\s，,：:]*/i;
 const note=/^(?:请)?(?:帮我记一下|记一下|记笔记|记录一下|take a note\b|メモして)[\s，,：:]*/i;
 const value=text.trim();
 if(memory.test(value))return {kind:'memory',text:value.replace(memory,'')};
 if(note.test(value))return {kind:'note',text:value.replace(note,'')};
 return {kind:'ask',text:value};
}
export function memoryMatches(input:string,rows:Memory[]){
 const normalize=(s:string)=>s.normalize('NFKC').toLowerCase();
 const terms=new Set(normalize(input).match(/[a-z0-9]{2,}|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu)||[]);
 for(const word of [...terms])if(/^[^a-z0-9]/.test(word)){
  terms.delete(word);
  for(let i=0;i<word.length-1;i++)terms.add(word.slice(i,i+2));
 }
 const recall=/记得|记住|记忆|偏好|我喜欢|我的决定|remember|preferences|覚え|好み/i.test(input);
 return rows.map(row=>{
  const content=normalize(row.content),words=new Set(content.split(/[^a-z0-9]+/));
  let score=recall?1:0;
  for(const term of terms)if(/^[a-z0-9]/.test(term)?words.has(term):content.includes(term))score+=2;
  if(row.kind==='preference'&&/适合我|偏好|我喜欢|preferences|好み/i.test(input))score+=2;
  return {row,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.row);
}
export function citationIds(items:VoiceSource[]){
 return [...new Set(items.map(x=>x.bookmark_id).filter(id=>!id.startsWith('memory:')))];
}
