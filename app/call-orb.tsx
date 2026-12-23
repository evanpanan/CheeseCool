import {useEffect,useRef} from 'react';

export type CallPhase='listening'|'thinking'|'speaking'|'paused';
// Tilted, precessing particle bands. The moving crest follows recognition
// and synthesis events; no second microphone or audio recorder is needed.
export function CallOrb({phase,signal}:{phase:CallPhase;signal:string}){
 const canvas=useRef<HTMLCanvasElement>(null),state=useRef({phase,beat:0});
 useEffect(()=>{state.current={phase,beat:performance.now()};},[phase,signal]);
 useEffect(()=>{
  const el=canvas.current!;
  const ctx=el.getContext('2d');
  if(!ctx)return;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const origin=document.querySelector('.voice-entry')?.getBoundingClientRect();
  if(origin&&!reduce?.matches){
   const box=el.getBoundingClientRect();
   const x=origin.left+origin.width/2-box.left-box.width/2;
   const y=origin.top+origin.height/2-box.top-box.height/2;
   el.animate?.([{transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px) scale(.12)',opacity:.3},
    {transform:'translate(-50%,-50%) scale(1)',opacity:1}],{duration:520,easing:'cubic-bezier(.2,.75,.18,1)'});
  }
  const ratio=Math.min(devicePixelRatio||1,2);
  el.width=el.height=440*ratio;
  ctx.setTransform(ratio,0,0,ratio,220*ratio,220*ratio);
  const tau=Math.PI*2;
  let frame=0,previous=0,t=0,energy=0;
  const draw=(now:number)=>{
   frame=requestAnimationFrame(draw);
   if(document.hidden||el.parentElement?.dataset.focused==='true'||now-previous<(reduce?.matches?250:32))return;
   const mode=state.current.phase;
   const moving=!reduce?.matches&&mode!=='paused';
   const dt=Math.min(50,now-previous)/1000;previous=now;
   const speaking=mode==='speaking',thinking=mode==='thinking';
   if(moving)t+=dt*(thinking?1.7:speaking?1.15:.6);
   energy+=((moving?Math.exp(-Math.max(0,now-state.current.beat)/360):0)-energy)*.24;
   const dark=document.documentElement.dataset.theme==='dark';
   const palette=mode==='paused'?['#868996','#9a9aaa','#c1c4cf']:thinking?
    (dark?['#997aff','#68ecff','#fff4c4']:['#6842bd','#128793','#b37508']):
    (dark?['#5be5ff','#ffe293','#ff9252']:['#087f99','#df900c','#d85926']);
   ctx.clearRect(-220,-220,440,440);
   ctx.globalCompositeOperation=dark?'lighter':'source-over';
   const radius=110+Math.sin(t*2)*5+energy*13;
   const glow=ctx.createRadialGradient(0,0,0,0,0,210);
   glow.addColorStop(0,palette[0]+'08');glow.addColorStop(.51,palette[1]+'37');glow.addColorStop(1,palette[0]+'00');
   ctx.fillStyle=glow;ctx.fillRect(-220,-220,440,440);
   for(let band=0;band<20;band++){
    const angle=band*.157+t*.32;
    const tilt=.9+Math.sin(band*.27+t*.86)*.56;
    const cos=Math.cos(angle),sin=Math.sin(angle),depth=Math.sin(tilt),slant=Math.cos(tilt);
    ctx.fillStyle=palette[band<7?0:band<15?1:2];
    for(let j=0;j<126;j++){
     const a=j*tau/126+t*.36+band*.045;
     const ripple=Math.sin(a*5-t*4+band*.33)*(3+energy*14+(speaking?6:0));
     const r=radius+ripple+Math.cos(band*.6+t*2)*9;
     const u=Math.cos(a)*r,v=Math.sin(a)*r;
     const z=v*depth/r;
     const x=u*cos-v*slant*sin,y=u*sin+v*slant*cos;
     const size=(1.4+.8*z)*(1+energy*.35);
     ctx.globalAlpha=.44+z*.31;
     ctx.fillRect(x,y,size,size);
    }
   }
   for(let i=0;i<3;i++){
    ctx.save();ctx.rotate(t*.29+i*2);
    ctx.scale(1,.38+.17*Math.cos(t+i));
    ctx.strokeStyle=palette[i];ctx.globalAlpha=.45;ctx.lineWidth=1.2;
    const a=t*(1+i*.33)+i;
    ctx.beginPath();ctx.arc(0,0,176+i*7,a-2.1,a);ctx.stroke();
    ctx.scale(1,1/(.38+.17*Math.cos(t+i)));
    ctx.fillStyle=palette[i];ctx.globalAlpha=1;ctx.beginPath();
    ctx.arc(Math.cos(a)*(176+i*7),Math.sin(a)*(176+i*7)*(.38+.17*Math.cos(t+i)),3,0,tau);ctx.fill();
    ctx.restore();
   }
   ctx.globalAlpha=1;
  };
  frame=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(frame);
 },[]);
 return <canvas className="call-orb" ref={canvas} aria-hidden="true"/>;
}
