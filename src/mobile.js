// Ajustes que solo se aplican en celulares: pantalla táctil y angosta.
// En computador no cambia nada, aunque la ventana sea pequeña.
// Usan !important porque deben ganar a los estilos en línea.
export const MOBILE_CSS = `
@media (pointer:coarse) and (max-width:950px){
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
button,select,input:not([type="checkbox"]):not([type="file"]){min-height:36px}
button{min-width:32px}
input:not([type="checkbox"]),select,textarea{font-size:16px !important}
.ah-header,.ah-main{padding-left:12px !important;padding-right:12px !important}
.ah-header-actions{width:100%;flex-wrap:wrap;justify-content:flex-end}
.ah-tabs{flex:1 1 100%}
.ah-tabs>button{flex:1;padding-left:4px !important;padding-right:4px !important}
.ah-add{flex-wrap:wrap}
.ah-add>input{flex-basis:100% !important}
.ah-add>button,.ah-add>label,.ah-add>.ah-menu{flex:1 1 auto !important;justify-content:center;min-height:36px}
.ah-sub-head{flex-wrap:wrap;row-gap:6px !important}
.ah-sub-name{flex-basis:calc(100% - 20px)}
.ah-sub-head input[type="number"]{width:44px !important}
.ah-sec{flex:1 1 100%;max-width:100% !important}
.ah-grid-2{grid-template-columns:minmax(0,1fr) !important}
.ah-toolbar{flex-wrap:wrap}
.ah-slot-row{grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important}
.ah-slot-row>select{grid-area:1/1/2/3}
.ah-slot-row>button{grid-area:1/3;justify-self:end}
.ah-slot-row>input{min-width:0;width:100%;padding-left:6px !important;padding-right:6px !important}
.ah-slot-row>input::-webkit-calendar-picker-indicator{display:none}
}
`;
