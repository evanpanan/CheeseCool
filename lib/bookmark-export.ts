/** Complete current reference data. No task editor or instructions to the receiving AI. */
export type ExportItem={id:string;title:string;displayTitle?:string;detailTitle?:string;originalTitle?:string;url?:string;tags:string[];summary:string;summaryKind:'ai'|'source';sourceSummary?:string;original?:string;notes?:string;scope:string;recordType?:string;canonical?:string;platform?:string;hash?:string;captureLevel?:string;titleEdited?:boolean};
export type ExportBundle={items:ExportItem[];warnings:string[];relations?:{source:string;target:string;score:number;kind:string}[];rootId?:string;exactLinks?:boolean};
export type CollectionScope={kind:'all'}|{kind:'tag';key:string}|{kind:'items';ids:string[]}|{kind:'category';key:string;ids:string[];links:{source:string;target:string;score:number;kind:string}[]}|{kind:'neighborhood';id:string;ids:string[];links:{source:string;target:string;score:number;kind:string}[]};
/** Frozen presentation is optional for legacy snapshots; user wording always wins. */
export function sharedItemTitle(item:ExportItem){return item.titleEdited?item.title:typeof item.detailTitle==='string'&&item.detailTitle.trim()?item.detailTitle:item.title;}
const line=(value:string)=>value.replace(/[\r\n\u0000-\u001f\u007f\u2028\u2029]+/g,' ').trim();
const quoted=(value:string)=>value.replace(/\r\n?|\u2028|\u2029/g,'\n').split('\n').map(text=>'> '+text).join('\n');
export function exportSourceUrl(value:unknown){try{if(typeof value!=='string')return;const url=new URL(value);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.href.length>4096)return;return url.href;}catch{return;}}
export function formatBookmarkExport(bundle:ExportBundle){
 const sections=['# 芝士资料'];if(bundle.warnings.length)sections.push('## 资料范围\n'+bundle.warnings.map(w=>'- '+line(w)).join('\n'));
 for(const[i,item]of bundle.items.entries()){
  const title=sharedItemTitle(item),originalTitle=item.originalTitle||item.title;const parts=['## ['+(i+1)+'] '+line(title)];if(item.url)parts.push('原文链接：'+item.url);if(originalTitle!==title)parts.push('原标题：'+line(originalTitle));if(item.tags.length)parts.push('组别：'+item.tags.map(line).join('、'));parts.push('资料范围：'+line(item.scope));
  if(item.sourceSummary&&item.sourceSummary!==item.summary)parts.push('### 来源简介\n'+quoted(item.sourceSummary));if(item.summary)parts.push('### '+(item.summaryKind==='ai'?'AI 整理摘要':'来源简介或摘录')+'\n'+quoted(item.summary));if(item.original)parts.push('### 正文\n'+quoted(item.original));if(item.notes)parts.push('### 附加笔记\n'+quoted(item.notes));sections.push(parts.join('\n\n'));
 }if(bundle.relations?.length){const indexes=new Map(bundle.items.map((item,i)=>[item.id,i+1]));sections.push('## 关联线索\n'+bundle.relations.map(edge=>'['+indexes.get(edge.source)+'] ↔ ['+indexes.get(edge.target)+']：'+(edge.kind==='tag'?'共同标签':'语义相近')+'；相似度 '+edge.score.toFixed(2)).join('\n'));}return sections.join('\n\n')+'\n';
}
export function normalizedTag(value:string){return 'tag:'+value.trim().normalize('NFKC').toLowerCase();}
