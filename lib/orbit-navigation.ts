/** Runs inside the sandboxed canvas. The host owns account-scoped persistence. */
export const orbitNavigation=String.raw`
var restoringNavigation=false,navigationInteracted=false;
document.addEventListener('pointerdown',()=>{navigationInteracted=true;},true);
function navigationInteraction(){navigationInteracted=true;parent.postMessage({type:'cheesecool:interact'},'*');}
document.addEventListener('wheel',navigationInteraction,{passive:true});
document.addEventListener('keydown',event=>{if(['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(event.key))navigationInteraction();},true);
function captureStateStamp(n){return JSON.stringify([n?.status,n?.source_hash,n?.processing_attempted_at,n?.attributes?.capture_level,n?.attributes?.capture_failure]);}
function settleCaptureStates(){let changed=false;for(const[id,state]of sourceReadStates){if(!state.busy||!state.started)continue;const item=payload.nodes.find(n=>n.id===id),finished=item&&['indexed','failed','limited'].includes(item.status)&&captureStateStamp(item)!==state.version;if(finished||Date.now()-state.started>90000){sourceReadStates.set(id,{busy:false,text:finished?'重新读取':'后台处理尚未完成，可稍后重试'});changed=true;}}if(changed&&selected)renderPanel();}
window.addEventListener('message',event=>{if(event.source===parent&&event.data?.type==='cheesecool:graph')settleCaptureStates();});
// Metadata, annotation and viewport updates must not jump an unchanged reading pane to the top.
// Keep the original neighborhood throughout a swipe sequence, even when
// the next node has a different set of neighbors. Never alter adjacency.
let sheetSequence=null,pendingSheetStep=null;
function syncSheetGrip(){
 panel.querySelector('.sheet-grip')?.remove();
 if(w>650||panel.hidden||!selected)return;
 const grip=document.createElement('button');
 grip.type='button';grip.className='sheet-grip';
 grip.setAttribute('aria-label','调整阅读高度');
 grip.setAttribute('aria-expanded',String(panel.dataset.detent==='reading'));
 grip.onclick=e=>{
  e.stopPropagation();
  setSheetDetent(panel.dataset.detent==='reading'?'peek':'reading');
  if(libraryMode==='graph'&&selected)moveRelationCamera(relationCamera(selected));
 };
 panel.append(grip);
}
function syncSheetSequence(){
 syncSheetGrip();
 if(w>650||!selected){sheetSequence=null;return;}
 const list=libraryMode==='list',remote=list&&isAllLibrary();
 const page=list?(remote?fullLibraryPage:libraryPage):-1;
 const scope=JSON.stringify([page,remote?fullLibraryTag:null,filter,searchSignature]);
 const pending=pendingSheetStep;
 if(pending&&pending.id===selected.id&&pending.scope===scope){
  pendingSheetStep=null;sheetSequence=pending.seq;
  sheetSequence.current=selected.id;
  setSheetDetent(pending.detent);
  restoreSheetPosition(sheetSequence);
 }
 if(sheetSequence?.current!==selected.id||sheetSequence.scope!==scope){
  const items=remote?(fullLibraryData?.items||[]):list?libraryNodes().slice(page*30,page*30+30):
   searchIds!==null?searchResultNodes():filter>=0?nodes.filter(n=>n.g===filter):[selected,...neighbors(selected)];
  sheetSequence={current:selected.id,scope,remote,positions:new Map(),ids:[...new Set(items.map(n=>n.id))]};
 }
 const seq=sheetSequence;
 if(!remote)seq.ids=seq.ids.filter(id=>byId.has(id));
 const index=seq.ids.indexOf(selected.id);
 const toolbar=panel.querySelector('.detail-header .detail-toolbar');
 toolbar?.querySelector('.sheet-position')?.remove();
 if(!toolbar||index<0||seq.ids.length<2||toolbar.querySelector('[data-back],[data-search-back]'))return;
 const position=document.createElement('span');
 position.className='sheet-position';
 for(const step of [-1,1]){
  const button=document.createElement('button');
  button.type='button';button.textContent=step<0?'‹':'›';
  button.setAttribute('aria-label',step<0?'上一条':'下一条');
  button.onclick=event=>{event.stopPropagation();stepSheetNode(step);};
  position.append(button);
  if(step<0)position.append((index+1)+' / '+seq.ids.length);
 }
 toolbar.prepend(position);
}
function restoreSheetPosition(seq){
 const body=panel.querySelector('.detail-viewport');
 if(body&&detailTab==='overview')body.scrollTop=seq.positions.get(seq.current)||0;
}
function stepSheetNode(direction){
 const seq=sheetSequence;
 if(!selected||!seq||seq.current!==selected.id||w>650)return;
 const i=seq.ids.indexOf(selected.id),count=seq.ids.length;
 if(i<0||count<2)return;
 const id=seq.ids[(i+direction+count)%count],next=byId.get(id);
 if(detailTab==='overview')seq.positions.set(selected.id,panel.querySelector('.detail-viewport')?.scrollTop||0);
 if(seq.remote&&!next){
  if(!fullLibraryData?.items.some(item=>item.id===id))return;
  pendingSheetStep={id,seq,scope:seq.scope,detent:panel.dataset.detent};
  parent.postMessage({type:'cheesecool:library-open',id},'*');
  return;
 }
 pendingSheetStep=null;
 if(!next)return;
 stopTour();clearRelationPreview(false);hover=null;
 seq.current=next.id;selected=next;
 notifySelection();renderPanel();restoreSheetPosition(seq);
 if(libraryMode==='graph')moveRelationCamera(relationCamera(next));
 if(!motionReduced)panel.querySelectorAll('.detail-title-row,.detail-viewport').forEach(el=>
  el.animate?.([{translate:(direction*24)+'px 0',opacity:.55},{translate:'0 0',opacity:1}],{duration:170,easing:'ease-out'}));
}
function canSwipeSheet(point,target){
 return selected&&sheetSequence?.ids.length>1&&point.x>24&&point.x<w-24&&
  !target.closest('button,a,.detail-pagination,pre,[role="slider"]');
}
function trackSheetSwipe(start,dx,event){
 if(event.cancelable)event.preventDefault();
 start.horizontal=true;
 if(!motionReduced)panel.style.setProperty('--sheet-shift',Math.max(-36,Math.min(36,dx*.32))+'px');
}
function finishSheetSwipe(start,point){
 panel.style.removeProperty('--sheet-shift');
 sheetSuppressClickUntil=performance.now()+350;
 if(!point||start.sequence!==sheetSequence||window.getSelection?.()?.isCollapsed===false)return;
 const dx=point.x-start.x,dy=point.y-start.y;
 const threshold=performance.now()-start.time<260?38:Math.min(84,w*.18);
 if(Math.abs(dx)>=threshold&&Math.abs(dx)>Math.abs(dy)*1.5)stepSheetNode(dx<0?1:-1);
}
const renderNavigationPanel=renderPanel;
renderPanel=function(){
 const signature=panel.dataset.content,scroll=panel.querySelector('.detail-viewport')?.scrollTop||0;
 renderNavigationPanel();syncSheetSequence();
 // Search restores its own position, including a return from a hidden list view.
 if(panel.dataset.search!=='true'&&signature&&panel.dataset.content===signature){const body=panel.querySelector('.detail-viewport');if(body)body.scrollTop=scroll;}
};
function navigationSnapshot(){
 const camera=cameraTween?.to||{scale,ox,oy};
 return{view:libraryMode,listPage:isAllLibrary()?fullLibraryPage:libraryPage,listScroll:libraryList.scrollTop,listTag:isAllLibrary()?fullLibraryTag:'',listCursor:isAllLibrary()?fullLibraryCursor:'',listDirection:isAllLibrary()?fullLibraryDirection:'next',filter:filter<0?null:groups[filter]?.key||null,selected:selected?.id||'',tab:detailTab==='overview'?'overview':'relations',summary:summaryPage,related:relatedPage,scroll:panel.querySelector('.detail-viewport')?.scrollTop||0,expanded:expandedTitleId===selected?.id,detent:panel.dataset.detent==='reading'?'reading':'peek',camera:{scale:camera.scale,x:camera.ox/camera.scale,y:camera.oy/camera.scale},history:nodeHistory.slice(-30).map(n=>({id:n.id,tab:n.tab==='overview'?'overview':'relations',summary:n.summary,related:n.related,scroll:n.scroll,detent:n.detent==='reading'?'reading':'peek'}))};
}
function publishNavigation(){if(!payload.readOnly)parent.postMessage({type:'cheesecool:navigation',state:navigationSnapshot()},'*');}
let lastNavigation='';
const navigationTimer=setInterval(()=>{settleCaptureStates();if(document.hidden||payload.readOnly||sheetStart||drag)return;const state=navigationSnapshot(),signature=JSON.stringify(state);if(signature!==lastNavigation){lastNavigation=signature;publishNavigation();}},600);
window.addEventListener('pagehide',publishNavigation);
// Capture before the host starts a route transition, including a click immediately after a drag.
panel.addEventListener('click',event=>{if(event.target.closest('[data-read-source],[data-edit-title]'))publishNavigation();},true);
window.addEventListener('message',event=>{
 if(event.source!==parent||event.data?.type!=='cheesecool:restore-navigation'||payload.readOnly)return;
 const state=event.data.state;if(!state||!state.camera)return;
 if(navigationInteracted){parent.postMessage({type:'cheesecool:navigation-applied'},'*');return;}
 finishEntry();stopTour();clearRelationPreview(false);
 const index=state.filter===null?-1:groups.findIndex(g=>g.key===state.filter);setFilter(index);
 selected=byId.get(state.selected)||null;hover=null;cameraTween=null;manualCamera=true;
 scale=Math.max(minimumScale,Math.min(6,state.camera.scale));ox=state.camera.x*scale;oy=state.camera.y*scale;
 nodeHistory=state.history.filter(n=>byId.has(n.id)).map(n=>({...n,title:null,located:null}));
 lastFocus=selected?.id||'';
 if(selected){panel.dataset.selectedNode=selected.id;detailTab=state.tab;summaryPage=state.summary;relatedPage=state.related;expandedTitleId=state.expanded?selected.id:null;panel.dataset.detent=w<=650?state.detent:'reading';}
 if(state.view==='list'&&!query&&index<0&&libraryPaging){fullLibraryTag=state.listTag||'';fullLibraryCursor=state.listCursor||'';fullLibraryDirection=fullLibraryCursor?state.listDirection||'next':'next';fullLibraryPage=fullLibraryCursor?state.listPage||0:0;fullLibraryLoaded=false;fullLibraryData=null;fullLibraryScroll=state.listScroll||0;fullLibraryError='';}
 if(state.view==='list')setLibraryMode('list');else setLibraryMode('graph');
 restoringNavigation=true;renderPanel();restoringNavigation=false;const body=panel.querySelector('.detail-viewport');if(body)body.scrollTop=state.scroll;if(state.view==='list'){libraryPage=state.listPage||0;renderLibrary();libraryList.scrollTop=state.listScroll||0;}
 notifySelection();safePaint(performance.now());parent.postMessage({type:'cheesecool:navigation-applied'},'*');
});
`;
