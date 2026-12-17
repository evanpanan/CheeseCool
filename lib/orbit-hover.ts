import {onMouseRest} from './hover-intent';

// The graph lives in a sandbox, separate from the React view switcher.
export const orbitHover = String.raw`
const onMouseRest=(()=>{const __name=fn=>fn;return ${onMouseRest.toString()};})();
let composerFocused=false;
window.addEventListener('message',event=>{
 if(event.source!==parent)return;
 if(event.data?.type==='cheesecool:composer-focus')composerFocused=!!event.data.active;
 else if(event.data?.type!=='cheesecool:dismiss-hover')return;
 document.dispatchEvent(new Event('cheesecool:dismiss-hover'));
});
function canBrowseByMouse(){
 return !composerFocused&&w>650&&!drag&&!sheetStart&&!tour&&viewActions.hidden&&!document.querySelector('.cc-select-trigger[aria-expanded=true]');
}
onMouseRest(panel, 'button[data-tab]', 120, button=>{
 if(!composerFocused&&w>650&&!sheetStart)switchDetailTab(button.dataset.tab);
});
onMouseRest(libraryControls, 'button[data-presentation]', 250, button=>{
 if(!canBrowseByMouse()||libraryMode===button.dataset.presentation)return;
 navigationInteracted=true;
 setLibraryMode(button.dataset.presentation);
});
onMouseRest(topicNavigation, 'button[data-g]', 180, button=>{
 const next=Number(button.dataset.g);
 // A click can leave a search, filtered library, or open detail. A hover cannot.
 if(!canBrowseByMouse()||selected||query||searchIds!==null||next===filter||
    (libraryMode==='list'&&isAllLibrary()&&fullLibraryTag))return;
 navigationInteracted=true;
 chooseTopic(next);
 // A click completing the same gesture must not toggle the category back off.
 button.dataset.rested='';
 button.addEventListener('pointerleave',()=>delete button.dataset.rested,{once:true});
});

// Only preview text that would otherwise be clipped. Keep the list stationary
// and use just the loaded page, including records outside the graph.
onMouseRest(libraryList, 'button[data-full-node],button[data-library-node]', 360, (row,x,y)=>{
 if(libraryMode!=='list'||!canBrowseByMouse())return;
 const item=row.dataset.fullNode
  ? fullLibraryData?.items.find(item=>item.id===row.dataset.fullNode)
  : payloadById.get(row.dataset.libraryNode);
 const summary=item?.ai_summary||item?.summary;
 const text=row.querySelector('p');
 if(!summary||!text||(summary===text.textContent&&text.scrollHeight<=text.clientHeight+1))return;
 const preview=document.createElement('div');
 preview.className='library-preview';
 preview.setAttribute('aria-hidden','true');
 const title=document.createElement('strong'),body=document.createElement('p');
 title.textContent=row.querySelector('strong').textContent;
 body.textContent=Array.from(summary).slice(0,480).join('');
 preview.append(title,body);
 row.parentElement.append(preview);
 const bounds=libraryList.getBoundingClientRect(),box=preview.getBoundingClientRect();
 preview.style.left=Math.max(12,Math.min(x+16,bounds.right-box.width-12))+'px';
 preview.style.top=(y+box.height+24<=innerHeight?y+16:Math.max(12,y-box.height-16))+'px';
 return ()=>preview.remove();
});
`;
