export default function ProjectModal({
  mode, json, copied, onClose, onCopy,
  importText, onImportTextChange, onFile, onDetect,
  importData, importMsg, onConfirmImport,
}) {
  return (
    <div
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.78)", zIndex:200,
        display:"flex", alignItems:"center", justifyContent:"center", padding:"16px" }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background:"var(--bg-surface)", border:"1px solid var(--border-strong)", borderRadius:"12px",
          padding:"18px", maxWidth:"480px", width:"100%",
          boxShadow:"0 24px 64px rgba(0,0,0,0.6)" }}
      >
        {mode === "export" ? (
          <>
            <div style={{ fontWeight:700, color:"var(--amber)", marginBottom:"5px", fontSize:"13px" }}>
              💾 Exportar proyecto completo
            </div>
            <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginBottom:"11px", lineHeight:1.6 }}>
              Copia este JSON y guárdalo como respaldo, o pégalo en otro equipo con{" "}
              <strong style={{ color:"var(--text-muted)" }}>📂 Importar proyecto</strong>.<br/>
              Incluye materias, preferencias, secciones ancladas, secciones excluidas, favoritos y tu horario manual.
            </div>
            <textarea
              readOnly value={json}
              onFocus={e => e.target.select()}
              style={{ background:"var(--bg-app)", border:"1px solid var(--border-default)", borderRadius:"6px",
                padding:"9px", color:"var(--text-muted)", fontSize:"10px", fontFamily:"monospace",
                width:"100%", height:"160px", resize:"none", outline:"none",
                marginBottom:"11px", lineHeight:1.5 }}
            />
            <div style={{ display:"flex", gap:"8px" }}>
              <button onClick={onClose}
                style={{ flex:1, background:"none", border:"1px solid var(--border-strong)", borderRadius:"7px",
                  padding:"9px", color:"var(--text-secondary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
                Cerrar
              </button>
              <button onClick={onCopy}
                style={{ flex:2, background:copied ? "var(--green)" : "var(--amber)", border:"none",
                  borderRadius:"7px", padding:"9px", color:"var(--on-accent)", fontWeight:700,
                  cursor:"pointer", fontFamily:"inherit", fontSize:"12px", transition:"background .25s" }}>
                {copied ? "✓ ¡Copiado al portapapeles!" : "📋 Copiar al portapapeles"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div style={{ fontWeight:700, color:"var(--amber)", marginBottom:"5px", fontSize:"13px" }}>
              📂 Importar proyecto completo
            </div>
            <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginBottom:"11px", lineHeight:1.6 }}>
              ⚠️ Esto <strong style={{ color:"var(--red)" }}>reemplaza</strong> tus materias,
              preferencias, anclajes, favoritos y horario manual actuales.
              Si no tienes un respaldo reciente, considera exportar primero.
            </div>

            <label style={{ display:"inline-flex", alignItems:"center", gap:"6px", background:"var(--border-default)",
              border:"1px solid var(--border-strong)", borderRadius:"6px", padding:"7px 12px",
              color:"var(--text-muted)", cursor:"pointer", fontSize:"11px", fontFamily:"inherit",
              fontWeight:600, marginBottom:"9px" }}>
              📁 Desde archivo .json
              <input type="file" accept=".json" onChange={onFile} style={{ display:"none" }}/>
            </label>

            <textarea
              value={importText} onChange={e => onImportTextChange(e.target.value)}
              placeholder="...o pega aquí el JSON exportado anteriormente"
              style={{ background:"var(--bg-app)", border:"1px solid var(--border-default)", borderRadius:"6px",
                padding:"9px", color:"var(--text-muted)", fontSize:"10px", fontFamily:"monospace",
                width:"100%", height:"110px", resize:"vertical", outline:"none",
                marginBottom:"9px", lineHeight:1.5 }}
            />

            {!importData && (
              <button onClick={onDetect}
                style={{ background:"var(--green)", border:"none", borderRadius:"6px",
                  padding:"8px 16px", color:"var(--on-accent)", fontWeight:700, cursor:"pointer",
                  fontFamily:"inherit", fontSize:"12px", marginBottom:"9px" }}>
                ⚡ Detectar
              </button>
            )}

            {importData && (
              <div style={{ background:"var(--green-bg)", border:"1px solid var(--green-border)", borderRadius:"7px",
                padding:"10px", marginBottom:"9px" }}>
                <div style={{ fontSize:"11px", color:"var(--green)", marginBottom:"8px", lineHeight:1.5 }}>
                  ✓ Respaldo válido — {(importData.subs||[]).length} materia
                  {(importData.subs||[]).length!==1?"s":""},{" "}
                  {(importData.favorites||[]).length} favorita
                  {(importData.favorites||[]).length!==1?"s":""}
                  {importData.exportedAt && <><br/>Exportado: {new Date(importData.exportedAt).toLocaleString("es-CO")}</>}
                </div>
                <button onClick={onConfirmImport}
                  style={{ width:"100%", background:"var(--green)", border:"none", borderRadius:"6px",
                    padding:"9px", color:"var(--on-accent)", fontWeight:700, cursor:"pointer",
                    fontFamily:"inherit", fontSize:"12px" }}>
                  Reemplazar proyecto actual →
                </button>
              </div>
            )}

            {importMsg.text && (
              <div style={{ fontSize:"11px", padding:"5px 9px", borderRadius:"5px", marginBottom:"9px",
                color:importMsg.ok?"var(--green)":"var(--red)", background:importMsg.ok?"var(--green-bg)":"var(--red-bg)",
                border:`1px solid ${importMsg.ok?"var(--green-border)":"var(--red-border)"}` }}>
                {importMsg.text}
              </div>
            )}

            <button onClick={onClose}
              style={{ width:"100%", background:"none", border:"1px solid var(--border-strong)", borderRadius:"7px",
                padding:"9px", color:"var(--text-secondary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
              Cerrar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
