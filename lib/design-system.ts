/** Shared product primitives used by the application and the isolated graph document. */
export const productFontFamily='-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
export const productThemes={
 light:{bg:'#f7f8fb',surface:'#ffffff',elevated:'#fffffff5',soft:'#f0f2f7',selected:'#ffffff',text:'#282e3c',body:'#525d70',muted:'#687184',line:'#dfe3ec',chrome:'#ffffffeb',chromeShadow:'0 4px 24px #2630470d',sheetShadow:'0 -8px 40px #2630470a',accent:'#f2cb66',accentText:'#806329',accentSoft:'#faf4e5',onAccent:'#302817',error:'#ad4948',success:'#39785d',shadow:'0 1px 0 #fff inset,0 12px 36px #303b550a'},
 dark:{bg:'#111116',surface:'#191b23',elevated:'#191b23f5',soft:'#242731',selected:'#363945',text:'#eef0f6',body:'#c6cbd5',muted:'#969faf',line:'#ffffff16',chrome:'#20222ce8',chromeShadow:'0 6px 24px #00000026,0 1px 0 #ffffff0a inset',sheetShadow:'0 -8px 40px #00000024',accent:'#efd18a',accentText:'#dfcb94',accentSoft:'#efd18a10',onAccent:'#302817',error:'#efa5a3',success:'#8bc9aa',shadow:'0 1px 0 #ffffff06 inset,0 16px 48px #00000030'},
} as const;
const variables=(theme:typeof productThemes.light|typeof productThemes.dark)=>Object.entries(theme).map(([key,value])=>'--ui-'+key.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())+':'+value+';').join('');
export const productDesignCss=`
:root{--ui-font:${productFontFamily};--ui-text-xs:11px;--ui-text-sm:12px;--ui-text-label:13px;--ui-text-body:14px;--ui-text-section:18px;--ui-text-title:28px;--ui-weight-body:400;--ui-weight-control:500;--ui-weight-heading:600;--ui-leading-body:1.75;--ui-leading-heading:1.4;--ui-radius-control:10px;--ui-radius-card:16px;--ui-radius-panel:18px;--ui-control-height:40px;--ui-action-height:44px;--ui-action-radius:13px;--ui-action-icon:17px;--ui-space-1:4px;--ui-space-2:8px;--ui-space-3:12px;--ui-space-4:16px;--ui-space-6:24px;${variables(productThemes.light)}}
html[data-theme=light]{${variables(productThemes.light)}}
html[data-theme=dark]{${variables(productThemes.dark)}}
.app-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:var(--ui-action-height);padding:10px 14px;border:0;border-radius:var(--ui-action-radius);background:var(--ui-soft);color:var(--ui-text);font:500 13px/20px var(--ui-font);text-decoration:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .16s,opacity .16s,background .16s}
.app-action svg{width:var(--ui-action-icon);height:var(--ui-action-icon);flex:none}
.app-action[data-emphasis=primary]{background:var(--ui-text);color:var(--ui-bg)}
.app-action:active{transform:scale(.97);opacity:.8}
.app-action:focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:3px}
@media(max-width:650px){:root{--ui-text-xs:12px;--ui-text-sm:13px;--ui-text-label:14px;--ui-text-body:16px;--ui-text-section:20px;--ui-text-title:26px;--ui-radius-control:14px;--ui-radius-card:20px;--ui-radius-panel:28px;--ui-control-height:48px;--ui-action-height:52px;--ui-action-radius:16px;--ui-action-icon:19px}.app-action{font-size:15px;gap:9px;padding:14px 16px}}
@media(prefers-reduced-motion:reduce){.app-action{transition:none}.app-action:active{transform:none}}
`;
