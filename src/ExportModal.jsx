export default function ExportModal({ json, copied, onClose, onCopy }) {
  return (
    <div
      style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.78)", zIndex:200,
        display:"flex", alignItems:"center", justifyContent:"center", padding:"16px" }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{ background:"var(--bg-surface)", border:"1px solid var(--border-strong)", borderRadius:"12px",
          padding:"18px", maxWidth:"460px", width:"100%",
          boxShadow:"0 24px 64px rgba(0,0,0,0.6)" }}
      >
        <div style={{ fontWeight:700, color:"var(--amber)", marginBottom:"5px", fontSize:"13px" }}>
          📤 Exportar horario
        </div>
        <div style={{ fontSize:"11px", color:"var(--text-secondary)", marginBottom:"11px", lineHeight:1.6 }}>
          Copia este JSON y envíaselo a tu amigo/a.<br/>
          Él/ella lo importa con{" "}
          <strong style={{ color:"var(--text-muted)" }}>📋 Pegar JSON</strong>{" "}
          en la sección de Tiempo libre compartido.
        </div>
        <textarea
          readOnly value={json}
          onFocus={e => e.target.select()}
          style={{ background:"var(--bg-app)", border:"1px solid var(--border-default)", borderRadius:"6px",
            padding:"9px", color:"var(--text-muted)", fontSize:"10px", fontFamily:"monospace",
            width:"100%", height:"120px", resize:"none", outline:"none",
            marginBottom:"11px", lineHeight:1.5 }}
        />
        <div style={{ display:"flex", gap:"8px" }}>
          <button
            onClick={onClose}
            style={{ flex:1, background:"none", border:"1px solid var(--border-strong)", borderRadius:"7px",
              padding:"9px", color:"var(--text-secondary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}
          >
            Cerrar
          </button>
          <button
            onClick={onCopy}
            style={{ flex:2, background:copied ? "var(--green)" : "var(--amber)", border:"none",
              borderRadius:"7px", padding:"9px", color:"var(--on-accent)", fontWeight:700,
              cursor:"pointer", fontFamily:"inherit", fontSize:"12px", transition:"background .25s" }}
          >
            {copied ? "✓ ¡Copiado al portapapeles!" : "📋 Copiar al portapapeles"}
          </button>
        </div>
      </div>
    </div>
  );
}
