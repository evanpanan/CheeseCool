// Keep the original answer and citations intact in the transcript.
export function spokenText(text:string){
 return text.replace(/〔\d+〕/g,'').replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1')
  .replace(/https?:\/\/[^\s，。！？]+/g,'').replace(/\*\*|`|^#+\s*/gm,'').trim();
}

export function preferredVoice(voices:SpeechSynthesisVoice[],lang:string){
 const locale=lang.toLowerCase().replace('_','-'),base=locale.split('-')[0];
 let best:SpeechSynthesisVoice|undefined,score=-1;
 for(const voice of voices){
  if(!voice.localService&&!voice.default)continue;
  const tag=voice.lang.toLowerCase().replace(/_/g,'-');
  const exact=tag===locale||(locale==='zh-cn'&&/^zh-hans(-cn)?$/.test(tag));
  if(!exact&&tag!==base&&(base==='zh'||!tag.startsWith(base+'-')))continue;
  const quality=/natural|neural|premium|enhanced|自然|增强|高品质/i.test(voice.name)?6:0;
  const rank=(exact?10:0)+quality+(voice.default?2:0);
  if(rank>score){best=voice;score=rank;}
 }
 return best;
}
