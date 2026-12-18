import { DAYS, DS, secKey, findByKey, ink } from "./utils.js";
import { profLabel } from "./utils.js";
import StatusBadge from "./StatusBadge.jsx";

export default function SubjectCard({
  sub, isExpanded, isExcluded, isDisabled, lockedSecs, skipClosed,
  excludedSecs, onToggleExclude, onToggleDisable,
  // Edición de nombre
  isEditingName, editNameValue,
  onStartEditName, onEditNameChange, onSaveEditName, onEditCode, onCancelEditName,
  // Acciones de la tarjeta
  onToggleExpand, onToggleRole, onDelete, onCreditChange,
  // Secciones
  onToggleLock, onDeleteSec, onOpenEditSec, onToggleSecStatus,
  // Formulario agregar / editar sección
  showingSecForm, editSecId, sf, showImp, impText, impMsg, bulkSecs,
  onOpenAddSec, onCloseSecForm, onSaveSec,
  onToggleShowImp, onImpTextChange, onDetect,
  onAddBulk, onCancelBulk,
  onUpdateSlot, onAddSlot, onRemoveSlot, onSfFieldChange,
  // Panel re-importar
  showingReImp, reImpText, reImpMsg, reImpSecs,
  onOpenReImp, onCloseReImp, onReImpTextChange, onReImpDetect, onDoReImp,
  INP,
}) {
  const isElect    = sub.role === "elective";
  const lockedSecId = lockedSecs[sub.id];

  return (
    <div style={{
      background:"var(--bg-surface)", marginBottom:"8px", borderRadius:"10px",
      transition:"border-color .2s",
      border:`1px ${isExcluded||isDisabled ? "dashed" : "solid"} ${isExpanded ? sub.color+"44" : isDisabled ? "var(--border-strong)" : isExcluded ? "var(--red-border-2)" : "var(--border-subtle)"}`,
    }}>

      {/* ── Cabecera ──────────────────────────────────────────────────────── */}
      <div className="ah-sub-head" style={{ display:"flex", alignItems:"center", padding:"10px 13px", gap:"8px" }}>
        <div style={{ width:"9px", height:"9px", borderRadius:"2px",
          backgroundColor:sub.color, flexShrink:0, cursor:"pointer" }}
          aria-hidden="true" onClick={onToggleExpand}/>

        {isEditingName ? (
          <input autoFocus className="ah-sub-name" value={editNameValue}
            onChange={e => onEditNameChange(e.target.value)}
            onKeyDown={e => { if(e.key==="Enter") onSaveEditName(); if(e.key==="Escape") onCancelEditName(); }}
            onBlur={onSaveEditName}
            style={{ ...INP, flex:1, padding:"3px 8px", fontSize:"13px", fontWeight:600 }}/>
        ) : (
          <span className="ah-sub-name" style={{ fontWeight:600, flex:1, fontSize:"13px", cursor:"pointer" }}
            role="button" tabIndex={0} aria-expanded={isExpanded}
            onClick={onToggleExpand} onDoubleClick={onStartEditName}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggleExpand(); } else if (e.key === "F2") { e.preventDefault(); onStartEditName(); } }}
            title="Doble clic o F2 para renombrar">
            {sub.name}
          </span>
        )}

        <button onClick={onEditCode} title="Código de la materia (clic para cambiarlo)" aria-label={`Código de ${sub.name}`}
          style={{ background:"none", border:`1px ${sub.codigo ? "solid" : "dashed"} var(--border-strong)`, borderRadius:"4px", padding:"2px 6px",
            fontSize:"10px", color:sub.codigo ? "var(--text-tertiary)" : "var(--amber)", cursor:"pointer", flexShrink:0, fontFamily:"inherit" }}>
          {sub.codigo || "+ código"}
        </button>

        <button onClick={onToggleRole} title="Cambiar tipo"
          style={{ background:isElect ? "var(--purple-bg)" : "var(--amber-bg)",
            border:`1px solid ${isElect ? "var(--purple-44)" : "var(--amber-44)"}`,
            borderRadius:"4px", padding:"2px 8px", fontSize:"10px", fontWeight:700,
            color:isElect ? "var(--purple)" : "var(--amber)", cursor:"pointer", flexShrink:0 }}>
          {isElect ? "POSIBLE" : "FIJA"}
        </button>

        {isExcluded && (
          <span style={{ fontSize:"10px", fontWeight:700, padding:"1px 5px", borderRadius:"3px",
            background:"var(--red-border)", color:"var(--red)", border:"1px solid var(--red-border-3)", flexShrink:0 }}>
            NO ENCAJA
          </span>
        )}
        <button onClick={onToggleDisable}
          title={isDisabled ? "Reactivar en combinaciones" : "Pausar: excluir de combinaciones"}
          style={{ background:isDisabled ? "var(--red-bg)" : "none",
            border:`1px solid ${isDisabled ? "var(--red-border-2)" : "var(--border-default)"}`,
            borderRadius:"4px", padding:"1px 7px", fontSize:"10px", fontWeight:700,
            color:isDisabled ? "var(--red)" : "var(--text-faint)",
            cursor:"pointer", flexShrink:0, lineHeight:1.6 }}>
          {isDisabled ? "⊘" : "⊙"}
        </button>
        {isDisabled && (
          <span style={{ fontSize:"10px", fontWeight:700, padding:"1px 5px", borderRadius:"3px",
            background:"var(--red-bg)", color:"var(--red)",
            border:"1px solid var(--red-border-2)", flexShrink:0 }}>
            PAUSADA
          </span>
        )}

        {lockedSecId && (() => {
          const lsec = findByKey(sub.sections, lockedSecId);
          return lsec ? (
            <span style={{ fontSize:"10px", fontWeight:700, padding:"1px 6px", borderRadius:"3px",
              background:"var(--amber-bg)", color:"var(--amber)", border:"1px solid var(--amber-44)",
              flexShrink:0, display:"flex", alignItems:"center", gap:"3px" }}>
              🔒{lsec.classNbr ? ` #${lsec.classNbr}` : ""}
            </span>
          ) : null;
        })()}

        <span style={{ fontSize:"10px", color:"var(--text-faint)", flexShrink:0 }}>{sub.sections.length} secc.</span>

        <div style={{ display:"flex", alignItems:"center", gap:"2px", flexShrink:0 }} title="Créditos">
          <input type="number" min="0" max="20" value={sub.credits||""} placeholder="0"
            onChange={e => onCreditChange(e.target.value)}
            style={{ background:"var(--bg-input)", border:"1px solid var(--border-default)", borderRadius:"4px",
              padding:"1px 3px", color:"var(--yellow)", fontSize:"10px", fontFamily:"inherit",
              width:"30px", textAlign:"center", outline:"none" }}/>
          <span style={{ fontSize:"10px", color:"var(--text-faint)" }}>cr</span>
        </div>

        <button className="ah-sub-edit" onClick={onStartEditName} title="Renombrar"
          style={{ background:"none", border:"none", color:"var(--text-tertiary)", cursor:"pointer",
            fontSize:"13px", padding:"0 1px", lineHeight:1 }}>✎</button>
        <button onClick={onDelete}
          style={{ background:"none", border:"none", color:"var(--text-tertiary)", cursor:"pointer",
            fontSize:"16px", lineHeight:1, padding:"0 2px" }}>×</button>
        <span style={{ color:"var(--text-faint)", fontSize:"11px", cursor:"pointer" }}
          onClick={onToggleExpand}>{isExpanded ? "▲" : "▼"}</span>
      </div>

      {/* ── Cuerpo expandido ──────────────────────────────────────────────── */}
      {isExpanded && (
        <div style={{ borderTop:"1px solid var(--border-subtle)", padding:"11px 13px" }}>

          {/* Grid de secciones existentes */}
          {sub.sections.length > 0 && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:"5px", marginBottom:"10px" }}>
              {sub.sections.map((sec, si2) => {
                const prof = profLabel(sec.professor);
                const isLocked        = lockedSecs[sub.id] === secKey(sec);
                const isClosed        = /cerr/i.test(sec.status);
                const isAutoExcluded  = skipClosed && isClosed && !isLocked;
                const isManualExcluded = !isLocked && excludedSecs.includes(secKey(sec));
                const isExcludedSec   = isAutoExcluded || isManualExcluded;
                return (
                  <div key={sec.id} className="ah-sec" style={{
                    background: isLocked ? `${sub.color}1c` : isExcludedSec ? "transparent" : `${sub.color}10`,
                    border: isLocked ? `1px solid ${sub.color}99` : isExcludedSec ? "1px dashed var(--border-strong)" : `1px solid ${sub.color}28`,
                    borderRadius:"7px", padding:"6px 10px", display:"flex", flexDirection:"column",
                    gap:"3px", minWidth:"110px", maxWidth:"190px",
                    boxShadow: isLocked ? `0 0 0 1px ${sub.color}33` : undefined,
                  }}>
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:"4px" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:"4px", flexWrap:"wrap" }}>
                        {sec.classNbr
                          ? <span style={{ fontFamily:"monospace", fontSize:"11px", fontWeight:700, color:ink(sub.color) }}>#{sec.classNbr}</span>
                          : <span style={{ fontSize:"10px", fontWeight:700, color:ink(sub.color) }}>Secc.{si2+1}</span>}
                        <StatusBadge status={sec.status || "Abierta"} onToggle={() => onToggleSecStatus(sec.id)}/>
                        {isLocked && (
                          <span style={{ fontSize:"10px", fontWeight:700, color:"var(--amber)",
                            background:"var(--amber-bg)", border:"1px solid var(--amber-55)",
                            borderRadius:"3px", padding:"1px 4px" }}>ANCLADA</span>
                        )}
                        {isManualExcluded && (
                          <span style={{ fontSize:"10px", fontWeight:700, color:"var(--red)",
                            background:"var(--red-bg)", border:"1px solid var(--red-border)",
                            borderRadius:"3px", padding:"1px 4px" }}>EXCLUIDA</span>
                        )}
                      </div>
                      <div style={{ display:"flex", gap:"3px", flexShrink:0 }}>
                        {!isLocked && (
                          <button onClick={() => onToggleExclude(secKey(sec))}
                            title={isManualExcluded ? "Volver a incluir en combinaciones" : "Excluir de combinaciones automáticas"}
                            style={{ background:"none", border:"none",
                              color:isManualExcluded ? "var(--red)" : "var(--text-faint)",
                              cursor:"pointer", fontSize:"12px", padding:"0", lineHeight:1 }}>
                            {isManualExcluded ? "🚫" : "👁️"}
                          </button>
                        )}
                        <button onClick={() => onToggleLock(secKey(sec))}
                          title={isLocked ? "Quitar ancla" : "Anclar sección"}
                          style={{ background:"none", border:"none",
                            color:isLocked ? "var(--amber)" : "var(--text-faint)",
                            cursor:"pointer", fontSize:"12px", padding:"0", lineHeight:1 }}>
                          {isLocked ? "🔒" : "🔓"}
                        </button>
                        <button onClick={() => onOpenEditSec(sec)} title="Editar"
                          style={{ background:"none", border:"none", color:"var(--text-secondary)",
                            cursor:"pointer", fontSize:"12px", padding:"0", lineHeight:1 }}>✎</button>
                        <button onClick={() => onDeleteSec(sec.id)}
                          style={{ background:"none", border:"none", color:"var(--text-tertiary)",
                            cursor:"pointer", fontSize:"13px", lineHeight:1, padding:"0" }}>×</button>
                      </div>
                    </div>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:"3px" }}>
                      {sec.slots.map((sl, i) => (
                        <span key={i} style={{ background:`${sub.color}18`, border:`1px solid ${sub.color}30`,
                          borderRadius:"3px", padding:"1px 5px", fontSize:"10px", color:"var(--text-light)",
                          fontFamily:"monospace", whiteSpace:"nowrap" }}>
                          {DS[sl.day]} {sl.start}–{sl.end}
                        </span>
                      ))}
                    </div>
                    {prof && <span style={{ fontSize:"10px", color:"var(--prof)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", fontWeight:500 }}>{prof}</span>}
                    {!prof && sec.professor && <span style={{ fontSize:"10px", color:"var(--text-faint)", fontStyle:"italic" }}>Por asignar</span>}
                    {sec.classroom && <span style={{ fontSize:"10px", color:"var(--text-tertiary)", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{sec.classroom}</span>}
                  </div>
                );
              })}
            </div>
          )}

          {/* Botones de acción */}
          {!showingSecForm && !showingReImp && (
            <div style={{ display:"flex", gap:"6px" }}>
              <button onClick={onOpenAddSec}
                style={{ flex:2, background:"none", border:"1px dashed var(--border-default)",
                  borderRadius:"7px", padding:"7px 10px", color:"var(--text-faint)",
                  cursor:"pointer", fontSize:"12px", fontFamily:"inherit",
                  display:"flex", alignItems:"center", justifyContent:"center", gap:"5px" }}>
                <span style={{ fontSize:"14px", lineHeight:1 }}>+</span> Agregar sección
              </button>
              <button onClick={onOpenReImp}
                style={{ flex:1, background:"none", border:"1px dashed var(--green-border)",
                  borderRadius:"7px", padding:"7px 10px", color:"var(--green)",
                  cursor:"pointer", fontSize:"11px", fontFamily:"inherit",
                  display:"flex", alignItems:"center", justifyContent:"center", gap:"4px" }}>
                ⟳ Re-importar
              </button>
            </div>
          )}

          {/* ── Formulario de sección ────────────────────────────────────── */}
          {showingSecForm && (
            <div style={{ background:"var(--bg-app)", border:"1px solid var(--border-strong)",
              borderRadius:"8px", padding:"12px", marginTop:"6px" }}>
              <div style={{ fontSize:"10px", fontWeight:700, color:"var(--text-tertiary)",
                letterSpacing:"0.1em", marginBottom:"10px" }}>
                {editSecId ? "EDITAR SECCIÓN" : "NUEVA SECCIÓN"}
              </div>

              {/* Importador HTML */}
              <div style={{ marginBottom:"10px" }}>
                <button onClick={onToggleShowImp}
                  style={{ background:"none", border:`1px solid ${showImp ? "var(--green-border-3)" : "var(--green-border)"}`,
                    borderRadius:"6px", padding:"7px 11px", color:"var(--green)", cursor:"pointer",
                    fontFamily:"inherit", fontSize:"11px", fontWeight:600, width:"100%",
                    textAlign:"left", display:"flex", alignItems:"center", gap:"7px" }}>
                  <span>{showImp ? "▲" : "📋"}</span>
                  {showImp ? "Cerrar importador" : "Pegar desde PeopleSoft — HTML o texto"}
                </button>

                {showImp && (
                  <div style={{ marginTop:"6px", background:"var(--bg-inset)",
                    border:"1px solid var(--green-border)", borderRadius:"7px", padding:"10px" }}>
                    <textarea value={impText} onChange={e => onImpTextChange(e.target.value)}
                      placeholder="Pega aquí el HTML del inspector o el texto de la clase..."
                      style={{ ...INP, width:"100%", height:"80px", resize:"vertical",
                        fontSize:"11px", lineHeight:1.5, fontFamily:"monospace" }}/>
                    <button onClick={onDetect}
                      style={{ marginTop:"6px", background:"var(--green)", border:"none",
                        borderRadius:"6px", padding:"7px 16px", color:"var(--on-accent)",
                        fontWeight:700, cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                      ⚡ Detectar datos automáticamente
                    </button>
                  </div>
                )}

                {bulkSecs && (
                  <div style={{ marginTop:"8px", background:"var(--bg-inset)",
                    border:"1px solid var(--green-border-2)", borderRadius:"7px", padding:"10px" }}>
                    <div style={{ fontSize:"11px", fontWeight:700, color:"var(--green)", marginBottom:"7px" }}>
                      ✓ Se detectaron {bulkSecs.length} secciones:
                    </div>
                    <div style={{ maxHeight:"140px", overflowY:"auto", marginBottom:"8px" }}>
                      {bulkSecs.map((s, i) => {
                        const cl = /cerr/i.test(s.status);
                        const pr = profLabel(s.professor);
                        return (
                          <div key={i} style={{ display:"flex", alignItems:"center", gap:"8px",
                            padding:"4px 0", borderBottom:cl ? "1px dashed var(--border-strong)" : "1px solid var(--border-subtle)",
                            fontSize:"10px" }}>
                            <span style={{ fontFamily:"monospace", color:cl?"var(--text-secondary)":"var(--green)",
                              fontWeight:700, minWidth:"52px" }}>#{s.classNbr||"—"}</span>
                            <div style={{ flex:1, display:"flex", flexWrap:"wrap", gap:"3px" }}>
                              {s.slots.map((sl,j) => (
                                <span key={j} style={{ background:"var(--bg-chip)", borderRadius:"3px",
                                  padding:"0 4px", fontFamily:"monospace", color:"var(--text-muted)", whiteSpace:"nowrap" }}>
                                  {DS[sl.day]} {sl.start}–{sl.end}
                                </span>
                              ))}
                            </div>
                            {pr && <span style={{ fontSize:"10px", color:"var(--prof)", flexShrink:0 }}>{pr}</span>}
                            <StatusBadge status={s.status}/>
                          </div>
                        );
                      })}
                    </div>
                    <div style={{ display:"flex", gap:"7px" }}>
                      <button onClick={onCancelBulk}
                        style={{ flex:1, background:"none", border:"1px solid var(--border-default)",
                          borderRadius:"6px", padding:"7px", color:"var(--text-secondary)",
                          cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>Cancelar</button>
                      <button onClick={onAddBulk}
                        style={{ flex:2, background:"var(--green)", border:"none",
                          borderRadius:"6px", padding:"7px", color:"var(--on-accent)",
                          fontWeight:700, cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                        Agregar las {bulkSecs.length} secciones →
                      </button>
                    </div>
                  </div>
                )}

                {impMsg.text && (
                  <div style={{ marginTop:"6px", fontSize:"11px", padding:"5px 9px", borderRadius:"5px",
                    color:impMsg.ok?"var(--green)":"var(--red)",
                    background:impMsg.ok?"var(--green-bg)":"var(--red-bg)",
                    border:`1px solid ${impMsg.ok?"var(--green-border)":"var(--red-border)"}` }}>
                    {impMsg.text}
                  </div>
                )}
              </div>

              {/* Campos manuales */}
              {!bulkSecs && (
                <>
                  <div style={{ display:"flex", flexDirection:"column", gap:"7px", marginBottom:"8px" }}>
                    <div style={{ display:"grid", gridTemplateColumns:"100px 1fr", gap:"7px" }}>
                      <div>
                        <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block",
                          marginBottom:"2px", letterSpacing:"0.06em" }}>NRO CLASE</label>
                        <input placeholder="10766" value={sf.classNbr}
                          onChange={e => onSfFieldChange("classNbr", e.target.value)}
                          style={{ ...INP, width:"100%" }}/>
                      </div>
                      <div>
                        <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block",
                          marginBottom:"2px", letterSpacing:"0.06em" }}>INSTRUCTOR</label>
                        <input placeholder="Nombre del profesor" value={sf.professor}
                          onChange={e => onSfFieldChange("professor", e.target.value)}
                          style={{ ...INP, width:"100%" }}/>
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize:"10px", color:"var(--text-tertiary)", display:"block",
                        marginBottom:"2px", letterSpacing:"0.06em" }}>AULA</label>
                      <input placeholder="SC002-P001" value={sf.classroom}
                        onChange={e => onSfFieldChange("classroom", e.target.value)}
                        style={{ ...INP, width:"100%" }}/>
                    </div>
                  </div>

                  <div style={{ fontSize:"10px", color:"var(--text-faint)", fontWeight:700,
                    marginBottom:"5px", letterSpacing:"0.1em" }}>FRANJAS HORARIAS</div>

                  {sf.slots.map((sl, i) => (
                    <div key={i} className="ah-slot-row" style={{ display:"grid",
                      gridTemplateColumns:"66px 1fr auto 1fr 20px",
                      gap:"5px", marginBottom:"5px", alignItems:"center" }}>
                      <select value={sl.day} onChange={e => onUpdateSlot(i,"day",e.target.value)} style={INP}>
                        {DAYS.map(d => <option key={d} value={d}>{DS[d]}</option>)}
                      </select>
                      <input type="time" value={sl.start}
                        onChange={e => onUpdateSlot(i,"start",e.target.value)} style={INP}/>
                      <span style={{ color:"var(--text-faint)", textAlign:"center" }}>–</span>
                      <input type="time" value={sl.end}
                        onChange={e => onUpdateSlot(i,"end",e.target.value)} style={INP}/>
                      <button onClick={() => onRemoveSlot(i)} disabled={sf.slots.length <= 1}
                        style={{ background:"none", border:"none",
                          color:sf.slots.length > 1 ? "var(--text-tertiary)" : "transparent",
                          cursor:"pointer", fontSize:"14px", padding:"0", lineHeight:1 }}>×</button>
                    </div>
                  ))}

                  <button onClick={onAddSlot}
                    style={{ background:"none", border:"1px dashed var(--border-default)", borderRadius:"5px",
                      padding:"5px 0", color:"var(--text-faint)", cursor:"pointer", fontFamily:"inherit",
                      fontSize:"11px", width:"100%", marginBottom:"9px" }}>
                    + Agregar franja horaria
                  </button>

                  <div style={{ display:"flex", gap:"7px" }}>
                    <button onClick={onCloseSecForm}
                      style={{ flex:1, background:"none", border:"1px solid var(--border-default)",
                        borderRadius:"6px", padding:"8px", color:"var(--text-tertiary)",
                        cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>Cancelar</button>
                    <button onClick={onSaveSec}
                      style={{ flex:2, background:sub.color, border:"none",
                        borderRadius:"6px", padding:"8px", color:"#000",
                        fontWeight:700, cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                      {editSecId ? "Guardar cambios" : "Guardar sección"}
                    </button>
                  </div>
                </>
              )}

              {bulkSecs && (
                <button onClick={onCloseSecForm}
                  style={{ width:"100%", background:"none", border:"1px solid var(--border-default)",
                    borderRadius:"6px", padding:"8px", color:"var(--text-tertiary)",
                    cursor:"pointer", fontFamily:"inherit", fontSize:"12px", marginTop:"6px" }}>
                  Cerrar
                </button>
              )}
            </div>
          )}

          {/* ── Panel Re-importar ────────────────────────────────────────── */}
          {showingReImp && (
            <div style={{ background:"var(--bg-app)", border:"1px solid var(--green-border-2)",
              borderRadius:"8px", padding:"12px", marginTop:"6px" }}>
              <div style={{ fontSize:"10px", fontWeight:700, color:"var(--green)",
                letterSpacing:"0.1em", marginBottom:"6px" }}>⟳ RE-IMPORTAR — {sub.name}</div>
              <div style={{ fontSize:"10px", color:"var(--text-tertiary)", marginBottom:"7px", lineHeight:1.5 }}>
                Pega el HTML actualizado. Útil cuando la universidad asigne profesores.
              </div>
              <textarea value={reImpText} onChange={e => onReImpTextChange(e.target.value)}
                placeholder="Pega aquí el HTML del inspector..."
                style={{ ...INP, width:"100%", height:"80px", resize:"vertical",
                  fontSize:"11px", lineHeight:1.5, fontFamily:"monospace", marginBottom:"7px" }}/>

              {!reImpSecs && (
                <button onClick={onReImpDetect}
                  style={{ background:"var(--green)", border:"none", borderRadius:"6px",
                    padding:"7px 14px", color:"var(--on-accent)", fontWeight:700,
                    cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                  ⚡ Detectar secciones
                </button>
              )}

              {reImpSecs && (
                <div>
                  <div style={{ fontSize:"10px", color:"var(--green)", marginBottom:"7px" }}>
                    Se detectaron <strong>{reImpSecs.length}</strong> secciones. ¿Cómo proceder?
                  </div>
                  <div style={{ display:"flex", gap:"7px" }}>
                    <button onClick={() => onDoReImp("merge")}
                      style={{ flex:2, background:"var(--green)", border:"none", borderRadius:"6px",
                        padding:"8px", color:"var(--on-accent)", fontWeight:700,
                        cursor:"pointer", fontFamily:"inherit", fontSize:"11px" }}>
                      Actualizar por Nº clase
                    </button>
                    <button onClick={() => onDoReImp("replace")}
                      style={{ flex:1, background:"none", border:"1px solid var(--red)",
                        borderRadius:"6px", padding:"8px", color:"var(--red)",
                        cursor:"pointer", fontFamily:"inherit", fontSize:"11px" }}>
                      Reemplazar todo
                    </button>
                  </div>
                </div>
              )}

              {reImpMsg.text && (
                <div style={{ marginTop:"7px", fontSize:"11px", padding:"5px 9px", borderRadius:"5px",
                  color:reImpMsg.ok?"var(--green)":"var(--red)",
                  background:reImpMsg.ok?"var(--green-bg)":"var(--red-bg)",
                  border:`1px solid ${reImpMsg.ok?"var(--green-border)":"var(--red-border)"}` }}>
                  {reImpMsg.text}
                </div>
              )}

              <button onClick={onCloseReImp}
                style={{ marginTop:"8px", width:"100%", background:"none",
                  border:"1px solid var(--border-default)", borderRadius:"6px", padding:"7px",
                  color:"var(--text-tertiary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                Cerrar
              </button>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
