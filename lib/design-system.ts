import {productControlsCss} from './product-controls-css';
/** Shared product primitives used by the application and the isolated graph document. */
export const productFontFamily='-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const productThemes={
 light:{
  bg:'#faf9f6',surface:'#ffffff',elevated:'#fffffff7',soft:'#f1f0eb',selected:'#ffffff',
  text:'#24231f',body:'#514f48',muted:'#6a685f',line:'#e6e4dd',chrome:'#ffffffed',
  accent:'#f8cc5c',accentText:'#78580f',accentSoft:'#fff4d7',onAccent:'#322608',
  error:'#a9423b',success:'#327158',actionBorder:'#dfddd5',actionHover:'#f6f5f1',focusRing:'#896312',
  chromeShadow:'0 3px 14px #342b160d',sheetShadow:'0 -8px 40px #342b160b',
  shadow:'0 1px 3px #342b1606,0 14px 38px #342b160a'
 },
 dark:{
  bg:'#141415',surface:'#1e1e20',elevated:'#222224f7',soft:'#2b2b2e',selected:'#414143',
  text:'#f4f3ee',body:'#d1cfc8',muted:'#a9a79f',line:'#ffffff1c',chrome:'#212123ed',
  accent:'#f4ce72',accentText:'#f0cf83',accentSoft:'#f4ce721a',onAccent:'#30250a',
  error:'#f3a59f',success:'#8bd5ae',actionBorder:'#ffffff26',actionHover:'#303032',focusRing:'#f0cf83',
  chromeShadow:'0 4px 20px #0003',sheetShadow:'0 -8px 40px #0002',
  shadow:'0 1px 0 #ffffff06 inset,0 16px 44px #0003'
 },
} as const;
const variables=(theme:typeof productThemes.light|typeof productThemes.dark)=>Object.entries(theme).map(([key,value])=>'--ui-'+key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+':'+value+';').join('');
export const productDesignCss=`
:root{
 --ui-font:${productFontFamily};--ui-text-xs:11px;--ui-text-sm:12px;--ui-text-label:13px;--ui-text-body:14px;--ui-text-section:18px;--ui-text-title:28px;
 --ui-weight-body:400;--ui-weight-control:500;--ui-weight-heading:600;--ui-leading-body:1.75;--ui-leading-reading:1.85;--ui-leading-heading:1.4;
 --ui-motion-fast:160ms;--ui-press-scale:.98;
 --ui-radius-control:12px;--ui-radius-card:18px;--ui-radius-panel:22px;--ui-control-height:40px;
 --ui-action-height:44px;--ui-action-radius:14px;--ui-action-icon:18px;--ui-action-font:14px;--ui-action-padding:16px;--ui-action-gap:8px;
 --ui-action-shadow:inset 0 0 0 1px var(--ui-action-border),0 1px 2px #241c0a06;
 --ui-space-1:4px;--ui-space-2:8px;--ui-space-3:12px;--ui-space-4:16px;--ui-space-5:20px;--ui-space-6:24px;--ui-space-8:32px;
 ${variables(productThemes.light)}
}
html[data-theme=light]{${variables(productThemes.light)}}
html[data-theme=dark]{${variables(productThemes.dark)}}
@media(max-width:650px){:root{
 --ui-text-xs:12px;--ui-text-sm:13px;--ui-text-label:14px;--ui-text-body:16px;--ui-text-section:20px;--ui-text-title:26px;
 --ui-radius-control:14px;--ui-radius-card:20px;--ui-radius-panel:26px;--ui-control-height:44px;
 --ui-action-height:48px;--ui-action-radius:15px;--ui-action-icon:19px;--ui-action-font:15px
}}

/* Keep shape, focus and press feedback independent of the action's meaning. */
.app-action,.app-icon-button,.app-segmented>button{
 box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;
 gap:var(--ui-action-gap);border:0;border-radius:var(--ui-action-radius);color:var(--ui-text);
 font:var(--ui-weight-control) var(--ui-action-font)/1.45 var(--ui-font);text-decoration:none;text-align:center;
 cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
 transition:background-color var(--ui-motion-fast),color var(--ui-motion-fast),transform var(--ui-motion-fast),box-shadow var(--ui-motion-fast),opacity var(--ui-motion-fast)
}
.app-action{min-height:var(--ui-action-height);padding:10px var(--ui-action-padding)}
.app-action[data-size=small]{min-height:var(--ui-control-height);padding:7px 12px;font-size:var(--ui-text-label);border-radius:var(--ui-radius-control)}
:where(.app-icon-button){flex:none;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;background:transparent}
.app-action,.app-icon-button[data-emphasis=secondary]{background:var(--ui-surface);box-shadow:var(--ui-action-shadow)}
.app-action :where(svg),:where(.app-icon-button) svg{width:var(--ui-action-icon);height:var(--ui-action-icon);flex:none}
.app-action[data-emphasis=primary]{background:var(--ui-text);color:var(--ui-bg);box-shadow:none}
.app-action[data-emphasis=accent]{background:var(--ui-accent);color:var(--ui-on-accent);box-shadow:inset 0 0 0 1px #78540a13;font-weight:600}
.app-action[data-emphasis=quiet]{background:transparent;box-shadow:none;color:var(--ui-body)}
.app-action[data-emphasis=destructive]{color:var(--ui-error)}
.app-action[data-emphasis=confirm-destructive]{background:var(--ui-error);color:var(--ui-bg);box-shadow:none}
.app-segmented{display:inline-flex;align-items:stretch;gap:4px;padding:4px;border-radius:var(--ui-action-radius);background:var(--ui-soft)}
.app-segmented>button{min-width:44px;min-height:calc(var(--ui-action-height) - 8px);padding:6px 14px;gap:6px;color:var(--ui-muted);font-size:var(--ui-text-label);background:transparent;border-radius:calc(var(--ui-action-radius) - 4px)}
.app-segmented>button:is([aria-pressed=true],[aria-selected=true],[aria-current=page]){background:var(--ui-selected);color:var(--ui-text);font-weight:600;box-shadow:0 1px 3px #211c1110}
@media(max-width:650px),(pointer:coarse){
 .app-segmented>button,.app-action[data-size=small]{min-height:44px}
}
@media(hover:hover){
 .app-action:where(:not([data-emphasis]),[data-emphasis=secondary],[data-emphasis=destructive]):hover:not(:disabled),.app-icon-button[data-emphasis=secondary]:hover:not(:disabled){background:var(--ui-action-hover)}
 .app-action[data-emphasis=quiet]:hover:not(:disabled),.app-icon-button:where(:not([data-emphasis])):hover:not(:disabled){background:var(--ui-soft);color:var(--ui-text)}
 .app-action:is([data-emphasis=primary],[data-emphasis=accent],[data-emphasis=confirm-destructive]):hover:not(:disabled){opacity:.92}
 .app-segmented>button:hover:not(:disabled){color:var(--ui-text)}
}
:is(.app-action,.app-icon-button,.app-segmented>button):active:not(:disabled){transform:scale(var(--ui-press-scale));opacity:.84}
:is(.app-action,.app-icon-button,.app-segmented>button):disabled{opacity:.5;cursor:default}
:is(.app-action,.app-icon-button,.app-segmented>button)[aria-busy=true]{cursor:wait}
:is(.app-action,.app-icon-button,.app-segmented>button):focus-visible{outline:2px solid var(--ui-focus-ring);outline-offset:3px}
.app-segmented>button:focus-visible{outline-offset:-2px}
.app-menu{box-sizing:border-box;padding:6px;border:1px solid var(--ui-line);border-radius:16px;background:var(--ui-surface);color:var(--ui-text);box-shadow:var(--ui-chrome-shadow);overscroll-behavior:contain}
.app-menu-item{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:12px 14px;border:0;border-radius:10px;background:transparent;color:var(--ui-text);font:500 14px/1.5 var(--ui-font);text-align:left;touch-action:manipulation;cursor:pointer;transition:background var(--ui-motion-fast),opacity var(--ui-motion-fast)}
.app-menu-item:hover,.app-menu-item:focus-visible{background:var(--ui-soft)}
.app-menu-item:focus-visible{outline:2px solid var(--ui-focus-ring);outline-offset:-2px}
.app-menu-item:active{opacity:.7}.app-menu-item:disabled{opacity:.45;cursor:default}
@media(prefers-reduced-motion:reduce){
 .app-action,.app-icon-button,.app-segmented>button,.app-menu-item{transition:none}
 :is(.app-action,.app-icon-button,.app-segmented>button):active:not(:disabled){transform:none}
}
@media(forced-colors:active){
 .app-action,.app-icon-button[data-emphasis=secondary],.app-segmented>button:is([aria-pressed=true],[aria-selected=true],[aria-current=page]){outline:1px solid ButtonText;outline-offset:-1px}
 :is(.app-action,.app-icon-button,.app-segmented>button):focus-visible{outline:2px solid Highlight;outline-offset:2px}
}
${productControlsCss}`;
