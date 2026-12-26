/** Search and detail share one panel. Keep only the current search's reading position in memory. */
export const orbitSearchPanel=String.raw`
// A drawing overlay only. Existing connections have zero cost, so Prim's
// algorithm adds just enough short dashed segments to join the components.
// Cache the topology while projecting live coordinates on each frame.
let searchOverlay=null;
function searchBridges(){
 if(!query||!searchIds||searchIds.size<2||resultKind!=='search'||payload.readOnly){
  searchOverlay=null;
  return [];
 }
 if(searchOverlay?.ids===searchIds&&searchOverlay.revision===graphRevision)return searchOverlay.edges;
 const matches=searchResultNodes(),edges=[];
 const remaining=new Set(matches);
 const best=new Map();
 let current=matches[0];
 while(current){
  remaining.delete(current);
  let next=null,distance=Infinity;
  const adjacent=adjacency.get(current);
  for(const other of remaining){
   const cost=adjacent?.has(other)?-1:(current.tx-other.tx)**2+(current.ty-other.ty)**2;
   if(!best.has(other)||cost<best.get(other).cost)best.set(other,{from:current,cost});
   if(best.get(other).cost<distance){distance=best.get(other).cost;next=other;}
  }
  if(next&&distance>=0)edges.push([best.get(next).from,next]);
  current=next;
 }
 searchOverlay={ids:searchIds,revision:graphRevision,edges};
 return edges;
}
function drawSearchBridges(light){
 const edges=searchBridges();
 if(!edges.length)return;
 ctx.save();
 ctx.lineCap='round';
 ctx.setLineDash([5,5]);
 ctx.lineWidth=1.6;
 ctx.strokeStyle=light?'#a46a08c9':'#ffda83cf';
 ctx.beginPath();
 for(const [a,b] of edges){
  const start=screen(a),end=screen(b);
  ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);
 }
 ctx.stroke();ctx.restore();
}
let searchRenderKey='',searchReturn=null;
function resetSearchPosition(){
 searchReturn=null;
 searchRenderKey='';
 libraryPage=0;
 libraryList.scrollTop=0;
}
function rememberSearchPosition(){
 const list=panel.querySelector('.search-result-list');
 if(!list||panel.hidden||panel.dataset.content!=='search:'+searchSignature)return;
 searchReturn={
  signature:searchSignature,scroll:list.scrollTop,detent:panel.dataset.detent,
  focus:list.contains(document.activeElement)?document.activeElement.dataset.searchNode:null
 };
}
function renderSearchPanel(){
 const matches=searchResultNodes(),mobile=w<=650;
 const legend=searchBridges().length?'<span class="search-bridge-key">虚线为临时连线</span>':'';
 const key=JSON.stringify([searchSignature,legend,mobile,matches.map(n=>{
  const item=payloadById.get(n.id);
  return [n.id,item?.detail_title||n.shortLabel||n.label,item?.ai_summary||item?.summary,item?.tags,searchReasons[n.id]];
 })]);
 const current=!!searchRenderKey&&panel.dataset.search==='true'&&panel.dataset.content==='search:'+searchSignature;
 const same=current&&searchRenderKey===key;
 const resume=libraryMode==='graph'&&searchReturn?.signature===searchSignature?searchReturn:null;
 const scroll=resume?.scroll??(current?panel.querySelector('.search-result-list')?.scrollTop:0);
 if(!mobile)panel.dataset.detent='reading';
 else if(resume)panel.dataset.detent=resume.detent;
 else if(!current)panel.dataset.detent='peek';
 panel.dataset.selectedNode='';
 panel.dataset.content='search:'+searchSignature;
 panel.dataset.search='true';
 panel.dataset.originalExpanded='false';
 panel.style.setProperty('--detail-height',(mobile?mobileSheetHeight():Math.max(150,Math.min(620,h-48)))+'px');
 panel.hidden=false;
 panel.classList.add('show');
 if(!same){
  searchRenderKey=key;
  const exit=mobile?'<button type="button" class="scope-exit" data-search-clear>退出搜索</button>':
   '<button type="button" class="detail-close" data-search-clear title="退出搜索" aria-label="退出搜索">×</button>';
  const description=matches.length===60?'最多展示 60 条，分享范围为这 60 条。':
   matches.length?'已在星群中高亮，可查看详情或分享这批结果。':'暂未找到相关芝士，换个关键词试试。';
  const rows=matches.map((n,index)=>{
   const item=payloadById.get(n.id);
   return '<button type="button" class="search-result-row" data-search-node="'+escapeHtml(n.id)+'">'+
    '<span class="search-result-number">'+String(index+1).padStart(2,'0')+'</span>'+
    '<span><strong>'+escapeHtml(item?.detail_title||n.shortLabel||n.label)+'</strong>'+
    '<span class="search-result-reason" data-match-kind="'+escapeHtml(searchExplanation(n.id).kind)+'">'+searchExplanationHtml(n.id)+'</span>'+
    '<em>'+escapeHtml((item?.tags||[]).slice(0,2).join(' · '))+'</em></span><span aria-hidden="true">›</span></button>';
  }).join('');
  panel.innerHTML='<div class="detail-toolbar"><span class="search-result-kicker">搜索结果 · '+matches.length+' 条</span>'+legend+exit+'</div>'+
   '<div class="detail-header"><h2>“'+escapeHtml(query)+'”</h2><p class="search-result-description">'+description+'</p></div>'+
   '<div class="detail-viewport search-result-list" tabindex="0" aria-label="搜索结果">'+rows+
   (matches.length>=60?'<p class="search-result-description">当前展示相关度最高的 '+matches.length+' 条，可细化关键词继续查找。</p>':'')+'</div>'+
   '<div class="detail-actions search-result-actions">'+(matches.length&&!payload.readOnly?
    '<button type="button" data-search-share>分享结果星群</button><button type="button" data-search-copy>复制 '+matches.length+' 条给 AI<small>含笔记与批注</small></button>':'')+'</div>';
 }
 if(!same||resume)panel.querySelector('.search-result-list').scrollTop=scroll||0;
 if(resume){
  searchReturn=null;
  if(resume.focus)Array.from(panel.querySelectorAll('[data-search-node]')).find(row=>row.dataset.searchNode===resume.focus)?.focus({preventScroll:true});
 }
}
`;
