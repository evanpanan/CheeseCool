'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Capture and maintenance can overlap. Share their refresh budget and back off
// while a slow job is still running. Never disturb a background tab.
let lastRefresh = 0;
export function RefreshCollection({ until }: { until: number }) {
  const router = useRouter();
  useEffect(() => {
    let delay = 3500;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const now = Date.now();
      if (document.visibilityState === 'visible' && now - lastRefresh >= 3000) {
        lastRefresh = now;
        router.refresh();
      }
      delay = Math.min(12000, delay * 1.5);
      if (until > now) timer = setTimeout(tick, Math.min(delay, until - now));
    }
    if (until <= Date.now()) return;
    timer = setTimeout(tick, Math.min(delay, until - Date.now()));
    return () => clearTimeout(timer);
  }, [router, until]);
  return null;
}
