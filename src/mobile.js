// Ajustes que solo se aplican en celulares: pantalla táctil y angosta.
// En computador no cambia nada, aunque la ventana sea pequeña.
// Usan !important porque deben ganar a los estilos en línea.
export const MOBILE_CSS = `
.ah-cal-zoom{display:none}
@media (pointer:coarse) and (max-width:950px){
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
.ah-cal-fit>.ah-cal-inner{width:100% !important}
.ah-cal-fit .ah-cal-col{flex:1 1 0;width:auto !important;min-width:0}
}
@media (pointer:coarse) and (max-width:600px){
.ah-tabs{order:1;flex:1 1 100%}
.ah-combo-bar{width:100%}
.ah-nav{flex:1 1 100%;justify-content:space-between}
.ah-nav>button{flex:0 0 72px}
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
