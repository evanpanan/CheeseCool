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

/** Dialog-local coordinates also work outside the canvas; never lock or resize the host page. */
export function trackOverlayViewport(win:Window,doc:Document,element:HTMLElement){
 const viewport=win.visualViewport;let frame=0,until=0,disposed=false;
 const update=()=>{const geometry=workspaceViewportGeometry(win.innerHeight,viewport);element.style.setProperty('--mobile-viewport',geometry.height+'px');element.style.setProperty('--visual-viewport-bottom',geometry.bottom+'px');element.style.setProperty('--composer-safe-area',geometry.keyboard?'0px':'env(safe-area-inset-bottom)');};
 const tick=(now:number)=>{frame=0;if(disposed)return;update();if(now<until)frame=win.requestAnimationFrame(tick);};
 const settle=()=>{update();until=win.performance.now()+700;if(!frame&&win.requestAnimationFrame)frame=win.requestAnimationFrame(tick);};
 update();win.addEventListener('resize',settle);viewport?.addEventListener('resize',settle);viewport?.addEventListener('scroll',settle);doc.addEventListener('focusin',settle);doc.addEventListener('focusout',settle);
 return()=>{disposed=true;if(frame)win.cancelAnimationFrame(frame);win.removeEventListener('resize',settle);viewport?.removeEventListener('resize',settle);viewport?.removeEventListener('scroll',settle);doc.removeEventListener('focusin',settle);doc.removeEventListener('focusout',settle);element.style.removeProperty('--mobile-viewport');element.style.removeProperty('--visual-viewport-bottom');element.style.removeProperty('--composer-safe-area');};
}
