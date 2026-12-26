/** Same nodes, category and authoritative search IDs as the graph; no second search implementation. */
export const orbitLibrary=String.raw`
let resultKind='search',resultTitle='',resultTotal=0;
window.addEventListener('message',event=>{if(event.source!==parent||event.data?.type!=='cheesecool:state')return;resultKind=event.data.resultKind==='import'?'import':'search';resultTitle=typeof event.data.resultTitle==='string'?event.data.resultTitle.slice(0,240):'';resultTotal=Number.isInteger(event.data.resultTotal)&&event.data.resultTotal>=0?event.data.resultTotal:0;},true);
const ordinarySearchExplanation=searchExplanation;searchExplanation=function(id){if(resultKind!=='import')return ordinarySearchExplanation(id);const item=payloadById.get(id);return{kind:'keyword',label:'已在我的芝士库',excerpt:(item?.ai_summary||item?.summary||'打开资料继续阅读').slice(0,260),start:0,end:0};};
let libraryMode='graph',libraryPage=0,librarySignature='',libraryRenderKey='',libraryScopeKey='',libraryScopeItems=[];
const libraryStyles=document.createElement('style');libraryStyles.textContent=
'.panel[data-result-kind=import] .search-match-excerpt{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.scope-exit{min-height:40px;padding:8px 12px;border:1px solid var(--ui-line);border-radius:12px;color:var(--ui-text);background:var(--ui-soft);font:inherit;font-size:12px;cursor:pointer}.workspace-modes[hidden]{display:none}.detail-toolbar:has(.detail-ask) [data-share-neighborhood]{margin-left:0}.detail-ask{margin-left:auto;min-height:44px;padding:8px 12px;border:1px solid var(--ui-line);border-radius:12px;background:var(--ui-soft);color:var(--ui-text);font:inherit;font-size:12px;cursor:pointer}.workspace-modes{position:absolute;top:36px;left:50%;transform:translateX(-50%);z-index:7;box-shadow:var(--ui-action-shadow)}#material-list{position:absolute;z-index:4;top:96px;left:280px;right:26px;bottom:26px;overflow:auto;padding:24px;border:1px solid var(--ui-line);border-radius:22px;background:var(--ui-elevated);color:var(--ui-text);overscroll-behavior:contain}#material-list[hidden]{display:none}main:has(.panel.show) #material-list{right:420px}.library-heading{height:auto;padding:0;background:transparent;border:0;color:var(--ui-text);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:20px}.library-heading h2{font-size:18px;margin:0}.library-heading small{font-size:12px;color:var(--ui-muted)}.library-actions{display:flex;gap:8px}.library-record{border-top:1px solid var(--ui-line)}.library-record>button{display:block;width:100%;text-align:left;min-height:100px;padding:20px 8px;border:0;border-radius:12px;background:none;color:var(--ui-text);cursor:pointer;font:inherit}.library-record>button:hover,.library-record>button[aria-pressed=true]{background:var(--ui-soft)}.library-record strong{display:block;line-height:1.65;font-size:16px;overflow-wrap:anywhere}.library-record p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:14px;line-height:1.85;color:var(--ui-body);margin:10px 0;overflow-wrap:anywhere}.library-record small{display:block;font-size:12px;color:var(--ui-muted);line-height:1.8}.library-paging{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-top:20px;font-size:12px;color:var(--ui-muted)}main[data-presentation=list]>canvas{opacity:0;pointer-events:none}.workspace-modes :focus-visible,#material-list :focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:2px}@media(max-width:1000px){.workspace-modes{top:66px;left:96px;transform:none}#material-list{top:126px;left:24px}main:has(.panel.show) #material-list{right:400px}}@media(max-width:650px){.panel[data-search=true]{padding:16px 18px;gap:10px}.panel[data-search=true] .detail-toolbar{min-height:36px}.panel[data-search=true][data-detent=peek] .search-match-excerpt,.panel[data-search=true][data-detent=peek] .search-result-row em{display:none}.panel[data-search=true][data-detent=peek] .search-result-row strong{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}.panel[data-search=true] .detail-header h2{font-size:18px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0}.panel[data-search=true] .detail-header>.search-result-description{display:none}.panel[data-search=true] .search-result-actions{padding-top:10px}.panel[data-search=true] .search-result-row{padding:12px 0}.panel[data-search=true] .search-match-excerpt{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.workspace-modes{top:10px;left:50%;transform:translateX(-50%)}#material-list,main:has(.panel.show) #material-list{top:70px;left:12px;right:12px;bottom:12px;padding:18px}.library-record>button{padding:18px 4px}.library-record p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:14px}}';document.head.append(libraryStyles);
const libraryControls=document.createElement('nav');libraryControls.className='workspace-modes app-segmented';libraryControls.hidden=Boolean(payload.readOnly);libraryControls.setAttribute('aria-label','资料查看方式');libraryControls.innerHTML='<button type="button" data-presentation="graph" aria-pressed="true"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="3"/><circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="m10.5 7.5-4 8m7-8 4 8M8 18h8"/></svg>星群</button><button type="button" data-presentation="list" aria-pressed="false"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/></svg>列表</button>';document.querySelector('main').append(libraryControls);
if(!payload.readOnly){
 const call=document.createElement('button');
 call.type='button';
 call.className='voice-entry';
 call.title='语音通话';
 call.setAttribute('aria-label',call.title);
 call.setAttribute('aria-haspopup','dialog');
 call.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M3 10v4"/><path d="M7.5 6v12"/><path d="M12 3v18"/><path d="M16.5 7v10"/><path d="M21 10v4"/></svg>';
 call.onclick=()=>{
  const box=call.getBoundingClientRect();
  parent.postMessage({type:'cheesecool:voice-call',x:box.left+box.width/2,y:box.top+box.height/2},'*');
 };
 document.querySelector('main').append(call);
 // The outer page owns the WebKit click. Keep the anchor for layout and list spacing.
 let reportVoice;
 window.addEventListener('message',event=>{
  if(event.source!==parent||event.data?.type!=='cheesecool:state'||!event.data.directVoice)return;
  if(reportVoice){reportVoice();return;}
  call.disabled=true;
  call.setAttribute('aria-hidden','true');
  call.style.opacity='0';
  call.style.pointerEvents='none';
  let last='';
  reportVoice=()=>{
   const box=call.getBoundingClientRect();
   const visible=box.width>0&&getComputedStyle(call).visibility==='visible';
   const right=Math.round(innerWidth-box.right),bottom=Math.round(innerHeight-box.bottom);
   const signature=[right,bottom,visible].join();
   if(signature===last)return;
   last=signature;
   parent.postMessage({type:'cheesecool:voice-anchor',visible,right,bottom},'*');
  };
  const observer=new MutationObserver(reportVoice);
  for(const target of document.querySelectorAll('main,.panel,#view-toggle,html')){
   observer.observe(target,{attributes:true,attributeFilter:['class','data-presentation','aria-expanded','data-voice-focus']});
  }
  window.addEventListener('resize',reportVoice);
  reportVoice();
 });
}
const libraryList=document.createElement('section');libraryList.id='material-list';libraryList.hidden=true;libraryList.setAttribute('aria-label','当前范围资料列表');document.querySelector('main').append(libraryList);
// The expanded navigation overlaps the list on phones and tablets.
const categoryLayer=document.createElement('style');categoryLayer.textContent='main[data-presentation=list] #filters:not(.collapsed){z-index:8}@media(max-width:650px){main[data-presentation=list]:has(.panel.show[data-detent=reading]) #filters{visibility:hidden;pointer-events:none}}';document.head.append(categoryLayer);
function libraryNodes(){
 const key=JSON.stringify([graphRevision,query,filter,searchIds===null?null:[...searchIds],relationPreviewNear?[...relationPreviewNear].map(n=>n.id):null]);if(key===libraryScopeKey)return libraryScopeItems;
 const items=nodes.filter(n=>visible(n)&&inTopic(n)&&(searchIds===null||searchIds.has(n.id)));
 if(searchIds!==null){const rank=new Map([...searchIds].map((id,i)=>[id,i]));items.sort((a,b)=>rank.get(a.id)-rank.get(b.id));}
 else{const created=new Map(items.map(n=>[n.id,Date.parse(payloadById.get(n.id)?.created_at||'')||0]));items.sort((a,b)=>created.get(b.id)-created.get(a.id)||a.id.localeCompare(b.id));}
 libraryScopeKey=key;libraryScopeItems=items;return items;
}
function setLibraryMode(value){if(value==='list'&&libraryMode==='graph')rememberSearchPosition();libraryMode=value==='list'?'list':'graph';document.querySelector('main').dataset.presentation=libraryMode;libraryList.hidden=libraryMode!=='list';libraryControls.querySelectorAll('button[data-presentation]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.presentation===libraryMode)));renderPanel();notifySelection();}
function renderLibrary(){
 if(libraryMode!=='list')return;
 const items=libraryNodes(),key=JSON.stringify([query,filter,items.map(n=>n.id),]);if(key!==librarySignature){libraryPage=0;librarySignature=key;}
 const pages=Math.max(1,Math.ceil(items.length/30));libraryPage=Math.min(libraryPage,pages-1);
 const renderKey=JSON.stringify([graphRevision,librarySignature,libraryPage,resultKind,resultTitle,resultTotal,payload.readOnly,items.slice(libraryPage*30,libraryPage*30+30).map(n=>query?searchExplanation(n.id).label:'')]);
 if(renderKey===libraryRenderKey){libraryList.querySelectorAll('[data-library-node]').forEach(button=>button.setAttribute('aria-pressed',String(selected?.id===button.dataset.libraryNode)));return;}
 libraryRenderKey=renderKey;
 const heading=query?(resultKind==='import'?resultTitle:'“'+query+'”'):filter>=0?groups[filter].name:'当前已加载资料';
 libraryList.innerHTML='<header class="library-heading"><div><h2>'+escapeHtml(heading)+'</h2><small>'+(query&&resultKind==='search'?'搜索结果 · ':'')+items.length+' 条资料'+(!query?(filter<0?' · 搜索可查找整个芝士库':' · 当前星群范围'):'')+'</small></div>'+(query&&resultKind==='search'?'<button type="button" class="app-action library-search-exit" data-emphasis="quiet" data-library-exit>退出搜索</button>':'')+'<div class="library-actions">'+(resultKind==='import'?'<button type="button" class="app-action" data-emphasis="quiet" data-library-exit>全部芝士</button>':'')+(!payload.readOnly&&items.length?'<button type="button" class="app-action" data-library-ask>问 AI</button>':'')+(items.length?'<button type="button" class="app-action" data-emphasis="primary" data-library-share>分享</button>':'')+'</div></header><div role="list">'+items.slice(libraryPage*30,libraryPage*30+30).map(n=>{const item=payloadById.get(n.id);return '<article class="library-record" role="listitem"><button type="button" data-library-node="'+escapeHtml(n.id)+'" aria-pressed="'+String(selected===n)+'"><strong>'+escapeHtml(item?.detail_title||n.shortLabel||n.label)+'</strong><p>'+escapeHtml(Array.from(item?.ai_summary||item?.summary||'尚未获得可阅读的摘要').slice(0,160).join(''))+'</p><small>'+escapeHtml((item?.tags||[]).slice(0,3).join(' · '))+'</small>'+(query&&resultKind!=='import'?'<small>'+escapeHtml(searchExplanation(n.id).label)+'</small>':'')+'</button></article>';}).join('')+'</div>'+(!items.length?'<p>当前范围没有资料，可以切换分类或调整搜索词。</p>':'')+'<footer class="library-paging"><button type="button" class="app-action" data-library-page="-1" '+(libraryPage===0?'disabled':'')+'>上一页</button><span role="status" aria-live="polite">'+(items.length?libraryPage*30+1:0)+'–'+Math.min(items.length,libraryPage*30+30)+' / '+items.length+' 条</span><button type="button" class="app-action" data-library-page="1" '+(libraryPage===pages-1?'disabled':'')+'>下一页</button></footer>';
}
libraryControls.onclick=e=>{const button=e.target.closest('button[data-presentation]');if(button)setLibraryMode(button.dataset.presentation);};
libraryList.onclick=e=>{if(e.target.closest('[data-library-exit]')){parent.postMessage({type:'cheesecool:clear-search'},'*');return;}const row=e.target.closest('[data-library-node]');if(row){show(byId.get(row.dataset.libraryNode));return;}const page=e.target.closest('[data-library-page]');if(page){libraryPage+=Number(page.dataset.libraryPage);renderLibrary();libraryList.scrollTop=0;return;}const ids=libraryNodes().map(n=>n.id);if(e.target.closest('[data-library-ask]'))parent.postMessage({type:'cheesecool:ask-scope',ids,title:query?(resultKind==='import'?resultTitle:'“'+query+'”的搜索结果'):filter>=0?groups[filter].name:'当前已加载资料'},'*');if(e.target.closest('[data-library-share]'))parent.postMessage({type:'cheesecool:share-library',categoryKey:!query&&filter>=0?payload.groups[filter]?.key:null,ids,title:query?(resultKind==='import'?resultTitle:'“'+query+'”的搜索结果'):filter>=0?groups[filter].name:'当前已加载资料'},'*');};
function decorateImportedScope(){
 if(resultKind!=='import')return;
 const count=searchResultNodes().length,total=Math.max(count,resultTotal),description=total>count?'当前展示 '+count+' / '+total+' 条已加入的资料，其余内容可在芝士库搜索。':'这些资料已在你的芝士库中，原有标题、原文和笔记均保留。';
 if(panel.dataset.search==='true'){
  const kicker=panel.querySelector('.search-result-kicker'),heading=panel.querySelector('.detail-header h2'),intro=panel.querySelector('.detail-header p');if(kicker)kicker.textContent='已加入的星群 · '+total+' 条';if(heading)heading.textContent=resultTitle;if(intro)intro.textContent=count?description:'这批资料已被删除或暂不可用；可以退出此范围查看其他芝士。';
  panel.querySelector('.search-result-list')?.setAttribute('aria-label','已加入的资料');let exit=panel.querySelector('[data-search-clear]');if(!exit){exit=document.createElement('button');exit.type='button';exit.dataset.searchClear='';panel.querySelector('.detail-toolbar').append(exit);}exit.className='scope-exit';exit.textContent='全部芝士';exit.setAttribute('aria-label','查看全部芝士');const share=panel.querySelector('[data-search-share]');if(share)share.textContent='分享这个星群';
  for(const row of panel.querySelectorAll('[data-search-node]')){const item=payloadById.get(row.dataset.searchNode);const label=row.querySelector('.search-match-label'),excerpt=row.querySelector('.search-match-excerpt');if(label)label.textContent='已在我的芝士库';if(excerpt)excerpt.textContent=(item?.ai_summary||item?.summary||'打开资料继续阅读').slice(0,260);}
  let note=panel.querySelector('.search-result-list>.search-result-description');if(total>count){if(!note){note=document.createElement('p');note.className='search-result-description';}note.textContent=description;panel.querySelector('.search-result-list').prepend(note);}else note?.remove();
 }else{panel.querySelector('.search-detail-reason')?.remove();const back=panel.querySelector('[data-search-back]');if(back){back.textContent='‹ 已加入的星群';back.setAttribute('aria-label','返回已加入的星群');}}
 if(libraryMode==='list'){const meta=libraryList.querySelector('.library-heading small');if(meta)meta.textContent=count+' 条已加入的资料'+(total>count?' · 共 '+total+' 条，可搜索其余内容':'');}
}
function addClusterResearch(){
 const list=panel.querySelector('.detail-related-list');
 if(!list||payload.readOnly||!selected||detailTab!=='relations'||panel.querySelector('[data-research-cluster]'))return;
 const ids=[...new Set([selected.id,...neighbors(selected).map(node=>node.id)])];
 if(ids.length<2||ids.length>2000)return;
 const title=(payloadById.get(selected.id)?.detail_title||selected.shortLabel||selected.label)+' · 关联星群';
 const button=document.createElement('button');
 button.type='button';
 button.className='app-action';
 button.dataset.researchCluster='';
 button.textContent='星群洞察 · '+ids.length+' 条';
 button.setAttribute('aria-label','用 AI 研究当前芝士和直接关联，共 '+ids.length+' 条');
 button.onclick=()=>parent.postMessage({type:'cheesecool:ask-scope',ids,title},'*');
 list.before(button);
}
function addTranslation(){
 if(payload.readOnly||!selected||detailTab!=='overview')return;
 const item=payloadById.get(selected.id);
 if(!item)return;
 function action(field,label){
  const button=document.createElement('button');
  button.type='button';button.className='detail-translate';button.textContent=label;
  button.onclick=()=>parent.postMessage({type:'cheesecool:translate',id:item.id,field},'*');
  return button;
 }
 const title=panel.querySelector('.detail-source-title');
 if(title&&item.title?.trim())title.append(action('title','翻译标题'));
 if((item.ai_summary||item.summary)?.trim())panel.querySelector('.detail-page-text')?.after(action('summary','翻译摘要'));
 if(!title&&item.title?.trim())panel.querySelector('.detail-page-text')?.after(action('title','翻译标题'));
}
const renderLibraryPanel=renderPanel;renderPanel=function(){renderLibraryPanel();addTranslation();addClusterResearch();panel.dataset.resultKind=resultKind;renderLibrary();decorateImportedScope();if(libraryMode==='list'&&!selected&&panel.dataset.search==='true'){panel.hidden=true;panel.classList.remove('show');}if(!payload.readOnly&&selected&&!panel.querySelector('[data-ask-ai]')){const toolbar=panel.querySelector('.detail-toolbar');if(toolbar){const ask=document.createElement('button');ask.type='button';ask.className='detail-ask app-action';ask.dataset.askAi='';ask.textContent='问 AI';ask.setAttribute('aria-label','仅基于当前资料问 AI');toolbar.insertBefore(ask,toolbar.querySelector('[data-share-neighborhood],[data-close]'));}}if(!payload.readOnly&&panel.dataset.search==='true'&&searchResultNodes().length&&!panel.querySelector('[data-search-ask]')){const actions=panel.querySelector('.search-result-actions');if(actions){const button=document.createElement('button');button.type='button';button.dataset.searchAsk='';button.className='app-action';button.textContent='问 AI';button.onclick=()=>parent.postMessage({type:'cheesecool:ask-scope',ids:searchResultNodes().map(n=>n.id),title:'“'+query+'”的搜索结果'},'*');actions.append(button);}}};
window.addEventListener('message',event=>{if(event.source===parent&&['cheesecool:state','cheesecool:graph','cheesecool:command'].includes(event.data?.type))renderLibrary();});
`;
