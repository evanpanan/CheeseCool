import type {VoiceTurn} from './voice-context';

export type CallRecord={id:string;time:number;turns:VoiceTurn[]};
const key=(owner:string)=>'cheesecool:calls:'+owner;
export function readCalls(owner:string):CallRecord[]{
 if(!owner)return [];
 try{
  const data=JSON.parse(localStorage.getItem(key(owner))||'[]');
  if(!Array.isArray(data))return [];
  return data.filter(item=>typeof item?.id==='string'&&Number.isFinite(item.time)&&Array.isArray(item.turns)&&
   item.turns.every((turn:VoiceTurn)=>typeof turn?.question==='string'&&typeof turn.answer==='string'&&
    Array.isArray(turn.citations)&&turn.citations.every(c=>typeof c?.bookmark_id==='string'&&typeof c.title==='string'&&typeof c.quote==='string'))).slice(0,10);
 }catch{return [];}
}
export function storeCalls(owner:string,records:CallRecord[]){
 if(!owner)return false;
 try{
  if(records.length)localStorage.setItem(key(owner),JSON.stringify(records.slice(0,10)));
  else localStorage.removeItem(key(owner));
  return true;
 }catch{return false;}
}
