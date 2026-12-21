'use client';
import {useText} from '../language';
import {BrandLoader} from '../brand-loader';
/** Used on both sides of the server/iframe boundary; never leave an empty workspace. */
export function GraphLoading(){const tr=useText();return <section role="status" aria-live="polite" aria-label={tr("正在加载你的芝士星群…")} style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:16,color:'var(--ui-muted)',pointerEvents:'none'}}><BrandLoader/><p>{tr("正在加载你的芝士星群…")}</p></section>;}
