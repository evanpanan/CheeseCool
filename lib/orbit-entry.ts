export const orbitEntry=String.raw`
let entryStarted=null,entryFinished=motionReduced,entryOrigin={x:0,y:0};
function startEntry(){if(entryStarted!==null||motionReduced||!nodes.length)return;entryOrigin={x:-ox/scale,y:-oy/scale};entryStarted=performance.now();}
function finishEntry(){entryFinished=true;}
function entryProgress(){return entryFinished||entryStarted===null?1:Math.min(1,Math.max(0,(performance.now()-entryStarted)/1050));}
function entryVisibility(){return Math.min(1,entryProgress()*2.5);}
function entryProjection(n){
 const progress=entryProgress();if(progress>=1)return n;
 const delay=Number.isInteger(n.g)?(n.g%5)*.025:0,p=Math.max(0,Math.min(1,(progress-delay)/(1-delay))),amount=.035+.965*(1-Math.pow(1-p,3));
 const angle=(1-p)*.12,x=n.x-entryOrigin.x,y=n.y-entryOrigin.y;
 return{x:entryOrigin.x+(x*Math.cos(angle)-y*Math.sin(angle))*amount,y:entryOrigin.y+(x*Math.sin(angle)+y*Math.cos(angle))*amount};
}
`;
