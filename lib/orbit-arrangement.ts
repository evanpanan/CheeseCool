// Project existing nodes in screen space only. No changes to simulation coordinates or links.
export const orbitArrangement=String.raw`
var arrangement=null;
function arrangeVoice(shape,ids){
 if(!['vertical','wave','heart','line','galaxy','circle','grid'].includes(shape)){arrangement=null;return;}
 const scope=Array.isArray(ids)&&ids.length?new Set(ids):null;
 const previous=arrangement?.positions;
 const items=nodes.filter(n=>(!scope||scope.has(n.id))&&visible(n)&&!galaxyHidden(n)&&inTopic(n)&&(searchIds===null||searchIds.has(n.id)));
 if(arrangement?.shape===shape&&arrangement.items.length===items.length&&items.every((n,i)=>n===arrangement.items[i]))return;
 const from=items.map(n=>previous?.get(n.id)||screen(n));
 arrangement={shape,items,from,positions:new Map(),start:performance.now()};
}
function paintArrangement(now){
 const {shape,items,from,positions,start}=arrangement;
 const count=items.length, bottom=Math.min(h,voiceArea?.bottom??h);
 if(!count||bottom<48)return;
 const width=Math.max(20,w-70),height=Math.max(20,bottom-86),cx=w/2,cy=bottom/2;
 const still=paused||motionReduced;
 const age=still?0:Math.max(0,now-start);
 const u=still?1:Math.min(1,age/880),blend=u*u*(3-2*u);
 const cols=Math.min(count,Math.ceil(Math.sqrt(count*width/height))),rows=Math.ceil(count/cols);
 const radius=Math.min(width,height)/2;
 const spacing=shape==='vertical'?height/Math.max(1,count-1):shape==='heart'?4*radius/count:shape==='line'||shape==='wave'?width/Math.max(1,count-1):shape==='circle'?6*radius/count:Math.min(width/cols,height/rows);
 const size=Math.min(20,Math.max(1.3,spacing*.37));
 const light=document.documentElement.dataset.theme==='light';
 ctx.save();
 try{
  ctx.fillStyle=light?'rgba(250,250,250,.95)':'rgba(12,13,25,.94)';
  ctx.fillRect(0,0,w,h);
  if(shape==='galaxy'){
   const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,radius);
   glow.addColorStop(0,light?'#ffc03988':'#ffcf8299');glow.addColorStop(.31,'#b477ff30');glow.addColorStop(1,'#765aff00');
   ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
   for(let i=1;i<=420;i++){
    const d=Math.sqrt(i/420),a=i*2*Math.PI/3+5*d+age*.00011+.17*Math.sin(i*17);
    const r=Math.min(width/2,height*.73)*d;
    ctx.fillStyle=light?'#7153b588':i%4?'#b6bfffaa':'#ffda91';
    const side=1+.68*Math.cos(i*13);
    ctx.fillRect(cx+r*Math.cos(a),cy+r*Math.sin(a)*.67,side,side);
   }
  }
  for(let i=0;i<count;i++){
   const n=items[i],v=count===1?.5:i/(count-1);
   let x=0,y=0;
   if(count>1&&shape==='line')x=(v-.5)*width;
   if(count>1&&shape==='vertical')y=(v-.5)*height;
   if(count>1&&shape==='wave'){
    x=(v-.5)*width;y=-.36*height*Math.sin(v*2*Math.PI+age*.001);
   }
   if(count>1&&shape==='heart'){
    const a=i*2*Math.PI/count;
    x=radius*Math.sin(a)**3;
    y=radius*(-2-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a))/16;
   }
   if(count>1&&shape==='grid'){
    const length=Math.min(cols,count-Math.floor(i/cols)*cols);
    x=(i%cols-(length-1)/2)*width/cols;
    y=(Math.floor(i/cols)-(rows-1)/2)*height/rows;
   }
   if(count>1&&shape==='circle'){
    const a=i*2*Math.PI/count-Math.PI/2;x=radius*Math.cos(a);y=radius*Math.sin(a);
   }
   if(count>1&&shape==='galaxy'){
    const d=Math.sqrt(v),a=i*2*Math.PI/3+5*d+age*.00011;
    const r=Math.min(width/2,height*.73)*d;
    x=r*Math.cos(a);y=r*Math.sin(a)*.67;
   }
   x=from[i].x*(1-blend)+(cx+x)*blend;
   y=from[i].y*(1-blend)+(cy+y)*blend;
   positions.set(n.id,{x,y});
   const color=groups[n.g].color;
   const r=shape==='galaxy'?Math.max(1.6,Math.min(size,Math.min(width,height)/Math.sqrt(count)*.17)):size;
   ctx.globalAlpha=.16;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r*1.55,0,Math.PI*2);ctx.fill();
   ctx.globalAlpha=1;
   if(r>=8){
    ctx.save();ctx.translate(x,y);
    const zoom=r/Math.max(.01,nodeRadius(n));ctx.scale(zoom,zoom);
    drawKnowledgeNode(n,i,0,0,n.r*scale,color,true,light);ctx.restore();
   }else{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  }
 }finally{ctx.restore();}
}
`;
