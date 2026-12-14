'use client';

import { useEffect, useRef } from 'react';

// Fixed positions and phases keep server rendering and hydration identical.
const stars = Array.from({length: 84}, (_, i) => (
  <i key={i} style={{
    left: `${((i * 7549 + 500) % 10000) / 100}%`,
    top: `${((i * 5698 + 1200) % 10000) / 100}%`,
    animationDuration: `${16 + (i * 7) % 17}s`,
    animationDelay: `-${((i * 137) % 310) / 10}s`
  }}/>
));

export function WelcomeSky() {
  const skyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sky = skyRef.current!;
    const page = sky.parentElement!;
    const points = Array.from(sky.querySelectorAll('i'));
    const enabled = matchMedia('(prefers-reduced-motion:no-preference)');
    let frame = 0, x = 0, y = 0;
    const affected = new Set<HTMLElement>();
    function release(point: HTMLElement) {
      for (const key of ['--dx', '--dy']) point.style.removeProperty(key);
      affected.delete(point);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      affected.forEach(release);
    }
    function paint() {
      frame = 0;
      // Read the drifting anchors before updating the dots, so the offsets never feed back.
      const positions = points.map(point => point.getBoundingClientRect());
      positions.forEach(({left, top, width}, i) => {
        const dx = x - (left + width / 2), dy = y - (top + width / 2);
        const falloff = 1 - Math.hypot(dx, dy) / 160;
        const point = points[i];
        if (!width || falloff <= 0) {
          if (affected.has(point)) release(point);
          return;
        }
        const pull = .36 * falloff;
        point.style.setProperty('--dx', dx * pull + 'px');
        point.style.setProperty('--dy', dy * pull + 'px');
        affected.add(point);
      });
    }
    function move(event: PointerEvent) {
      if (!enabled.matches || event.pointerType !== 'mouse' || document.fullscreenElement ||
          page.querySelector('[data-expanded=true]')) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    const events = new AbortController();
    const options = {signal: events.signal};
    page.addEventListener('pointermove', move, options);
    page.addEventListener('pointerleave', reset, options);
    window.addEventListener('blur', reset, options);
    document.addEventListener('fullscreenchange', reset, options);
    enabled.addEventListener('change', reset, options);
    return () => { events.abort(); reset(); };
  }, []);

  return <div ref={skyRef} className="welcome-sky" aria-hidden="true">
    <div className="welcome-cloud"/>
    {stars}
  </div>;
}
