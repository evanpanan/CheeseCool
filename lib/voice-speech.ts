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
  .replace(/\b(AI|GPT|API|UI|PDF)\b/g,word=>word.split('').join(' '));
}

export function voiceId(v:SpeechSynthesisVoice){
 return JSON.stringify([v.voiceURI,v.name,v.lang,v.localService]);
}
export function voiceOptions(voices:SpeechSynthesisVoice[],lang:string){
 const locale=lang.toLowerCase().replace(/_/g,'-'),base=locale.split('-')[0];
 const ranked=new Map<string,{voice:SpeechSynthesisVoice;rank:number}>();
 for(const voice of voices){
  const tag=voice.lang.toLowerCase().replace(/_/g,'-');
  const exact=tag===locale||(locale==='zh-cn'&&/^(?:zh-hans(?:-cn)?|cmn(?:-hans)?-cn)$/.test(tag));
  if(!exact&&tag!==base&&(base==='zh'||!tag.startsWith(base+'-')))continue;
  const quality=/natural|neural|premium|自然|神经|高级|优质|高品质/i.test(voice.name)?12
   :/enhanced|增强|高质量|進階/i.test(voice.name)?9
   :/compact|espeak|简洁|精简/i.test(voice.name)?-6:0;
  const rank=(exact?5:0)+quality+(voice.default?2:0);
  ranked.set(voiceId(voice),{voice,rank});
 }
 return [...ranked.values()].sort((a,b)=>b.rank-a.rank).map(r=>r.voice);
}
export function preferredVoice(voices:SpeechSynthesisVoice[],lang:string,id=''){
 const choices=voiceOptions(voices,lang);
 return choices.find(v=>voiceId(v)===id)??choices.find(v=>v.localService)??choices.find(v=>v.default);
}
