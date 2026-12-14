import { useEffect, useLayoutEffect, useMemo, useRef, useState, memo } from "react";
import { DAYS, DS, H0, H1, PH, toMin, ink } from "./utils.js";
import { profLabel } from "./utils.js";
import { MOBILE_QUERY } from "./mobile.js";
import ClassSheet from "./ClassSheet.jsx";

function useIsMobile() {
  const [mobile, setMobile] = useState(() => !!window.matchMedia?.(MOBILE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(MOBILE_QUERY);
    if (!mq) return;
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return mobile;
}

// Deslizamiento horizontal: distancia mínima y margen para no competir con el
// gesto "atrás" del sistema en los bordes de la pantalla (px).
const SWIPE_MIN = 50, EDGE = 20;
// Animación de entrada al cambiar de combinación: desplazamiento (px) y duración (ms)
const ENTER_X = 24, ENTER_MS = 180;

export default memo(function Calendar({ combo, preview, onSwipe, position, total }) {
  // Memoizamos los arrays derivados para no recrearlos en cada render del padre
  const prev = useMemo(() => preview ? [{ ...preview, isPreview: true }] : [], [preview]);
  const all  = useMemo(() => [...combo.map(s => ({ ...s, isPreview: false })), ...prev], [combo, prev]);

  // L-V siempre se muestran independientemente de si hay clases ese día;
  // sábado solo aparece si hay al menos una franja en sábado.
  const hasSaturday = useMemo(() => all.some(s => s.slots.some(sl => sl.day === "S")), [all]);
  const days = useMemo(() => hasSaturday ? DAYS : DAYS.filter(d => d !== "S"), [hasSaturday]);
  // M2: rango dinámico — comprime el calendario a las horas efectivas del combo
  // en vez de pintar siempre 6–22 (16 filas vacías cuando el horario es 8–18)
  const h0Real = useMemo(() => {
    const mins = all.flatMap(s => s.slots.map(sl => toMin(sl.start)));
    return mins.length ? Math.max(H0, Math.floor(Math.min(...mins) / 60)) : H0;
  }, [all]);
  const h1Real = useMemo(() => {
    const mins = all.flatMap(s => s.slots.map(sl => toMin(sl.end)));
    return mins.length ? Math.min(H1, Math.ceil(Math.max(...mins) / 60)) : H1;
  }, [all]);
  const CW = 128, TW = 38, rows = h1Real - h0Real;
  // En celular el calendario se ajusta al ancho; el botón permite ampliarlo
  const [zoom, setZoom] = useState(false);
  // En celular, tocar un bloque abre el detalle de la clase
  const mobile = useIsMobile();
  const [detail, setDetail] = useState(null);

  // La combinación nueva entra desde la derecha al avanzar y desde la izquierda
  // al retroceder. Se anima sin volver a montar el calendario.
  const inner = useRef(null);
  const lastPos = useRef(position);
  useLayoutEffect(() => {
    const from = lastPos.current;
    lastPos.current = position;
    const el = inner.current;
    if (!el?.animate || from === undefined || from === position) return;
    if (window.matchMedia?.("(prefers-reduced-motion:reduce)").matches) return;
    // Solo se desplaza si no hace aparecer una barra de desplazamiento
    const room = mobile ? !zoom : el.offsetWidth + ENTER_X <= el.parentElement.clientWidth;
    const x = room ? (position > from ? ENTER_X : -ENTER_X) : 0;
    const anim = el.animate(
      [{ opacity:0.3, transform:`translateX(${x}px)` }, { opacity:1, transform:"translateX(0)" }],
      { duration:ENTER_MS, easing:"ease-out" });
    return () => anim.cancel();
  }, [position]);

  // Deslizar cambia de combinación. Se desactiva al ampliar, porque ahí el
  // arrastre horizontal desplaza el calendario.
  const swipeOn = mobile && !zoom && !!onSwipe && total > 1;
  const start = useRef(null);
  const swipeHandlers = swipeOn ? {
    onPointerDown: e => {
      // Un segundo dedo (pellizco) o un toque en el borde anulan el gesto
      const valid = e.pointerType === "touch" && e.isPrimary
        && e.clientX > EDGE && e.clientX < window.innerWidth - EDGE
        && (window.visualViewport?.scale ?? 1) < 1.05;
      start.current = valid ? { id:e.pointerId, x:e.clientX, y:e.clientY } : null;
    },
    onPointerUp: e => {
      const s = start.current;
      start.current = null;
      if (!s || s.id !== e.pointerId) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > 1.5 * Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    },
    onPointerCancel: () => { start.current = null; },
  } : {};

  return (
    <div>
    <button type="button" className="ah-cal-zoom" data-html2canvas-ignore="true"
      onClick={() => setZoom(z => !z)}
      style={{ margin:"6px 8px", padding:"5px 12px", borderRadius:"5px", border:"1px solid var(--border-strong)",
        background:"var(--bg-surface)", color:"var(--text-muted)", cursor:"pointer",
        fontFamily:"inherit", fontSize:"11px", fontWeight:600 }}>
      {zoom ? "↔ Ver semana completa" : "🔍 Ampliar"}
    </button>
    {swipeOn && (
      <span className="ah-cal-zoom" data-html2canvas-ignore="true"
        style={{ float:"right", margin:"6px 8px", lineHeight:"36px", fontSize:"11px", color:"var(--text-tertiary)" }}>
        ‹ Deslice para cambiar ›
      </span>
    )}
    <div {...swipeHandlers}
      className={"ah-cal-capture" + (zoom ? "" : " ah-cal-fit") + (swipeOn ? " ah-cal-swipe" : "")}
      style={{ clear:"both", overflowX:"auto", fontSize:"11px" }}>
      <div ref={inner} className="ah-cal-inner" style={{ width:`${TW + days.length * CW}px` }}>

        {/* Cabecera de días */}
        <div style={{ display:"flex", marginLeft:`${TW}px`, borderBottom:"1px solid var(--bg-chip)",
          position:"sticky", top:0, backgroundColor:"var(--bg-app)", zIndex:5 }}>
          {days.map(d => (
            <div key={d} className="ah-cal-col ah-cal-day" style={{ width:`${CW}px`, textAlign:"center", padding:"7px 0",
              fontSize:"10px", fontWeight:700, color:"var(--text-tertiary)", letterSpacing:"0.12em" }}>
              {DS[d].toUpperCase()}
            </div>
          ))}
        </div>

        <div style={{ display:"flex" }}>
          {/* Columna de horas */}
          <div style={{ width:`${TW}px`, flexShrink:0 }}>
            {Array.from({ length:rows }, (_,i) => (
              <div key={i} style={{ height:`${PH}px`, display:"flex", alignItems:"flex-start",
                justifyContent:"flex-end", paddingRight:"5px", paddingTop:"2px",
                fontSize:"10px", color:"var(--text-faint)" }}>
                {h0Real+i}:00
              </div>
            ))}
          </div>

          {/* Columnas por día */}
          {days.map(d => {
            const evts = all.flatMap(sec => sec.slots.filter(sl => sl.day === d).map(sl => ({ sl, sec })));
            return (
              <div key={d} className="ah-cal-col" style={{ width:`${CW}px`, flexShrink:0, position:"relative", borderLeft:"1px solid var(--bg-chip)" }}>
                {Array.from({ length:rows }, (_,i) => (
                  <div key={i} style={{ height:`${PH}px`, borderTop:"1px solid var(--border-subtle)" }}/>
                ))}
                {evts.map(({ sl, sec }, i) => {
                  const top = (toMin(sl.start) - h0Real*60) / 60 * PH;
                  const h   = Math.max((toMin(sl.end) - toMin(sl.start)) / 60 * PH - 2, 18);
                  const ip  = sec.isPreview;
                  const prof = profLabel(sec.professor);
                  return (
                    <div key={i} className="ah-cal-ev"
                      {...(mobile && {
                        role:"button", tabIndex:0, "aria-label":`Ver detalle de ${sec.sName}`,
                        onClick:() => setDetail(sec),
                        onKeyDown:e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetail(sec); } },
                      })}
                      style={{
                      cursor: mobile ? "pointer" : undefined,
                      position:"absolute", top:`${top}px`, left:"2px", right:"2px",
                      height:`${h}px`, zIndex:2, borderRadius:"4px",
                      padding:"3px 5px", overflow:"hidden",
                      backgroundColor: ip ? sec.color+"10" : sec.color+"18",
                      border: ip ? `1px dashed ${sec.color}88` : `1px solid ${sec.color}44`,
                      borderLeft: ip ? `3px dashed ${sec.color}` : `3px solid ${sec.color}`,
                    }}>
                      <div className="ah-cal-txt" style={{ fontSize:"10px", fontWeight:700, color:ink(sec.color),
                        lineHeight:1.2, whiteSpace:"normal", wordBreak:"break-word", overflowWrap:"break-word" }}>
                        {ip ? "↗ " : ""}{sec.sName}
                      </div>
                      <div className="ah-cal-txt ah-cal-time" style={{ fontSize:"10px", color:"var(--text-muted)" }}>
                        <span>{sl.start}</span><span className="ah-cal-sep">–</span><span>{sl.end}</span>
                      </div>
                      {h > 36 && prof && (
                        <div className="ah-cal-extra" style={{ fontSize:"10px", color:"var(--prof)",
                          whiteSpace:"normal", wordBreak:"break-word", overflowWrap:"break-word", fontWeight:500, lineHeight:1.25 }}>
                          {prof}
                        </div>
                      )}
                      {h > 66 && sec.classroom && (
                        <div className="ah-cal-extra" style={{ fontSize:"10px", color:"var(--text-secondary)",
                          whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                          {sec.classroom}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
    {detail && <ClassSheet sec={detail} onClose={() => setDetail(null)}/>}
    </div>
  );
});
