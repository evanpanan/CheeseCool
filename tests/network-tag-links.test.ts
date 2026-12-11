import test from 'node:test';
import assert from 'node:assert/strict';
import {inferTagLinks} from '../lib/network-tag-links';
import type {NetworkEdge} from '../lib/knowledge-network';

// The previous exhaustive ranking is an independent oracle: score every record,
// then skip saturated/existing neighbors. Optimizing must not change share scope.
function exhaustive(ids:string[],tags:Map<string,string[]>,counts:Map<string,number>,edges:NetworkEdge[]){
 const links=edges.map(e=>({...e})),existing=new Set(links.map(e=>JSON.stringify([e.source_id,e.target_id].sort()))),added=new Map<string,number>();
 for(const id of ids){if((added.get(id)||0)>=2)continue;const own=tags.get(id)||[];
  const candidates=ids.flatMap((other,order)=>{const shared=own.filter(t=>tags.get(other)?.includes(t));return other!==id&&shared.length?[{id:other,order,score:shared.reduce((sum,t)=>sum+1/Math.sqrt(counts.get(t)||1),0)}]:[];}).sort((a,b)=>b.score-a.score||a.order-b.order);
  for(const candidate of candidates){if((added.get(id)||0)>=2)break;if((added.get(candidate.id)||0)>=2)continue;const pair=JSON.stringify([id,candidate.id].sort());if(existing.has(pair))continue;existing.add(pair);added.set(id,(added.get(id)||0)+1);added.set(candidate.id,(added.get(candidate.id)||0)+1);links.push({source_id:id,target_id:candidate.id,score:.43,kind:'tag'});}
 }return links;
}
function prepare(values:string[][]){const ids=values.map((_,i)=>String(i)),tags=new Map(ids.map((id,i)=>[id,values[i]])),counts=new Map<string,number>();for(const own of values)for(const t of own)counts.set(t,(counts.get(t)||0)+1);return{ids,tags,counts};}
test('bucketed tag inference matches exhaustive ranking across overlaps, ties, isolated nodes and existing edges',()=>{
 let seed=41;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 for(let run=0;run<150;run++){const size=5+Math.floor(random()*70),values=Array.from({length:size},()=>Array.from({length:7},(_,i)=>'主题'+i).filter(()=>random()<.35)),{ids,tags,counts}=prepare(values),original:NetworkEdge[]=[];
  for(let i=0;i<size;i++)if(random()<.6){const j=Math.floor(random()*size);if(j!==i)original.push({source_id:ids[i],target_id:ids[j],score:.9,kind:i%2?'manual':'semantic'});}
  const actual=original.map(e=>({...e}));inferTagLinks(ids,tags,counts,actual);assert.deepEqual(actual,exhaustive(ids,tags,counts,original),'trial '+run);assert.deepEqual(actual.slice(0,original.length),original);
 }
});
test('large repeated topics keep every node, bound inferred degree and remain deterministic',()=>{
 const {ids,tags,counts}=prepare(Array.from({length:10000},(_,i)=>['共同主题','类别'+i%10])),first:NetworkEdge[]=[],second:NetworkEdge[]=[];
 inferTagLinks(ids,tags,counts,first);inferTagLinks(ids,tags,counts,second);assert.deepEqual(first,second);const degrees=new Map<string,number>();for(const edge of first)for(const id of [edge.source_id,edge.target_id])degrees.set(id,(degrees.get(id)||0)+1);assert(first.length>9000);assert([...degrees.values()].every(n=>n<=2));assert.equal(new Set(first.map(e=>JSON.stringify([e.source_id,e.target_id].sort()))).size,first.length);
});
