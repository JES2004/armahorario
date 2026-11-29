import { useEffect, useRef, useState } from "react";

// Menú desplegable con las acciones de biblioteca (importar y exportar .txt).
const BTN = { display:"flex", alignItems:"center", justifyContent:"center", gap:"6px",
  background:"var(--border-default)", border:"1px solid var(--border-strong)", borderRadius:"7px",
  padding:"10px 14px", color:"var(--text-muted)", cursor:"pointer", fontSize:"12px",
  fontFamily:"inherit", fontWeight:600 };
const ITEM = { background:"none", border:"none", borderRadius:"5px", padding:"9px 10px",
  color:"var(--text-primary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px",
  textAlign:"left", whiteSpace:"nowrap", minHeight:"36px" };

export default function LibraryMenu({ onImport, onExport }) {
  const [open, setOpen] = useState(false);
  const boxRef  = useRef(null);
  const btnRef  = useRef(null);
  // El selector de archivos queda fuera del menú para que no se desmonte al cerrarlo
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = e => { if (!boxRef.current.contains(e.target)) setOpen(false); };
    const esc = e => { if (e.key === "Escape") { setOpen(false); btnRef.current.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div ref={boxRef} className="ah-menu" style={{ position:"relative", display:"flex", flexShrink:0 }}
      onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={btnRef} onClick={() => setOpen(o => !o)} aria-expanded={open}
        title="Importar o exportar la biblioteca de materias"
        style={{ ...BTN, flex:1 }}>
        📚 Biblioteca ▾
      </button>
      {open && (
        <div style={{ position:"absolute", top:"calc(100% + 4px)", right:0, zIndex:50,
          display:"flex", flexDirection:"column", minWidth:"100%", padding:"4px",
          background:"var(--bg-surface)", border:"1px solid var(--border-strong)",
          borderRadius:"8px", boxShadow:"0 8px 24px rgba(0,0,0,0.25)" }}>
          <button style={ITEM} onClick={() => { setOpen(false); fileRef.current.click(); }}
            title="Un solo archivo con varias materias separadas por «### Nombre»">
            📥 Importar archivo
          </button>
          <button style={ITEM} onClick={() => { setOpen(false); onExport(); }}
            title="Exportar todas las materias como biblioteca .txt (re-importable)">
            📤 Exportar
          </button>
        </div>
      )}
      <input ref={fileRef} type="file" accept=".txt" onChange={onImport} style={{ display:"none" }}/>
    </div>
  );
}
