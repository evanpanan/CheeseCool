'use client';
import {useEffect,useRef} from 'react';
import type {LoaderOrigin} from '@/lib/orbit-handoff';
import { CheeseMark } from './icons';
export function BrandLoader({complete=false}:{complete?:boolean}) {
  const root=useRef<HTMLSpanElement>(null);
  useEffect(()=>{let last:LoaderOrigin|undefined;function remember(){const element=root.current;if(!element?.closest('.app-state,.session-motion.is-arriving'))return;const box=element.querySelector('img')?.getBoundingClientRect();if(box&&box.width>0&&box.height>0)last={x:box.left+box.width/2,y:box.top+box.height/2,size:box.width,capturedAt:Date.now()};if(last)window.__cheesecoolLoaderOrigin={...last,capturedAt:Date.now()};}remember();const timer=setInterval(remember,250);return()=>{remember();clearInterval(timer);if(last)window.__cheesecoolLoaderOrigin={...last,capturedAt:Date.now()};}},[]);
  return <span ref={root} className="brand-loader" data-complete={complete || undefined} aria-hidden="true">
    <CheeseMark size={72}/>
    {complete && <span className="brand-loader-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m5 12 4 4L19 6"/></svg></span>}
  </span>;
}
