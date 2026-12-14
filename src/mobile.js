// Ajustes que solo se aplican en celulares: pantalla táctil y angosta.
// En computador no cambia nada, aunque la ventana sea pequeña.
// Usan !important porque deben ganar a los estilos en línea.
export const MOBILE_QUERY = "(pointer:coarse) and (max-width:950px)";

export const MOBILE_CSS = `
.ah-cal-zoom,.ah-prefs-toggle,.ah-bar,.ah-bar-space{display:none}
.ah-bar{position:fixed;left:0;right:0;bottom:0;z-index:40;align-items:center;gap:8px;padding:8px 12px;background:var(--bg-surface);border-top:1px solid var(--border-strong)}
.ah-bar>button{flex:1;min-height:48px;border:1px solid var(--border-strong);border-radius:8px;background:var(--border-default);color:var(--text-primary);font-family:inherit;font-size:20px;cursor:pointer;touch-action:manipulation}
.ah-bar>button:disabled{opacity:.35;cursor:default}
.ah-bar>span{min-width:76px;text-align:center;font-family:monospace;font-size:13px;color:var(--text-secondary)}
.ah-bar>.ah-bar-fav{flex:0 0 64px;color:var(--text-tertiary)}
.ah-bar>.ah-bar-fav[aria-pressed="true"]{background:var(--amber-bg);border-color:var(--amber-66);color:var(--amber)}
.ah-sheet{width:100%;max-width:520px;max-height:80vh;margin:auto auto 0;padding:0;border:1px solid var(--border-strong);border-bottom:none;border-radius:14px 14px 0 0;background:var(--bg-surface);color:var(--text-primary);overflow-y:auto}
.ah-sheet::backdrop{background:rgba(0,0,0,0.55)}
@media ${MOBILE_QUERY}{
.ah-prefs-title{display:none}
.ah-prefs-toggle{display:flex}
.ah-prefs-closed{padding-top:4px !important;padding-bottom:4px !important}
.ah-prefs-closed>:not(.ah-prefs-toggle){display:none !important}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
button,select,input:not([type="checkbox"]):not([type="file"]){min-height:36px}
button{min-width:32px}
input:not([type="checkbox"]),select,textarea{font-size:16px !important}
.ah-header,.ah-main{padding-left:12px !important;padding-right:12px !important}
.ah-header-actions{display:contents !important}
.ah-header>div:first-child{flex:1}
.ah-tabs>button{flex:1;white-space:nowrap;padding-left:4px !important;padding-right:4px !important}
.ah-add{flex-wrap:wrap}
.ah-add>input{flex-basis:100% !important}
.ah-add>button,.ah-add>label,.ah-add>.ah-menu{flex:1 1 auto !important;justify-content:center;min-height:36px}
.ah-sub-head{flex-wrap:wrap;gap:6px 4px !important}
.ah-sub-name{flex-basis:calc(100% - 20px) !important}
.ah-sub-edit{margin-left:auto}
.ah-sub-head input[type="number"]{width:44px !important}
.ah-sec{flex:1 1 100%;max-width:100% !important}
.ah-toolbar{flex-wrap:wrap}
.ah-slot-row{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important}
.ah-slot-row>select{grid-area:1/1/2/3}
.ah-slot-row>button{grid-area:1/3;justify-self:end}
.ah-slot-row>input{min-width:0;width:100%;padding-left:6px !important;padding-right:6px !important}
.ah-slot-row>input::-webkit-calendar-picker-indicator{display:none}
.ah-cal-zoom{display:inline-block}
.ah-bar{display:flex}
.ah-bar-space{display:block;height:68px}
.ah-nav,.ah-fav-top{display:none !important}
/* Con el teclado abierto la barra estorbaría */
.ah-main:has(input:focus,select:focus,textarea:focus) .ah-bar{display:none}
.ah-cal-swipe{touch-action:pan-y pinch-zoom}
.ah-cal-fit>.ah-cal-inner{width:100% !important}
.ah-cal-fit .ah-cal-col{flex:1 1 0;width:auto !important;min-width:0}
}
@media (pointer:coarse) and (max-width:600px){
.ah-tabs{order:1;flex:1 1 100%}
.ah-combo-bar{width:100%}
.ah-cal-fit .ah-cal-day{letter-spacing:0.04em !important}
.ah-cal-fit .ah-cal-ev{left:1px !important;right:1px !important;padding:2px !important}
.ah-cal-fit .ah-cal-txt{font-size:9px !important;hyphens:auto}
.ah-cal-fit .ah-cal-time>span{display:block}
.ah-cal-fit .ah-cal-time>.ah-cal-sep{display:none}
.ah-cal-fit .ah-cal-extra{display:none}
}
@media (pointer:coarse) and (max-width:520px){
.ah-grid-2{grid-template-columns:minmax(0,1fr) !important}
}
`;
