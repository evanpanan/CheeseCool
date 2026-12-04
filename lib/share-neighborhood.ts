import type {CollectionScope} from './bookmark-export';
type Graph={nodes:{id:string}[];links:{source_id:string;target_id:string;score:number;kind?:string}[]};
/** Exactly the current node and its direct visible connections, never a transitive component. */
export function neighborhoodScope(graph:Graph,id:string):CollectionScope|null{
 if(!graph.nodes.some(n=>n.id===id))return null;const known=new Set(graph.nodes.map(n=>n.id)),ids=new Set([id]);
 for(const e of graph.links){if(e.source_id===id&&known.has(e.target_id))ids.add(e.target_id);if(e.target_id===id&&known.has(e.source_id))ids.add(e.source_id);}
 return{kind:'neighborhood',id,ids:[...ids],links:graph.links.filter(e=>ids.has(e.source_id)&&ids.has(e.target_id)).map(e=>({source:e.source_id,target:e.target_id,score:e.score,kind:e.kind||'semantic'}))};
}
/** Category shares include only the category's members and links within that category. */
export function categoryScope(graph:Graph&{groups:{key:string;label:string;nodes:{id:string}[]}[]},key:string):CollectionScope|null{
 const group=graph.groups.find(g=>g.key===key);if(!group?.nodes.length)return null;const ids=group.nodes.map(n=>n.id),known=new Set(ids);
 return{kind:'category',key,ids,links:graph.links.filter(e=>known.has(e.source_id)&&known.has(e.target_id)).map(e=>({source:e.source_id,target:e.target_id,score:e.score,kind:e.kind||'semantic'}))};
}
