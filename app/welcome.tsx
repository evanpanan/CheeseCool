'use client';
import {useText,LanguageSwitch} from '@/app/language';
import { useState } from 'react';
import Link from 'next/link';
import { Brand } from './icons';
import { ThemeSwitch } from './theme-switch';
import { AuthForm } from './auth/auth-form';
import { WelcomeFilm } from './welcome-film';
import { WelcomeSky } from './welcome-sky';
import './welcome.css';

export function WelcomeHeader({login=false}:{login?:boolean}) {
  const tr=useText();

  return <header className="welcome-header"><Link href="/"><Brand/></Link><nav><LanguageSwitch/><ThemeSwitch/><Link className="app-action welcome-nav-link" href={login?'/':'/login'}>{login?tr("返回首页"):tr("登录")}</Link></nav></header>;
}

function StarTrail({className}: {className: string}) {
  return <g className={className}>
    <circle cx="-36" cy="2" r="3"/>
    <circle cx="-19" cy="1" r="5"/>
    <path d="M0 -17Q2 -2 15 0Q2 2 0 17Q-2 2 -15 0Q-2 -2 0 -17Z"/>
  </g>;
}

export function WelcomePage() {
  const tr=useText();

  const [failed, setFailed] = useState(false);
  return <div className="welcome-page">
    <WelcomeSky/>
    <WelcomeHeader/>
    <main className="welcome-main">
      <section className="welcome-copy">
        <div className="welcome-eyebrow"><span/>{tr("你的 AI 知识库")}</div>
        <h1>
          <span>{tr("把收藏")}</span>
          <span>{tr("连成")}<span className="welcome-keyword">{tr("首页星群")}<svg viewBox="0 0 280 18" aria-hidden="true">
            <path className="welcome-arc" pathLength="1" d="M4 13Q140-4 276 9"/>
            <StarTrail className="welcome-arrival"/>
            <StarTrail className="welcome-replay"/>
          </svg></span>{tr('。')}</span>
        </h1>
        <p>{tr("收藏网页、视频和笔记，让 AI 自动整理。")}<br/>{tr("向收藏提问，用一个链接分享整片星群。")}</p>
        <div className="welcome-cta">
          <Link className="app-action welcome-primary" data-emphasis="accent" href="/login">
            {tr("开始我的芝士库")}<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"><path d="M4.5 12h15m-6-6 6 6-6 6"/></svg>
          </Link>
        </div>
      </section>
      <div className="welcome-showcase">
        {failed ? <div className="welcome-film" data-expanded="false">
          <img className="welcome-film-video" src="/cheesecool-universe-v4.webp" alt="CheeseCool · 你的 AI 知识库" width="1280" height="720"/>
        </div> : <WelcomeFilm onError={() => setFailed(true)}/>}
      </div>
    </main>
    <footer className="welcome-footer">
      <span>{tr("CheeseCool · 为好奇心留一点空间。")}</span>
      <a href="https://svs.gsfc.nasa.gov/4720/" target="_blank" rel="noopener noreferrer">{tr("月球贴图 · NASA’s Scientific Visualization Studio")}</a>
    </footer>
  </div>;
}
export function AuthPage({callbackError=false}:{callbackError?:boolean}) {
  const tr=useText();

  return <div className="welcome-page auth-page"><WelcomeHeader login/><main className="auth-layout"><section className="auth-card" aria-label={tr("登录芝士库")}><AuthForm callbackError={callbackError}/></section></main></div>;
}
