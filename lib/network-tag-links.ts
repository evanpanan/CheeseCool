import type {NetworkEdge} from './knowledge-network';

/** Exact tag ranking, with equivalent tag sets scored once. Active lists discard
 * saturated nodes without repeatedly scanning a large shared-tag posting list. */
export function inferTagLinks(ids:string[],tagsById:Map<string,string[]>,counts:Map<string,number>,links:NetworkEdge[]){
 type Entry={id:string;order:number;previous:Entry|null;next:Entry|null;bucket:Bucket};
 type Bucket={tags:string[];head:Entry|null;tail:Entry|null};
 const buckets=new Map<string,Bucket>(),postings=new Map<string,Set<Bucket>>(),entries=new Map<string,Entry>();
 const existing=new Set(links.map(edge=>JSON.stringify([edge.source_id,edge.target_id].sort()))),added=new Map<string,number>();
 for(const [order,id]of ids.entries()){
  const tags=tagsById.get(id)||[];if(!tags.length)continue;
  const key=JSON.stringify([...tags].sort());let bucket=buckets.get(key);
  if(!bucket){bucket={tags,head:null,tail:null};buckets.set(key,bucket);for(const tag of tags){let set=postings.get(tag);if(!set)postings.set(tag,set=new Set());set.add(bucket);}}
  const entry:Entry={id,order,previous:bucket.tail,next:null,bucket};if(bucket.tail)bucket.tail.next=entry;else bucket.head=entry;bucket.tail=entry;entries.set(id,entry);
 }
 function saturate(id:string){const count=(added.get(id)||0)+1;added.set(id,count);if(count<2)return;const entry=entries.get(id);if(!entry)return;const bucket=entry.bucket;if(entry.previous)entry.previous.next=entry.next;else bucket.head=entry.next;if(entry.next)entry.next.previous=entry.previous;else bucket.tail=entry.previous;if(!bucket.head)for(const tag of bucket.tags)postings.get(tag)?.delete(bucket);}
 for(const id of ids){
  const capacity=2-(added.get(id)||0);if(!capacity)continue;
  const tags=tagsById.get(id)||[],pool=new Set(tags.flatMap(tag=>[...(postings.get(tag)||[])]));
  const candidates:{id:string;order:number;score:number}[]=[];
  for(const bucket of pool){
   const score=tags.reduce((sum,tag)=>sum+(bucket.tags.includes(tag)?1/Math.sqrt(counts.get(tag)||1):0),0);
   let found=0;for(let entry=bucket.head;entry&&found<capacity;entry=entry.next){if(entry.id===id||existing.has(JSON.stringify([id,entry.id].sort())))continue;candidates.push({id:entry.id,order:entry.order,score});found++;}
  }
  candidates.sort((a,b)=>b.score-a.score||a.order-b.order);
  for(const candidate of candidates.slice(0,capacity)){existing.add(JSON.stringify([id,candidate.id].sort()));links.push({source_id:id,target_id:candidate.id,score:.43,kind:'tag'});saturate(id);saturate(candidate.id);}
 }
}
