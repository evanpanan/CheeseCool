'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Brand, CheeseMark, Icon } from './icons';
import { AiSignal } from './ai-signal';
import { ThemeSwitch } from './theme-switch';
import { prefersReducedMotion, useReducedMotion } from './use-reduced-motion';
import { AuthForm } from './auth/auth-form';
import { WelcomeFilm } from './welcome-film';
import './welcome.css';
const symbols = {
  play: 'M7 5.5v13L18 12z',
  pause: 'M8 5v14M16 5v14',
  forward: 'M4.5 12h15m-6-6 6 6-6 6',
  pointer: 'M5 5l5.5 15 2-6 6-2zM4 1v1m-3 2h1m6-1 1-1M3 8l-1 1m11 5 6 6',
};
function WelcomeIcon({ name }: { name: keyof typeof symbols }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth={name==='pause'?2.5:1.7}><path d={symbols[name]}/></svg>;
}

export function WelcomeHeader({login=false}:{login?:boolean}) {
  return <header className="welcome-header"><Link href="/" aria-label="CheeseCool 首页"><Brand/></Link><nav><ThemeSwitch/><Link className="app-action welcome-nav-link" href={login?'/':'/login'}>{login?'返回首页':'登录'}</Link></nav></header>;
}
const stages=[{title:'存下心动的瞬间',desc:'文章、视频、工具。一个链接，就能收藏。'},{title:'让 AI 帮你理清思路',desc:'提取摘要与主题，让每份收藏都有迹可循。'},{title:'看见灵感之间的联系',desc:'从一个想法出发，在芝士库里遇见更多可能。'}];
export function ProductDemo({compact=false}:{compact?:boolean}) {
  const reducedMotion = useReducedMotion();
  const [stage,setStage]=useState(0);
  const [selected,setSelected]=useState('AI Agent');
  // A manual pause persists. Enabling reduced motion cancels any previous opt-in;
  // Play still works on request, switching static slides without animations.
  const [playOverride, setPlaying] = useState<boolean | null>(null);
  const playing = playOverride ?? !reducedMotion;
  useEffect(() => {
    if (reducedMotion) setPlaying(previous => previous === true ? null : previous);
  }, [reducedMotion]);
  useEffect(()=>{
    if(!playing) return;
    const timer=setInterval(()=>setStage(value=>(value+1)%stages.length),4200);
    return ()=>clearInterval(timer);
  },[playing]);
  return <section className={`product-demo ${compact?'compact':''}`} data-playing={playing} aria-label="CheeseCool 产品演示">
    <div className="demo-chrome"><span><AiSignal size={18} state={stage===0?'idle':stage===1?'thinking':'connected'}/>我的芝士库</span><button className="app-icon-button" onClick={()=>setPlaying(!playing)} aria-label={playing?'暂停产品演示':'播放产品演示'}><WelcomeIcon name={playing?'pause':'play'}/></button></div>
    <div className="demo-scene" data-stage={stage}>
      <div className="demo-grid"/>
      <div className="demo-capture"><span className="demo-source"><CheeseMark size={28}/></span><div><small>刚发现一个好东西</small><strong>让 AI 成为你的第二大脑</strong><span>article.design / ideas</span></div><Icon name="plus" size={22}/></div>
      <div className="demo-summary"><span className="demo-ai-caption"><AiSignal state="thinking" size={17}/>AI 整理</span><strong>把收藏，变成自己的芝士。</strong><p>用智能体连接信息、记忆与行动，让每次阅读都有新的收获。</p><div><i>人工智能</i><i>知识管理</i></div></div>
      <svg className="demo-edges" viewBox="0 0 600 400" preserveAspectRatio="none" aria-hidden="true"><path d="M300 176 108 96 138 252 300 176 456 80 492 244 300 176 324 288 492 244M108 96 456 80M138 252 324 288"/></svg>
      <div className="demo-network">{['AI Agent','灵感捕捉','第二大脑','知识管理','设计思维','自动化'].map((name,index)=><button key={name} aria-pressed={selected===name} className={`demo-node node-${index} ${selected===name?'selected':''}`} onClick={()=>{setSelected(name);setPlaying(false);setStage(2);}}><span><CheeseMark size={index===0?40:25}/></span><b>{name}</b></button>)}</div>
      <div className="demo-selected"><Icon name="link" size={15}/>{selected} <span>发现新的关联</span></div>
    </div>
    <div className="app-segmented demo-timeline" role="group" aria-label="演示步骤">{stages.map((item,index)=><button key={item.title} onClick={()=>{setStage(index);setPlaying(false);}} aria-pressed={stage===index}><span>0{index+1}</span>{['收藏','整理','连接'][index]}</button>)}</div>
    <div className="demo-caption" aria-live="off"><strong>{stages[stage].title}</strong><p>{stages[stage].desc}</p></div>
  </section>;
}
// Fixed positions and phases keep server rendering and hydration identical.
const stars = Array.from({length: 48}, (_, i) => (
  <i key={i} style={{
    left: `${((i * 7549 + 500) % 10000) / 100}%`,
    top: `${((i * 5698 + 1200) % 10000) / 100}%`,
    animationDuration: `${16 + (i * 7) % 17}s`,
    animationDelay: `-${((i * 137) % 310) / 10}s`
  }}/>
));

export function WelcomePage({demoHref='/login'}:{demoHref?:string}) {
  const [showcase, setShowcase] = useState<'film' | 'demo' | 'fallback'>('film');
  const film = showcase === 'film';
  useEffect(() => {
    if (showcase === 'demo') {
      document.getElementById('how-it-works')?.scrollIntoView({behavior:prefersReducedMotion()?'instant':'smooth',block:'nearest'});
    }
  }, [showcase]);
  return <div className="welcome-page">
    <div className="welcome-sky" aria-hidden="true">{stars}</div>
    <WelcomeHeader/>
    <main className="welcome-main">
      <section className="welcome-copy">
        <div className="welcome-eyebrow"><span/>你的 AI 知识库</div>
        <h1>把收藏<br/>连成<span>星群<svg viewBox="0 0 280 18" aria-hidden="true"><path d="M4 13Q140-4 276 9"/></svg></span>。</h1>
        <p>收藏网页、视频和笔记，让 AI 自动整理。<br/>向收藏提问，用一个链接分享整片星群。</p>
        <div className="welcome-cta">
          <Link className="app-action welcome-primary" data-emphasis="accent" href="/login">
            开始我的芝士库<WelcomeIcon name="forward"/>
          </Link>
          {showcase !== 'fallback' && <button className="app-action welcome-swap" aria-controls="how-it-works"
            onClick={() => setShowcase(film ? 'demo' : 'film')}>
            <WelcomeIcon name={film ? 'pointer' : 'play'}/>
            {film ? '互动演示' : '观看宣传片'}
          </button>}
        </div>
      </section>
      <div id="how-it-works" className="welcome-showcase">
        {film ? <WelcomeFilm onError={() => setShowcase('fallback')}/> : <ProductDemo/>}
        {demoHref!='/login' && <Link className="app-action demo-enter" data-emphasis="quiet" href={demoHref}>直接探索演示芝士库</Link>}
      </div>
    </main>
    <footer className="welcome-footer">
      <span>CheeseCool · 为好奇心留一点空间。</span>
      <a href="https://svs.gsfc.nasa.gov/4720/" target="_blank" rel="noopener noreferrer">月球贴图 · NASA’s Scientific Visualization Studio</a>
    </footer>
  </div>;
}
export function AuthPage({callbackError=false}:{callbackError?:boolean}) {
  return <div className="welcome-page auth-page"><WelcomeHeader login/><main className="auth-layout"><section className="auth-card" aria-label="登录芝士库"><AuthForm callbackError={callbackError}/></section></main></div>;
}
