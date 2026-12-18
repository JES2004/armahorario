import { useRef, useState } from "react";
import { DS, toMin, countDays, secKey, exportElementAsImage, ink } from "./utils.js";
import { profLabel } from "./utils.js";
import StatusBadge from "./StatusBadge.jsx";
import Calendar from "./Calendar.jsx";

export default function ManualTab({
  displaySubs, manualSel, manualCombo, manualClashIds, manualTotalCredits,
  onToggleManualSelect, onDeselectSub, onClearManualSel,
  wouldClashWith, onExportManual, onGoToMaterias,
}) {
  const calRef = useRef(null);
  const [imgBusy, setImgBusy] = useState(false);
  const handleExportImage = async () => {
    if (imgBusy) return;
    setImgBusy(true);
    await exportElementAsImage(calRef.current, "armahorario-manual.png");
    setImgBusy(false);
  };
  return (
    <div>
      {/* Cabecera */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
        marginBottom:"12px", flexWrap:"wrap", gap:"8px" }}>
        <div style={{ fontSize:"12px", color:"var(--text-tertiary)", lineHeight:1.5 }}>
          Elige <strong style={{ color:"var(--text-muted)" }}>una sección por materia</strong> para armar tu propio horario.
          Las tarjetas con <span style={{ color:"var(--red)", fontWeight:600 }}>⚠ Choca</span> se superponen con tu selección actual.
        </div>
        {manualCombo.length > 0 && (
          <div style={{ display:"flex", gap:"8px", alignItems:"center", flexWrap:"wrap", flexShrink:0 }}>
            <span style={{ fontSize:"10px", color:"var(--text-secondary)" }}>
              {manualCombo.length} materia{manualCombo.length!==1?"s":""}&nbsp;·&nbsp;
              {countDays(manualCombo.flatMap(s => s.slots))} día{countDays(manualCombo.flatMap(s => s.slots))!==1?"s":""}/sem
            </span>
            <button onClick={onClearManualSel}
              style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
                padding:"3px 9px", color:"var(--text-tertiary)", cursor:"pointer",
                fontFamily:"inherit", fontSize:"10px", fontWeight:600 }}>
              Limpiar todo
            </button>
          </div>
        )}
      </div>

      {/* Banner de conflicto */}
      {manualClashIds.size > 0 && (
        <div style={{ background:"var(--red-bg)", border:"1px solid var(--red-border-2)", borderRadius:"9px",
          padding:"9px 14px", marginBottom:"12px", display:"flex", alignItems:"center", gap:"10px" }}>
          <span style={{ fontSize:"18px", flexShrink:0 }}>⚠️</span>
          <div>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--red)" }}>Conflicto de horario detectado</div>
            <div style={{ fontSize:"10px", color:"var(--text-secondary)", marginTop:"2px" }}>
              {manualClashIds.size} sección{manualClashIds.size!==1?"es":""} se superponen. Las tarjetas afectadas tienen borde rojo.
            </div>
          </div>
        </div>
      )}

      {/* Estado vacío */}
      {displaySubs.every(s => s.sections.length === 0) && (
        <div style={{ textAlign:"center", color:"var(--text-faint)", padding:"52px 0", fontSize:"13px" }}>
          <div style={{ fontSize:"32px", marginBottom:"10px" }}>📋</div>
          <div style={{ marginBottom:"4px", color:"var(--text-tertiary)" }}>Todavía no hay secciones cargadas</div>
          <div style={{ fontSize:"11px" }}>Ve a Materias y agrega tus clases primero</div>
          <button onClick={onGoToMaterias}
            style={{ marginTop:"14px", background:"var(--bg-surface)", border:"1px solid var(--border-default)",
              borderRadius:"7px", padding:"8px 18px", color:"var(--text-secondary)",
              cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
            ← Ir a Materias
          </button>
        </div>
      )}

      {/* Filas por materia */}
      {displaySubs.filter(sub => sub.sections.length > 0).map(sub => {
        const selId     = manualSel[sub.id];
        const selExists = !!(selId && sub.sections.some(s => secKey(s) === selId));
        const hasConflict = manualClashIds.size > 0 && sub.sections.some(s => manualClashIds.has(s.id));
        return (
          <div key={sub.id} style={{ background:"var(--bg-surface)", marginBottom:"8px", borderRadius:"10px",
            border:`1px solid ${selExists ? sub.color+"55" : hasConflict ? "var(--red-border-2)" : "var(--border-subtle)"}` }}>

            {/* Cabecera de materia */}
            <div style={{ display:"flex", alignItems:"center", padding:"9px 13px", gap:"8px" }}>
              <div style={{ width:"9px", height:"9px", borderRadius:"2px",
                backgroundColor:sub.color, flexShrink:0 }}/>
              <span style={{ fontWeight:700, flex:1, fontSize:"13px" }}>{sub.name}</span>
              {sub.role === "elective" && (
                <span style={{ fontSize:"10px", fontWeight:700, padding:"1px 6px", borderRadius:"3px",
                  background:"var(--purple-bg)", color:"var(--purple)", border:"1px solid var(--purple-44)", flexShrink:0 }}>
                  POSIBLE
                </span>
              )}
              <span style={{ fontSize:"10px", flexShrink:0,
                color: selExists ? (hasConflict ? "var(--red)" : "var(--green)") : "var(--text-faint)" }}>
                {selExists
                  ? (hasConflict ? "⚠ conflicto" : "✓ seleccionada")
                  : `${sub.sections.length} secc.`}
              </span>
              {selExists && (
                <button onClick={() => onDeselectSub(sub.id)} title="Quitar selección"
                  style={{ background:"none", border:"none", color:"var(--text-tertiary)",
                    cursor:"pointer", fontSize:"15px", padding:"0", lineHeight:1 }}>×</button>
              )}
            </div>

            {/* Tarjetas de secciones */}
            <div style={{ padding:"0 13px 11px", display:"flex", flexWrap:"wrap", gap:"7px" }}>
              {sub.sections.map((sec, si2) => {
                const isSel      = selId === secKey(sec);
                const wouldCl    = !isSel && wouldClashWith(sub.id, sec);
                const isClashing = manualClashIds.has(sec.id);
                const prof       = profLabel(sec.professor);
                const closed     = /cerr/i.test(sec.status);
                return (
                  <div key={sec.id} className="sec-card ah-sec"
                    role="button" tabIndex={0} aria-pressed={isSel}
                    onClick={() => onToggleManualSelect(sub.id, secKey(sec))}
                    onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggleManualSelect(sub.id, secKey(sec)); } }}
                    style={{
                      background: isSel ? `${sub.color}22` : wouldCl ? "var(--red-bg-2)" : "var(--bg-app)",
                      border:`2px ${closed ? "dashed" : "solid"} ${isSel ? sub.color : isClashing ? "var(--red)" : wouldCl ? "var(--red-40)" : "var(--border-default)"}`,
                      borderRadius:"9px", padding:"9px 11px", cursor:"pointer",
                      minWidth:"112px", maxWidth:"200px", position:"relative",
                      userSelect:"none",
                    }}>

                    {isSel && (
                      <div style={{ position:"absolute", top:"6px", right:"8px",
                        width:"18px", height:"18px", borderRadius:"50%", background:sub.color,
                        display:"flex", alignItems:"center", justifyContent:"center",
                        fontSize:"11px", fontWeight:900, color:"#000", lineHeight:1 }}>✓</div>
                    )}

                    <div style={{ display:"flex", alignItems:"center", gap:"4px",
                      marginBottom:"5px", flexWrap:"wrap", paddingRight:isSel ? "22px" : "0" }}>
                      {sec.classNbr
                        ? <span style={{ fontFamily:"monospace", fontSize:"11px", fontWeight:700,
                            color:isSel ? ink(sub.color) : "var(--text-secondary)" }}>#{sec.classNbr}</span>
                        : <span style={{ fontSize:"10px", fontWeight:700,
                            color:isSel ? ink(sub.color) : "var(--text-secondary)" }}>Secc.{si2+1}</span>}
                      <StatusBadge status={sec.status}/>
                    </div>

                    <div style={{ display:"flex", flexWrap:"wrap", gap:"3px", marginBottom:"4px" }}>
                      {sec.slots.map((sl, i) => (
                        <span key={i} style={{
                          fontSize:"10px",
                          color: isSel ? ink(sub.color) : "var(--text-muted)",
                          background: isSel ? `${sub.color}18` : "var(--bg-chip-alt)",
                          border: isSel ? `1px solid ${sub.color}30` : "1px solid var(--border-default)",
                          borderRadius:"3px", padding:"1px 5px",
                          fontFamily:"monospace", whiteSpace:"nowrap",
                        }}>
                          {DS[sl.day]} {sl.start}–{sl.end}
                        </span>
                      ))}
                    </div>

                    {prof && (
                      <div style={{ fontSize:"10px", color:isSel ? "var(--prof)" : "var(--text-secondary)",
                        whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", fontWeight:500 }}>
                        {prof}
                      </div>
                    )}
                    {!prof && sec.professor && (
                      <div style={{ fontSize:"10px", color:"var(--text-faint)", fontStyle:"italic" }}>Por asignar</div>
                    )}
                    {wouldCl && !isSel && (
                      <div style={{ fontSize:"10px", color:"var(--red)", marginTop:"4px", fontWeight:700 }}>⚠ Choca</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Hint cuando no hay selección */}
      {manualCombo.length === 0 && displaySubs.some(s => s.sections.length > 0) && (
        <div style={{ textAlign:"center", color:"var(--text-faint)", padding:"36px 0", fontSize:"12px" }}>
          <div style={{ fontSize:"28px", marginBottom:"8px", opacity:0.7 }}>👆</div>
          Haz clic en una sección para verla en el calendario
        </div>
      )}

      {/* Calendario en tiempo real */}
      {manualCombo.length > 0 && (
        <div ref={calRef} style={{ background:"var(--bg-app)", border:"1px solid var(--border-subtle)",
          borderRadius:"10px", overflow:"hidden", marginTop:"6px" }}>
          <div style={{ padding:"9px 14px", borderBottom:"1px solid var(--border-subtle)",
            display:"flex", alignItems:"center", justifyContent:"space-between",
            flexWrap:"wrap", gap:"6px" }}>
            <div className="ah-toolbar" style={{ display:"flex", alignItems:"center", gap:"10px" }}>
              <div style={{ fontSize:"10px", fontWeight:700, color:"var(--text-faint)", letterSpacing:"0.1em" }}>
                PREVISUALIZACIÓN
              </div>
              <button onClick={onExportManual}
                style={{ background:"var(--border-default)", border:"1px solid var(--border-strong)", borderRadius:"5px",
                  padding:"4px 9px", color:"var(--text-muted)", cursor:"pointer",
                  fontFamily:"inherit", fontSize:"10px", fontWeight:600 }}>
                📤 Exportar
              </button>
              <button onClick={handleExportImage} disabled={imgBusy}
                style={{ background:"var(--border-default)", border:"1px solid var(--border-strong)", borderRadius:"5px",
                  padding:"4px 9px", color:"var(--text-muted)", cursor:imgBusy ? "default" : "pointer",
                  fontFamily:"inherit", fontSize:"10px", fontWeight:600, opacity:imgBusy ? 0.6 : 1 }}>
                {imgBusy ? "⏳ Generando..." : "📷 Imagen"}
              </button>
            </div>
            <div className="ah-toolbar" style={{ display:"flex", gap:"12px", alignItems:"center", fontSize:"10px" }}>
              {manualClashIds.size === 0
                ? <span style={{ color:"var(--green)", fontWeight:700 }}>✓ Sin conflictos</span>
                : <span style={{ color:"var(--red)", fontWeight:700 }}>⚠ {manualClashIds.size} secc. con conflicto</span>}
              <span style={{ color:"var(--text-tertiary)" }}>
                {countDays(manualCombo.flatMap(s => s.slots))} días/sem
              </span>
              <span style={{ color:"var(--text-tertiary)" }}>
                {(() => {
                  const slots = manualCombo.flatMap(s => s.slots);
                  const mn = Math.min(...slots.map(s => toMin(s.start)));
                  const mx = Math.max(...slots.map(s => toMin(s.end)));
                  const fmt = m => `${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;
                  return `${fmt(mn)}–${fmt(mx)}`;
                })()}
              </span>
              {manualTotalCredits > 0 && (
                <span style={{ color:"var(--yellow)", fontWeight:700 }}>{manualTotalCredits} cr.</span>
              )}
            </div>
          </div>
          <Calendar combo={manualCombo} preview={null}/>
        </div>
      )}
    </div>
  );
}
