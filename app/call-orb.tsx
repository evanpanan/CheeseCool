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
  // Soft light is baked once per hue rather than blurring every particle.
  const lights=new Map<string,HTMLCanvasElement>();
  function light(x:number,y:number,r:number,color:string,alpha:number){
   let sprite=lights.get(color);
   if(!sprite){
    sprite=document.createElement('canvas');
    sprite.width=sprite.height=96;
    const g=sprite.getContext('2d')!;
    const fill=g.createRadialGradient(48,48,0,48,48,48);
    fill.addColorStop(0,color);fill.addColorStop(.2,color+'99');
    fill.addColorStop(.55,color+'30');fill.addColorStop(1,color+'00');
    g.fillStyle=fill;g.fillRect(0,0,96,96);lights.set(color,sprite);
   }
   ctx!.globalAlpha=alpha;ctx!.drawImage(sprite,x-r,y-r,2*r,2*r);
  }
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
   const core=78+pulse*2+energy*6-inward*6;
   const tilt=-.34+.09*Math.sin(t*.41)+outward*.24;
   const pitch=.44+Math.sin(t*.6)*.06+inward*.48+outward*.2;
   const cp=Math.cos(pitch),sp=Math.sin(pitch);
   const focus=dark?'#84e4ff':'#188db9';
   light(-34,-6,185,'#9870ff',dark?.32:.13);
   light(28,0,174,'#ffac34',dark?.36:.18);
   // Dust falls towards the core, then rides the outgoing wavefront.
   for(let i=0;i<460;i++){
    const u=(i*.61803399+drift)%1;
    const a=i*2.13+t*.08+u*1.8;
    const r=70+u*146;
    const z=Math.cos(i*96.7+t*.25);
    const x=r*Math.cos(a),y=r*Math.sin(a)*(.83+.15*z);
    const intensity=(.54+.44*Math.cos(i*31+t*1.8))*Math.sin(Math.PI*u);
    const color=i%3?gold:colors[i%5];
    if(i%23===0)light(x,y,7,color,intensity*.5);
    disc(x,y,.68+.31*z+(i%23===0?.6:0),color,intensity*.92);
   }

   // Project both halves of a warped disk separately, with the glass
   // sphere occluding the far side. Positive depth is closer to the eye.
   const disk=(front:boolean)=>{
    ctx.save();ctx.rotate(tilt);
    ctx.globalCompositeOperation=dark?'lighter':'source-over';
    const offset=front?0:Math.PI;
    const spectrum=ctx.createLinearGradient(-165,0,165,0);
    spectrum.addColorStop(0,focus);
    spectrum.addColorStop(.33,dark?'#bd90ff':'#7651ee');
    spectrum.addColorStop(.58,dark?'#ff9473':'#e44981');
    spectrum.addColorStop(1,gold);
    ctx.strokeStyle=spectrum;
    for(let band=0;band<23;band++){
     const q=band/22;
     const base=102+q*72-13*inward+energy*6;
     ctx.beginPath();
     for(let j=0;j<=112;j++){
      const a=offset+Math.PI*j/112;
      const wave=Math.sin(3*a-t*1.35+q*4)*(6+energy*9+outward*8)
        +Math.cos(5*a+t*1.8-q*3)*(3+outward*3);
      const r=base+wave*.63;
      const lift=wave+Math.sin(q*tau)*7;
      const v=r*Math.sin(a),z=v*cp+lift*sp;
      const k=820/(820-z);
      const x=r*Math.cos(a)*k,y=(v*sp-lift*cp)*k;
      if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
     }
     ctx.lineWidth=band%7===0?1.2:.57;
     ctx.globalAlpha=(front?.42:.28)*(.38+.62*Math.sin(q*Math.PI));
     ctx.stroke();
    }
    for(let i=0;i<6;i++){
     const a=(i*tau/6+.3+t*(.24+.035*(i%3)))%tau;
     if((a<Math.PI)!==front)continue;
     const color=colors[i];
     const r=163+Math.sin(i*13)*20-inward*18;
     const lift=20*Math.sin(i*2+t*.6);
     const k=820/(820-r*Math.sin(a)*cp-lift*sp);
     const x=r*Math.cos(a)*k,y=(r*Math.sin(a)*sp-lift*cp)*k;
     for(let j=24;j>0;j--){
      const b=a-j*.019,depth=820/(820-r*Math.sin(b)*cp-lift*sp);
      disc(r*Math.cos(b)*depth,(r*Math.sin(b)*sp-lift*cp)*depth,
       (1.65-.05*j)*depth,color,(1-j/25)*.78);
     }
     light(x,y,k*21,color,.84);
     disc(x,y,k*4.3,color,1);disc(x-k,y-k,k*1.85,'#ffffff',.96);
    }
    ctx.restore();
   };
   disk(false);

   const shell=ctx.createRadialGradient(-12,-17,0,0,0,core);
   shell.addColorStop(0,dark?'#422b32':'#fff8ce');
   shell.addColorStop(.64,dark?'#19142d':'#fffcf4');
   shell.addColorStop(.92,dark?'#282146':'#ece6fa');
   shell.addColorStop(1,dark?'#6a4672':'#efd6df');
   ctx.globalAlpha=1;ctx.fillStyle=shell;
   ctx.beginPath();ctx.arc(0,0,core,0,tau);ctx.fill();
   light(0,0,core,'#ffab27',dark?.25:.18);
   // A narrow caustic sweeps around the edge of the core.
   const rim=ctx.createLinearGradient(-core,-core,core,core);
   rim.addColorStop(0,focus);rim.addColorStop(.32,'#b78afa');rim.addColorStop(.62,'#ffa778');rim.addColorStop(1,gold);
   ctx.strokeStyle=rim;ctx.lineWidth=1.4;ctx.stroke();
   for(let i=0;i<2;i++){
    const a=t*.55+Math.PI*i;
    const x=core*Math.cos(a),y=core*Math.sin(a);
    light(x,y,18,i?focus:gold,.78);disc(x,y,1.7,'#ffffff',1);
   }
   if(outward>.01){
    for(let i=0;i<2;i++){
     const u=(t*.52+i*.5)%1;
     ctx.strokeStyle=focus;ctx.lineWidth=1.1;
     ctx.globalAlpha=outward*(1-u)*.64;
     ctx.beginPath();ctx.arc(0,0,core+u*116,0,tau);ctx.stroke();
    }
   }

   const scale=core/69;
   const sheen=Math.sin(t*1.2)*58;
   for(let i=0;i<seeds.length;i++){
    const seed=seeds[i];
    const p=particleTarget('cheese',i,seeds.length,t*1000,seed);
    const glow=Math.exp(-((p.x-sheen)**2)/120);
    const color=seed.tone===0?(dark?'#fff2ba':'#f5ac1c'):dark?'#ffc343':'#e9940d';
    disc(p.x*scale,p.y*scale,1.48+p.z*.5+glow*.32,color,.82+.18*glow);
   }
   ctx.globalAlpha=1;
   disk(true);
  };
  frame=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(frame);
 },[]);
 return <canvas className="call-orb" ref={canvas} aria-hidden="true"/>;
}
