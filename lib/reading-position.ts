import {navigationLifetime,workspaceNavigationPrefix,workspaceNavigationStorage} from './workspace-navigation';
/** Reading positions belong to an account and an exact source version, never its text. */
export function trackReadingPosition(win:Window,userId:string,id:string,version:string|null){
 const storage=workspaceNavigationStorage(win),key=workspaceNavigationPrefix+'reader:'+userId+':'+id+':'+(version||'current');let timer=0,frame=0,active=true;
 try{const saved=JSON.parse(storage.getItem(key)||'null');if(saved&&Date.now()-saved.updatedAt>=0&&Date.now()-saved.updatedAt<navigationLifetime&&Number.isFinite(saved.y)&&saved.y>=0&&saved.y<1e7&&!win.location.hash){frame=win.requestAnimationFrame(()=>{frame=0;if(active)win.scrollTo({top:saved.y,behavior:'instant'});});}}catch{/* Missing, corrupt or restricted storage starts reading normally. */}
 const save=()=>{timer=0;if(!active||win.__cheesecoolNavigationLocked)return;try{storage.setItem(key,JSON.stringify({y:win.scrollY,updatedAt:Date.now()}));}catch{/* Reading is available even when local storage is full. */}};
 const scroll=()=>{if(!timer)timer=win.setTimeout(save,200);};win.addEventListener('scroll',scroll,{passive:true});win.addEventListener('pagehide',save);
 return()=>{if(timer)win.clearTimeout(timer);timer=0;if(!frame)save();active=false;if(frame)win.cancelAnimationFrame(frame);win.removeEventListener('scroll',scroll);win.removeEventListener('pagehide',save);};
}
