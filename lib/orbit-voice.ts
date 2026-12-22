// Paint a separate layer so listening never changes search, camera or sharing scope.
export const orbitVoice=String.raw`
var voiceSources=[];
window.addEventListener('message',event=>{
 if(event.source!==parent||event.data?.type!=='cheesecool:voice-focus'||payload.readOnly)return;
 voiceSources=Array.isArray(event.data.ids)?event.data.ids.slice(0,18).filter(id=>typeof id==='string'):[];
});
function paintVoice(now){
 if(!voiceSources?.length)return;
 ctx.save();
 const pulse=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:Math.sin(now/360);
 for(const id of voiceSources){
  const node=byId.get(id);
  if(!node||!visible(node)||galaxyHidden(node))continue;
  const pos=screen(node);
  ctx.strokeStyle=document.documentElement.dataset.theme==='dark'?'#ffda80':'#96630c';
  ctx.lineWidth=2;
  ctx.globalAlpha=.78+.18*pulse;
  ctx.beginPath();ctx.arc(pos.x,pos.y,nodeRadius(node)+7+3*pulse,0,Math.PI*2);ctx.stroke();
 }
 ctx.restore();
}
`;
