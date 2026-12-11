/** The full-library list is server-paginated; scoped lists retain the graph's exact membership. */
export const orbitAllLibrary=String.raw`
let libraryPaging=false,fullLibraryPage=0,fullLibraryCursor='',fullLibraryDirection='next',fullLibraryData=null,fullLibraryLoading=false,fullLibraryError='',fullLibraryRequest=0,fullLibraryLoaded=false,fullLibraryRenderKey='',fullLibraryScroll=null,fullLibraryVisible=false;
function isAllLibrary(){return libraryPaging&&!payload.readOnly&&!query&&filter<0&&!relationPreviewNear;}
function requestFullLibrary(cursor='',direction='next',page=0){if(cursor!==fullLibraryCursor||direction!==fullLibraryDirection){fullLibraryData=null;fullLibraryLoaded=false;}fullLibraryCursor=cursor;fullLibraryDirection=direction;fullLibraryPage=page;fullLibraryLoading=true;fullLibraryError='';parent.postMessage({type:'cheesecool:library-page',cursor,direction,request:++fullLibraryRequest},'*');renderAllLibrary();}
function renderAllLibrary(){
 if(!fullLibraryLoaded&&!fullLibraryLoading&&!fullLibraryError){requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);return;}
 const data=fullLibraryData,items=data?.items||[],key=JSON.stringify([fullLibraryRequest,fullLibraryLoading,fullLibraryError,data]);
 if(key===fullLibraryRenderKey){libraryList.querySelectorAll('[data-full-node]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.fullNode===selected?.id)));return;}fullLibraryRenderKey=key;
 libraryList.innerHTML='<header class="library-heading"><div><h2>全部芝士</h2><small>按收藏时间排列 · 搜索可查找整个芝士库</small></div><div class="library-actions"><button type="button" data-full-refresh '+(fullLibraryLoading?'disabled':'')+'>刷新</button><button type="button" data-full-copy>复制给 AI</button><button type="button" data-full-share>分享</button></div></header>'+
 (fullLibraryLoading?'<p role="status">正在读取资料…</p>':fullLibraryError?'<p role="alert">'+escapeHtml(fullLibraryError)+' <button type="button" data-full-retry>重试</button> <button type="button" data-full-refresh>返回第一页</button></p>':'')+
 '<div role="list" aria-busy="'+fullLibraryLoading+'">'+items.map(item=>'<article class="library-record" role="listitem"><button type="button" data-full-node="'+escapeHtml(item.id)+'" '+(fullLibraryLoading?'disabled':'')+' aria-pressed="'+String(selected?.id===item.id)+'"><strong>'+escapeHtml(item.detail_title)+'</strong><p>'+escapeHtml(Array.from(item.ai_summary||item.summary||'尚未获得可阅读的摘要').slice(0,160).join(''))+'</p><small>'+escapeHtml(item.tags.slice(0,3).join(' · '))+'</small></button></article>').join('')+'</div>'+
 (!fullLibraryLoading&&!fullLibraryError&&!items.length?'<p>这里暂时没有资料。可以刷新查看最新收藏，从第一页继续浏览。</p>':'')+
 '<footer class="library-paging"><button type="button" data-full-previous '+(!data?.previous||fullLibraryLoading||fullLibraryError?'disabled':'')+'>上一页</button><span role="status" aria-live="polite">第 '+(fullLibraryPage+1)+' 页'+(fullLibraryLoaded?' · 本页 '+items.length+' 条':'')+'</span><button type="button" data-full-next '+(!data?.next||fullLibraryLoading||fullLibraryError?'disabled':'')+'>下一页</button></footer>';
 if(fullLibraryScroll!==null&&!fullLibraryLoading){libraryList.scrollTop=fullLibraryScroll;fullLibraryScroll=null;}
}
const renderScopedLibrary=renderLibrary;renderLibrary=function(){if(libraryMode==='list'&&isAllLibrary()){fullLibraryVisible=true;renderAllLibrary();}else{if(fullLibraryVisible)libraryRenderKey='';fullLibraryVisible=false;fullLibraryRenderKey='';renderScopedLibrary();}};
const scopedLibraryClick=libraryList.onclick;libraryList.onclick=e=>{
 if(!isAllLibrary()){scopedLibraryClick(e);return;}
 if(e.target.closest('[data-full-refresh]')){fullLibraryData=null;fullLibraryLoaded=false;fullLibraryScroll=0;requestFullLibrary();return;}
 if(e.target.closest('[data-full-retry]')){requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);return;}
 if(e.target.closest('[data-full-share],[data-full-copy]')){parent.postMessage({type:'cheesecool:library-all-action',action:e.target.closest('[data-full-copy]')?'copy':'share'},'*');return;}
 if(fullLibraryLoading)return;
 const row=e.target.closest('[data-full-node]');if(row){parent.postMessage({type:'cheesecool:library-open',id:row.dataset.fullNode},'*');return;}
 if(e.target.closest('[data-full-next]')&&fullLibraryData?.next){fullLibraryScroll=0;requestFullLibrary(fullLibraryData.next,'next',fullLibraryPage+1);}
 if(e.target.closest('[data-full-previous]')&&fullLibraryData?.previous){fullLibraryScroll=0;requestFullLibrary(fullLibraryData.previous,'previous',Math.max(0,fullLibraryPage-1));}
};
window.addEventListener('message',event=>{
 if(event.source!==parent)return;const data=event.data;
 if(data?.type==='cheesecool:graph'&&fullLibraryLoaded){fullLibraryLoaded=false;if(libraryMode==='list'&&isAllLibrary())requestFullLibrary(fullLibraryCursor,fullLibraryDirection,fullLibraryPage);}
 if(data?.type==='cheesecool:state')libraryPaging=data.libraryPaging===true;
 if(data?.type==='cheesecool:library-page-result'&&data.request===fullLibraryRequest){fullLibraryLoading=false;fullLibraryError=typeof data.error==='string'?data.error:'';if(data.page){fullLibraryData=data.page;fullLibraryLoaded=true;}if(libraryMode==='list'&&isAllLibrary())renderAllLibrary();}
},true);
`;
