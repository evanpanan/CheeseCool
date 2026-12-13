import {productControlsCss} from './product-controls-css';
/** Shared product primitives used by the application and the isolated graph document. */
export const productFontFamily='-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const productThemes={
 light:{bg:'#fafafa',surface:'#ffffff',elevated:'#ffffff',soft:'#f3f3f3',selected:'#ffffff',text:'#242424',body:'#4a4a4a',muted:'#686868',line:'#e3e3e3',chrome:'#ffffffeb',chromeShadow:'0 4px 24px #00000008',sheetShadow:'0 -8px 40px #00000008',accent:'#f2cb66',accentText:'#806329',accentSoft:'#faf4e5',onAccent:'#302817',error:'#ad4948',success:'#39785d',shadow:'0 1px 0 #fff inset,0 12px 36px #00000008'},
 dark:{bg:'#111116',surface:'#191b23',elevated:'#191b23f5',soft:'#242731',selected:'#363945',text:'#eef0f6',body:'#c6cbd5',muted:'#969faf',line:'#ffffff16',chrome:'#20222ce8',chromeShadow:'0 6px 24px #00000026,0 1px 0 #ffffff0a inset',sheetShadow:'0 -8px 40px #00000024',accent:'#efd18a',accentText:'#dfcb94',accentSoft:'#efd18a10',onAccent:'#302817',error:'#efa5a3',success:'#8bc9aa',shadow:'0 1px 0 #ffffff06 inset,0 16px 48px #00000030'},
} as const;
const variables=(theme:typeof productThemes.light|typeof productThemes.dark)=>Object.entries(theme).map(([key,value])=>'--ui-'+key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+':'+value+';').join('');
export const productDesignCss=`
:root{--ui-font:${productFontFamily};--ui-text-xs:11px;--ui-text-sm:12px;--ui-text-label:13px;--ui-text-body:14px;--ui-text-section:18px;--ui-text-title:28px;--ui-weight-body:400;--ui-weight-control:500;--ui-weight-heading:600;--ui-leading-body:1.75;--ui-leading-reading:1.85;--ui-motion-fast:160ms;--ui-space-5:20px;--ui-space-8:32px;--ui-leading-heading:1.4;--ui-radius-control:10px;--ui-radius-card:16px;--ui-radius-panel:18px;--ui-control-height:40px;--ui-action-height:44px;--ui-action-radius:13px;--ui-action-icon:17px;--ui-space-1:4px;--ui-space-2:8px;--ui-space-3:12px;--ui-space-4:16px;--ui-space-6:24px;${variables(productThemes.light)}}
html[data-theme=light]{${variables(productThemes.light)}}
html[data-theme=dark]{${variables(productThemes.dark)}}
.app-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--ui-action-height);padding:10px 14px;border:0;border-radius:var(--ui-action-radius);background:var(--ui-soft);color:var(--ui-text);font:500 13px/20px var(--ui-font);text-decoration:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .16s,opacity .16s,background .16s}
.app-icon-button{display:inline-grid;place-items:center;flex:none;min-width:44px;min-height:44px;border:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:background var(--ui-motion-fast),opacity var(--ui-motion-fast)}
.app-icon-button:active{opacity:.65}.app-icon-button:focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:3px}
.app-menu{box-sizing:border-box;padding:6px;border:1px solid var(--ui-line);border-radius:16px;background:var(--ui-surface);color:var(--ui-text);box-shadow:var(--ui-chrome-shadow);overscroll-behavior:contain}
.app-menu-item{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:12px 14px;border:0;border-radius:10px;background:transparent;color:var(--ui-text);font:500 14px/1.5 var(--ui-font);text-align:left;touch-action:manipulation;cursor:pointer;transition:background var(--ui-motion-fast),opacity var(--ui-motion-fast)}
.app-menu-item:hover,.app-menu-item:focus-visible{background:var(--ui-soft);outline:none}.app-menu-item:active{opacity:.7}.app-menu-item:disabled{opacity:.45;cursor:default}
.app-action svg{width:var(--ui-action-icon);height:var(--ui-action-icon);flex:none}
.app-action[data-emphasis=primary]{background:var(--ui-text);color:var(--ui-bg)}
.app-action[data-emphasis=destructive]{color:var(--ui-error)}
.app-action[data-emphasis=confirm-destructive]{background:var(--ui-error);color:var(--ui-bg)}
.app-action:active{transform:scale(.97);opacity:.8}
.app-action:focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:3px}
@media(max-width:650px){:root{--ui-text-xs:12px;--ui-text-sm:13px;--ui-text-label:14px;--ui-text-body:16px;--ui-text-section:20px;--ui-text-title:26px;--ui-radius-control:14px;--ui-radius-card:20px;--ui-radius-panel:28px;--ui-control-height:48px;--ui-action-height:52px;--ui-action-radius:16px;--ui-action-icon:19px}.app-action{font-size:15px;gap:9px;padding:14px 16px}}
@media(prefers-reduced-motion:reduce){.app-action,.app-icon-button,.app-menu-item{transition:none}.app-action:active{transform:none}}
${productControlsCss}`;
