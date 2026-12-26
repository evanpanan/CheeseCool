/** Presentation only: keep the reading space and familiar action labels on small screens. */
export const orbitComfortCss=String.raw`
html[data-theme] .panel button.detail-translate{display:inline-flex;align-items:center;justify-content:flex-start;min-height:44px;padding:0 4px;background:transparent;color:var(--ui-accent-text);font-size:13px;border:0}
html[data-theme] .panel button.detail-translate:hover{text-decoration:underline}
.sheet-grip,.sheet-position{display:none}
@media(max-width:650px){
 html .panel.show:has(.sheet-grip){padding-top:22px}
 html .panel .sheet-grip{display:grid;place-items:center;position:absolute;inset:0 auto auto 50%;transform:translateX(-50%);width:96px;height:24px;padding:0;border:0;background:transparent;touch-action:none}
 .sheet-grip::after{content:'';width:38px;height:4px;border-radius:4px;background:var(--ui-muted);opacity:.5}
 .sheet-grip:active::after{opacity:1;width:46px}
 .panel :is(button,a),#material-list button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
 html[data-theme] :is(.panel,#material-list) :is(button,a):active:not(:disabled){opacity:.72}
 #material-list{overscroll-behavior-y:contain;scroll-padding-bottom:calc(88px + env(safe-area-inset-bottom))}
}
@media(max-width:650px) and (max-height:600px){html .panel .sheet-grip{display:none}html .panel.show:has(.sheet-grip){padding-top:10px}}
@media(max-width:650px){
 html[data-theme] .panel .sheet-position button{display:grid;place-items:center;background:transparent;border:none;padding:0;width:36px;min-width:24px;height:44px;font-size:22px;color:inherit}
 .panel[data-detent=peek] .sheet-position{display:flex;align-items:center;min-width:0;overflow:hidden;margin-left:-10px;margin-right:auto;color:var(--ui-muted);font-size:13px;font-variant-numeric:tabular-nums;white-space:pre;user-select:none}
 .panel .detail-title-row,.panel .detail-viewport{translate:var(--sheet-shift,0px) 0}
}
.library-preview{
 position:fixed;z-index:40;pointer-events:none;width:min(390px,calc(100vw - 32px));max-height:42vh;overflow:hidden;
 background:var(--ui-elevated);color:var(--ui-text);font:14px/1.75 var(--ui-font);overflow-wrap:anywhere;
 border:1px solid var(--ui-line);border-radius:16px;padding:16px 18px;box-shadow:var(--ui-chrome-shadow)
}
.library-preview strong{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600}
.library-preview p{margin:6px 0 0;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:7;overflow:hidden;color:var(--ui-body)}
@media(prefers-reduced-motion:no-preference){
 .library-preview,main[data-presentation=list] #material-list:not([hidden]){animation:library-in .15s ease-out}
 @keyframes library-in{from{opacity:0}to{opacity:1}}
}
main[data-presentation=list] #view-controls,main[data-presentation=list] .view-zoom,main[data-presentation=list] #reset,
.library-paging:has(button:disabled:first-child):has(button:disabled:last-child){display:none!important}
#material-list .library-record p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}

.panel .detail-tools{border-bottom:1px solid var(--ui-line);padding-bottom:8px;margin-bottom:2px}
html[data-theme] .panel .detail-pagination .detail-tool{height:54px;min-height:54px;gap:4px}
.detail-tools .detail-tool-label{margin:0;font-size:12px;color:inherit;text-align:center}
.detail-tool[data-copy-count]{position:relative}
.detail-tool[data-copy-count]::after{content:attr(data-copy-count);position:absolute;top:1px;left:calc(50% + 8px);padding:0 3px;font:600 10px/14px var(--ui-font);border-radius:7px;color:var(--ui-accent-text);background:var(--ui-surface);pointer-events:none}

.panel .detail-viewport [data-research-cluster]{width:100%;min-height:44px;margin:0 0 6px}
.detail-source-title{border:1px solid var(--ui-line)}
/* Keep the full hit areas and focus rings inside the panel, even with a long category. */
.panel .detail-header{overflow:visible}
.detail-header .detail-toolbar{margin:0 0 8px;min-height:44px;gap:4px}
.detail-header .detail-toolbar button{flex:none;white-space:nowrap}
.detail-header .detail-toolbar .tag{
 min-width:0;letter-spacing:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis
}
html[data-theme] .panel:not([data-detent=peek]) .detail-toolbar .tag{display:block}
/* The return button takes the category slot, just like “上一条”. */
html[data-theme] .panel .detail-toolbar .search-result-back+.tag{display:none}
.detail-header .detail-toolbar .tag::before{display:inline-block;margin-right:7px;vertical-align:middle}
.detail-header .detail-toolbar [data-close]::after{content:none}
@media(max-width:900px){
 /* Full-width details must sit above the view switch and category controls. */
 main .panel.show{z-index:9}
}
/* Leave room for the summary on shorter desktop windows without shrinking the buttons. */
@media(min-width:901px) and (min-height:501px) and (max-height:680px){
 .panel.show:not([data-search=true]){gap:10px;padding-block:16px}
 .detail-header .detail-toolbar{margin-bottom:4px}
 html[data-theme] .detail-header .detail-title-toggle{margin-top:2px}
}
@media(min-width:651px) and (max-height:500px){
 .panel.show:not([data-search=true]){padding-block:8px;gap:5px;overflow-y:auto}
 .panel:not([data-search=true]) .detail-header{display:flex;flex-wrap:wrap;align-items:center}
 .detail-header .detail-toolbar{flex:0 0 100%;min-width:0;margin-bottom:4px}
 .detail-header .detail-title-row{flex:1 1 100px;align-items:center}
 html[data-theme] .detail-header .detail-title-toggle{margin:0}
 .panel:not([data-search=true]) .detail-viewport{min-height:28px}
 .panel .detail-tools{padding-block:0}
}
.detail-copy-scope{flex:0 0 100%;margin:0;min-width:0;text-align:center;font:400 12px/1.5 var(--ui-font);color:var(--ui-muted)}
html[data-theme] .panel .detail-pagination:has(.detail-copy-scope){row-gap:4px;padding-top:4px}
/* Keep search feedback visible even on the half sheet, without an empty footer. */
.panel[data-search=true]>.detail-toolbar{margin:0;flex:none}
.search-bridge-key{font-size:11px;line-height:1.35;color:var(--ui-muted,var(--muted));margin:0 6px;max-width:42%;text-align:center}
.search-bridge-key::before{content:'';display:inline-block;vertical-align:middle;border-top:2px dashed var(--ui-accent-text);width:14px;margin-right:4px}
.panel[data-search=true] .detail-toolbar:has(.search-bridge-key) button{flex:none}
.panel[data-search=true] .search-result-actions:empty,
#material-list .library-actions:empty{display:none}
.panel[data-search=true]:not(:has([data-search-node])) .detail-header>.search-result-description{display:block}
#material-list .library-heading:has(.library-search-exit)>div:first-child{flex:1 1 110px}
#material-list .library-heading:has(.library-search-exit) h2{
 display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden
}
#material-list .library-search-exit{flex:none;white-space:nowrap;padding-inline:10px}
@media(max-width:650px) and (max-height:600px){
 html[data-theme] .panel[data-search=true][data-detent=peek]{gap:6px;padding-block:8px calc(8px + env(safe-area-inset-bottom))}
 .panel[data-search=true][data-detent=peek] .detail-header h2{-webkit-line-clamp:1}
 .panel[data-search=true][data-detent=peek] .search-result-actions{padding-top:6px}
}
html[data-theme] .search-result-actions [data-search-copy],html[data-theme] .library-actions [data-full-copy]{height:auto;line-height:1.4;padding:6px;white-space:normal}
html[data-theme] :is([data-search-copy],[data-full-copy]) small{display:block;font:400 11px/1.45 var(--ui-font);color:var(--ui-muted)}
html[data-theme] .search-result-actions [data-search-copy]{flex:1.35}
html[data-theme] .search-result-actions [data-search-share]{padding-inline:3px;line-height:1.45}
html[data-theme] .search-result-actions [data-search-ask]{flex:.75;padding-inline:2px}
@media(max-width:360px){
 html[data-theme] .panel .search-result-actions{gap:6px}
 html[data-theme] .panel .search-result-actions button{padding-inline:2px;font-size:12px}
}
html[data-theme] .library-actions{flex-wrap:wrap;max-width:100%}
.detail-viewport:focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:-2px}
@media(max-width:650px){
 html[data-theme] .panel:not([data-search=true]),html[data-theme] .panel.show:not([data-search=true]){gap:12px;padding-top:12px;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
 .panel:not([data-search=true]) .detail-toolbar{margin-bottom:4px;gap:8px}
 html[data-theme] .detail-toolbar [data-close]{flex:none;min-width:44px;min-height:44px}
 .detail-toolbar :is([data-back],.search-result-back){flex:0 1 auto;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;padding-inline:2px}
 html[data-theme] .panel[data-detent=peek] .detail-pagination:has(.detail-copy-scope){row-gap:2px;padding-top:2px}
 html[data-theme] .panel .detail-title-row h2{font-size:21px;line-height:1.4}
 html[data-theme] .panel[data-detent=peek] .detail-title-row h2{font-size:19px;line-height:1.4}
 html[data-theme] .panel .detail-viewport{padding-block:4px 12px;scroll-padding:8px 0 16px}
 html[data-theme] .panel .detail-pagination{padding-top:8px;gap:6px}
 html[data-theme] .panel .detail-pagination .detail-tool{height:50px;min-height:50px;padding-block:4px}
 html[data-theme] .panel .detail-tools{padding-bottom:6px}
 html[data-theme] .panel .detail-page-text{font-size:16px;line-height:1.8}
 html[data-theme] .panel .detail-source-title{margin-bottom:16px;padding:12px 14px}
 /* The graph/list switch must not float over the full-height reader's toolbar. */
 main:has(.panel.show[data-detent=reading]) .workspace-modes{visibility:hidden;pointer-events:none}
}
@media(max-width:650px) and (max-height:620px){
 html[data-theme] .panel.show[data-detent=peek]:not([data-search=true]){gap:6px;padding-block:6px calc(6px + env(safe-area-inset-bottom))}
 html[data-theme] .panel[data-detent=peek] .detail-title-row h2{-webkit-line-clamp:1}
 html[data-theme] .panel[data-detent=peek] .detail-tools{padding-block:0}
 html[data-theme] .panel[data-detent=peek] .detail-copy-scope{font-size:11px}
}
@media(max-width:360px){
 html[data-theme] .panel[data-detent=peek] .detail-title-row h2{font-size:18px}
 html[data-theme] .panel:not([data-search=true]){padding-inline:16px}
}

/* The iframe renders the same action hierarchy as the surrounding React workspace. */
main .workspace-modes[hidden]{display:none}
.workspace-modes.app-segmented button{min-height:44px;padding:6px 12px;white-space:nowrap}
.workspace-modes.app-segmented button[aria-pressed=false]{background:transparent;color:var(--ui-muted)}
.workspace-modes.app-segmented button[aria-pressed=true]{background:var(--ui-selected);color:var(--ui-text)}
.workspace-modes.app-segmented svg{flex:none}
@media(min-width:651px) and (max-width:1000px){
 main:not(:has(.panel.show)) .workspace-modes{left:50%;transform:translateX(-50%)}
}
/* Share the view control's centerline, without joining its menu or view switcher. */
main{
 --voice-inset:max(16px,calc(env(safe-area-inset-right) - 4px));
 --voice-base:max(20px,env(safe-area-inset-bottom));
 --voice-rise:56px;
}
@media(max-width:900px){
 main{--voice-inset:max(12px,calc(env(safe-area-inset-right) - 4px));--voice-base:max(16px,env(safe-area-inset-bottom))}
}
@media(max-width:650px){
 main{--voice-inset:10px;--voice-base:calc(88px + env(safe-area-inset-bottom));--voice-rise:56px}
}
html[data-theme] main>button.voice-entry{
 position:absolute;right:var(--voice-inset);bottom:calc(var(--voice-base) + var(--voice-rise));z-index:6;
 width:52px;height:52px;display:grid;place-items:center;box-sizing:border-box;padding:0;
 border-radius:50%;border:1px solid transparent;cursor:pointer;isolation:isolate;
 color:var(--ui-bg);background:linear-gradient(145deg,color-mix(in srgb,var(--ui-text) 84%,#7589ae),var(--ui-text) 72%) padding-box,
 conic-gradient(from 25deg,#76d9ef,#9992ec,#ffcd78,#76d9ef) border-box;
 box-shadow:0 4px 14px #09152d22,0 1px 3px #09152d12;
 -webkit-tap-highlight-color:transparent;touch-action:manipulation;
}
main[data-presentation=list]{--voice-rise:0px}
main>button.voice-entry:focus-visible{outline:2px solid var(--ui-focus-ring);outline-offset:4px}
main:has(.panel.show,#view-toggle[aria-expanded=true])>.voice-entry,
html[data-voice-focus] :is(.voice-entry,#view-controls,#material-list,.workspace-modes,#filters,.panel){visibility:hidden;pointer-events:none}
.voice-entry svg{pointer-events:none}
.voice-entry::before{
 content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:-1;
 box-shadow:0 0 16px #7aa9ed45,0 0 6px #ae98ff26;
}
@media(prefers-reduced-motion:no-preference){
 .voice-entry::before{animation:voice-breathe 3.8s ease-in-out infinite alternate}
 @keyframes voice-breathe{from{opacity:.25}to{opacity:1;transform:scale(1.07)}}
 .voice-entry svg{transition:transform .16s}
 .voice-entry:active svg{transform:scale(.88)}
}
@media(hover:hover) and (prefers-reduced-motion:no-preference){
 .voice-entry:is(:hover,:focus-visible) path{transform-origin:center;animation:voice-wave .58s ease-in-out infinite alternate}
 .voice-entry:is(:hover,:focus-visible) path:nth-child(even){animation-delay:-.46s}
 .voice-entry:is(:hover,:focus-visible) path:nth-child(3){animation-delay:-.22s}
 @keyframes voice-wave{from{transform:scaleY(.48)}to{transform:scaleY(1.08)}}
 .voice-entry:hover::after{
  content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(circle at 50% 4px,#56cde9 1.5px,transparent 2px),
   radial-gradient(circle at 50% calc(100% - 4px),#ffbd55 1.5px,transparent 2px);
  animation:voice-gather 1.4s ease-out both;
 }
 @keyframes voice-gather{from{opacity:0;transform:rotate(-160deg) scale(1.6)}to{opacity:1;transform:rotate(38deg)}}
}
@media(min-width:651px){
 main[data-presentation=list]:has(>.voice-entry):not(:has(.panel.show)) #material-list{right:calc(var(--voice-inset) + 66px)}
}

html[data-theme] #view-toggle{
 width:44px;height:44px;border-radius:var(--ui-action-radius);color:var(--ui-text);
 background:var(--ui-surface);box-shadow:var(--ui-action-shadow)
}
html[data-theme] #view-toggle:is(:hover,[aria-expanded=true]){background:var(--ui-action-hover)}
#material-list .library-heading{gap:16px;margin-bottom:16px}
#material-list .library-heading h2{font-size:20px;line-height:1.45;margin:0 0 4px;letter-spacing:-.02em}
#material-list .library-heading>div:first-child{min-width:0;overflow-wrap:anywhere}
#material-list .library-actions{display:flex;align-items:stretch;gap:var(--ui-action-gap);flex-wrap:nowrap}
#material-list .library-actions .app-action{padding-inline:14px;min-width:0;font-size:var(--ui-action-font)}
#material-list .library-actions [data-full-copy]{display:flex;flex-direction:column;gap:0;padding:6px 14px}
/* The embedded document predates the app recipes; neutralize its blue light-theme button reset locally. */
#material-list .app-action{background:var(--ui-surface);color:var(--ui-text)}
#material-list .app-action[data-emphasis=primary]{background:var(--ui-text);color:var(--ui-bg)}
#material-list .app-action[data-emphasis=quiet]{background:transparent;color:var(--ui-body)}
#material-list .library-record>button{border-radius:var(--ui-action-radius);color:var(--ui-text);background:transparent}
#material-list .library-record>button[aria-pressed=true]{background:var(--ui-soft);box-shadow:var(--ui-action-shadow)}
#material-list .library-record p{margin:8px 0}
#material-list .library-paging{gap:8px}
#material-list .library-paging .app-action{font-size:var(--ui-text-label);padding-inline:12px}
html[data-theme] .panel .detail-toolbar :is(.detail-copy,[data-close],.scope-exit,.detail-ask),
html[data-theme] .panel .detail-title-edit{
 min-width:44px;min-height:44px;border:0;border-radius:var(--ui-action-radius);background:transparent;color:var(--ui-body)
}
html[data-theme] .panel .detail-toolbar :is(.scope-exit,.detail-ask){
 padding-inline:12px;font:var(--ui-weight-control) var(--ui-text-label)/1.4 var(--ui-font);
 box-shadow:var(--ui-action-shadow);background:var(--ui-surface);color:var(--ui-text)
}
html[data-theme] .panel .detail-title-edit{width:44px;flex:none;align-self:start}
html[data-theme] .panel .detail-title-edit svg{width:var(--ui-action-icon);height:var(--ui-action-icon)}
html[data-theme] .panel .detail-tabs{border-radius:var(--ui-action-radius)}
html[data-theme] .panel .detail-tabs::before{border-radius:calc(var(--ui-action-radius) - 4px)}
html[data-theme] .panel .detail-pagination .detail-tool{border-radius:var(--ui-action-radius);color:var(--ui-body)}
html[data-theme] .panel .detail-actions :is(.detail-source,.detail-download),
html[data-theme] .panel .search-result-actions button{
 min-height:var(--ui-action-height);border:0;border-radius:var(--ui-action-radius);
 font-weight:var(--ui-weight-control);text-align:center;justify-content:center
}
html[data-theme] .panel .detail-actions .detail-download,
html[data-theme] .panel .search-result-actions :is([data-search-copy],[data-search-ask]){
 background:var(--ui-surface);box-shadow:var(--ui-action-shadow);color:var(--ui-text)
}
html[data-theme] .panel .detail-actions .detail-source,
html[data-theme] .panel .search-result-actions [data-search-share]{background:var(--ui-text);box-shadow:none;color:var(--ui-bg)}
html[data-theme] .panel .search-result-actions{align-items:stretch;gap:var(--ui-action-gap)}
html[data-theme] .panel .search-result-actions button{font-size:var(--ui-text-label);line-height:1.4;white-space:normal}
html[data-theme] .panel .search-result-actions [data-search-share]{flex:1.1}
html[data-theme] .panel .search-result-actions [data-search-ask]{padding-inline:4px;flex:.7}
html[data-theme] :is(.panel,.workspace-modes,#material-list) :is(button,a):focus-visible{
 outline:2px solid var(--ui-focus-ring);outline-offset:2px
}
@media(hover:hover){
 .workspace-modes.app-segmented button[aria-pressed=false]:hover{color:var(--ui-text)}
 #material-list .library-record>button:hover,#material-list .app-action[data-emphasis=quiet]:hover:not(:disabled){background:var(--ui-soft);color:var(--ui-text)}
 #material-list .app-action:not([data-emphasis]):hover:not(:disabled){background:var(--ui-action-hover)}
 html[data-theme] .panel .detail-toolbar :is(.detail-copy,[data-close],.scope-exit,.detail-ask):hover,
 html[data-theme] .panel .detail-title-edit:hover,
 html[data-theme] .panel .detail-pagination .detail-tool:hover{background:var(--ui-soft);color:var(--ui-text)}
 html[data-theme] .panel .search-result-actions :is([data-search-copy],[data-search-ask]):hover,
 html[data-theme] .panel .detail-actions .detail-download:hover{background:var(--ui-action-hover)}
 html[data-theme] .panel .search-result-actions [data-search-share]:hover,
 html[data-theme] .panel .detail-actions .detail-source:hover{opacity:.92}
}
@media(max-width:650px){
 /* Reserve scroll space for the overlaid capture bar, including the last paging buttons. */
 main #material-list,main:has(.panel.show) #material-list{padding-bottom:calc(84px + env(safe-area-inset-bottom))}
 main:has(>.voice-entry):not(:has(.panel.show)) #material-list{padding-bottom:calc(144px + env(safe-area-inset-bottom));scroll-padding-bottom:144px}
 #material-list .library-heading{gap:12px;margin-bottom:12px}
 #material-list .library-actions{width:100%;gap:8px}
 #material-list .library-actions .app-action{flex:1;padding-inline:8px;font-size:14px}
 #material-list .library-actions:has([data-full-copy]){display:grid;grid-template-columns:auto minmax(0,1fr) auto}
 #material-list .library-actions [data-full-copy]{padding-inline:4px}
 #material-list .library-actions :is([data-full-refresh],[data-full-share]){padding-inline:12px}
 html[data-theme] .panel .detail-title-edit{margin-block:-2px -6px}
}
@media(max-width:360px){
 .workspace-modes.app-segmented button{padding-inline:9px}
 #material-list .library-actions{gap:6px}
 #material-list .library-actions :is([data-full-refresh],[data-full-share]){padding-inline:9px}
 html[data-theme] .panel .search-result-actions{gap:6px}
 html[data-theme] .panel .search-result-actions button{font-size:12px}
}
`;
