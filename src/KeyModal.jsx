import { useEffect, useRef, useState } from "react";

export default function KeyModal({ error, busy, onSubmit, onClose }) {
  const ref = useRef(null);
  const [clave, setClave] = useState("");
  const [ver, setVer] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
  }, []);
  const enviar = e => { e.preventDefault(); if (clave.trim() && !busy) onSubmit(clave.trim()); };

  return (
    <dialog ref={ref} className="ah-help" aria-labelledby="ah-key-title" onClose={onClose}>
      <form onSubmit={enviar} style={{ padding:"18px" }}>
        <h2 id="ah-key-title" style={{ margin:"0 0 5px", fontSize:"15px", color:"var(--amber)" }}>
          Clave del catálogo
        </h2>
        <p style={{ margin:"0 0 10px", fontSize:"12px", lineHeight:1.6, color:"var(--text-secondary)" }}>
          El catálogo está cifrado. Escriba la clave que le compartieron; se recordará en este navegador.
        </p>
        <input type={ver ? "text" : "password"} value={clave} onChange={e => setClave(e.target.value)}
          autoFocus autoComplete="off" aria-label="Clave"
          style={{ width:"100%", boxSizing:"border-box", padding:"9px", borderRadius:"7px",
            border:"1px solid var(--border-default)", background:"transparent", color:"inherit",
            fontFamily:"inherit", fontSize:"16px" }} />
        <label style={{ display:"block", margin:"8px 0", fontSize:"12px", color:"var(--text-secondary)" }}>
          <input type="checkbox" checked={ver} onChange={e => setVer(e.target.checked)} /> Mostrar clave
        </label>
        {error && <p role="alert" style={{ margin:"0 0 8px", fontSize:"12px", color:"var(--amber)" }}>{error}</p>}
        <button type="submit" disabled={busy}
          style={{ width:"100%", background:"var(--amber)", border:"none", borderRadius:"7px", padding:"10px",
            color:"var(--on-accent)", fontWeight:700, cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
          {busy ? "Abriendo…" : "Abrir catálogo"}
        </button>
        <button type="button" onClick={() => ref.current.close()}
          style={{ width:"100%", marginTop:"6px", background:"transparent", border:"none", padding:"8px",
            color:"var(--text-secondary)", cursor:"pointer", fontFamily:"inherit", fontSize:"12px" }}>
          Cancelar
        </button>
      </form>
    </dialog>
  );
}
