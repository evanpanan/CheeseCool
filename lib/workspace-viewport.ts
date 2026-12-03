/** Keep the composer in visual-viewport coordinates, including Safari's first keyboard pan. */
export function workspaceViewportGeometry(layoutHeight:number,viewport?:{height:number;offsetTop:number;scale:number}|null){
 const height=viewport?.height??layoutHeight,top=viewport?.offsetTop??0;
 return{height,bottom:top+height,keyboard:layoutHeight-height-top>100};
}
export function trackWorkspaceViewport(win:Window,doc:Document){
 const root=doc.documentElement,viewport=win.visualViewport;let frame=0,until=0,disposed=false;
 root.dataset.workspaceViewport='true';
 const update=()=>{
  const geometry=workspaceViewportGeometry(win.innerHeight,viewport);
  root.style.setProperty('--mobile-viewport',geometry.height+'px');
  root.style.setProperty('--visual-viewport-bottom',geometry.bottom+'px');
  root.dataset.workspaceKeyboard=String(geometry.keyboard);
 };
 const tick=(now:number)=>{frame=0;if(disposed)return;update();if(now<until)frame=win.requestAnimationFrame(tick);};
 const settle=()=>{update();until=win.performance.now()+700;if(!frame)frame=win.requestAnimationFrame(tick);};
 const events=['resize','scroll','pageshow','orientationchange'] as const;
 update();for(const name of events)win.addEventListener(name,settle,{passive:true});
 viewport?.addEventListener('resize',settle);viewport?.addEventListener('scroll',settle);
 doc.addEventListener('focusin',settle);doc.addEventListener('focusout',settle);
 return()=>{disposed=true;if(frame)win.cancelAnimationFrame(frame);for(const name of events)win.removeEventListener(name,settle);viewport?.removeEventListener('resize',settle);viewport?.removeEventListener('scroll',settle);doc.removeEventListener('focusin',settle);doc.removeEventListener('focusout',settle);delete root.dataset.workspaceViewport;delete root.dataset.workspaceKeyboard;root.style.removeProperty('--mobile-viewport');root.style.removeProperty('--visual-viewport-bottom');};
}
