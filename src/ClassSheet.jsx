import { useEffect, useRef } from "react";
import { DS, ink, profLabel } from "./utils.js";

// Hoja inferior con el detalle de una clase del calendario (celular).
export default function ClassSheet({ sec, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
  }, []);
  const close = () => ref.current.close();
  const row = (label, value) => (
    <div style={{ marginTop:"10px" }}>
      <div style={{ fontSize:"11px", color:"var(--text-faint)" }}>{label}</div>
      <div style={{ fontSize:"14px", overflowWrap:"anywhere" }}>{value}</div>
    </div>
  );

  return (
    // Un toque fuera del contenido llega al propio <dialog> y lo cierra
    <dialog ref={ref} className="ah-sheet" data-html2canvas-ignore="true" aria-label={sec.sName}
      onClose={onClose} onClick={e => { if (e.target === ref.current) close(); }}>
      <div style={{ padding:"14px 16px 18px", borderTop:`4px solid ${sec.color}` }}>
        <div style={{ display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:"16px", fontWeight:700, color:ink(sec.color) }}>{sec.sName}</div>
            <div style={{ fontSize:"12px", color:"var(--text-secondary)" }}>
              {sec.classNbr ? `Clase #${sec.classNbr}` : "Sin número de clase"}
              {sec.isPreview ? " · Vista previa" : ""}
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar"
            style={{ minWidth:"44px", minHeight:"44px", background:"none", border:"1px solid var(--border-strong)",
              borderRadius:"8px", color:"var(--text-muted)", fontSize:"18px", cursor:"pointer" }}>×</button>
        </div>
        {row("Horario", sec.slots.map((sl, i) => <div key={i}>{DS[sl.day]} {sl.start}–{sl.end}</div>))}
        {row("Profesor", profLabel(sec.professor) || "Sin información")}
        {row("Salón", sec.classroom || "Sin información")}
      </div>
    </dialog>
  );
}
