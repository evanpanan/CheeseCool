/** The full-library list is server-paginated; scoped lists retain the graph's exact membership. */
export const orbitAllLibrary=String.raw`
let fullTagPicker=null;
let fullLibraryTag='',fullLibraryTags=null,fullLibraryTagsLoading=false,fullLibraryTagsError='';
let libraryPaging=false,fullLibraryPage=0,fullLibraryCursor='',fullLibraryDirection='next',fullLibraryData=null,fullLibraryLoading=false,fullLibraryError='',fullLibraryRequest=0,fullLibraryLoaded=false,fullLibraryRenderKey='',fullLibraryScroll=null,fullLibraryVisible=false;
function isAllLibrary(){return libraryPaging&&!payload.readOnly&&!query&&filter<0&&!relationPreviewNear;}
function requestFullLibrary(cursor='',direction='next',page=0){if(cursor!==fullLibraryCursor||direction!==fullLibraryDirection){fullLibraryData=null;fullLibraryLoaded=false;}fullLibraryCursor=cursor;fullLibraryDirection=direction;fullLibraryPage=page;fullLibraryLoading=true;fullLibraryError='';parent.postMessage({type:'cheesecool:library-page',cursor,direction,tag:fullLibraryTag,request:++fullLibraryRequest},'*');renderAllLibrary();}
function renderAllLibrary(){
 if(!fullLibraryLoaded&&!fullLibraryLoading&&!fullLibraryError){requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);return;}
 if(fullLibraryTags===null&&!fullLibraryTagsLoading&&!fullLibraryTagsError){fullLibraryTagsLoading=true;parent.postMessage({type:'cheesecool:library-tags'},'*');}
 const label=fullLibraryTags?.find(t=>t.key===fullLibraryTag)?.label||(fullLibraryTag==='untagged'?'未分类（无标签）':fullLibraryTag.slice(4));
 const data=fullLibraryData,items=data?.items||[],key=JSON.stringify([fullLibraryTag,fullLibraryTags,fullLibraryTagsLoading,fullLibraryTagsError,fullLibraryRequest,fullLibraryLoading,fullLibraryError,data]);
 if(key===fullLibraryRenderKey){libraryList.querySelectorAll('[data-full-node]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.fullNode===selected?.id)));return;}fullLibraryRenderKey=key;
 const tagHadFocus=libraryList.querySelector('.cc-select-trigger')===document.activeElement;fullTagPicker?.destroy();fullTagPicker=null;
 libraryList.innerHTML='<header class="library-heading"><div><h2>'+escapeHtml(fullLibraryTag?'标签 · '+label:'全部芝士')+'</h2><small>'+escapeHtml(fullLibraryTag?'匹配此标签的全部芝士 · 标签可跨多个星群分类':'按收藏时间排列 · 搜索可查找整个芝士库')+'</small></div><div class="library-actions"><button type="button" class="app-action" data-emphasis="quiet" data-full-refresh '+(fullLibraryLoading?'disabled':'')+'>刷新</button><button type="button" class="app-action" data-full-copy>复制给 AI<small>'+(fullLibraryTag?'标签内全部':'全库')+' · 含笔记与批注</small></button><button type="button" class="app-action" data-emphasis="primary" data-full-share>分享</button></div></header>'+
 '<div class="library-tag-filter"><label>按标签浏览 <span class="cc-select"><select hidden data-product-native data-full-tag aria-label="按标签浏览"><option value="">全部标签</option>'+((fullLibraryTag&&!fullLibraryTags?.some(t=>t.key===fullLibraryTag))?'<option selected value="'+escapeHtml(fullLibraryTag)+'">'+escapeHtml(label)+'</option>':'')+(fullLibraryTags||[]).map(t=>'<option value="'+escapeHtml(t.key)+'" '+(t.key===fullLibraryTag?'selected':'')+'>'+escapeHtml(t.label)+'</option>').join('')+'</select><button type="button" class="cc-select-trigger" aria-label="按标签浏览"><span data-select-label></span><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></span></label>'+(fullLibraryTagsLoading?'<small role="status">正在读取标签…</small>':fullLibraryTagsError?'<button type="button" class="app-action" data-full-tags-retry>'+escapeHtml(fullLibraryTagsError)+'</button>':'')+'</div>'+
 (fullLibraryLoading?'<p role="status">正在读取资料…</p>':fullLibraryError?'<p role="alert">'+escapeHtml(fullLibraryError)+' <button type="button" class="app-action" data-full-retry>重试</button> <button type="button" class="app-action" data-emphasis="quiet" data-full-refresh>返回第一页</button></p>':'')+
 '<div role="list" aria-busy="'+fullLibraryLoading+'">'+items.map(item=>'<article class="library-record" role="listitem"><button type="button" data-full-node="'+escapeHtml(item.id)+'" '+(fullLibraryLoading?'disabled':'')+' aria-pressed="'+String(selected?.id===item.id)+'"><strong>'+escapeHtml(item.detail_title)+'</strong><p>'+escapeHtml(Array.from(item.ai_summary||item.summary||'尚未获得可阅读的摘要').slice(0,160).join(''))+'</p><small>'+escapeHtml(item.tags.slice(0,3).join(' · '))+'</small></button></article>').join('')+'</div>'+
 (!fullLibraryLoading&&!fullLibraryError&&!items.length?'<p>这里暂时没有资料。可以刷新查看最新收藏，从第一页继续浏览。</p>':'')+
 '<footer class="library-paging"><button type="button" class="app-action" data-full-previous '+(!data?.previous||fullLibraryLoading||fullLibraryError?'disabled':'')+'>上一页</button><span role="status" aria-live="polite">第 '+(fullLibraryPage+1)+' 页'+(fullLibraryLoaded?' · 本页 '+items.length+' 条':'')+'</span><button type="button" class="app-action" data-full-next '+(!data?.next||fullLibraryLoading||fullLibraryError?'disabled':'')+'>下一页</button></footer>';
 fullTagPicker=mountProductSelect(libraryList.querySelector('[data-full-tag]'),libraryList.querySelector('.cc-select-trigger'));if(tagHadFocus)libraryList.querySelector('.cc-select-trigger')?.focus({preventScroll:true});
 if(fullLibraryScroll!==null&&!fullLibraryLoading){libraryList.scrollTop=fullLibraryScroll;fullLibraryScroll=null;}
}
const renderScopedLibrary=renderLibrary;renderLibrary=function(){if(libraryMode==='list'&&isAllLibrary()){fullLibraryVisible=true;renderAllLibrary();}else{fullTagPicker?.destroy();fullTagPicker=null;if(fullLibraryVisible)libraryRenderKey='';fullLibraryVisible=false;fullLibraryRenderKey='';renderScopedLibrary();}};
const scopedLibraryClick=libraryList.onclick;libraryList.onclick=e=>{
 if(!isAllLibrary()){scopedLibraryClick(e);return;}
 if(e.target.closest('[data-full-tags-retry]')){fullLibraryTagsError='';fullLibraryTags=null;renderAllLibrary();return;}
 if(e.target.closest('[data-full-refresh]')){fullLibraryData=null;fullLibraryLoaded=false;fullLibraryScroll=0;requestFullLibrary();return;}
 if(e.target.closest('[data-full-retry]')){requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);return;}
 if(e.target.closest('[data-full-share],[data-full-copy]')){parent.postMessage({type:'cheesecool:library-all-action',action:e.target.closest('[data-full-copy]')?'copy':'share',tag:fullLibraryTag},'*');return;}
 if(fullLibraryLoading)return;
 const row=e.target.closest('[data-full-node]');if(row){parent.postMessage({type:'cheesecool:library-open',id:row.dataset.fullNode},'*');return;}
 if(e.target.closest('[data-full-next]')&&fullLibraryData?.next){fullLibraryScroll=0;requestFullLibrary(fullLibraryData.next,'next',fullLibraryPage+1);}
 if(e.target.closest('[data-full-previous]')&&fullLibraryData?.previous){fullLibraryScroll=0;requestFullLibrary(fullLibraryData.previous,'previous',Math.max(0,fullLibraryPage-1));}
};
libraryList.addEventListener('change',e=>{if(!e.target.matches('[data-full-tag]'))return;fullLibraryTag=e.target.value;fullLibraryData=null;fullLibraryLoaded=false;fullLibraryScroll=0;closeDetails();requestFullLibrary();libraryList.querySelector('.cc-select-trigger')?.focus({preventScroll:true});});
const tagStyles=document.createElement('style');tagStyles.textContent='.library-tag-filter{margin:0 0 20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}.library-tag-filter label{display:flex;align-items:center;gap:10px;width:100%;max-width:100%;font-size:13px;color:var(--ui-muted);min-width:0}.library-tag-filter .cc-select{min-width:0;flex:1;width:0;max-width:280px;font:inherit}.library-tag-filter small{font-size:12px;color:var(--ui-muted)}';document.head.append(tagStyles);
window.addEventListener('message',event=>{
 if(event.source!==parent)return;const data=event.data;
 if(data?.type==='cheesecool:graph'&&fullLibraryLoaded){fullLibraryLoaded=false;if(libraryMode==='list'&&isAllLibrary())requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);}
 if(data?.type==='cheesecool:library-tags-result'){fullLibraryTagsLoading=false;fullLibraryTagsError=data.error||'';if(Array.isArray(data.tags))fullLibraryTags=data.tags;if(libraryMode==='list'&&isAllLibrary())renderAllLibrary();}
 if(data?.type==='cheesecool:state')libraryPaging=data.libraryPaging===true;
 if(data?.type==='cheesecool:library-page-result'&&data.request===fullLibraryRequest){fullLibraryLoading=false;fullLibraryError=typeof data.error==='string'?data.error:'';if(data.page){fullLibraryData=data.page;fullLibraryLoaded=true;}if(libraryMode==='list'&&isAllLibrary())renderAllLibrary();if(typeof publishNavigation==='function')publishNavigation();}
},true);
// Sidebar clicks change the canvas filter directly, without a host state message.
// Keep the list in the same scope immediately, including the return to all records.
function resetFullLibraryRange(){
 fullLibraryTag='';fullLibraryCursor='';fullLibraryDirection='next';fullLibraryPage=0;
 fullLibraryData=null;fullLibraryLoaded=false;fullLibraryLoading=false;fullLibraryError='';fullLibraryScroll=0;
 ++fullLibraryRequest;
}
topicNavigation.addEventListener('click',event=>{
 const button=event.target.closest('button[data-g]');
 if(libraryMode==='list'&&libraryPaging&&filter<0&&button?.dataset.g==='-1')resetFullLibraryRange();
},true);
const setLibraryFilter=setFilter;
setFilter=function(value){
 const previous=filter;setLibraryFilter(value);
 if(libraryMode!=='list')return;
 if(previous!==filter){libraryPage=0;libraryList.scrollTop=0;if(libraryPaging&&filter<0)resetFullLibraryRange();}
 renderLibrary();
};
`;
