export type LoaderOrigin={x:number;y:number;size:number;capturedAt:number};
declare global{interface Window{__cheesecoolLoaderOrigin?:LoaderOrigin;__cheesecoolGraphEntryAt?:number}}
export function orbitEntryOrigin(frame:{left:number;top:number;width:number;height:number},viewport:{width:number;height:number},source?:LoaderOrigin,now=Date.now()){
 const valid=source&&now-source.capturedAt>=0&&now-source.capturedAt<8000&&[source.x,source.y,source.size].every(Number.isFinite)&&source.x>=0&&source.x<=viewport.width&&source.y>=0&&source.y<=viewport.height;
 const point=valid?source:{x:viewport.width/2,y:viewport.height/2,size:72};
 const padX=Math.min(24,frame.width*.1),padY=Math.min(24,frame.height*.1);
 return{x:Math.max(padX,Math.min(frame.width-padX,point.x-frame.left)),y:Math.max(padY,Math.min(frame.height-padY,point.y-frame.top)),size:Math.max(32,Math.min(96,point.size))};
}
