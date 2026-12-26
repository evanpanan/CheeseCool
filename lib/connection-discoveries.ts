import {bookmarkDisplayTitle} from './display-title';

export type FindingKind='related'|'complement'|'contradict';
export type Finding={signal?:{type:'channel'|'handle'|'stem'|'mention'|'trail';term:string};id:string;kind:FindingKind;reason:string;items:{id:string;title:string;quote:string;hash:string}[]};
type Analysis={
 id:string;kind:string;reason:string;source_id:string;target_id:string;
 source_hash:string;target_hash:string;evidence:unknown;
};
type Source=Parameters<typeof bookmarkDisplayTitle>[0]&{id:string;created_at:string};

// Analysis writes already check exact quotes against the source text. Check both
// versions again after fetching titles, without transferring entire documents.
export function connectionDiscoveries(rows:Analysis[],sources:Source[],recentId?:string){
 const byId=new Map(sources.map(s=>[s.id,s]));
 const seen=new Set<string>();
 const results:Finding[]=[];
 for(const row of rows){
  if(row.kind!=='related'&&row.kind!=='complement'&&row.kind!=='contradict')continue;
  const a=byId.get(row.source_id),b=byId.get(row.target_id);
  if(!a||!b||a===b||!a.source_hash||!b.source_hash||a.source_hash===b.source_hash||
    a.source_hash!==row.source_hash||b.source_hash!==row.target_hash||!row.reason.trim())continue;
  const key=[a.id,b.id].sort().join(',');
  if(seen.has(key))continue;
  seen.add(key);
  const evidence=Array.isArray(row.evidence)?row.evidence:[];
  const items=[a,b].sort((x,y)=>y.created_at.localeCompare(x.created_at)).flatMap(s=>{
   const hit=evidence.find(e=>e?.source_id===s.id&&e.source_hash===s.source_hash&&
    typeof e.quote==='string'&&e.quote.trim().length>=8&&e.quote.length<=500);
   return hit?[{id:s.id,title:bookmarkDisplayTitle(s),quote:String(hit.quote),hash:s.source_hash!}]:[];
  });
  if(items.length===2)results.push({id:row.id,kind:row.kind,reason:row.reason,items});
 }
 const weight={contradict:3,complement:2,related:1};
 const rank=(f:Finding)=>weight[f.kind]+(f.items.some(i=>i.id===recentId)?4:0);
 return results.sort((a,b)=>rank(b)-rank(a));
}

// One hop only. A shared document is a reason to compare, never proof that
// the two other sources agree. Don't mix old versions or unverified handles.
export function insightContext(current:Finding,rows:Finding[]){
 const anchors=new Map(current.items.filter(i=>i.hash).map(i=>[i.id,i.hash]));
 const items=new Map(current.items.map(i=>[i.id,i]));
 const connections:Finding[]=[];
 for(const row of rows){
  if(row.signal||row.id===current.id||row.items.length!==2)continue;
  if(!row.items.some(i=>i.hash&&anchors.get(i.id)===i.hash))continue;
  const other=row.items.find(i=>i.hash&&!items.has(i.id));
  if(!other)continue;
  items.set(other.id,other);connections.push(row);
  if(connections.length===4)break;
 }
 return {items:[...items.values()],connections};
}
