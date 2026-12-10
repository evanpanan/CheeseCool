import test from 'node:test';import assert from 'node:assert/strict';import{buildNetwork}from'../lib/knowledge-network';import{publicCollectionGraph,publicNeighborhood}from'../lib/public-constellation';import{collectionMaterial}from'../lib/collection-material';import{formatBookmarkExport,sharedItemTitle}from'../lib/bookmark-export';import type{PublicCollection}from'../lib/collection-shares';
const raw='——兄弟，来根华子？——陪一根，妥妥的。 #黄仁勋 #马斯克';
const rows=[{id:'one',title:raw,title_edited_at:null,original_url:'https://x.com/example/status/123',final_url:'https://x.com/example/status/123',canonical_url:'https://x.com/example/status/123',platform:'x' as const,tags:['社交媒体'],summary:raw,ai_summary:'对话内容简介',content:'完整原文保留',notes:'私有笔记不分享',source_hash:'version1',status:'indexed',record_type:'web',attributes:{node_title:{text:'黄仁勋与马斯克对话',source_hash:'version1',original_title:raw}}},
{id:'two',title:'万字解读《马斯克原理》：从第一性原理到火星',title_edited_at:null,original_url:'https://example.org/work',final_url:null,canonical_url:'https://example.org/work',platform:'web' as const,tags:[],summary:'来源简介',ai_summary:'AI 摘要',content:'完整作品内容',notes:'',source_hash:'version2',status:'indexed',record_type:'web',attributes:{node_title:{text:'马斯克的第一性原理',source_hash:'version2',original_title:'万字解读《马斯克原理》：从第一性原理到火星'}}}];
function database(items=rows){return{from(table:string){const chain:any={};for(const name of ['select','eq','is','in','order','range','returns'])chain[name]=()=>chain;chain.then=(resolve:any)=>Promise.resolve({data:table==='bookmarks'?items:[],error:null}).then(resolve);return chain;}}as any;}
test('sharing freezes the same node/detail titles as the private graph while preserving originals and note protection',async()=>{
 const before=buildNetwork(rows,[]);const material=await collectionMaterial(database(),'owner',{kind:'all'},false);const snapshot:PublicCollection={...material,title:'搜索结果',createdAt:'2026-12-10'};const after=publicCollectionGraph(snapshot);
 for(const [index,item]of material.items.entries()){
  const privateNode=before.nodes.find(n=>n.id===rows[index].id)!,publicNode=after.nodes.find(n=>n.id===item.id)!;
  assert.equal(item.displayTitle,privateNode.display_title);assert.equal(item.detailTitle,privateNode.detail_title);
  assert.equal(publicNode.display_title,privateNode.display_title);assert.equal(publicNode.detail_title,privateNode.detail_title);
  assert.equal(item.title,rows[index].title);assert.equal(item.original,rows[index].content);assert.equal(item.notes,undefined);
 }
 const text=formatBookmarkExport(material);assert.match(text,/## \[1\] 黄仁勋与马斯克对话/);assert(text.includes('原标题：'+raw));assert(!text.includes('私有笔记'));
 const nested=publicNeighborhood(snapshot,'item-1')!;assert.equal(nested.title,'黄仁勋与马斯克对话 · 关联星群');assert.equal(publicCollectionGraph(nested).nodes[0].detail_title,'黄仁勋与马斯克对话');
 // A later title derivation cannot alter a published JSON snapshot.
 const frozen=JSON.stringify(snapshot);rows[0].attributes.node_title.text='之后的新标题';assert.equal(publicCollectionGraph(JSON.parse(frozen)).nodes.find(n=>n.id==='item-1')!.detail_title,'黄仁勋与马斯克对话');rows[0].attributes.node_title.text='黄仁勋与马斯克对话';
});
test('manual titles win, stale aliases are not frozen and legacy shares keep full detail titles instead of reinterpreting them',async()=>{
 const manual={...rows[0],title:'我自己写的标题 🧀',title_edited_at:'2026-12-10T00:00:00Z'};
 const stale={...rows[1],source_hash:'new-version'};
 const material=await collectionMaterial(database([manual,stale]as any),'owner',{kind:'all'},false);
 assert.equal(material.items[0].detailTitle,manual.title);assert.equal(material.items[0].titleEdited,true);assert.notEqual(material.items[1].displayTitle,'马斯克的第一性原理');
 const legacy:PublicCollection={title:'旧分享',createdAt:'2026-12-01',items:[{id:'old',title:raw,tags:[],scope:'已保存资料',summary:'来源',summaryKind:'source'}],warnings:[]};const original=JSON.stringify(legacy),graph=publicCollectionGraph(legacy);
 assert.equal(graph.nodes[0].detail_title,raw);assert.notEqual(graph.nodes[0].display_title,'——兄弟');assert.equal(JSON.stringify(legacy),original);
 assert.equal(sharedItemTitle({...legacy.items[0],titleEdited:true,detailTitle:'错误的新别名'}),raw);
});
