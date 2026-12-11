import {importLocation,type ImportLocation} from './import-navigation';
/** Tab-local navigation only: never persist source text, notes or search result payloads. */
declare global{interface Window{__cheesecoolNavigationLocked?:boolean}}
export const workspaceNavigationPrefix='cheesecool:navigation:v1:';
export const navigationLifetime=30*60*1000;
export type OrbitNavigation={view?:'graph'|'list';listPage?:number;listScroll?:number;listTag?:string;listCursor?:string;listDirection?:'next'|'previous';filter:string|null;selected:string;tab:'overview'|'relations';summary:number;related:number;scroll:number;expanded:boolean;detent:'peek'|'reading';camera:{scale:number;x:number;y:number};history:{id:string;tab:'overview'|'relations';summary:number;related:number;scroll:number;detent:'peek'|'reading'}[]};
export type WorkspaceNavigation={collection?:ImportLocation|null;query:string;orbit:OrbitNavigation|null;updatedAt:number};
type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
const bounded=(v:unknown,max:number)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
export function readOrbitNavigation(value:unknown):OrbitNavigation|null{
 if(!value||typeof value!=='object')return null;const v=value as OrbitNavigation;
 if((v.filter!==null&&(typeof v.filter!=='string'||v.filter.length>240))||typeof v.selected!=='string'||v.selected.length>100||!['overview','relations'].includes(v.tab)||!bounded(v.summary,10000)||!bounded(v.related,10000)||!bounded(v.scroll,1e7)||typeof v.expanded!=='boolean'||!['peek','reading'].includes(v.detent)||!v.camera||!bounded(v.camera.scale,6)||v.camera.scale<.01||![v.camera.x,v.camera.y].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e6)||!Array.isArray(v.history)||v.history.length>30)return null;
 const history=v.history.filter(n=>n&&typeof n.id==='string'&&n.id.length<=100&&['overview','relations'].includes(n.tab)&&bounded(n.summary,10000)&&bounded(n.related,10000)&&bounded(n.scroll,1e7)&&['peek','reading'].includes(n.detent)).map(n=>({id:n.id,tab:n.tab,summary:n.summary,related:n.related,scroll:n.scroll,detent:n.detent}));
 return{view:v.view==='list'?'list':'graph',listPage:bounded(v.listPage,10000)?Math.floor(v.listPage!):0,listScroll:bounded(v.listScroll,1e7)?v.listScroll:0,listCursor:typeof v.listCursor==='string'&&/^[A-Za-z0-9_-]{1,900}$/.test(v.listCursor)?v.listCursor:'',listTag:typeof v.listTag==='string'&&v.listTag.length<=200?v.listTag:'',listDirection:v.listDirection==='previous'?'previous':'next',filter:v.filter,selected:v.selected,tab:v.tab,summary:v.summary,related:v.related,scroll:v.scroll,expanded:v.expanded,detent:v.detent,camera:{scale:v.camera.scale,x:v.camera.x,y:v.camera.y},history};
}
export function readWorkspaceNavigation(storage:StorageLike,userId:string,now=Date.now()):WorkspaceNavigation|null{
 try{const raw=storage.getItem(workspaceNavigationPrefix+userId);if(!raw||raw.length>30000)return null;const v=JSON.parse(raw);if(!v||typeof v.updatedAt!=='number'||now-v.updatedAt<0||now-v.updatedAt>navigationLifetime||typeof v.query!=='string'||v.query.length>240)return null;return{collection:importLocation(v.collection),query:v.query,orbit:readOrbitNavigation(v.orbit),updatedAt:v.updatedAt};}catch{return null;}
}
export function saveWorkspaceNavigation(storage:StorageLike,userId:string,patch:Partial<Pick<WorkspaceNavigation,'query'|'orbit'|'collection'>>,now=Date.now()){
 try{const old=readWorkspaceNavigation(storage,userId,now);const query=patch.query??old?.query??'';if(query.length>240)return;const orbit=patch.orbit===undefined?old?.orbit??null:readOrbitNavigation(patch.orbit);storage.setItem(workspaceNavigationPrefix+userId,JSON.stringify({query,orbit,collection:patch.collection===undefined?old?.collection??null:importLocation(patch.collection),updatedAt:now}));}catch{/* Restricted or full storage must not interrupt navigation. */}
}
export function clearWorkspaceNavigation(storage:Storage){try{for(let i=storage.length-1;i>=0;i--){const key=storage.key(i);if(key?.startsWith(workspaceNavigationPrefix))storage.removeItem(key);}}catch{/* Logout still completes if storage is restricted. */}}
export function workspaceNavigationStorage(win:Window):StorageLike{
 try{if(win.__cheesecoolNavigationLocked)throw Error('signed out');return win.sessionStorage;}catch{return{getItem:()=>null,setItem:()=>{},removeItem:()=>{}};}
}

export function lockWorkspaceNavigation(win:Window){win.__cheesecoolNavigationLocked=true;try{clearWorkspaceNavigation(win.sessionStorage);}catch{/* Sign-out still completes. */}}
