import {galaxyPolicy} from './galaxy-policy';

export const galaxyRuntime=String.raw`
const galaxyRules=${JSON.stringify(galaxyPolicy)};
let galaxyTopics=new Map(),galaxyHitBoxes=[],galaxyOverviewScale=0,galaxyBridges=[],galaxyTransition=null;
function galaxyProgress(){if(!galaxyTransition)return 1;return Math.min(1,Math.max(0,(performance.now()-galaxyTransition.started)/620));}
function galaxyFilterTransition(next){
 const previous=filter;if(previous===next)return;galaxyTransition=null;if(motionReduced||query)return;
 if(previous===-1&&galaxyTopics.has(next))galaxyTransition={index:next,entering:true,started:performance.now()};
 else if(next===-1&&galaxyTopics.has(previous))galaxyTransition={index:previous,entering:false,started:performance.now()};
}
function galaxyProjection(n){
 if(!galaxyTransition||n.galaxy||n.g!==galaxyTransition.index||!n.id)return n;
 const p=galaxyProgress(),ease=1-Math.pow(1-p,3),amount=galaxyTransition.entering?ease:1-ease,center=galaxyPoint(n.g);
 return{x:center.x+(n.x-center.x)*amount,y:center.y+(n.y-center.y)*amount};
}
function galaxyNodeOpacity(n){if(!galaxyTransition||n.g!==galaxyTransition.index)return 1;const p=galaxyProgress();return galaxyTransition.entering?Math.min(1,p*2):1-p;}
function rebuildGalaxies(){
 const counts=new Map();for(const n of nodes)counts.set(n.g,(counts.get(n.g)||0)+1);
 galaxyTopics=new Map([...counts].filter(([,count])=>nodes.length>=galaxyRules.libraryMinimum&&count>=galaxyRules.topicMinimum));galaxyHitBoxes=[];
 const bridges=new Map();for(const link of links){if(link.a.g===link.b.g||!galaxyTopics.has(link.a.g)||!galaxyTopics.has(link.b.g))continue;const key=[link.a.g,link.b.g].sort((a,b)=>a-b).join(':');if(!bridges.has(key))bridges.set(key,[link.a.g,link.b.g]);}galaxyBridges=[...bridges.values()];
}
function galaxyOverview(){return galaxyTopics.size>0&&filter===-1&&!query&&!selected;}
function galaxyHidden(n){if(query)return false;if(galaxyTransition&&!galaxyTransition.entering&&n.g===galaxyTransition.index)return false;return galaxyOverview()?galaxyTopics.has(n.g):galaxyTopics.size>0&&filter>=0&&n.g!==filter;}
function galaxyPoint(index){const g=groups[index];return{x:g.x+Math.sin(time*.23+index*1.7)*12,y:g.y+Math.cos(time*.19+index*1.3)*10};}
function expandGalaxy(index){closeDetails();hover=null;setFilter(index);animateCamera(nodes.filter(n=>n.g===index));safePaint(performance.now());}
function galaxyZoom(f,p){
 if(!galaxyTopics.size||query)return false;
 if(galaxyOverview()&&f>1&&scale*f>=(galaxyOverviewScale||scale)*galaxyRules.overviewZoomFactor){
  const candidates=[...galaxyTopics.keys()].map(index=>({index,p:screen(galaxyPoint(index))}));candidates.sort((a,b)=>Math.hypot(a.p.x-p.x,a.p.y-p.y)-Math.hypot(b.p.x-p.x,b.p.y-p.y));
  if(candidates.length){expandGalaxy(candidates[0].index);return true;}
 }
 if(filter>=0&&f<1&&scale*f<minimumScale*1.12){closeDetails();setFilter(-1);animateCamera(nodes);safePaint(performance.now());return true;}
 return false;
}
function drawGalaxies(light){
 galaxyHitBoxes=[];if(!galaxyOverview()&&!galaxyTransition)return;
 const placed=[];
 for(const [a,b] of galaxyBridges){const p=screen(galaxyPoint(a)),q=screen(galaxyPoint(b));ctx.globalAlpha=entryLinkVisibility();ctx.strokeStyle=groups[a].color+(light?'35':'25');ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();if(!paused){const t=(time*.12+a*.19)%1;ctx.fillStyle=groups[a].color+'88';ctx.beginPath();ctx.arc(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t,1.2,0,Math.PI*2);ctx.fill();}}

 for(const [index,count] of galaxyTopics){
  if(!galaxyOverview()&&index!==galaxyTransition?.index)continue;
  const opacity=(galaxyTransition?.index===index?(galaxyTransition.entering?1-galaxyProgress():galaxyProgress()):1)*entryVisibility();
  const g=groups[index],center=galaxyPoint(index),p=screen(center),radius=Math.min(38,24+Math.log2(count/galaxyRules.topicMinimum+1)*4);
  if(p.x+90<0||p.x-90>w||p.y+100<0||p.y-90>h)continue;
  ctx.save();ctx.globalAlpha=opacity;
  const node={id:'galaxy:'+g.key,g:index,x:center.x,y:center.y,r:radius/scale,hub:true,galaxy:true,label:g.name+' · '+count+' 条芝士'};
  const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius*2.7);glow.addColorStop(0,g.color+(light?'28':'30'));glow.addColorStop(1,g.color+'00');ctx.fillStyle=glow;ctx.fillRect(p.x-radius*2.7,p.y-radius*2.7,radius*5.4,radius*5.4);
  const stars=Math.min(count,75),tilt=(index%4-1.5)*.23;
  for(let i=0;i<stars;i++){const r=Math.sqrt((i+.5)/stars)*radius*2.1,a=(i%3)*Math.PI*2/3+r*.065+time*.035;const x=Math.cos(a)*r,y=Math.sin(a)*r*.62;ctx.globalAlpha=opacity*(.3+(i%4)*.12);ctx.fillStyle=g.color;ctx.beginPath();ctx.arc(p.x+x*Math.cos(tilt)-y*Math.sin(tilt),p.y+x*Math.sin(tilt)+y*Math.cos(tilt),.8+(i%3)*.3,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=opacity;ctx.fillStyle=g.color;ctx.shadowColor=g.color;ctx.shadowBlur=light?8:14;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  ctx.strokeStyle=g.color+'44';ctx.lineWidth=1;ctx.beginPath();ctx.arc(p.x,p.y,radius*1.45,0,Math.PI*2);ctx.stroke();
  ctx.font='500 '+Math.round(radius*.8)+'px '+graphFontFamily;ctx.fillStyle=light?'#fff':'#203124';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(['✦','✧','⌘','◇','⋆'][index%5],p.x,p.y);
  const title=Array.from(g.name).slice(0,12).join('')+(Array.from(g.name).length>12?'…':'');ctx.font='500 14px '+graphFontFamily;const width=Math.max(ctx.measureText(title).width,80),box={left:p.x-width/2-6,right:p.x+width/2+6,top:p.y+radius+10,bottom:p.y+radius+55};
  if(entryLabelVisibility()>0&&box.left>10&&box.right<w-10&&box.bottom<h-65&&!placed.some(b=>box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top)){
   ctx.globalAlpha=opacity*entryLabelVisibility();ctx.fillStyle=(light?productPalette.light:productPalette.dark).text;ctx.fillText(title,p.x,p.y+radius+21);ctx.font='400 12px '+graphFontFamily;ctx.fillStyle=(light?productPalette.light:productPalette.dark).muted;ctx.fillText(count+' 条芝士',p.x,p.y+radius+43);placed.push(box);galaxyHitBoxes.push({...box,node});
  }
  galaxyHitBoxes.push({left:p.x-radius*1.6,right:p.x+radius*1.6,top:p.y-radius*1.6,bottom:p.y+radius*1.6,node});
  ctx.restore();
 }
 ctx.globalAlpha=1;
}
rebuildGalaxies();
`;
