import { useState } from "react";
import { DS, normalizeText } from "./utils.js";
import LibraryMenu from "./LibraryMenu.jsx";
import { profLabel } from "./utils.js";
import SubjectCard from "./SubjectCard.jsx";

const SEARCH_FROM = 6;

export default function MateriasTab({
  displaySubs, exSub, combosCount, showGoButton,
  newName, onNewNameChange, onAddSub, newCode, onNewCodeChange, newCredits, onNewCreditsChange, addMsg, onEditCode,
  onTxtFile, txtImport, onToggleTxtImportItem, onToggleTxtImportSelectAll,
  onConfirmTxtImport, onCancelTxtImport,
  onLibraryFile, libraryImport, libraryMsg,
  onToggleLibraryItem, onToggleLibrarySelectAll, onConfirmLibraryImport, onReplaceLibrary, onCancelLibraryImport,
  onExportLibrary, onLoadCatalog, onNewSemester,
  onGoToHorarios,
  disabledSubs, onToggleDisableSub,
  // Estado pass-through → SubjectCard
  exp, lockedSecs, skipClosed,
  excludedSecs, onToggleExclude,
  editSubId, editSubName,
  addSecId, editSecId, sf, showImp, impText, impMsg, bulkSecs,
  reImpSubId, reImpText, reImpMsg, reImpSecs,
  // Handlers pass-through → SubjectCard
  onStartEditSub, onEditSubNameChange, onSaveSubName, onCancelEditSub,
  onExpandSub, onToggleRole, onDeleteSub, onCreditChange,
  onToggleLock, onDeleteSec, onOpenEditSec, onToggleSecStatus,
  onOpenAddSec, onCloseSecForm, onSaveSec,
  onToggleShowImp, onImpTextChange, onDetect, onAddBulk, onCancelBulk,
  onUpdateSlot, onAddSlot, onRemoveSlot, onSfFieldChange,
  onOpenReImp, onCloseReImp, onReImpTextChange, onReImpDetect, onDoReImp,
  INP,
}) {
  // Buscador del selector de biblioteca/catálogo: solo aparece si hay muchas materias
  const [libQuery, setLibQuery] = useState("");
  const libItems = libraryImport?.items || [];
  const showLibSearch = libItems.length > SEARCH_FROM;
  const q = showLibSearch ? normalizeText(libQuery.trim()) : "";
  const libVisible = libItems.map((it, i) => ({ it, i })).filter(v => normalizeText(v.it.name).includes(q));

  return (
    <div>
      {/* Leyenda de tipos */}
      <div style={{ display:"flex", gap:"10px", marginBottom:"12px", background:"var(--bg-surface)",
        border:"1px solid var(--border-subtle)", borderRadius:"8px", padding:"9px 12px",
        fontSize:"11px", color:"var(--text-secondary)", flexWrap:"wrap", alignItems:"center" }}>
        <span style={{ color:"var(--text-muted)", fontWeight:600, flexShrink:0 }}>Tipos:</span>
        <span>
          <span style={{ background:"var(--amber-bg)", border:"1px solid var(--amber-44)", borderRadius:"3px",
            padding:"1px 6px", fontSize:"10px", fontWeight:700, color:"var(--amber)" }}>FIJA</span>
          {" "}siempre en la mezcla
        </span>
        <span>
          <span style={{ background:"var(--purple-bg)", border:"1px solid var(--purple-44)", borderRadius:"3px",
            padding:"1px 6px", fontSize:"10px", fontWeight:700, color:"var(--purple)" }}>POSIBLE</span>
          {" "}electiva opcional — se muestra cuáles encajan
        </span>
        {displaySubs.length > 0 && (
          <button onClick={onNewSemester}
            title="Descargar un respaldo y eliminar todas las materias"
            style={{ marginLeft:"auto", background:"transparent", border:"1px solid var(--red)",
              borderRadius:"6px", padding:"4px 10px", color:"var(--red)", cursor:"pointer",
              fontFamily:"inherit", fontSize:"11px", fontWeight:700, flexShrink:0 }}>
            🗑 Borrar todo
          </button>
        )}
      </div>

      {/* Formulario nueva materia */}
      {addMsg && <p role="alert" style={{ margin:"0 0 6px", fontSize:"12px", color:"var(--amber)" }}>{addMsg}</p>}
      <div className="ah-add" style={{ display:"flex", gap:"8px", marginBottom:"14px" }}>
        <input value={newName} onChange={e => onNewNameChange(e.target.value)}
          onKeyDown={e => e.key === "Enter" && onAddSub()}
          placeholder="Nombre de la materia..."
          style={{ ...INP, flex:1, padding:"10px 12px", fontSize:"13px" }}/>
        <input value={newCode} onChange={e => onNewCodeChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onKeyDown={e => e.key === "Enter" && onAddSub()}
          aria-label="Código de la materia" inputMode="numeric" placeholder="Código"
          style={{ ...INP, width:"140px", padding:"10px 12px", fontSize:"13px" }}/>
        <input value={newCredits} onChange={e => onNewCreditsChange(e.target.value.replace(/\D/g, "").slice(0, 2))}
          onKeyDown={e => e.key === "Enter" && onAddSub()}
          aria-label="Créditos de la materia" inputMode="numeric" placeholder="Créditos"
          style={{ ...INP, width:"90px", padding:"10px 12px", fontSize:"13px" }}/>
        <button onClick={onAddSub}
          style={{ background:"var(--amber)", border:"none", borderRadius:"7px",
            padding:"10px 16px", color:"var(--on-accent)", fontWeight:700, cursor:"pointer",
            fontFamily:"inherit", fontSize:"13px", flexShrink:0 }}>+ Añadir</button>
        <label title="Importar una o varias materias desde archivos .txt (selecciona varios a la vez)"
          style={{ display:"flex", alignItems:"center", gap:"6px", background:"var(--border-default)",
            border:"1px solid var(--border-strong)", borderRadius:"7px", padding:"10px 14px",
            color:"var(--text-muted)", cursor:"pointer", fontSize:"12px",
            fontFamily:"inherit", flexShrink:0, fontWeight:600 }}>
          📁 .txt
          <input type="file" accept=".txt" multiple onChange={onTxtFile} style={{ display:"none" }}/>
        </label>
        <button
          onClick={() => { setLibQuery(""); onLoadCatalog(); }}
          title="Cargar materias desde el catálogo común (requiere internet)"
          style={{ display:"flex", alignItems:"center", gap:"6px", background:"var(--border-default)",
            border:"1px solid var(--border-strong)", borderRadius:"7px", padding:"10px 14px",
            color:"var(--text-muted)", cursor:"pointer", fontSize:"12px",
            fontFamily:"inherit", flexShrink:0, fontWeight:600 }}>
          🌐 Catálogo
        </button>
        <LibraryMenu onImport={e => { setLibQuery(""); onLibraryFile(e); }} onExport={onExportLibrary}/>
      </div>

      {/* Confirmación importación .txt — uno o varios archivos a la vez */}
      {txtImport && (
        <div style={{ background:"var(--bg-surface)", border:"1px solid var(--green-border-2)",
          borderRadius:"10px", padding:"13px", marginBottom:"14px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            marginBottom:"8px", flexWrap:"wrap", gap:"6px" }}>
            <div style={{ fontSize:"11px", fontWeight:700, color:"var(--green)" }}>
              📁 {txtImport.items.length} archivo{txtImport.items.length>1?"s":""} .txt detectado{txtImport.items.length>1?"s":""}
            </div>
            {txtImport.items.length > 1 && (
              <button onClick={onToggleTxtImportSelectAll}
                style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
                  padding:"3px 9px", color:"var(--text-secondary)", cursor:"pointer",
                  fontFamily:"inherit", fontSize:"10px", fontWeight:600 }}>
                Marcar/desmarcar todas
              </button>
            )}
          </div>
          <div style={{ maxHeight:"260px", overflowY:"auto", marginBottom:"10px" }}>
            {txtImport.items.map((it, i) => (
              <label key={i} style={{ display:"flex", alignItems:"center", gap:"9px",
                padding:"7px 4px", borderBottom:"1px solid var(--border-subtle)", fontSize:"12px",
                cursor:it.sections.length ? "pointer" : "default",
                opacity:it.sections.length ? 1 : 0.45 }}>
                <input type="checkbox" checked={it.selected} disabled={!it.sections.length}
                  onChange={() => onToggleTxtImportItem(i)}/>
                <span style={{ flex:1, fontWeight:600, color:"var(--text-primary)" }}>{it.name}</span>
                {it.existingSub && (
                  <span style={{ fontSize:"10px", color:"var(--purple)" }}>actualizar existente</span>
                )}
                <span style={{ fontSize:"10px", color:it.sections.length ? "var(--green)" : "var(--red)",
                  fontFamily:"monospace", flexShrink:0 }}>
                  {it.sections.length} secc.
                </span>
              </label>
            ))}
          </div>
          <div style={{ display:"flex", gap:"8px" }}>
            <button onClick={onCancelTxtImport}
              style={{ flex:1, background:"none", border:"1px solid var(--border-default)",
                borderRadius:"6px", padding:"8px", color:"var(--text-tertiary)",
                cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>Cancelar</button>
            <button onClick={onConfirmTxtImport}
              disabled={!txtImport.items.some(it => it.selected)}
              style={{ flex:2, background:"var(--green)", border:"none", borderRadius:"6px",
                padding:"8px", color:"var(--on-accent)", fontWeight:700,
                cursor:"pointer", fontFamily:"inherit", fontSize:"12px",
                opacity:txtImport.items.some(it => it.selected) ? 1 : 0.5 }}>
              Importar {txtImport.items.filter(it => it.selected).length} materia{txtImport.items.filter(it => it.selected).length!==1?"s":""} →
            </button>
          </div>
        </div>
      )}

      {/* Selector de biblioteca (varias materias, con checkboxes) */}
      {libraryImport && (
        <div style={{ background:"var(--bg-surface)", border:"1px solid var(--green-border-2)",
          borderRadius:"10px", padding:"13px", marginBottom:"14px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between",
            marginBottom:"8px", flexWrap:"wrap", gap:"6px" }}>
            <div style={{ fontSize:"11px", fontWeight:700, color:"var(--green)" }}>
              📚 Biblioteca — {libraryImport.items.length} materia{libraryImport.items.length>1?"s":""} detectada{libraryImport.items.length>1?"s":""}
            </div>
            <button onClick={() => onToggleLibrarySelectAll(libVisible.map(v => v.i))}
              style={{ background:"none", border:"1px solid var(--border-strong)", borderRadius:"5px",
                padding:"3px 9px", color:"var(--text-secondary)", cursor:"pointer",
                fontFamily:"inherit", fontSize:"10px", fontWeight:600 }}>
              Marcar/desmarcar {q ? "visibles" : "todas"}
            </button>
          </div>
          {showLibSearch && (
            <input type="search" value={libQuery} onChange={e => setLibQuery(e.target.value)}
              placeholder="Buscar materia..." aria-label="Buscar materia"
              style={{ ...INP, width:"100%", boxSizing:"border-box", padding:"8px 10px", fontSize:"12px", marginBottom:"8px" }}/>
          )}
          <div style={{ maxHeight:"230px", overflowY:"auto", marginBottom:"10px" }}>
            {!libVisible.length && (
              <div style={{ padding:"10px 4px", fontSize:"12px", color:"var(--text-tertiary)" }}>Ninguna materia coincide.</div>
            )}
            {libVisible.map(({ it, i }) => (
              <label key={i} style={{ display:"flex", alignItems:"center", gap:"9px",
                padding:"7px 4px", borderBottom:"1px solid var(--border-subtle)", fontSize:"12px",
                cursor:it.sections.length ? "pointer" : "default",
                opacity:it.sections.length ? 1 : 0.45 }}>
                <input type="checkbox" checked={it.selected} disabled={!it.sections.length}
                  onChange={() => onToggleLibraryItem(i)}/>
                <span style={{ flex:1, fontWeight:600, color:"var(--text-primary)" }}>{it.name}</span>
                {it.existingSub && (
                  <span style={{ fontSize:"10px", color:"var(--purple)" }}>actualizar existente</span>
                )}
                <span style={{ fontSize:"10px", color:it.sections.length ? "var(--green)" : "var(--red)",
                  fontFamily:"monospace", flexShrink:0 }}>
                  {it.sections.length} secc.
                </span>
              </label>
            ))}
          </div>
          <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
            <button onClick={onConfirmLibraryImport}
              disabled={!libraryImport.items.some(it => it.selected)}
              title="Actualiza profesor, horario, estado y salón, y añade las clases y materias nuevas"
              style={{ flex:"1 1 160px", background:"var(--green)", border:"none", borderRadius:"6px",
                padding:"8px", color:"var(--on-accent)", fontWeight:700,
                cursor:"pointer", fontFamily:"inherit", fontSize:"12px",
                opacity:libraryImport.items.some(it => it.selected) ? 1 : 0.5 }}>
              Actualizar {libraryImport.items.filter(it => it.selected).length} seleccionada{libraryImport.items.filter(it => it.selected).length!==1?"s":""}
            </button>
            {displaySubs.length > 0 && (
              <>
                <button onClick={onReplaceLibrary}
                  title="Conserva sus materias, borra todas las clases y las llena con las de este archivo"
                  style={{ flex:"1 1 160px", background:"none", border:"1px solid var(--amber)", borderRadius:"6px",
                    padding:"8px", color:"var(--amber)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px", fontWeight:700 }}>
                  Reemplazar clases
                </button>
                <button onClick={onNewSemester} title="Elimina todas las materias y clases"
                  style={{ flex:"1 1 100px", background:"none", border:"1px solid var(--red)", borderRadius:"6px",
                    padding:"8px", color:"var(--red)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px", fontWeight:700 }}>
                  Borrar todo
                </button>
              </>
            )}
            <button onClick={onCancelLibraryImport}
              style={{ flex:"1 1 80px", background:"none", border:"1px solid var(--border-default)",
                borderRadius:"6px", padding:"8px", color:"var(--text-tertiary)",
                cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>Cancelar</button>
          </div>
          {displaySubs.length > 0 && (
            <p style={{ margin:"8px 0 0", fontSize:"10px", lineHeight:1.5, color:"var(--text-tertiary)" }}>
              Actualizar: cambia profesor, horario, estado y salón de lo marcado, sin borrar. Reemplazar: deja sus materias y cambia todas sus clases por las de este archivo. Borrar todo: elimina materias y clases.
            </p>
          )}
        </div>
      )}

      {libraryMsg?.text && (
        <div style={{ marginBottom:"14px", fontSize:"11px", padding:"7px 10px", borderRadius:"6px",
          color:libraryMsg.ok?"var(--green)":"var(--red)", background:libraryMsg.ok?"var(--green-bg)":"var(--red-bg)",
          border:`1px solid ${libraryMsg.ok?"var(--green-border)":"var(--red-border)"}` }}>
          {libraryMsg.text}
        </div>
      )}

      {/* Estado vacío */}
      {displaySubs.length === 0 && (
        <div style={{ textAlign:"center", color:"var(--text-faint)", padding:"48px 0", fontSize:"13px" }}>
          <div style={{ fontSize:"28px", marginBottom:"10px" }}>📋</div>
          Agrega tus materias y clasifícalas como Fija o Posible
        </div>
      )}

      {/* Tarjetas de materias */}
      {displaySubs.map(sub => (
        <SubjectCard key={sub.id}
          sub={sub}
          isExpanded={exp === sub.id}
          isExcluded={exSub?.id === sub.id}
          isDisabled={disabledSubs.has(sub.id)}
          onToggleDisable={() => onToggleDisableSub(sub.id)}
          lockedSecs={lockedSecs}
          skipClosed={skipClosed}
          excludedSecs={excludedSecs[sub.id] || []}
          onToggleExclude={secId => onToggleExclude(sub.id, secId)}
          isEditingName={editSubId === sub.id}
          editNameValue={editSubName}
          onStartEditName={() => onStartEditSub(sub)}
          onEditNameChange={onEditSubNameChange}
          onSaveEditName={onSaveSubName}
          onEditCode={() => onEditCode(sub)}
          onCancelEditName={onCancelEditSub}
          onToggleExpand={() => onExpandSub(sub.id)}
          onToggleRole={e => onToggleRole(sub.id, e)}
          onDelete={e => { e.stopPropagation(); onDeleteSub(sub.id); }}
          onCreditChange={v => onCreditChange(sub.id, v)}
          onToggleLock={secId => onToggleLock(sub.id, secId)}
          onDeleteSec={secId => onDeleteSec(sub.id, secId)}
          onOpenEditSec={sec => onOpenEditSec(sub.id, sec)}
          onToggleSecStatus={secId => onToggleSecStatus(sub.id, secId)}
          showingSecForm={addSecId === sub.id}
          editSecId={editSecId}
          sf={sf} showImp={showImp} impText={impText} impMsg={impMsg} bulkSecs={bulkSecs}
          onOpenAddSec={() => onOpenAddSec(sub.id)}
          onCloseSecForm={onCloseSecForm}
          onSaveSec={() => onSaveSec(sub.id)}
          onToggleShowImp={onToggleShowImp}
          onImpTextChange={onImpTextChange}
          onDetect={onDetect}
          onAddBulk={() => onAddBulk(sub.id)}
          onCancelBulk={onCancelBulk}
          onUpdateSlot={onUpdateSlot}
          onAddSlot={onAddSlot}
          onRemoveSlot={onRemoveSlot}
          onSfFieldChange={onSfFieldChange}
          showingReImp={reImpSubId === sub.id}
          reImpText={reImpText} reImpMsg={reImpMsg} reImpSecs={reImpSecs}
          onOpenReImp={() => onOpenReImp(sub.id)}
          onCloseReImp={onCloseReImp}
          onReImpTextChange={onReImpTextChange}
          onReImpDetect={onReImpDetect}
          onDoReImp={mode => onDoReImp(sub.id, mode)}
          INP={INP}
        />
      ))}

      {/* Ir a horarios */}
      {showGoButton && (
        <button onClick={onGoToHorarios}
          style={{ width:"100%", marginTop:"6px",
            background:"linear-gradient(90deg,var(--amber),var(--amber-deep))", border:"none",
            borderRadius:"9px", padding:"13px", color:"var(--on-accent)", fontWeight:700,
            cursor:"pointer", fontFamily:"inherit", fontSize:"13px" }}>
          Ver {combosCount > 0 ? `${combosCount} combinaciones` : "combinaciones"} de horario →
        </button>
      )}
    </div>
  );
}
