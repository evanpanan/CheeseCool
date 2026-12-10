import {normalizeTags} from './knowledge-content';

const concepts:Record<string,string[]>={
 ui:['用户界面','界面设计','界面组件'],
 '用户界面':['ui','界面设计','界面组件'],
 '界面设计':['ui','用户界面','界面组件'],
 ux:['用户体验','体验设计'],
 '用户体验':['ux','体验设计'],
 ai:['人工智能'],
 '人工智能':['ai'],
 llm:['大语言模型','大型语言模型'],
 asr:['语音识别','语音转写'],
};
const stop=new Set(['搜索','查找','寻找','相关','资料','如何','什么','哪些','可以','我的','我们','这个','那个','一个','以及','有关','介绍','一下','有没有','我想找','帮我找','请帮我找','想找','我','你','的','了','是','和','与','想','找','能','做','一些']);
/** Search concepts remain whole words. Do not turn UI aliases into unrelated bigrams. */
export function bookmarkSearchQuery(query:string){
 const normalized=query.normalize('NFKC').toLowerCase().trim();
 const words=(normalized.match(/[a-z0-9]+|[\u3400-\u4dbf\u4e00-\u9fff]+/gu)||[]).filter(w=>!stop.has(w)&&(w.length>1||/^[\u3400-\u4dbf\u4e00-\u9fff]$/u.test(w)));
 const full=normalized.replace(/[\s\p{P}]/gu,'');
 const knownAliases=[normalized,...words].flatMap(word=>{const canonical=normalizeTags([word])[0],clean=word.normalize('NFKC').trim().replace(/^#+/,'').slice(0,24).toLowerCase();return canonical&&canonical.toLowerCase()!==clean?[canonical]:[];});
 const aliases=[...knownAliases,...(concepts[normalized]||[]),...words.flatMap(w=>concepts[w]||[])].map(w=>w.toLowerCase()).filter(w=>!stop.has(w)&&/^[a-z0-9\u3400-\u4dbf\u4e00-\u9fff]+$/u.test(w)&&(w.length>1||/^[\u3400-\u4dbf\u4e00-\u9fff]$/u.test(w)));
 // Put the exact phrase first when it is one lexical unit, followed by known concepts.
 const terms=[...(words.length===1&&full===words[0]?[words[0]]:words),...aliases];
 let result='';for(const term of new Set(terms)){if(result.length+term.length+(result?1:0)>240)break;result+=(result?' ':'')+term;}return result;
}

/** Mirror bookmark_term_matches(): Latin terms match complete alphanumeric tokens;
 * Chinese terms use literal substring matching, including a single Han character. */
export function bookmarkMatchIndex(text:string,term:string){
 if(!term)return-1;
 const lower=text.toLowerCase(),word=term.toLowerCase(),latin=/^[a-z0-9]+$/.test(word);
 for(let at=lower.indexOf(word);at>=0;at=lower.indexOf(word,at+1)){
  if(latin&&(/[a-z0-9]/.test(lower[at-1]||'')||/[a-z0-9]/.test(lower[at+word.length]||'')))continue;
  if(text.slice(at,at+word.length).toLowerCase()===word)return at;
 }
 return-1;
}
