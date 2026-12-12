/** Presentation only: keep the reading space and familiar action labels on small screens. */
export const orbitComfortCss=String.raw`
main[data-presentation=list] #view-controls,main[data-presentation=list] .view-zoom,main[data-presentation=list] #reset,
.library-paging:has(button:disabled:first-child):has(button:disabled:last-child){display:none!important}
#material-list .library-record p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}

.panel .detail-tools{border-bottom:1px solid var(--ui-line);padding-bottom:8px;margin-bottom:2px}
html[data-theme] .panel .detail-pagination .detail-tool{height:54px;min-height:54px;gap:4px}
.detail-tool-label{font-size:11px}
.detail-tool[data-copy-count]{position:relative}
.detail-tool[data-copy-count]::after{content:attr(data-copy-count);position:absolute;top:1px;left:calc(50% + 8px);padding:0 3px;font:600 10px/14px var(--ui-font);border-radius:7px;color:var(--ui-accent-text);background:var(--ui-surface);pointer-events:none}

.detail-source-title{border:1px solid var(--ui-line)}
.detail-toolbar .tag{letter-spacing:0}
.detail-viewport:focus-visible{outline:2px solid var(--ui-accent-text);outline-offset:-2px}
@media(max-width:650px){
 html[data-theme] .panel:not([data-search=true]),html[data-theme] .panel.show:not([data-search=true]){gap:12px;padding-top:12px;padding-bottom:calc(12px + env(safe-area-inset-bottom))}
 .panel:not([data-search=true]) .detail-toolbar{margin-bottom:4px;min-height:44px}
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
@media(max-width:360px){
 html[data-theme] .panel[data-detent=peek] .detail-title-row h2{font-size:18px}
 html[data-theme] .panel:not([data-search=true]){padding-inline:16px}
}
`;
