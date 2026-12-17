// Informe de cobertura de un semestre del plan: qué materias están en el catálogo antes de pasarlas al generador
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchCatalog, parseLibraryFile, LS_KEYS, loadLS, saveLS, normalizarCodigo } from "./utils.js";
import { juntarMaterias, cubrir, sugerencias } from "./enlace.js";
import { boton, botonMini, campo, titulo, Aviso, Insignia, NOMBRE_TIPO } from "./planUI.jsx";
import KeyModal from "./KeyModal.jsx";

let catalogoEnSesion = null;
const GRUPOS = [["ofrecida", "Con secciones en el catálogo", "ok"], ["sinOferta", "No se ofrecen (sin secciones disponibles)", "aviso"], ["noEncontrada", "No se encontraron por código ni por nombre", "error"]];
const fila = { padding: "6px 0", borderTop: "1px solid var(--border-subtle)", fontSize: "12px" };
const gris = { color: "var(--text-tertiary)", fontSize: "11px" };

export default function ArmarSemestre({ semestre, subs, skipClosed, enlaces, onEnlace, onBloque, onArmar, onClose }) {
  const { numero, periodo, carga, tope, conId, enCurso, pendientes, avisos } = semestre;
  const [catalogo, setCatalogo] = useState(catalogoEnSesion);
  const [mensaje, setMensaje] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [keyPrompt, setKeyPrompt] = useState(null);
  const [conCurso, setConCurso] = useState(false);
  const [cambiando, setCambiando] = useState(null);
  const ref = useRef(null);

  const consultar = async clave => {
    setOcupado(true); setMensaje("");
    setKeyPrompt(p => p && { error: "", busy: true });
    try {
      catalogoEnSesion = parseLibraryFile(await fetchCatalog(clave));
      saveLS(LS_KEYS.dataKey, clave);
      setCatalogo(catalogoEnSesion); setKeyPrompt(null);
    } catch (e) {
      if (e.name === "OperationError") setKeyPrompt({ error: "Clave incorrecta. Intente de nuevo.", busy: false });
      else { setKeyPrompt(null); setMensaje("No se pudo consultar el catálogo. Solo se revisan las materias ya cargadas."); }
    } finally { setOcupado(false); }
  };
  const pedir = () => { const c = loadLS(LS_KEYS.dataKey, ""); if (c) consultar(c); else setKeyPrompt({ error: "", busy: false }); };

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
    if (!catalogo && loadLS(LS_KEYS.dataKey, "")) pedir();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pool = useMemo(() => juntarMaterias(subs, catalogo), [subs, catalogo]);
  const filas = cubrir(conCurso ? [...conId, ...enCurso] : conId, pool, enlaces, skipClosed);
  const listas = filas.filter(f => f.estado === "ofrecida");
  const sumaListas = listas.reduce((s, f) => s + f.creditos, 0);
  const repetidas = listas.filter((f, i) => listas.findIndex(x => x.entrada.nombre === f.entrada.nombre) !== i);
  const usados = new Set([...conId, ...enCurso].map(f => f.codigo));

  const armar = () => onArmar({
    numero, periodo, carga, tope, avisos,
    pendientes: [...pendientes, ...filas.filter(f => f.estado !== "ofrecida")].map(f => ({ nombre: f.nombre || NOMBRE_TIPO[f.tipo], creditos: f.creditos })),
    materias: listas.map(f => ({ codigo: f.codigo, creditos: f.creditos, nombre: f.entrada.nombre, subId: f.entrada.subId, sections: f.entrada.sections })),
  });

  return (
    <dialog ref={ref} aria-labelledby="ah-armar-titulo" onClose={onClose}
      style={{ width: "min(620px, 94vw)", maxHeight: "88vh", padding: "16px 18px", borderRadius: "12px", border: "1px solid var(--border-default)", background: "var(--bg-surface)", color: "var(--text-primary)" }}>
      <h2 id="ah-armar-titulo" style={titulo}>Armar horario · Semestre {numero}</h2>
      <p style={{ ...gris, margin: "0 0 8px" }}>{periodo ? `${periodo} (estimado) · ` : ""}{carga} créditos en el plan · tope {tope}</p>
      {carga > tope && <Aviso nivel="aviso">El semestre supera su tope: {carga} de {tope} créditos.</Aviso>}
      {avisos.map(a => <Aviso key={a} nivel="error">{a}</Aviso>)}
      {mensaje && <Aviso nivel="aviso">{mensaje}</Aviso>}
      {repetidas.length > 0 && <Aviso nivel="error">Dos materias del semestre apuntan a la misma del catálogo ({repetidas.map(f => f.entrada.nombre).join(", ")}). Use «Cambiar» para corregirlo.</Aviso>}
      {!catalogo && (
        <p style={{ ...gris, margin: "0 0 8px" }}>
          {ocupado ? "Consultando el catálogo…" : <>Por ahora solo se revisan las materias ya cargadas. <button type="button" style={botonMini} onClick={pedir}>🌐 Consultar catálogo</button></>}
        </p>
      )}
      {enCurso.length > 0 && (
        <label style={{ display: "flex", gap: "6px", fontSize: "12px", margin: "0 0 8px" }}>
          <input type="checkbox" checked={conCurso} onChange={e => setConCurso(e.target.checked)} />
          Incluir también las materias en curso, para evitar choques con lo ya inscrito (ancle su sección en Materias)
        </label>
      )}

      {GRUPOS.map(([estado, rotulo, nivel]) => {
        const grupo = filas.filter(f => f.estado === estado);
        return grupo.length > 0 && (
          <div key={estado} style={{ marginBottom: "10px" }}>
            <Insignia nivel={nivel}>{rotulo}: {grupo.length}</Insignia>
            {grupo.map(f => (
              <div key={f.codigo} style={fila}>
                <strong>{f.nombre}</strong> <span style={gris}>· {f.codigo} · {f.creditos} cr</span>
                {f.entrada && (
                  <div style={gris}>
                    {f.entrada.nombre} · {f.abiertas} de {f.entrada.sections.length} secciones · cruce por {f.via}{" "}
                    <button type="button" style={botonMini} onClick={() => setCambiando(cambiando === f.codigo ? null : f.codigo)}>Cambiar</button>
                  </div>
                )}
                {(estado === "noEncontrada" || cambiando === f.codigo) && (
                  <select aria-label={`Materia del catálogo para ${f.nombre}`} value="" style={{ ...campo, width: "100%", marginTop: "4px", fontSize: "11px" }}
                    onChange={e => { onEnlace(f.codigo, e.target.value); setCambiando(null); }}>
                    <option value="" disabled>Enlazar con una materia del catálogo…</option>
                    {sugerencias(pool, f.nombre).map(p => <option key={p.nombre} value={p.nombre}>{p.nombre}</option>)}
                  </select>
                )}
              </div>
            ))}
          </div>
        );
      })}

      {pendientes.length > 0 && (
        <div style={{ marginBottom: "10px" }}>
          <Insignia nivel="aviso">Pendientes de definir: {pendientes.length}</Insignia>
          {pendientes.map((p, i) => (
            <div key={p.tipo + i} style={fila}>
              <strong>{p.nombre || NOMBRE_TIPO[p.tipo]}</strong> <span style={gris}>· {p.creditos} cr</span>
              {(p.tipo === "electivas" || p.tipo === "complementarias") && p.creditos > 0 &&
                <BloqueNuevo pendiente={p} pool={pool} usados={usados} onAgregar={onBloque} />}
            </div>
          ))}
        </div>
      )}

      <p style={{ ...gris, margin: "0 0 8px" }}>
        {listas.length === 1 ? "Se envía" : "Se envían"} {listas.length} {listas.length === 1 ? "materia" : "materias"} ({sumaListas} cr). Las demás materias cargadas quedan en pausa y puede reactivarlas.
      </p>
      <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
        <button type="button" style={botonMini} onClick={() => ref.current.close()}>Cancelar</button>
        <button type="button" style={{ ...boton, opacity: listas.length && !repetidas.length && !ocupado ? 1 : 0.5 }} disabled={!listas.length || repetidas.length > 0 || ocupado} onClick={armar}>Generar horarios</button>
      </div>
      {keyPrompt && <KeyModal error={keyPrompt.error} busy={keyPrompt.busy} onSubmit={consultar} onClose={() => setKeyPrompt(null)} />}
    </dialog>
  );
}

// Convierte un bloque genérico de electivas o complementarias en una materia concreta del catálogo
function BloqueNuevo({ pendiente, pool, usados, onAgregar }) {
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [creditos, setCreditos] = useState(String(Math.min(3, pendiente.creditos)));
  const id = normalizarCodigo(codigo.trim());
  const valido = nombre && id && !usados.has(id) && Number(creditos) > 0;
  const elegir = n => { setNombre(n); setCodigo(pool.find(p => p.nombre === n)?.codigo || ""); };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "4px" }}>
      <select aria-label="Materia para el bloque" value={nombre} onChange={e => elegir(e.target.value)} style={{ ...campo, flex: "1 1 200px", fontSize: "11px" }}>
        <option value="">Elegir materia del catálogo…</option>
        {sugerencias(pool, "").map(p => <option key={p.nombre} value={p.nombre}>{p.nombre}</option>)}
      </select>
      <input aria-label="Código de la materia del bloque" placeholder="Código" inputMode="numeric" maxLength={6} value={codigo} onChange={e => setCodigo(e.target.value)} style={{ ...campo, width: "120px", fontSize: "11px" }} />
      <input aria-label="Créditos" type="number" min="1" max="12" value={creditos} onChange={e => setCreditos(e.target.value)} style={{ ...campo, width: "60px", fontSize: "11px" }} />
      <button type="button" style={botonMini} disabled={!valido} onClick={() => onAgregar({ tipo: pendiente.tipo, codigo: id, nombre, creditos: Math.round(Number(creditos)) })}>Agregar como bloque</button>
      {usados.has(id) && <span style={gris}>Ese código ya está en el semestre.</span>}
    </div>
  );
}
