import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { DS, findByKey, CRITERIA_OPTIONS, exportElementAsImage, ink } from "./utils.js";
import { profLabel } from "./utils.js";
import Calendar from "./Calendar.jsx";

export default function HorariosTab({
  subs, coreSubs, exSub, truncated, agotado,
  lockedSecs, onRemoveLockedSec, onClearLockedSecs,
  excludedSecs, onRemoveExcludedSec, onClearExcludedSecs,
  prefs, setPrefs, skipClosed, setSkipClosed,
  friendSlots, onFriendImport,
  friendPasteMode, onToggleFriendPasteMode,
  friendPasteText, setFriendPasteText,
  friendPasteMsg, setFriendPasteMsg,
  onFriendPaste, onCancelFriendPaste, onRemoveFriendSlots,
  combos, viewCombos, si, idx, setIdx,
  favorites, isFav, favCount, showOnlyFavs, onToggleShowOnlyFavs, onToggleFav,
  electSubs, previewElect, onTogglePreview, fittingElectives,
  totalCredits, weeklyMinutes, avgStart, freeDays, noClassroomCount,
  currentDays, currentSharedFree,
  onExportSchedule, onGoToMaterias,
  INP,
}) {
  const calRef = useRef(null);
  const [imgBusy, setImgBusy] = useState(false);
  // Solo tiene efecto en celular: las preferencias empiezan plegadas
  const [prefsOpen, setPrefsOpen] = useState(false);
  // Al deslizar o usar la barra inferior, el contenido sobre el calendario cambia de alto: se compensa
  // el desplazamiento para que el calendario no salte bajo el dedo.
  const swipeTop = useRef(null);
  const total = viewCombos.length;
  const handleSwipe = useCallback(dir => {
    const next = si + dir;
    if (next < 0 || next >= total) return;
    // Solo se fija la posición si el calendario ocupa la mitad superior o más
    const top = calRef.current.getBoundingClientRect().top;
    swipeTop.current = top < window.innerHeight / 2 ? top : null;
    setIdx(next);
  }, [si, total, setIdx]);
  useLayoutEffect(() => {
    if (swipeTop.current === null) return;
    const delta = calRef.current ? calRef.current.getBoundingClientRect().top - swipeTop.current : 0;
    swipeTop.current = null;
    if (delta) window.scrollBy({ top:delta, behavior:"instant" });
  }, [si]);
  const handleExportImage = async () => {
    if (imgBusy) return;
    setImgBusy(true);
    await exportElementAsImage(calRef.current, `armahorario-combo-${si+1}.png`);
    setImgBusy(false);
  };
  return (
    <div>
      {/* Estado vacío: sin materias fijas */}
      {coreSubs.length === 0 && (
        <div style={{ textAlign:"center", padding:"48px 0", color:"var(--text-tertiary)" }}>
          <div style={{ fontSize:"28px", marginBottom:"10px" }}>📌</div>
          <div style={{ fontSize:"13px", marginBottom:"4px" }}>
            No hay materias clasificadas como <strong style={{ color:"var(--amber)" }}>Fija</strong>
          </div>
          <div style={{ fontSize:"11px", color:"var(--text-faint)" }}>
            Ve a Materias y clasifica al menos una como "FIJA"
          </div>
          <button onClick={onGoToMaterias}
            style={{ marginTop:"14px", background:"var(--bg-surface)", border:"1px solid var(--border-default)",
              borderRadius:"7px", padding:"8px 18px", color:"var(--text-secondary)",
              cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
            ← Ir a Materias
          </button>
        </div>
      )}

      {/* Advertencia materia excluida */}
      {exSub && (
        <div style={{ background:"var(--red-bg)", border:"1px solid var(--red-border-2)", borderRadius:"9px",
          padding:"10px 14px", marginBottom:"12px", display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <span style={{ fontSize:"18px", flexShrink:0 }}>⚠️</span>
          <div>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--red)" }}>
              «{exSub.name}» no encajó en ninguna combinación
            </div>
            <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginTop:"2px" }}>
              Mostrando horarios sin esta materia. Revisa sus secciones o ajusta las preferencias.
            </div>
          </div>
        </div>
      )}

      {/* Advertencia: la búsqueda se detuvo por su tope de trabajo */}
      {agotado && (
        <div role="status" style={{ background:"var(--amber-bg-3)", border:"1px solid var(--amber-44)", borderRadius:"9px",
          padding:"10px 14px", marginBottom:"12px", display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <span style={{ fontSize:"18px", flexShrink:0 }}>⚠️</span>
          <div>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--amber)" }}>
              La búsqueda se detuvo antes de terminar
            </div>
            <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginTop:"2px" }}>
              Hay demasiadas materias y secciones para revisarlas todas, así que pueden faltar combinaciones.
              Ancla secciones (🔒), pausa materias o ajusta las preferencias de horario para acotar la búsqueda.
            </div>
          </div>
        </div>
      )}

      {/* Advertencia de límite de combinaciones alcanzado */}
      {truncated && (
        <div style={{ background:"var(--amber-bg-3)", border:"1px solid var(--amber-44)", borderRadius:"9px",
          padding:"10px 14px", marginBottom:"12px", display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <span style={{ fontSize:"18px", flexShrink:0 }}>⚠️</span>
          <div>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--amber)" }}>
              Hay demasiadas combinaciones posibles
            </div>
            <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginTop:"2px" }}>
              Se muestran hasta 25.000, con las mejores según el orden elegido al principio (búsqueda acotada: puede no ser la óptima). Ancla secciones (🔒)
              o ajusta las preferencias de horario para reducir el número de combinaciones.
            </div>
          </div>
        </div>
      )}

      {/* Banner secciones ancladas */}
      {Object.values(lockedSecs).some(Boolean) && (
        <div style={{ background:"var(--amber-bg-3)", border:"1px solid var(--amber-44)", borderRadius:"9px",
          padding:"10px 14px", marginBottom:"12px", display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <span style={{ fontSize:"16px", flexShrink:0 }}>🔒</span>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--amber)", marginBottom:"5px" }}>
              Secciones ancladas
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:"5px" }}>
              {Object.entries(lockedSecs).filter(([,v]) => v).map(([subId, secId]) => {
                const sub = subs.find(s => s.id === subId);
                const sec = sub ? findByKey(sub.sections, secId) : null;
                if (!sub || !sec) return null;
                const prof = profLabel(sec.professor);
                return (
                  <span key={subId} style={{ display:"inline-flex", alignItems:"center", gap:"5px",
                    fontSize:"10px", color:"var(--amber)", background:"var(--amber-bg-2)",
                    border:"1px solid var(--amber-33)", borderRadius:"5px", padding:"3px 8px" }}>
                    <span style={{ color:ink(sub.color), fontWeight:700 }}>{sub.name}</span>
                    {sec.classNbr && <span style={{ fontFamily:"monospace", color:"var(--text-muted)" }}>#{sec.classNbr}</span>}
                    {prof && <span style={{ color:"var(--prof)", fontSize:"10px" }}>{prof}</span>}
                    <button onClick={() => onRemoveLockedSec(subId, secId)} title="Quitar ancla"
                      style={{ background:"none", border:"none", color:"var(--text-secondary)",
                        cursor:"pointer", fontSize:"13px", padding:"0", lineHeight:1 }}>×</button>
                  </span>
                );
              })}
            </div>
          </div>
          <button onClick={onClearLockedSecs}
            style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
              padding:"3px 9px", color:"var(--text-secondary)", cursor:"pointer",
              fontFamily:"inherit", fontSize:"10px", flexShrink:0 }}>
            Quitar todas
          </button>
        </div>
      )}

      {/* Banner secciones excluidas */}
      {Object.values(excludedSecs).some(arr => arr && arr.length > 0) && (
        <div style={{ background:"var(--red-bg)", border:"1px solid var(--red-border-2)", borderRadius:"9px",
          padding:"10px 14px", marginBottom:"12px", display:"flex", alignItems:"flex-start", gap:"10px" }}>
          <span style={{ fontSize:"16px", flexShrink:0 }}>🚫</span>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:"12px", fontWeight:700, color:"var(--red)", marginBottom:"5px" }}>
              Secciones excluidas
            </div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:"5px" }}>
              {Object.entries(excludedSecs).flatMap(([subId, secIds]) =>
                (secIds || []).map(secId => {
                  const sub = subs.find(s => s.id === subId);
                  const sec = sub ? findByKey(sub.sections, secId) : null;
                  if (!sub || !sec) return null;
                  const prof = profLabel(sec.professor);
                  return (
                    <span key={`${subId}-${secId}`} style={{ display:"inline-flex", alignItems:"center", gap:"5px",
                      fontSize:"10px", color:"var(--red)", background:"var(--red-bg-2)",
                      border:"1px solid var(--red-border)", borderRadius:"5px", padding:"3px 8px" }}>
                      <span style={{ color:ink(sub.color), fontWeight:700 }}>{sub.name}</span>
                      {sec.classNbr && <span style={{ fontFamily:"monospace", color:"var(--text-muted)" }}>#{sec.classNbr}</span>}
                      {prof && <span style={{ color:"var(--prof)", fontSize:"10px" }}>{prof}</span>}
                      <button onClick={() => onRemoveExcludedSec(subId, secId)} title="Volver a incluir"
                        style={{ background:"none", border:"none", color:"var(--text-secondary)",
                          cursor:"pointer", fontSize:"13px", padding:"0", lineHeight:1 }}>×</button>
                    </span>
                  );
                })
              )}
            </div>
          </div>
          <button onClick={onClearExcludedSecs}
            style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
              padding:"3px 9px", color:"var(--text-secondary)", cursor:"pointer",
              fontFamily:"inherit", fontSize:"10px", flexShrink:0 }}>
            Quitar todas
          </button>
        </div>
      )}

      {/* Panel de preferencias */}
      {coreSubs.length > 0 && (
        <div className={prefsOpen ? undefined : "ah-prefs-closed"} style={{ background:"var(--bg-surface)", border:"1px solid var(--border-subtle)",
          borderRadius:"10px", padding:"12px 14px", marginBottom:"13px" }}>
          <button type="button" className="ah-prefs-toggle" aria-expanded={prefsOpen}
            onClick={() => setPrefsOpen(o => !o)}
            style={{ width:"100%", alignItems:"center", justifyContent:"space-between", background:"none", border:"none",
              padding:0, cursor:"pointer", fontFamily:"inherit", fontSize:"11px", fontWeight:700,
              color:"var(--text-tertiary)", letterSpacing:"0.12em" }}>
            <span>PREFERENCIAS</span><span>{prefsOpen ? "▲" : "▼"}</span>
          </button>
          <div className="ah-prefs-title" style={{ fontSize:"10px", fontWeight:700, color:"var(--text-faint)",
            letterSpacing:"0.12em", marginBottom:"8px" }}>PREFERENCIAS</div>

          <div className="ah-grid-2" style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"9px", marginBottom:"9px" }}>
            <div>
              <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block", marginBottom:"3px" }}>
                Primera clase no antes de
              </label>
              <input type="time" aria-label="Primera clase no antes de" value={prefs.minStart}
                onChange={e => setPrefs(p => ({ ...p, minStart:e.target.value }))}
                style={{ ...INP, width:"100%" }}/>
            </div>
            <div>
              <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block", marginBottom:"3px" }}>
                Última clase termina antes de
              </label>
              <input type="time" aria-label="Última clase termina antes de" value={prefs.maxEnd}
                onChange={e => setPrefs(p => ({ ...p, maxEnd:e.target.value }))}
                style={{ ...INP, width:"100%" }}/>
            </div>
          </div>

          <div>
            <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block", marginBottom:"3px" }}>
              Ordenar por
            </label>
            <select aria-label="Ordenar por" value={prefs.sort}
              onChange={e => setPrefs(p => ({ ...p, sort:e.target.value }))}
              style={{ ...INP, width:"100%" }}>
              <option value="compact">Más compacto (menos baches en el día)</option>
              <option value="fewer_days">Menos días a la semana</option>
              <option value="late">Empieza más tarde</option>
              <option value="early_end">Termina más temprano</option>
              {friendSlots && <option value="shared_free">⭐ Más tiempo libre compartido con amigo</option>}
              <option value="custom">🎛️ Personalizado (elige tus criterios)</option>
            </select>
          </div>

          {/* Constructor de orden personalizado — hasta 3 criterios en cascada,
              cada uno con su propia dirección (asc/desc). Reemplaza lo que antes
              eran "filtros apilados": el usuario decide qué pesa primero, segundo
              y tercero, en vez de un modo fijo predefinido. */}
          {prefs.sort === "custom" && (
            <div style={{ marginTop:"9px", display:"flex", flexDirection:"column", gap:"6px" }}>
              {[0,1,2].map(i => {
                const entry = prefs.customSortKeys?.[i] || { key:"span", dir:"asc" };
                const opts = CRITERIA_OPTIONS.filter(c => c.key!=="sharedFree" || friendSlots);
                return (
                  <div key={i} style={{ display:"grid", gridTemplateColumns:"20px 1fr auto", gap:"6px", alignItems:"center" }}>
                    <span style={{ fontSize:"10px", color:"var(--text-tertiary)", textAlign:"center", fontWeight:700 }}>{i+1}º</span>
                    <select aria-label={`Criterio ${i+1}`} value={entry.key}
                      onChange={e => setPrefs(p => {
                        const next = [{...(p.customSortKeys?.[0]||{key:"span",dir:"asc"})},{...(p.customSortKeys?.[1]||{key:"totalDays",dir:"asc"})},{...(p.customSortKeys?.[2]||{key:"avgStartMin",dir:"asc"})}];
                        next[i] = { ...next[i], key:e.target.value };
                        return { ...p, customSortKeys:next };
                      })}
                      style={{ ...INP, width:"100%" }}>
                      {opts.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                    </select>
                    <button onClick={() => setPrefs(p => {
                        const next = [{...(p.customSortKeys?.[0]||{key:"span",dir:"asc"})},{...(p.customSortKeys?.[1]||{key:"totalDays",dir:"asc"})},{...(p.customSortKeys?.[2]||{key:"avgStartMin",dir:"asc"})}];
                        next[i] = { ...next[i], dir: next[i].dir==="asc" ? "desc" : "asc" };
                        return { ...p, customSortKeys:next };
                      })}
                      title="Clic para cambiar la dirección" aria-label={`Dirección del criterio ${i+1}: ${entry.dir==="asc" ? "ascendente" : "descendente"}`}
                      style={{ background:"var(--border-default)", border:"1px solid var(--border-strong)",
                        borderRadius:"5px", padding:"6px 9px", color:"var(--text-muted)",
                        cursor:"pointer", fontFamily:"inherit", fontSize:"10px", fontWeight:700, whiteSpace:"nowrap" }}>
                      {entry.dir==="asc" ? "↑ Menor primero" : "↓ Mayor primero"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Ignorar cerradas */}
          <div style={{ marginTop:"9px", paddingTop:"9px", borderTop:"1px solid var(--border-default)",
            display:"flex", alignItems:"center", justifyContent:"space-between", gap:"10px" }}>
            <div>
              <div style={{ fontSize:"11px", color:"var(--text-primary)", fontWeight:600 }}>Ignorar secciones cerradas</div>
              <div style={{ fontSize:"10px", color:"var(--text-tertiary)", marginTop:"2px" }}>
                Las secciones CERRADA no se usan al generar combinaciones
              </div>
            </div>
            <button onClick={() => setSkipClosed(p => !p)}
              style={{ flexShrink:0,
                background:skipClosed ? "var(--green-bg)" : "var(--red-bg)",
                border:`1px solid ${skipClosed ? "var(--green-44)" : "var(--border-strong)"}`,
                borderRadius:"6px", padding:"6px 14px",
                color:skipClosed ? "var(--green)" : "var(--text-tertiary)",
                cursor:"pointer", fontFamily:"inherit", fontSize:"11px", fontWeight:700 }}>
              {skipClosed ? "✓ Activo" : "Inactivo"}
            </button>
          </div>

          {/* Bloque de almuerzo */}
          <div style={{ marginTop:"9px", paddingTop:"9px", borderTop:"1px solid var(--border-default)" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
              gap:"10px", marginBottom:prefs.lunchEnabled ? "8px" : "0" }}>
              <div>
                <div style={{ fontSize:"11px", color:"var(--text-primary)", fontWeight:600 }}>Bloque libre al mediodía</div>
                <div style={{ fontSize:"10px", color:"var(--text-tertiary)", marginTop:"2px" }}>
                  Ninguna clase en la franja de almuerzo
                </div>
              </div>
              <button onClick={() => setPrefs(p => ({ ...p, lunchEnabled:!p.lunchEnabled }))}
                style={{ flexShrink:0,
                  background:prefs.lunchEnabled ? "var(--blue-bg)" : "var(--red-bg)",
                  border:`1px solid ${prefs.lunchEnabled ? "var(--blue-44)" : "var(--border-strong)"}`,
                  borderRadius:"6px", padding:"6px 14px",
                  color:prefs.lunchEnabled ? "var(--blue-light)" : "var(--text-tertiary)",
                  cursor:"pointer", fontFamily:"inherit", fontSize:"11px", fontWeight:700 }}>
                {prefs.lunchEnabled ? "✓ Activo" : "Inactivo"}
              </button>
            </div>
            {prefs.lunchEnabled && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr auto 1fr", gap:"7px", alignItems:"center" }}>
                <div>
                  <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block",
                    marginBottom:"3px", letterSpacing:"0.06em" }}>LIBRE DESDE</label>
                  <input type="time" aria-label="Hora libre desde" value={prefs.lunchFrom}
                    onChange={e => setPrefs(p => ({ ...p, lunchFrom:e.target.value }))}
                    style={{ ...INP, width:"100%" }}/>
                </div>
                <span style={{ color:"var(--text-faint)", textAlign:"center", paddingTop:"14px" }}>–</span>
                <div>
                  <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block",
                    marginBottom:"3px", letterSpacing:"0.06em" }}>LIBRE HASTA</label>
                  <input type="time" aria-label="Hora libre hasta" value={prefs.lunchTo}
                    onChange={e => setPrefs(p => ({ ...p, lunchTo:e.target.value }))}
                    style={{ ...INP, width:"100%" }}/>
                </div>
              </div>
            )}
          </div>

          {/* Tiempo libre compartido */}
          <div style={{ marginTop:"10px", paddingTop:"10px", borderTop:"1px solid var(--border-default)" }}>
            <div style={{ fontSize:"10px", fontWeight:700, color:"var(--text-faint)",
              letterSpacing:"0.1em", marginBottom:"7px" }}>TIEMPO LIBRE COMPARTIDO</div>

            {!friendSlots && (
              <div style={{ display:"flex", gap:"7px", flexWrap:"wrap",
                alignItems:"center", marginBottom:"7px" }}>
                <label style={{ display:"flex", alignItems:"center", gap:"6px", background:"var(--border-default)",
                  border:"1px solid var(--border-strong)", borderRadius:"6px", padding:"7px 12px",
                  color:"var(--text-muted)", cursor:"pointer", fontSize:"11px",
                  fontFamily:"inherit", fontWeight:600 }}>
                  📁 Desde archivo .json
                  <input type="file" accept=".json" onChange={onFriendImport} style={{ display:"none" }}/>
                </label>
                <button onClick={onToggleFriendPasteMode}
                  style={{ background:friendPasteMode ? "var(--blue-bg-2)" : "var(--border-default)",
                    border:`1px solid ${friendPasteMode ? "var(--blue)" : "var(--border-strong)"}`,
                    borderRadius:"6px", padding:"7px 12px",
                    color:friendPasteMode ? "var(--blue-light)" : "var(--text-muted)",
                    cursor:"pointer", fontSize:"11px", fontFamily:"inherit", fontWeight:600 }}>
                  📋 Pegar JSON
                </button>
              </div>
            )}

            {!friendSlots && friendPasteMode && (
              <div style={{ background:"var(--bg-inset)", border:"1px solid var(--blue-bg-2)",
                borderRadius:"7px", padding:"10px", marginBottom:"7px" }}>
                <textarea value={friendPasteText}
                  onChange={e => { setFriendPasteText(e.target.value); setFriendPasteMsg({ text:"", ok:false }); }}
                  placeholder="Pega aquí el JSON exportado por tu amigo/a..."
                  style={{ ...INP, width:"100%", height:"72px", resize:"vertical",
                    fontSize:"10px", lineHeight:1.5, fontFamily:"monospace", marginBottom:"7px" }}/>
                <div style={{ display:"flex", gap:"7px" }}>
                  <button onClick={onCancelFriendPaste}
                    style={{ flex:1, background:"none", border:"1px solid var(--border-default)",
                      borderRadius:"6px", padding:"7px", color:"var(--text-tertiary)",
                      cursor:"pointer", fontFamily:"inherit", fontSize:"11px" }}>Cancelar</button>
                  <button onClick={onFriendPaste}
                    style={{ flex:2, background:"var(--blue)", border:"none", borderRadius:"6px",
                      padding:"7px", color:"var(--on-accent-blue)", fontWeight:700,
                      cursor:"pointer", fontFamily:"inherit", fontSize:"11px" }}>
                    ⚡ Cargar horario
                  </button>
                </div>
                {friendPasteMsg.text && (
                  <div style={{ marginTop:"6px", fontSize:"11px", padding:"5px 9px",
                    borderRadius:"5px", color:"var(--red)", background:"var(--red-bg)",
                    border:"1px solid var(--red-border)" }}>
                    {friendPasteMsg.text}
                  </div>
                )}
              </div>
            )}

            {friendSlots && (
              <div style={{ display:"flex", gap:"7px", flexWrap:"wrap",
                alignItems:"center", marginBottom:"6px" }}>
                <span style={{ fontSize:"10px", color:"var(--green)" }}>
                  ✓ {friendSlots.length} clases cargadas
                </span>
                <button onClick={onRemoveFriendSlots}
                  style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
                    padding:"4px 8px", color:"var(--text-tertiary)", cursor:"pointer",
                    fontFamily:"inherit", fontSize:"10px" }}>× Quitar</button>
              </div>
            )}

            <div style={{ fontSize:"10px", color:"var(--text-tertiary)", lineHeight:1.5 }}>
              Exporta tu horario con <strong style={{ color:"var(--text-muted)" }}>📤 Exportar</strong> y
              envía el JSON a tu amigo/a. Él/ella lo carga aquí para ver cuánto tiempo libre comparten.
            </div>
          </div>
        </div>
      )}

      {/* Sin combinaciones válidas */}
      {coreSubs.length > 0 && combos.length === 0 && (
        <div style={{ textAlign:"center", padding:"48px 0", color:"var(--text-faint)" }}>
          <div style={{ fontSize:"32px", marginBottom:"10px" }}>📭</div>
          <div style={{ fontSize:"13px", marginBottom:"4px", color:"var(--text-tertiary)" }}>No hay combinaciones válidas</div>
          <div style={{ fontSize:"11px" }}>Ajusta las preferencias o agrega más secciones</div>
          <button onClick={onGoToMaterias}
            style={{ marginTop:"14px", background:"var(--bg-surface)", border:"1px solid var(--border-default)",
              borderRadius:"7px", padding:"8px 18px", color:"var(--text-secondary)",
              cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>← Ir a Materias</button>
        </div>
      )}

      {/* Sin favoritas (filtro activo) */}
      {combos.length > 0 && showOnlyFavs && viewCombos.length === 0 && (
        <div style={{ textAlign:"center", padding:"44px 0", color:"var(--text-faint)" }}>
          <div style={{ fontSize:"36px", marginBottom:"10px", opacity:0.4 }}>☆</div>
          <div style={{ fontSize:"13px", marginBottom:"4px", color:"var(--text-secondary)", fontWeight:600 }}>
            Sin combinaciones favoritas
          </div>
          <div style={{ fontSize:"11px", color:"var(--text-faint)", marginBottom:"14px" }}>
            Navega entre las combinaciones y marca con ☆ las que quieras guardar
          </div>
          <button onClick={onToggleShowOnlyFavs}
            style={{ background:"var(--bg-surface)", border:"1px solid var(--border-default)", borderRadius:"7px",
              padding:"8px 18px", color:"var(--text-secondary)", cursor:"pointer",
              fontFamily:"inherit", fontSize:"12px" }}>← Ver todas</button>
        </div>
      )}

      {/* Vista de combinaciones */}
      {viewCombos.length > 0 && (
        <>
          {/* Barra de navegación */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            marginBottom:"9px", gap:"8px", flexWrap:"wrap" }}>
            <div style={{ display:"flex", alignItems:"center", gap:"8px",
              flexWrap:"wrap", fontSize:"11px", color:"var(--text-tertiary)" }}>
              {showOnlyFavs ? (
                <span>
                  <span style={{ color:"var(--amber)", fontWeight:700, fontSize:"15px" }}>★</span>
                  {" "}{viewCombos.length} favorita{viewCombos.length !== 1 ? "s" : ""}
                </span>
              ) : (
                <span>
                  <span style={{ color:"var(--amber)", fontWeight:700, fontSize:"15px" }}>{combos.length}</span>
                  {" "}combinaciones (fijas)
                </span>
              )}
              {favCount > 0 && (
                <button onClick={onToggleShowOnlyFavs}
                  title={showOnlyFavs ? "Ver todas" : "Mostrar solo favoritas"}
                  style={{ display:"inline-flex", alignItems:"center", gap:"4px",
                    background:showOnlyFavs ? "var(--amber-bg)" : "var(--amber-bg-4)",
                    border:`1px solid ${showOnlyFavs ? "var(--amber)" : "var(--amber-55)"}`,
                    borderRadius:"5px", padding:"2px 9px",
                    color:showOnlyFavs ? "var(--amber)" : "var(--amber-deep)",
                    cursor:"pointer", fontFamily:"inherit", fontSize:"10px", fontWeight:700 }}>
                  ★ {favCount}{showOnlyFavs ? " · ver todas" : ""}
                </button>
              )}
              {prefs.sort === "fewer_days" && viewCombos[si] && (
                <span style={{ color:"var(--purple)", fontSize:"10px" }}>
                  · {currentDays} días/sem
                </span>
              )}
              {prefs.sort === "shared_free" && friendSlots && viewCombos[si] && (
                <span style={{ color:"var(--green)", fontSize:"10px" }}>
                  · ⭐ {Math.round(currentSharedFree / 60)}h libres compartidas
                </span>
              )}
            </div>
            <div className="ah-toolbar ah-combo-bar" style={{ display:"flex", alignItems:"center", gap:"7px" }}>
              <button className="ah-fav-top" onClick={onToggleFav}
                title={isFav ? "Quitar de favoritas" : "Guardar como favorita"}
                style={{ background:isFav ? "var(--amber-bg)" : "none",
                  border:`1px solid ${isFav ? "var(--amber-66)" : "var(--border-strong)"}`,
                  borderRadius:"5px", padding:"5px 10px",
                  color:isFav ? "var(--amber)" : "var(--text-tertiary)",
                  cursor:"pointer", fontSize:"16px", lineHeight:1, transition:"all .15s" }}>
                {isFav ? "★" : "☆"}
              </button>
              <button onClick={onExportSchedule} title="Exportar esta combinación"
                style={{ background:"var(--border-default)", border:"1px solid var(--border-strong)", borderRadius:"5px",
                  padding:"5px 10px", color:"var(--text-muted)", cursor:"pointer",
                  fontFamily:"inherit", fontSize:"11px", fontWeight:600 }}>
                📤 Exportar
              </button>
              <button onClick={handleExportImage} disabled={imgBusy} title="Descargar el calendario como imagen PNG"
                style={{ background:"var(--border-default)", border:"1px solid var(--border-strong)", borderRadius:"5px",
                  padding:"5px 10px", color:"var(--text-muted)", cursor:imgBusy ? "default" : "pointer",
                  fontFamily:"inherit", fontSize:"11px", fontWeight:600, opacity:imgBusy ? 0.6 : 1 }}>
                {imgBusy ? "⏳ Generando..." : "📷 Imagen"}
              </button>
              <div className="ah-nav" style={{ display:"flex", alignItems:"center", gap:"7px" }}>
                <button onClick={() => setIdx(p => Math.max(0, p-1))} disabled={si === 0}
                  title="Anterior (←)"
                  style={{ background:"var(--bg-surface)", border:"1px solid var(--border-default)", borderRadius:"5px",
                    padding:"5px 12px", color:si===0 ? "var(--border-default)" : "var(--text-muted)",
                    cursor:si===0 ? "default" : "pointer", fontSize:"14px" }}>←</button>
                <span style={{ fontSize:"11px", color:"var(--text-tertiary)", fontFamily:"monospace",
                  minWidth:"54px", textAlign:"center" }}>{si+1} / {viewCombos.length}</span>
                <button onClick={() => setIdx(p => Math.min(viewCombos.length-1, p+1))}
                  disabled={si === viewCombos.length-1} title="Siguiente (→)"
                  style={{ background:"var(--bg-surface)", border:"1px solid var(--border-default)", borderRadius:"5px",
                    padding:"5px 12px",
                    color:si===viewCombos.length-1 ? "var(--border-default)" : "var(--text-muted)",
                    cursor:si===viewCombos.length-1 ? "default" : "pointer", fontSize:"14px" }}>→</button>
              </div>
            </div>
          </div>

          {/* Barra de estadísticas */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:"14px", alignItems:"center",
            marginBottom:"10px", padding:"8px 13px", background:"var(--bg-input)",
            borderRadius:"8px", border:"1px solid var(--border-subtle)", fontSize:"10px", color:"var(--text-secondary)" }}>
            <span>
              <span style={{ color:"var(--text-muted)", fontWeight:700, fontFamily:"monospace" }}>
                {currentDays}
              </span>{" "}días/sem
            </span>
            {weeklyMinutes > 0 && (
              <span>
                <span style={{ color:"var(--text-muted)", fontWeight:700, fontFamily:"monospace" }}>
                  {(weeklyMinutes/60).toFixed(1)}
                </span>{" "}h clase/sem
              </span>
            )}
            {avgStart && (
              <span>entrada prom.{" "}
                <span style={{ color:"var(--text-muted)", fontWeight:700, fontFamily:"monospace" }}>{avgStart}</span>
              </span>
            )}
            {freeDays > 0 && (
              <span style={{ color:"var(--green)" }}>
                <span style={{ fontWeight:700, fontFamily:"monospace" }}>{freeDays}</span>
                {" "}día{freeDays!==1?"s":""} libre{freeDays!==1?"s":""}
              </span>
            )}
            {totalCredits > 0 && (
              <span style={{ color:"var(--yellow)" }}>
                <span style={{ fontWeight:700, fontFamily:"monospace" }}>{totalCredits}</span>
                {" "}créditos
              </span>
            )}
            {noClassroomCount > 0 && (
              <span style={{ color:"var(--orange)" }}
                title="Secciones sin salón físico asignado (puede ser virtual o aún sin definir)">
                <span style={{ fontWeight:700, fontFamily:"monospace" }}>{noClassroomCount}</span>
                {" "}sin aula asignada
              </span>
            )}
          </div>

          {/* Chips de secciones */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:"5px", marginBottom:"10px" }}>
            {viewCombos[si].map(sec => {
              const prof = profLabel(sec.professor);
              return (
                <div key={sec.id} style={{ background:`${sec.color}12`, border:`1px solid ${sec.color}30`,
                  borderRadius:"6px", padding:"5px 9px", fontSize:"11px",
                  display:"flex", flexDirection:"column", gap:"3px" }}>
                  <div style={{ display:"flex", gap:"6px", alignItems:"center" }}>
                    {sec.classNbr && (
                      <span style={{ fontFamily:"monospace", fontSize:"10px",
                        color:ink(sec.color), background:`${sec.color}18`,
                        borderRadius:"3px", padding:"0 5px" }}>#{sec.classNbr}</span>
                    )}
                    <span style={{ fontWeight:700, color:ink(sec.color) }}>{sec.sName}</span>
                    {sec.credits > 0 && (
                      <span style={{ fontSize:"10px", color:"var(--yellow)", background:"var(--amber-bg-2)",
                        borderRadius:"3px", padding:"1px 5px", fontFamily:"monospace", flexShrink:0 }}>
                        {sec.credits}cr
                      </span>
                    )}
                    {sec.classroom && <span style={{ color:"var(--text-faint)", fontSize:"10px" }}>· {sec.classroom}</span>}
                  </div>
                  {prof && <span style={{ fontSize:"10px", color:"var(--prof)", fontWeight:500 }}>👤 {prof}</span>}
                  {!prof && sec.professor && <span style={{ fontSize:"10px", color:"var(--text-faint)", fontStyle:"italic" }}>Profesor por asignar</span>}
                  <div style={{ display:"flex", flexWrap:"wrap", gap:"3px" }}>
                    {sec.slots.map((sl, i) => (
                      <span key={i} style={{ fontFamily:"monospace", fontSize:"10px", color:"var(--text-muted)",
                        background:"var(--border-subtle)", borderRadius:"3px", padding:"1px 5px", whiteSpace:"nowrap" }}>
                        {DS[sl.day]} {sl.start}–{sl.end}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Panel de posibles */}
          {electSubs.length > 0 && (
            <div style={{ background:"var(--bg-surface)", border:"1px solid var(--purple-deep-44)",
              borderRadius:"10px", padding:"10px 14px", marginBottom:"10px" }}>
              <div style={{ fontSize:"10px", fontWeight:700, color:"var(--purple)",
                letterSpacing:"0.1em", marginBottom:"8px" }}>
                POSIBLES QUE ENCAJAN EN ESTE HORARIO
                {fittingElectives.length > 0 && (
                  <span style={{ marginLeft:"8px", background:"var(--purple-deep-bg)", color:"var(--purple)",
                    borderRadius:"3px", padding:"0 5px", fontSize:"10px" }}>
                    {fittingElectives.length}
                  </span>
                )}
              </div>
              {fittingElectives.length > 0 ? (
                <div style={{ display:"flex", flexWrap:"wrap", gap:"6px" }}>
                  {fittingElectives.map(({ sub, sections }) => {
                    const active = previewElect?.sub.id === sub.id;
                    const pSec   = active ? previewElect.section : sections[0];
                    const prof   = profLabel(pSec.professor);
                    return (
                      <button key={sub.id} onClick={() => onTogglePreview(sub, sections)}
                        style={{ background:active ? `${sub.color}28` : `${sub.color}10`,
                          border:`1px solid ${active ? sub.color : sub.color+"30"}`,
                          borderRadius:"8px", padding:"7px 11px", cursor:"pointer",
                          fontFamily:"inherit", textAlign:"left",
                          display:"flex", flexDirection:"column", gap:"3px", transition:"all .15s" }}>
                        <div style={{ fontSize:"12px", fontWeight:700, color:ink(sub.color),
                          display:"flex", alignItems:"center", gap:"6px" }}>
                          {active && <span>↗</span>}
                          {sub.name}
                          <span style={{ fontSize:"10px", color:ink(sub.color), fontWeight:400 }}>
                            ({sections.length} secc.)
                          </span>
                        </div>
                        {prof && <div style={{ fontSize:"10px", color:"var(--prof)" }}>👤 {prof}</div>}
                        {!prof && pSec.professor && <div style={{ fontSize:"10px", color:"var(--text-faint)", fontStyle:"italic" }}>Profesor por asignar</div>}
                        <div style={{ fontSize:"10px", color:ink(sub.color) }}>
                          {pSec.slots.map(sl => `${DS[sl.day]} ${sl.start}–${sl.end}`).join(", ")}
                        </div>
                        {active && sections.length > 1 && (
                          <div style={{ fontSize:"10px", color:ink(sub.color) }}>
                            Secc. {previewElect.secIdx+1}/{sections.length} · clic para siguiente
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ fontSize:"11px", color:"var(--text-tertiary)" }}>
                  Ninguna posible encaja en este horario sin chocar con las fijas.
                </div>
              )}
            </div>
          )}

          {/* Calendario */}
          <div ref={calRef} style={{ background:"var(--bg-app)", border:"1px solid var(--border-subtle)",
            borderRadius:"10px", overflow:"hidden" }}>
            <Calendar combo={viewCombos[si]} preview={previewElect?.section ?? null}
              onSwipe={handleSwipe} position={si+1} total={viewCombos.length}/>
          </div>

          {/* Barra inferior (celular): navegación y favorita siempre a la mano */}
          <div className="ah-bar-space"/>
          <div className="ah-bar" role="toolbar" aria-label="Combinaciones">
            <button type="button" onClick={() => handleSwipe(-1)} disabled={si === 0} aria-label="Anterior">←</button>
            <span aria-live="polite">{si+1} / {viewCombos.length}</span>
            <button type="button" onClick={() => handleSwipe(1)} disabled={si === viewCombos.length-1}
              aria-label="Siguiente">→</button>
            <button type="button" className="ah-bar-fav" onClick={onToggleFav} aria-pressed={!!isFav}
              aria-label={isFav ? "Quitar de favoritas" : "Guardar como favorita"}>
              {isFav ? "★" : "☆"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
