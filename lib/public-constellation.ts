import {sharedItemTitle} from './bookmark-export';
import {customDisplayTitle} from './display-title';
import {buildNetwork} from './knowledge-network';
import {neighborhoodScope} from './share-neighborhood';
import type {PublicCollection} from './collection-shares';
export function publicCollectionGraph(collection:PublicCollection){
 const bookmarks=collection.items.map(item=>({id:item.id,title:item.title,title_edited_at:item.titleEdited?'shared':null,original_url:item.url||'',final_url:null,platform:'web' as const,summary:[item.originalTitle&&item.originalTitle!==item.title?'原标题：'+item.originalTitle:'',item.scope,item.sourceSummary?'来源简介\n'+item.sourceSummary:'',item.summaryKind==='ai'&&item.summary?'AI 整理摘要\n'+item.summary:'',item.original?'正文\n'+item.original:'尚无已保存正文。',item.notes?'附加笔记\n'+item.notes:''].filter(Boolean).join('\n\n'),ai_summary:null,tags:item.tags,status:'indexed',record_type:item.recordType||'web'}));
 const edges=(collection.relations||[]).map(e=>({source_id:e.source,target_id:e.target,score:e.score,kind:e.kind==='manual'?'manual' as const:e.kind==='tag'?'tag' as const:undefined}));const graph=buildNetwork(bookmarks,edges,false,!collection.rootId&&!collection.exactLinks);const items=new Map(collection.items.map(item=>[item.id,item]));for(const node of graph.nodes){const item=items.get(node.id)!;node.display_title=item.titleEdited?customDisplayTitle(item.title):typeof item.displayTitle==='string'&&item.displayTitle.trim()?item.displayTitle:customDisplayTitle(item.title);node.detail_title=sharedItemTitle(item);}return{...graph,readOnly:true};
}
export function publicNeighborhood(collection:PublicCollection,id:string):PublicCollection|null{
 const graph=publicCollectionGraph(collection),scope=neighborhoodScope(graph,id);if(scope?.kind!=='neighborhood')return null;const selected=new Map(collection.items.map(i=>[i.id,i]));
 return{...collection,title:sharedItemTitle(selected.get(id)!)+' · 关联星群',rootId:id,items:scope.ids.map(id=>{const item=selected.get(id)!;return{...item,...(item.references?{references:item.references.filter(r=>scope.ids.includes(r.target))}:{})};}),relations:scope.links,warnings:[]};
}
