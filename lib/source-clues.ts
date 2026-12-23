import type {NetworkEdge} from './knowledge-network';
import type {Finding} from './connection-discoveries';

type Item={id:string;original_url:string;title:string;source_hash?:string|null;title_edited_at?:string|null};
type Address={site:string;handle:string;article:boolean;display:string};
export type Clue={type:'channel'|'handle'|'stem';term:string};
const reserved=new Set(['home','search','about','support','settings','explore','privacy','messages','notifications','login','signup','help','www','twitter','medium','linkedin','substack','research','official','financial','finance','investing','investment','business','technology','newsletter','marketing']);
export function sourceAddress(raw:string):Address|undefined{
 let url:URL;
 try{url=new URL(raw);}catch{return;}
 if(!/^https?:$/.test(url.protocol)||url.username||url.password)return;
 const host=url.hostname.replace(/^www\./,''),path=url.pathname.replace(/\/$/,'');
 const publication=host.match(/^([a-z0-9-]+)\.(substack|medium)\.com$/);
 let handle='',site='',article=false;
 if(publication){
  handle=publication[1];site=publication[2];
  if(path&&!(site==='substack'?/^\/p\/[^/]+$/:/^\/[^/]+-[a-f0-9]{10,}$/).test(path))return;
  article=!!path;
 }else if(host==='linkedin.com'){
  site='linkedin';handle=path.match(/^\/in\/([a-z0-9-]+)$/i)?.[1]||'';
 }else if(host==='x.com'||host==='twitter.com'){
  site='x';handle=path.match(/^\/([a-z0-9_]{1,15})(?:\/status\/\d+)?$/i)?.[1]||'';article=path.includes('/status/');
 }else if(host==='medium.com'){
  site='medium';handle=path.match(/^\/@([a-z0-9_-]+)$/i)?.[1]||'';
 }
 handle=handle.toLowerCase();
 if(!handle||reserved.has(handle)||!/[a-z]/.test(handle))return;
 return {handle,site,article,display:host+path};
}
const stem=(s:string)=>s.replace(/(?:research|equities|equity|capital|investments|eq)$/,'');
export function sourceClue(a:Address,b:Address):Clue|undefined{
 if(a.site===b.site){
  if(a.handle===b.handle&&a.article!==b.article)return {type:'channel',term:a.handle};
  return;
 }
 if(a.article||b.article)return;
 if(a.handle===b.handle&&a.handle.length>=7)return {type:'handle',term:a.handle};
 const key=stem(a.handle);
 if(key.length>=8&&!reserved.has(key)&&key===stem(b.handle)&&
   [a.site,b.site].includes('x')&&[a.site,b.site].includes('substack'))
  return {type:'stem',term:key};
}
export function clueLabel(c:Clue){
 return (c.type==='channel'?'同一发布频道':c.type==='handle'?'账号同名 · 待核实':'名称相似 · 待核实')+' · '+c.term;
}

// Index profiles, not every combination of documents from a prolific publisher.
export function sourceEdges(items:Item[]){
 const profiles=new Map<string,Map<string,{id:string;address:Address}>>();
 const entries=items.flatMap(item=>{
  const address=sourceAddress(item.original_url);
  if(!address)return [];
  const entry={id:item.id,address};
  if(!address.article){
   const key=stem(address.handle),group=profiles.get(key)??new Map();
   const account=address.site+':'+address.handle;
   if(!group.has(account))group.set(account,entry);
   profiles.set(key,group);
  }
  return [entry];
 });
 const links:NetworkEdge[]=[];
 for(const {id,address} of entries){
  const group=profiles.get(stem(address.handle));
  if(!group||(!address.article&&group.get(address.site+':'+address.handle)?.id!==id))continue;
  for(const other of group.values()){
   if(!address.article&&id>=other.id)continue;
   const clue=sourceClue(address,other.address);
   if(clue)links.push({source_id:id,target_id:other.id,clue,score:clue.type==='channel'?.94:clue.type==='handle'?.72:.46});
  }
 }
 return links;
}

export function graphFindings(items:Item[],links:NetworkEdge[],recent?:string):Finding[]{
 const byId=new Map(items.map(i=>[i.id,i]));
 const findings:Finding[]=[];
 const channels=new Map(links.filter(e=>e.clue?.type==='channel').map(e=>[e.source_id,e.target_id]));
 const covered=new Set<string>();
 for(const edge of links){
  if(!edge.clue&&!edge.mention)continue;
  const a=byId.get(edge.source_id),b=byId.get(edge.target_id);
  if(!a||!b)continue;
  const ids=[a.id,b.id].sort().join(':');
  const publisher=edge.mention&&edge.mentionFrom?byId.get(channels.get(edge.mentionFrom)??''):undefined;
  const ordered=edge.mentionFrom===b.id?[b,a]:[a,b];
  const trail=publisher&&publisher.id!==ordered[1].id;
  if(trail){
   covered.add(ordered[0].id);
   ordered.unshift(publisher);
  }
  const type=trail?'trail':edge.clue?.type??'mention',term=edge.clue?.term??edge.mention!;
  findings.push({id:[type,term,ids].join(':'),kind:'related',signal:{type,term},reason:'',
   items:ordered.map(item=>{
    const profile=sourceAddress(item.original_url);
    const address=profile?.display;
    return {id:item.id,title:profile&&!profile.article&&profile.site!=='substack'&&!item.title_edited_at?profile.site+' · '+profile.handle:item.title,
     quote:address??item.title,hash:item.source_hash||''};
   })});
 }
 const rank=(f:Finding)=>(f.items.some(i=>i.id===recent)?10:0)+(f.signal?.type==='trail'?3:f.signal?.type==='channel'?0:1);
 return findings.filter(f=>f.signal?.type!=='channel'||!covered.has(f.items[0].id))
  .sort((a,b)=>rank(b)-rank(a)).slice(0,30);
}
