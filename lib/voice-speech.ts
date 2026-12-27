// Read prose, keeping source formatting and references in the transcript.
export function spokenText(text:string){
 return text.replace(/〔[\d、,\s]+〕/g,'').replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1')
  .replace(/https?:\/\/[^\s，。！？]+/g,'').replace(/\*\*|`|^#+\s*/gm,'')
  .replace(/^\s*[-*•]\s+/gm,'').replace(/[ \t]+([，。！？；])/g,'$1').trim();
}

export function deviceSpeech(text:string,lang:string){
 const prose=spokenText(text);
 if(!lang.startsWith('zh'))return prose;
 return prose.replace(/\bCheeseCool\b/gi,'芝士酷')
  .replace(/([\u3400-\u9fff])\s*\n+\s*/g,'$1。')
  .replace(/([^\s，。！？])\s*——\s*/g,'$1，')
  .replace(/([\u3400-\u9fff])[:：;；]\s*/g,'$1，')
  .replace(/(\d+(?:\.\d+)?)%/g,'百分之$1')
  .replace(/\b(AI|GPT|API|UI|PDF)\b/g,word=>word.split('').join(' '));
}

export function preferredVoice(voices:SpeechSynthesisVoice[],lang:string){
 const locale=lang.toLowerCase().replace(/_/g,'-'),base=locale.split('-')[0];
 let best:SpeechSynthesisVoice|undefined,score=-Infinity;
 for(const voice of voices){
  if(!voice.localService)continue;
  const tag=voice.lang.toLowerCase().replace(/_/g,'-');
  const exact=tag===locale||(locale==='zh-cn'&&/^(?:zh-hans(?:-cn)?|cmn(?:-hans)?-cn)$/.test(tag));
  if(!exact&&tag!==base&&(base==='zh'||!tag.startsWith(base+'-')))continue;
  const quality=/natural|neural|premium|自然|神经|高级|优质|高品质/i.test(voice.name)?12
   :/enhanced|增强|高质量|進階/i.test(voice.name)?8
   :/compact|espeak|简洁|精简/i.test(voice.name)?-5:0;
  const rank=(exact?10:0)+quality+(voice.default?2:0);
  if(rank>score){best=voice;score=rank;}
 }
 return best;
}

// Compare only against audio actually handed to the player, not the whole
// answer queue. Preserve the original text (and punctuation) of a follow-up.
export function callInput(raw:string,played:string,final:boolean){
 const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
 const echo=clean(played),text=clean(raw);
 if(!text||(!final&&text.length<2))return '';
 if(!echo)return raw.trim();
 if(echo.includes(text))return '';
 // Only strip a clearly separated speaker fragment. A user may repeat
 // the subject of the sentence while asking a different question.
 const boundary=raw.match(/^(.{4,}?)[。！？!?，,、.]+\s*(.+)$/u);
 if(boundary&&clean(boundary[1]).length>=4&&echo.endsWith(clean(boundary[1]))){
  return callInput(boundary[2],'',final);
 }
 // Ignore a single misheard character within a longer speaker fragment.
 if(text.length>=8&&text.length<=echo.length){
  for(let i=0;i<=echo.length-text.length;i++){
   let errors=0;
   for(let j=0;j<text.length;j++)if(echo[i+j]!==text[j]&&++errors>1)break;
   if(errors<=1)return '';
  }
 }
 return raw.trim();
}
