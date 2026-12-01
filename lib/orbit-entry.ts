export const orbitEntry=String.raw`
let entryStarted=null,entryFinished=motionReduced,entryOrigin={x:0,y:0},entrySeedSize=72;
function startEntry(origin){
 if(entryStarted!==null||motionReduced||!nodes.length)return;
 const valid=origin&&[origin.x,origin.y,origin.size].every(Number.isFinite);
 const x=valid?Math.max(0,Math.min(w,origin.x)):w*.5,y=valid?Math.max(0,Math.min(h,origin.y)):h*.5;
 entryOrigin={x:(x-w*.5-ox)/scale,y:(y-h*.5-oy)/scale};entrySeedSize=valid?Math.max(32,Math.min(96,origin.size)):72;entryStarted=performance.now();
}
function finishEntry(){entryFinished=true;}
function entryProgress(){return entryFinished||entryStarted===null?1:Math.min(1,Math.max(0,(performance.now()-entryStarted)/1180));}
function entryEase(p){p=Math.max(0,Math.min(1,p));return p*p*(3-2*p);}
function entryVisibility(){return entryEase((entryProgress()-.10)/.34);}
function entryLinkVisibility(){return entryEase((entryProgress()-.58)/.35);}
function entryLabelVisibility(){return entryEase((entryProgress()-.68)/.30);}
function entryProjection(n){
 const progress=entryProgress();if(progress>=1)return n;
 const delay=Number.isInteger(n.g)?(n.g%5)*.018:0,p=Math.max(0,Math.min(1,(progress-delay)/(1-delay))),spread=1-Math.pow(1-p,3),amount=.025+.975*spread*(1-.22*Math.sin(Math.PI*p));
 const angle=Math.pow(1-p,2)*2.35,x=n.x-entryOrigin.x,y=n.y-entryOrigin.y;
 return{x:entryOrigin.x+(x*Math.cos(angle)-y*Math.sin(angle))*amount,y:entryOrigin.y+(x*Math.sin(angle)+y*Math.cos(angle))*amount};
}
function drawEntrySeed(light){
 const p=entryProgress();if(p>=.55||entryStarted===null)return;
 const point={x:w*.5+ox+entryOrigin.x*scale,y:h*.5+oy+entryOrigin.y*scale},opacity=1-entryEase((p-.16)/.35),size=entrySeedSize*(1-.14*entryEase(p/.55));
 ctx.save();ctx.globalAlpha=opacity;
 const radius=size*1.05,glow=ctx.createRadialGradient(point.x,point.y,0,point.x,point.y,radius);glow.addColorStop(0,light?'#efd18a24':'#efd18a30');glow.addColorStop(1,'#efd18a00');ctx.fillStyle=glow;ctx.fillRect(point.x-radius,point.y-radius,radius*2,radius*2);
 if(defaultCheese.complete&&defaultCheese.naturalWidth>0){ctx.translate(point.x,point.y);ctx.rotate(-p*.12);ctx.drawImage(defaultCheese,-size/2,-size*88/96/2,size,size*88/96);}
 ctx.restore();
}
`;
