import {cheeseParticles,particleTarget} from '@/lib/cheese-particles';
import {useEffect,useRef} from 'react';

export type CallPhase='listening'|'thinking'|'speaking'|'paused';
// The same cheese silhouette as the welcome screen. Pulses follow recognition
// and synthesis events; no second microphone or audio recorder is needed.
export function CallOrb({phase,signal,origin}:{origin?:{x:number;y:number};phase:CallPhase;signal:string}){
 const canvas=useRef<HTMLCanvasElement>(null),state=useRef({phase,beat:0});
 useEffect(()=>{state.current={phase,beat:performance.now()};},[phase,signal]);
 useEffect(()=>{
  const el=canvas.current!;
  const ctx=el.getContext('2d');
  if(!ctx)return;
  const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  if(origin&&!reduce?.matches){
   const box=el.getBoundingClientRect();
   const x=origin.x-box.left-box.width/2;
   const y=origin.y-box.top-box.height/2;
   el.animate?.([{transform:'translate(-50%,-50%) translate('+x+'px,'+y+'px) scale(.12)',opacity:.3},
    {transform:'translate(-50%,-50%) scale(1)',opacity:1}],{duration:520,easing:'cubic-bezier(.2,.75,.18,1)'});
  }
  const ratio=Math.min(devicePixelRatio||1,2);
  el.width=el.height=440*ratio;
  ctx.setTransform(ratio,0,0,ratio,220*ratio,220*ratio);
  const dialog=el.closest<HTMLDialogElement>("dialog");
  const seeds=cheeseParticles();
  const tau=Math.PI*2;
  const colors=['#35c3be','#9480fc','#fbbd46','#ea77a3','#68b94c','#50a5ff'];
  const disc=(x:number,y:number,r:number,color:string,alpha:number)=>{
   ctx.globalAlpha=alpha;ctx.fillStyle=color;
   ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  };
  let frame=0,previous=0,t=0,drift=0,energy=0,inward=0,outward=0;
  let stillFrame='';
  const draw=(now:number)=>{
   frame=requestAnimationFrame(draw);
   if(document.hidden||dialog?.dataset.focused==='true'||now-previous<32)return;
   const {phase:mode,beat}=state.current;
   const moving=!reduce?.matches&&mode!=='paused';
   const dark=document.documentElement.dataset.theme==='dark';
   const key=mode+dark;
   if(!moving&&key===stillFrame)return;
   stillFrame=moving?'':key;
   const dt=Math.min(50,now-previous)/1000;previous=now;
   const ease=moving?1-Math.exp(-dt*7):1;
   inward+=((mode==='thinking'?1:0)-inward)*ease;
   outward+=((mode==='speaking'?1:0)-outward)*ease;
   energy+=((moving?Math.exp(-Math.max(0,now-beat)/420):0)-energy)*ease;
   if(moving){t+=dt*(1+inward*.85);drift=(drift+dt*(outward-inward)*.32+1)%1;}
   const gold=dark?'#ffd36a':'#de8a0b';
   const pulse=Math.sin(t*2.1);
   ctx.clearRect(-220,-220,440,440);
   ctx.globalAlpha=1;
   const aura=ctx.createRadialGradient(0,0,12,0,0,207);
   aura.addColorStop(0,dark?'#ffbf382b':'#ffcb4936');
   aura.addColorStop(.48,dark?'#ffca5810':'#ffc8350d');
   aura.addColorStop(.76,dark?'#9983fa0b':'#7164dd08');
   aura.addColorStop(1,'#9183ff00');
   ctx.fillStyle=aura;ctx.fillRect(-220,-220,440,440);

   // A tilted star field. During retrieval the dust spirals inward;
   // on playback it travels in the opposite direction.
   for(let i=0;i<370;i++){
    const u=(i*.61803399+drift)%1;
    const a=(i%4)*tau/4+i*.017+t*.12+u*2.6+Math.sin(i*17)*.24;
    const r=66+u*146;
    const x=r*Math.cos(a),y=r*Math.sin(a)*.86;
    const light=(.5+.48*Math.cos(i*31+t*1.8))*Math.sin(Math.PI*u);
    disc(x,y,i%13===0?1.45:.74,i%3?gold:colors[i%5],light*.7);
   }

   // Offset each ribbon slightly so the wave travels across the halo.
   const radius=118+4*pulse+energy*13-inward*19;
   const amplitude=5+energy*15+outward*9;
   ctx.save();ctx.rotate(-.24);
   for(let band=0;band<14;band++){
    const shift=band/13;
    ctx.beginPath();
    for(let j=0;j<=160;j++){
     const a=tau*j/160;
     const wave=Math.sin(a*3+t*1.5+shift*2)*amplitude
        +Math.sin(a*5-t*2+shift*4)*(4+4*outward);
     const r=radius+(shift-.5)*32+wave;
     const x=r*Math.cos(a),y=r*Math.sin(a)*(.77+.08*shift);
     if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.globalAlpha=.18+.13*Math.abs(shift-.5);
    ctx.strokeStyle=band<8?gold:band<11?(dark?'#ff9672':'#ed8851'):colors[1];
    ctx.lineWidth=.85;ctx.stroke();
   }
   // Small satellites use the same color families as the graph categories.
   for(let i=0;i<6;i++){
    const a=i*tau/6+t*.16;
    const radius=170+Math.sin(t+i*8)*8-20*inward;
    const color=colors[i];
    const x=radius*Math.cos(a),y=radius*Math.sin(a)*.83;
    const size=4.3+Math.sin(a)*1.6;
    ctx.strokeStyle=color;ctx.lineWidth=1;ctx.globalAlpha=.58;
    ctx.beginPath();ctx.ellipse(0,0,radius,radius*.83,0,a-.48,a);ctx.stroke();
    disc(x,y,size*2.4,color,.12);disc(x,y,size*1.55,color,.24);disc(x,y,size,color,1);
    disc(x-size*.25,y-size*.3,size*.26,'#ffffff',.82);
   }
   ctx.restore();

   const scale=1.22+energy*.12+.025*pulse-inward*.13;
   const sheen=Math.sin(t*1.2)*58;
   for(let i=0;i<seeds.length;i++){
    const seed=seeds[i];
    const p=particleTarget('cheese',i,seeds.length,t*1000,seed);
    const glow=Math.exp(-((p.x-sheen)**2)/120);
    const color=seed.tone===0?(dark?'#fff2ba':'#f5ac1c'):dark?'#ffc343':'#e9940d';
    disc(p.x*scale,p.y*scale,1.48+p.z*.5+glow*.32,color,.82+.18*glow);
   }
   ctx.globalAlpha=1;
  };
  frame=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(frame);
 },[]);
 return <canvas className="call-orb" ref={canvas} aria-hidden="true"/>;
}
