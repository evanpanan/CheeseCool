import {useEffect,useState} from 'react';
import {preferredVoice,voiceId,voiceOptions} from '@/lib/voice-speech';
import {VoiceSession} from './voice-session';

type Props={lang:string;selected:string;t:(zh:string,en:string,ja:string)=>string;close:(id?:string)=>void};

export function VoicePicker({lang,selected,t,close}:Props){
 const [sample]=useState(()=>new VoiceSession());
 const [voices,setVoices]=useState<SpeechSynthesisVoice[]>([]);
 const [playing,setPlaying]=useState<string|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  const synth=window.speechSynthesis;
  const update=()=>setVoices(voiceOptions(synth?.getVoices?.()||[],lang));
  const stop=()=>{if(document.hidden){sample.cancel();setPlaying(null);}};
  update();
  synth?.addEventListener?.('voiceschanged',update);
  document.addEventListener('visibilitychange',stop);
  return ()=>{
   sample.cancel();
   synth?.removeEventListener?.('voiceschanged',update);
   document.removeEventListener('visibilitychange',stop);
  };
 },[lang,sample]);
 function preview(id:string){
  sample.cancel();setFailed(false);
  if(playing===id){setPlaying(null);return;}
  sample.allowFallback=false;sample.voiceId=id;setPlaying(id);
  sample.speak(t('你上次收藏的那篇文章，我找到了。要从哪儿聊起？','I found the article you saved. Where should we start?','前に保存した記事が見つかりました。どこから話しましょうか？'),lang,()=>setPlaying(null),()=>{setPlaying(null);setFailed(true);});
 }
 const auto=preferredVoice(voices,lang);
 const active=voices.some(v=>voiceId(v)===selected)?selected:'';
 return <div className="call-voices">
  <header><strong>{t('回复音色','Reply voice','回答の声')}</strong>
   <button autoFocus onClick={()=>close()}>{t('返回','Back','戻る')}</button></header>
  <section>
   {[undefined,...voices].map(v=>{
    const id=v?voiceId(v):'',name=v?.name||t('自动选择','Automatic','自動選択');
    return <div className="call-voice-row" key={id}>
     <button aria-pressed={active===id} onClick={()=>close(id)}>
      <b>{name}</b><small>{!v?(auto?.name||t('系统默认','System default','システム既定'))+(auto&&!auto.localService?t(' · 联网',' · Online',' · オンライン'):''):v.localService?t('本机','On device','端末内'):t('联网','Online','オンライン')}</small>
     </button>
     <button aria-label={t('试听','Preview','試聴')+' '+name} onClick={()=>preview(id)}>{playing===id?t('停止','Stop','停止'):t('试听','Preview','試聴')}</button>
    </div>;
   })}
  </section>
  <small role="status">{failed?t('无法播放，请换个音色','Try another voice','別の声をお試しください'):voices.some(v=>!v.localService)
   ?t('联网音色会将朗读文字发送给浏览器的语音服务。','Online voices send spoken text to your browser’s speech service.','オンライン音声では読み上げる文章が音声サービスに送信されます。')
   :t('可在系统语音设置中下载更多高品质音色。','Download more voices in system speech settings.','音声設定でほかの声を追加できます。')}</small>
 </div>;
}
