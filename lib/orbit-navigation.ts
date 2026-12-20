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
const renderNavigationPanel=renderPanel;
renderPanel=function(){
 const signature=panel.dataset.content,scroll=panel.querySelector('.detail-viewport')?.scrollTop||0;
 renderNavigationPanel();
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
