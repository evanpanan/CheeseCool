'use client';

import {useText} from '@/app/language';
import { useEffect, useRef, useState } from 'react';

export function WelcomeFilm({onError}: {onError: () => void}) {
  const tr=useText();

  const videoRef = useRef<HTMLVideoElement>(null);
  const manualPlay = useRef<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const video = videoRef.current!;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean}}).connection;
    let visible = false;
    const sync = () => {
      const shouldPlay = manualPlay.current ?? (!motion.matches && !connection?.saveData);
      if (visible && !document.hidden && shouldPlay) {
        // Autoplay can be blocked even when muted. The play button stays available.
        if (video.paused) void video.play().catch(() => {});
      } else {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(video);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
      video.pause();
    };
  }, []);

  function togglePlayback() {
    const video = videoRef.current!;
    manualPlay.current = video.paused;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }

  useEffect(() => {
    if (!expanded) return;
    const onExit = () => { if (!document.fullscreenElement) setExpanded(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onExit(); };
    document.addEventListener('fullscreenchange', onExit);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onExit);
      document.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  function toggleFullscreen() {
    // Fill the viewport even if the browser declines or delays system fullscreen.
    const frame = videoRef.current!.parentElement!;
    if (expanded && document.fullscreenElement === frame) {
      void document.exitFullscreen().catch(() => setExpanded(false));
      return;
    }
    setExpanded(!expanded);
    if (!expanded && document.fullscreenEnabled) {
      void frame.requestFullscreen().catch(() => {});
    }
  }

  return <div className="welcome-film" data-expanded={expanded} data-playing={playing}>
    <video ref={videoRef} className="welcome-film-video" width="1280" height="720"
      aria-label="CheeseCool 宣传片，30 秒。收藏网页、视频和笔记，AI 将相关收藏连成星群，可提问并分享。"
      poster="/cheesecool-universe-v4.webp" src="/cheesecool-universe-v4.mp4"
      preload="none" muted={muted} loop playsInline
      onPlaying={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={onError}/>
    <div className="welcome-film-tools">
      <button onClick={togglePlayback} aria-label={playing ? tr("暂停宣传片") : tr("播放宣传片")}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <path d={playing ? 'M5.5 5h4.5v14H5.5zm8.5 0h4.5v14H14z' : 'M6 4v16l14-8z'}/>
        </svg>
      </button>
      <button onClick={() => setMuted(!muted)} aria-label={muted ? tr("打开配乐") : tr("静音")}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
          <path d="M3 9h4l5-4v14l-5-4H3z"/>
          <path d={muted ? 'm16 10 5 5m0-5-5 5' : 'M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14'}/>
        </svg>
      </button>
      <button onClick={toggleFullscreen} aria-label={expanded ? tr("退出全屏") : tr("全屏观看")}>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor">
          <path d={expanded ? 'M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5' : 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5'}/>
        </svg>
      </button>
    </div>
  </div>;
}
