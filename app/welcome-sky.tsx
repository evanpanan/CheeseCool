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
    const cloud = sky.querySelector<HTMLElement>('.welcome-cloud')!;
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
      delete cloud.dataset.active;
      affected.forEach(release);
    }
    function paint() {
      frame = 0;
      // Measure the drifting anchors, then bend only their painted dots.
      const bounds = cloud.getBoundingClientRect();
      const positions = points.map(point => point.getBoundingClientRect());
      cloud.style.setProperty('--x', (x - bounds.left) / bounds.width * 100 + '%');
      cloud.style.setProperty('--y', (y - bounds.top) / bounds.height * 100 + '%');
      cloud.dataset.active = '';
      positions.forEach(({left, top, width}, i) => {
        const dx = x - left, dy = y - top;
        const falloff = 1 - Math.hypot(dx, dy) / 220;
        const point = points[i];
        if (!width || falloff <= 0) {
          if (affected.has(point)) release(point);
          return;
        }
        // Shorten and rotate the radius without magnifying the star.
        const force = falloff * falloff;
        const radius = 1 - .85 * force;
        const angle = .58 * force;
        const inward = 1 - radius * Math.cos(angle);
        const twist = radius * Math.sin(angle);
        point.style.setProperty('--dx', dx * inward + dy * twist + 'px');
        point.style.setProperty('--dy', dy * inward - dx * twist + 'px');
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
