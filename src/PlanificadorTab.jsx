import { useEffect, useMemo, useState } from "react";
import { fetchMalla, leerInforme, LS_KEYS, loadLS, saveLS, normalizeText } from "./utils.js";
import { estadoDeMalla } from "./informe.js";
import { planificar, opcionesTope, etiquetaTope } from "./planificador.js";
import KeyModal from "./KeyModal.jsx";

const PROGRAMAS = [{ id: "mecatronica", nombre: "Ingeniería Mecatrónica" }];
const TOPES_BASE = [10, 20, 21, 22, 23, 24];

// Memoria de la sesión: se pierde al cerrar o recargar la página. El PDF y los datos del
// informe nunca se guardan en disco ni se envían a ningún servidor.
const memoria = { mallas: {}, informe: null };

const n2 = x => (x === null || x === undefined ? "—" : x.toFixed(2).replace(".", ","));
const caja = { background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px 14px", marginBottom: "12px" };
const titulo = { margin: "0 0 8px", fontSize: "13px", fontWeight: 800, color: "var(--amber)" };
const th = { textAlign: "left", padding: "6px 8px", fontSize: "11px", fontWeight: 700, color: "var(--text-tertiary)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" };
const td = { padding: "6px 8px", fontSize: "12px", borderBottom: "1px solid var(--border-subtle)", verticalAlign: "top" };
const boton = { background: "var(--amber)", border: "none", borderRadius: "7px", padding: "8px 14px", color: "var(--on-accent)", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: "12px" };
const campo = { padding: "7px 8px", borderRadius: "7px", border: "1px solid var(--border-default)", background: "var(--bg-input)", color: "inherit", fontFamily: "inherit", fontSize: "12px" };
const etiqueta = { display: "flex", flexDirection: "column", gap: "3px", fontSize: "11px", color: "var(--text-secondary)" };
const NIVELES = {
  error: { color: "var(--red)", fondo: "var(--red-bg)", borde: "var(--red-border-2)" },
  aviso: { color: "var(--amber)", fondo: "var(--amber-bg-3)", borde: "var(--amber-44)" },
  ok:    { color: "var(--green)", fondo: "var(--green-bg)", borde: "var(--green-border)" },
};
const Aviso = ({ nivel, children }) => (
  <p role={nivel === "error" ? "alert" : "status"}
    style={{ margin: "0 0 8px", padding: "8px 10px", borderRadius: "7px", fontSize: "12px", lineHeight: 1.5,
      color: NIVELES[nivel].color, background: NIVELES[nivel].fondo, border: `1px solid ${NIVELES[nivel].borde}` }}>
    {children}
  </p>
);
const Insignia = ({ nivel, children }) => (
  <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: 700,
    color: NIVELES[nivel].color, background: NIVELES[nivel].fondo, border: `1px solid ${NIVELES[nivel].borde}` }}>{children}</span>
);
const Dato = ({ rotulo, valor, nivel }) => (
  <div style={{ flex: "1 1 120px", background: "var(--bg-inset)", border: "1px solid var(--border-subtle)", borderRadius: "8px", padding: "8px 10px" }}>
    <div style={{ fontSize: "10px", color: "var(--text-tertiary)" }}>{rotulo}</div>
    <div style={{ fontSize: "17px", fontWeight: 800, color: nivel ? NIVELES[nivel].color : "var(--text-primary)" }}>{valor}</div>
  </div>
);

const TIPO = {
  practica: "Práctica profesional",
  enfasis: "Énfasis, créditos por elegir",
  complementarias: "Complementarias, una misma línea fuera del pensum",
  electivas: "Electivas",
};

export default function PlanificadorTab() {
  const [pref, setPref] = useState(() => ({ programa: PROGRAMAS[0].id, tope: 20, esperado: "", ...loadLS(LS_KEYS.planificador, {}) }));
  const [malla, setMalla] = useState(() => memoria.mallas[pref.programa] || null);
  const [informe, setInforme] = useState(() => memoria.informe);
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [keyPrompt, setKeyPrompt] = useState(null);

  useEffect(() => { saveLS(LS_KEYS.planificador, pref); }, [pref]);

  const cargarMalla = async (clave, id) => {
    setKeyPrompt(p => p && { ...p, error: "", busy: true });
    setOcupado(true); setMensaje(null);
    try {
      const m = await fetchMalla(id, clave);
      saveLS(LS_KEYS.dataKey, clave);
      memoria.mallas[id] = m;
      setMalla(m); setKeyPrompt(null);
    } catch (e) {
      if (e.name === "OperationError") setKeyPrompt({ error: "Clave incorrecta. Intente de nuevo.", busy: false, retry: c => cargarMalla(c, id) });
      else { setKeyPrompt(null); setMensaje({ nivel: "error", texto: "No se pudo cargar la malla. Revise su conexión e intente de nuevo." }); }
    } finally { setOcupado(false); }
  };
  const pedirMalla = id => {
    const clave = loadLS(LS_KEYS.dataKey, "");
    if (clave) cargarMalla(clave, id);
    else setKeyPrompt({ error: "", busy: false, retry: c => cargarMalla(c, id) });
  };
  // Con la clave guardada la malla se descarga sola al abrir la pestaña
  useEffect(() => {
    if (!malla && loadLS(LS_KEYS.dataKey, "")) pedirMalla(pref.programa);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const elegirPrograma = id => {
    setPref(p => ({ ...p, programa: id }));
    setMalla(memoria.mallas[id] || null);
    if (!memoria.mallas[id]) pedirMalla(id);
  };

  const subirInforme = async e => {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    setOcupado(true); setMensaje(null);
    try {
      const inf = await leerInforme(archivo);
      memoria.informe = inf;
      setInforme(inf);
    } catch (err) {
      setMensaje({ nivel: "error", texto: err.message || "No se pudo leer el PDF." });
    } finally { setOcupado(false); }
  };
  const olvidarInforme = () => { memoria.informe = null; setInforme(null); };

  const esperado = (() => {
    const v = Number(String(pref.esperado).replace(",", "."));
    return pref.esperado !== "" && v >= 0 && v <= 5 ? v : undefined;
  })();

  const { estado, plan, error } = useMemo(() => {
    if (!malla || !informe) return {};
    try {
      const estado = estadoDeMalla(malla, informe);
      return { estado, plan: planificar(malla, estado, informe, { tope: pref.tope, promedioEsperado: esperado }) };
    } catch (e) { return { error: e.message }; }
  }, [malla, informe, pref.tope, esperado]);

  const topes = malla ? opcionesTope(malla.topes) : TOPES_BASE;
  const otroPrograma = malla && informe?.programa && !normalizeText(informe.programa).includes(normalizeText(malla.programa || ""));

  // Datos auxiliares para la tabla de faltantes
  const hechas = useMemo(() => estado && new Set(estado.cursos.filter(c => c.estado === "aprobada").map(c => c.codigo)), [estado]);
  const cursando = useMemo(() => estado && new Set(estado.enCurso.map(c => c.codigo)), [estado]);
  const nombres = useMemo(() => malla && new Map([...malla.materias, ...(malla.enfasis || [])].map(m => [m.codigo, m.nombre])), [malla]);
  const semestreDe = useMemo(() => {
    const mapa = new Map();
    plan?.semestres.forEach(s => s.items.forEach(i => i.codigo && mapa.set(i.codigo, s.n)));
    return mapa;
  }, [plan]);
  const marca = c => hechas.has(c) ? " ✓" : cursando.has(c) ? " (en curso)" : "";
  const requisitosTexto = m => {
    const partes = (m.requisitos || []).map(r => `${nombres.get(r) || r}${marca(r)}`);
    if (m.requisitosAlternos?.length) partes.push("una de: " + m.requisitosAlternos.map(r => `${r.nombre || nombres.get(r.codigo) || r.codigo}${marca(r.codigo)}`).join(", "));
    if (m.creditosMinimos) partes.push(`${m.creditosMinimos} créditos aprobados`);
    return partes.join(" · ") || "Ninguno";
  };
  const proyeccion = etiqueta => plan?.academico.proyeccion.find(p => p.etiqueta === etiqueta);

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
      <div style={caja}>
        <h2 style={titulo}>🎓 Planificador de semestres</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "flex-end" }}>
          <label style={etiqueta}>Programa
            <select value={pref.programa} onChange={e => elegirPrograma(e.target.value)} style={campo}>
              {PROGRAMAS.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label style={etiqueta}>Créditos por semestre
            <select value={topes.includes(pref.tope) ? pref.tope : 20} onChange={e => setPref(p => ({ ...p, tope: Number(e.target.value) }))} style={campo}>
              {topes.map(c => <option key={c} value={c}>{malla ? etiquetaTope(c, malla.topes) : c}</option>)}
            </select>
          </label>
          <label style={etiqueta}>Promedio esperado por periodo
            <input type="number" inputMode="decimal" min="0" max="5" step="0.1" placeholder="Igual al actual" value={pref.esperado}
              onChange={e => setPref(p => ({ ...p, esperado: e.target.value }))} style={{ ...campo, width: "130px" }} />
          </label>
          {!malla && <button type="button" style={boton} disabled={ocupado} onClick={() => pedirMalla(pref.programa)}>🔑 Cargar malla</button>}
          {malla && (
            <label style={{ ...boton, display: "inline-flex", alignItems: "center", opacity: ocupado ? 0.6 : 1 }}>
              {ocupado ? "Leyendo…" : informe ? "📄 Cambiar informe PDF" : "📄 Cargar informe PDF"}
              <input type="file" accept="application/pdf,.pdf" hidden disabled={ocupado} onChange={subirInforme} />
            </label>
          )}
          {informe && <button type="button" onClick={olvidarInforme}
            style={{ ...boton, background: "transparent", border: "1px solid var(--border-strong)", color: "var(--text-secondary)" }}>Olvidar informe</button>}
        </div>
        <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
          El informe de avance se procesa en este navegador. No se envía a ningún servidor, no se guarda el PDF y no se conserva el nombre ni la identificación.
          Los datos del informe se borran al cerrar o recargar la página.
        </p>
      </div>

      {mensaje && <Aviso nivel={mensaje.nivel}>{mensaje.texto}</Aviso>}
      {error && <Aviso nivel="error">No se pudo calcular el plan: {error}</Aviso>}
      {otroPrograma && <Aviso nivel="aviso">El informe parece ser de «{informe.programa}», distinto de la malla elegida. Revise que sea el programa correcto.</Aviso>}
      {malla && !informe && !mensaje && <Aviso nivel="ok">Malla cargada. Suba el informe de avance en PDF para ver lo que le falta y el plan por semestres.</Aviso>}

      {estado && plan && (<>
        {plan.avisos.map((a, i) => <Aviso key={i} nivel={a.nivel}>{a.texto}</Aviso>)}

        <div style={{ ...caja, display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <Dato rotulo="Promedio ponderado" valor={n2(informe.promedio)}
            nivel={informe.promedio !== null && informe.promedio <= (malla.academico?.pruebaPromedio ?? 3.25) ? "error" : undefined} />
          <Dato rotulo="Créditos del informe" valor={informe.totales ? `${informe.totales.inscritos} de ${informe.totales.requeridos}` : "—"} />
          <Dato rotulo="Materias faltantes" valor={`${estado.faltantes.length} · ${estado.faltantes.reduce((s, m) => s + m.creditos, 0)} cr`} />
          <Dato rotulo="Semestres estimados" valor={plan.resumen.semestres} />
          <Dato rotulo="Créditos por planificar" valor={plan.resumen.creditosPlan} />
        </div>

        <div style={caja}>
          <h3 style={titulo}>Promedio y prueba académica</h3>
          <p style={{ margin: "0 0 8px", fontSize: "12px", lineHeight: 1.6, color: "var(--text-secondary)" }}>
            Hay prueba académica con promedio ponderado de {n2(malla.academico?.pruebaPromedio ?? 3.25)} o menos, o con promedio del periodo de {n2(malla.academico?.pruebaPeriodo ?? 2.5)} o menos,
            a dos decimales. {malla.academico?.periodosExclusion ?? 3} periodos seguidos implican exclusión.
            Se proyecta con un promedio esperado de {n2(plan.academico.promedioEsperado)} en cada periodo.
          </p>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{["Periodo", "Créditos", "Promedio mínimo", "Acumulado esperado", "Estado"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {plan.academico.proyeccion.map(p => (
                  <tr key={p.etiqueta}>
                    <td style={td}>{p.etiqueta}</td>
                    <td style={td}>{p.creditos}</td>
                    <td style={{ ...td, fontWeight: 700 }}>{p.posible ? n2(p.minimo) : "No alcanza ni con 5,0"}</td>
                    <td style={td}>{n2(p.acumuladoEsperado)}</td>
                    <td style={td}>{p.excluido ? <Insignia nivel="error">Exclusión</Insignia> : p.enPrueba ? <Insignia nivel="aviso">Prueba ({p.seguidos})</Insignia> : <Insignia nivel="ok">Sin prueba</Insignia>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {estado.academico.detalle.length > 0 && (
            <details style={{ marginTop: "8px" }}>
              <summary style={{ cursor: "pointer", fontSize: "12px", color: "var(--text-secondary)" }}>Historial por periodo</summary>
              <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", marginTop: "6px" }}>
                  <thead><tr>{["Periodo", "Acumulado", "Del periodo", "Prueba"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>
                    {estado.academico.detalle.map(d => (
                      <tr key={d.periodo}><td style={td}>{d.periodo}</td><td style={td}>{n2(d.acumulado)}</td><td style={td}>{n2(d.promedioPeriodo)}</td><td style={td}>{d.enPrueba ? "Sí" : "No"}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}
        </div>

        <div style={caja}>
          <h3 style={titulo}>Materias que faltan</h3>
          {estado.faltantes.length === 0 ? <p style={{ margin: 0, fontSize: "12px", color: "var(--text-secondary)" }}>No faltan materias del núcleo.</p> : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "560px" }}>
                <thead><tr>{["Código", "Materia", "Créditos", "Semestre de la malla", "Semestre del plan", "Requisitos"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
                <tbody>
                  {estado.faltantes.map(m => (
                    <tr key={m.codigo}>
                      <td style={{ ...td, fontFamily: "monospace" }}>{m.codigo}</td>
                      <td style={td}>{m.nombre}</td>
                      <td style={td}>{m.creditos}</td>
                      <td style={td}>{m.semestre}</td>
                      <td style={{ ...td, fontWeight: 700 }}>{semestreDe.get(m.codigo) ?? "Sin ubicar"}</td>
                      <td style={{ ...td, color: "var(--text-secondary)" }}>{requisitosTexto(m)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {estado.enCurso.length > 0 && (
            <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
              En curso, que se asumen aprobadas al terminar el periodo: {estado.enCurso.map(m => m.nombre).join(", ")}.
            </p>
          )}
        </div>

        <div style={caja}>
          <h3 style={titulo}>Componentes flexibles</h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%" }}>
              <thead><tr>{["Componente", "Requeridos", "Aprobados", "En curso", "Faltan"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {estado.componentes.map(c => (
                  <tr key={c.nombre}>
                    <td style={{ ...td, textTransform: "capitalize" }}>{c.nombre === "enfasis" ? "Énfasis" : c.nombre}</td>
                    <td style={td}>{c.requeridos}</td><td style={td}>{c.aprobados}</td><td style={td}>{c.cursando}</td>
                    <td style={{ ...td, fontWeight: 700 }}>{c.faltan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
            Lo que exceda el énfasis cuenta como electiva. Las electivas incluyen la práctica profesional de {malla.practica.creditos} créditos.
            Las complementarias son {malla.componentes.complementarias} créditos en una misma línea fuera del pensum.
          </p>
        </div>

        <h3 style={{ ...titulo, margin: "0 0 8px" }}>Plan por semestres</h3>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "10px", marginBottom: "12px" }}>
          {estado.enCurso.length > 0 && (
            <div style={{ ...caja, marginBottom: 0, borderStyle: "dashed" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", marginBottom: "6px" }}>
                <strong style={{ fontSize: "13px" }}>En curso</strong>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{estado.enCurso.reduce((s, m) => s + m.creditos, 0)} cr</span>
              </div>
              {estado.enCurso.map(m => <div key={m.codigo} style={{ fontSize: "12px", padding: "2px 0" }}>{m.nombre} <span style={{ color: "var(--text-tertiary)" }}>· {m.creditos} cr</span></div>)}
              {proyeccion("En curso") && <Minimo p={proyeccion("En curso")} />}
            </div>
          )}
          {plan.semestres.map(s => (
            <div key={s.n} style={{ ...caja, marginBottom: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", marginBottom: "4px" }}>
                <strong style={{ fontSize: "13px" }}>Semestre {s.n}</strong>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{s.carga} de {s.tope} cr</span>
              </div>
              {(s.recargo || s.requierePromedio) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "6px" }}>
                  {s.recargo && <Insignia nivel="aviso">Con recargo por más de {malla.topes.normal} créditos</Insignia>}
                  {s.requierePromedio && <Insignia nivel="aviso">Exige promedio de {String(malla.topes.promedioParaExceder).replace(".", ",")} o más</Insignia>}
                </div>
              )}
              {s.items.map((i, k) => (
                <div key={i.codigo || i.tipo + k} style={{ fontSize: "12px", padding: "3px 0", borderTop: k ? "1px solid var(--border-subtle)" : "none" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <span>{i.tipo === "nucleo" ? i.nombre : (TIPO[i.tipo] || i.tipo)}</span>
                    <span style={{ color: "var(--text-tertiary)", whiteSpace: "nowrap" }}>{i.creditos} cr</span>
                  </div>
                  {i.opciones?.length > 0 && <div style={{ fontSize: "10px", color: "var(--text-tertiary)", lineHeight: 1.5 }}>Disponibles: {i.opciones.join(", ")}</div>}
                </div>
              ))}
              {proyeccion(`Semestre ${s.n}`) && <Minimo p={proyeccion(`Semestre ${s.n}`)} />}
            </div>
          ))}
        </div>

        {plan.sinPlan.length > 0 && (
          <div style={caja}>
            <h3 style={{ ...titulo, color: "var(--red)" }}>No se pudieron ubicar</h3>
            {plan.sinPlan.map((m, i) => <p key={i} style={{ margin: "0 0 4px", fontSize: "12px" }}>{m.nombre} ({m.creditos} cr): {m.motivo}</p>)}
          </div>
        )}
      </>)}

      {keyPrompt && <KeyModal error={keyPrompt.error} busy={keyPrompt.busy} onSubmit={keyPrompt.retry} onClose={() => setKeyPrompt(null)} />}
    </div>
  );
}

function Minimo({ p }) {
  return (
    <div style={{ marginTop: "6px", paddingTop: "6px", borderTop: "1px solid var(--border-default)", fontSize: "11px", lineHeight: 1.5,
      color: p.posible ? "var(--text-secondary)" : "var(--red)" }}>
      {p.posible ? <>Promedio mínimo del periodo para evitar la prueba: <strong>{n2(p.minimo)}</strong></> : "No se evita la prueba ni con 5,0 en este periodo."}
    </div>
  );
}
