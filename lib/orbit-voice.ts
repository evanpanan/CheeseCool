import {orbitArrangement} from './orbit-arrangement';
// A temporary projection keeps the underlying graph, search, and camera intact.
export const orbitVoice=orbitArrangement+String.raw`
var voiceSources=[],voicePreview=false,voiceArea,voiceReveal=0;
window.addEventListener('message',event=>{
 if(event.source!==parent||event.data?.type!=='cheesecool:voice-focus'||payload.readOnly)return;
 const data=event.data;
 if(data.area?.call&&(!voiceSources.length||!voiceArea?.call))voiceReveal=performance.now();
 voiceSources=Array.isArray(data.ids)?[...new Set(data.ids.filter(id=>typeof id==='string'))].slice(0,18):[];
 voicePreview=!!data.preview;
 voiceArea=data.area;
 arrangeVoice(voiceArea?.call?data.layout:null,data.ids);
 if(arrangement&&!arrangement.items.length){
  arrangement=null;
  parent.postMessage({type:'cheesecool:layout-empty'},'*');
 }
 // Keep list pagination and scroll position intact while showing cited nodes.
 document.documentElement.toggleAttribute('data-voice-focus',Boolean(voiceArea?.call&&(voiceSources.length||arrangement)));
 safePaint(performance.now());
});
function paintVoice(now){
 if(arrangement){paintArrangement(now);return;}
 if(!voiceSources?.length)return;
 const points=[];
 for(const id of voiceSources){
  const n=byId.get(id);
  if(!n||!visible(n)||galaxyHidden(n))continue;
  const p=screen(n);
  points.push({n,x:p.x,y:p.y,r:Math.max(13,Math.min(29,nodeRadius(n)))});
 }
 if(!points.length)return;
 const right=Math.min(w,voiceArea?.right??w),bottom=Math.min(h,voiceArea?.bottom??h);
 if(right<110||bottom<90)return;
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 const left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;
 const padX=Math.min(100,right*.22),padY=Math.min(84,bottom*.28);
 const fit=Math.min(1.38,(right-2*padX)/(dx||1),(bottom-2*padY)/(dy||1));
 const light=document.documentElement.dataset.theme==='light';
 const pulse=motionReduced||paused?0:Math.sin(now/430);
 // Reveal once per group, never restart on each interim word or dock resize.
 const animated=voiceArea?.call&&!motionReduced&&!paused;
 const progress=animated?Math.min(1,Math.max(0,(now-voiceReveal)/520)):1;
 const spread=1-.44*(1-progress)**3;
 const byNode=new Map();
 for(const p of points){
  p.x=right*.5+(p.x-left-dx/2)*fit*spread;
  p.y=bottom*.5+(p.y-top-dy/2)*fit*spread;
  byNode.set(p.n,p);
 }
 ctx.save();
 try{
  ctx.globalAlpha=1;
  ctx.fillStyle=light?'rgba(250,250,250,.86)':'rgba(15,17,23,.84)';
  ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=.25+.75*progress;
  ctx.lineWidth=2;
  for(const p of points)for(const peer of neighbors(p.n)){
   const q=byNode.get(peer);
   if(!q||p.n.id>=peer.id)continue;
   ctx.strokeStyle=groups[p.n.g].color+'bc';
   ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();
   if(animated){
    const f=(now/1900+Math.abs(p.x+q.y)/500)%1;
    ctx.fillStyle=light?'#d28209':'#ffda75';
    ctx.beginPath();ctx.arc(p.x+(q.x-p.x)*f,p.y+(q.y-p.y)*f,2.6,0,Math.PI*2);ctx.fill();
   }
  }
  for(const {n,x,y,r} of points){
   if(animated){
    const angle=now/740+x;
    ctx.save();ctx.setLineDash([]);ctx.lineWidth=1.6;ctx.strokeStyle=groups[n.g].color;
    ctx.beginPath();ctx.arc(x,y,r+13,angle,angle+1.8);ctx.stroke();ctx.restore();
    const a=angle+1.8;
    ctx.fillStyle=light?'#da8c10':'#ffdb78';
    ctx.beginPath();ctx.arc(x+Math.cos(a)*(r+13),y+Math.sin(a)*(r+13),2.4,0,Math.PI*2);ctx.fill();
   }
   const color=groups[n.g].color;
   ctx.save();
   ctx.translate(x,y);
   const zoom=r/Math.max(.01,nodeRadius(n));
   ctx.scale(zoom,zoom);
   drawKnowledgeNode(n,0,0,0,n.r*scale,color,true,light);
   ctx.restore();
   ctx.strokeStyle=light?'#76500b':'#ffdc84';
   ctx.lineWidth=voicePreview?2:3;
   ctx.setLineDash(voicePreview?[5,4]:[]);
   ctx.beginPath();ctx.arc(x,y,r+7+1.6*pulse,0,Math.PI*2);ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.font='600 14px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  const occupied=points.map(p=>({x:p.x,y:p.y,w:p.r+7,h:p.r+7}));
  for(const p of points){
   const chars=Array.from(p.n.shortLabel||p.n.label||'');
   let label=chars.slice(0,16).join('')+(chars.length>16?'…':'');
   while(label.length>2&&ctx.measureText(label).width>Math.min(196,right-30))label=Array.from(label).slice(0,-2).join('')+'…';
   const half=ctx.measureText(label).width/2+9,x=Math.max(half+3,Math.min(right-half-3,p.x));
   const y=[p.y+p.r+26,p.y-p.r-26].find(y=>y>=14&&y<=bottom-14&&!occupied.some(b=>Math.abs(b.x-x)<half+b.w&&Math.abs(b.y-y)<14+b.h));
   if(y===undefined)continue;
   occupied.push({x,y,w:half,h:14});
   ctx.fillStyle=light?'#fff':'#242832';
   ctx.beginPath();ctx.roundRect(x-half,y-13,half*2,26,9);ctx.fill();
   ctx.fillStyle=light?'#191919':'#fafafa';ctx.fillText(label,x,y);
  }
 }finally{ctx.restore();}
}
`;
