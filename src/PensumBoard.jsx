import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CATEGORIAS, TEXTO_BLOQUE, construirNodos, ordenColumna } from "./pensum.js";
import { GRUPOS_INSTITUCIONALES } from "./programas.js";
import { normalizarCodigo, LS_KEYS, loadLS, saveLS } from "./utils.js";

const botonMini = { background: "transparent", border: "1px solid var(--border-strong)", borderRadius: "5px", color: "var(--text-secondary)", cursor: "pointer", fontSize: "11px", lineHeight: 1, padding: "3px 6px", fontFamily: "inherit" };
const campo = { padding: "6px 7px", borderRadius: "7px", border: "1px solid var(--border-default)", background: "var(--bg-input)", color: "inherit", fontFamily: "inherit", fontSize: "12px" };
const etiqueta = { display: "flex", flexDirection: "column", gap: "3px", fontSize: "11px", color: "var(--text-secondary)" };
const ANCHO = 156, HUECO = 28; // ancho del bloque y de la calle entre columnas, por donde bajan las flechas

// Polilínea con esquinas redondeadas
function redondeada(pts, r = 6) {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), rr = Math.min(r, l1 / 2, l2 / 2);
    if (rr < 0.5) { d += ` L${x1},${y1}`; continue; }
    d += ` L${x1 - ((x1 - x0) / l1) * rr},${y1 - ((y1 - y0) / l1) * rr} Q${x1},${y1} ${x1 + ((x2 - x1) / l2) * rr},${y1 + ((y2 - y1) / l2) * rr}`;
  }
  const u = p[p.length - 1];
  return `${d} L${u[0]},${u[1]}`;
}
const ESTADOS = { aprobada: "Aprobada", curso: "En curso", plan: "En el plan", sinubicar: "Sin ubicar" };

// Pensum en bloques: una columna por semestre, flechas de prerrequisito y arrastre (o toque y «Mover aquí») para reubicar.
export default function PensumBoard({ malla, plan, reglas, tablero, sustituciones, bloques, ocultas, onOcultas, onFijar, onTablero, onBloques, onSustituir, onRestablecer, onArmar }) {
  const datos = useMemo(() => construirNodos({ malla, plan, reglas, tablero, sustituciones, bloques }), [malla, plan, reglas, tablero, sustituciones, bloques]);
  const { nodos, aristas, columnas, presentes, sinColor, cursados } = datos;
  const [sel, setSel] = useState(null);
  const [hover, setHover] = useState(null);
  const [flechas, setFlechas] = useState([]);
  // La vista (modo de flechas y filtros) se recuerda entre recargas
  const [vista] = useState(() => loadLS(LS_KEYS.vistaPensum, {}));
  const [modoFlechas, setModoFlechas] = useState(["todas", "foco", "ninguna"].includes(vista.modoFlechas) ? vista.modoFlechas : "todas");
  const [aviso, setAviso] = useState("");
  const [sinCeros, setSinCeros] = useState(vista.sinCeros === true);
  const [sinAprobadas, setSinAprobadas] = useState(vista.sinAprobadas === true);
  useEffect(() => { saveLS(LS_KEYS.vistaPensum, { modoFlechas, sinCeros, sinAprobadas }); }, [modoFlechas, sinCeros, sinAprobadas]);
  const [form, setForm] = useState({ tipo: "electivas", codigo: "", nombre: "", creditos: "3", semestre: String(plan.resumen.primerSemestre) });
  const refs = useRef({});
  const colRefs = useRef({});
  const interior = useRef(null);
  const selNodo = nodos.find(n => n.key === sel);
  // Materias que el estudiante no quiere ver: ocultas a mano, las de 0 créditos (charlas) o las aprobadas
  const oculto = n => ocultas.includes(n.key) || (sinCeros && n.creditos === 0) || (sinAprobadas && n.estado === "aprobada");
  const visiblesNodos = nodos.filter(n => !oculto(n));
  const numeroDeKey = new Map(nodos.map(n => [n.key, n.numero]));
  const foco = hover || sel;
  // Prerrequisitos de la materia en foco, y los de esos prerrequisitos, hasta el principio de la cadena
  const cadena = useMemo(() => {
    const previos = new Set();
    // Con las flechas en «Ocultas» no se resalta ninguna relación entre materias
    const pila = foco && modoFlechas !== "ninguna" ? [foco] : [];
    while (pila.length) {
      const k = pila.pop();
      for (const a of aristas) if (a.hacia === k && !previos.has(a.desde)) { previos.add(a.desde); pila.push(a.desde); }
    }
    return previos;
  }, [foco, aristas, modoFlechas]);

  // Lo pendiente puede ir al semestre actual si hay materias en curso (aún no inscritas que se verán este periodo)
  const primero = plan.actual ? cursados : cursados + 1;
  const mover = (nodo, numero) => {
    setAviso("");
    if (nodo.numero === numero) return;
    if (nodo.movible === "tablero") {
      if (numero > cursados) return setAviso("Una materia ya cursada solo puede ir a un semestre cursado o en curso.");
      return onTablero(nodo.key, numero === nodo.numeroOriginal ? null : numero);
    }
    if (nodo.item?.tipo === "practica" && numero <= cursados) return setAviso("La práctica no puede ir en el semestre actual: requiere la prepráctica antes.");
    if (numero < primero) return setAviso(`Lo pendiente solo puede ir al semestre ${primero} o a uno posterior.`);
    if (nodo.movible === "plan") return onFijar(nodo.item, String(numero));
    if (nodo.movible === "bloque") return onBloques(bloques.map(b => (b.id === nodo.id ? { ...b, semestre: numero } : b)));
  };
  const soltar = (e, numero) => {
    e.preventDefault();
    const nodo = nodos.find(n => n.key === e.dataTransfer.getData("text/plain"));
    if (nodo) mover(nodo, numero);
  };
  const agregarBloque = e => {
    e.preventDefault();
    const creditos = Math.round(Number(form.creditos)), semestre = Number(form.semestre);
    const codigo = form.codigo.trim();
    const id6 = normalizarCodigo(codigo);
    if (!id6) return setAviso("El código (id) es obligatorio y debe tener solo números, máximo 6 dígitos.");
    if (bloques.some(b => b.codigo === id6) || nodos.some(n => n.codigo === id6 && !n.propio)) return setAviso(`El código ${id6} ya existe en el pensum o en otro bloque.`);
    if (!form.nombre.trim()) return setAviso("Escriba el nombre del bloque.");
    if (!(creditos >= 1 && creditos <= 12)) return setAviso("Los créditos deben estar entre 1 y 12.");
    if (semestre < primero) return setAviso(`El semestre debe ser el ${primero} o posterior.`);
    setAviso("");
    onBloques([...bloques, { id: Date.now().toString(36), tipo: form.tipo, codigo: id6, nombre: form.nombre.trim(), creditos, semestre }]);
    setForm(f => ({ ...f, codigo: "", nombre: "" }));
  };

  // Rutas de las flechas: salen del prerrequisito, bajan por la calle entre columnas y cruzan las columnas intermedias por los huecos entre bloques
  useLayoutEffect(() => {
    const el = interior.current;
    if (!el) return undefined;
    const calcular = () => {
      const base = el.getBoundingClientRect();
      const rect = e => { const r = e.getBoundingClientRect(); return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top }; };
      const cols = {}, pos = {};
      for (const [n, c] of Object.entries(colRefs.current)) if (c) cols[n] = { ...rect(c), huecos: [], bloques: [] };
      for (const [k, nodo] of Object.entries(refs.current)) {
        const n = numeroDeKey.get(k);
        if (!nodo || !cols[n]) continue;
        const r = rect(nodo);
        pos[k] = { ...r, n, y: (r.t + r.b) / 2 };
        cols[n].bloques.push(r);
      }
      for (const c of Object.values(cols)) {
        c.bloques.sort((x, y) => x.t - y.t);
        c.huecos = c.bloques.length ? [c.bloques[0].t - HUECO / 4, ...c.bloques.map(x => x.b + HUECO / 4)] : [c.t + 80];
        // Los huecos entre bloques ya quedan a HUECO/4 de cada uno; el primero va justo encima del primer bloque
      }
      // Puede haber semestres ocultos: se recorren las columnas visibles, no los números
      const orden = Object.keys(cols).map(Number).sort((a, b) => a - b);
      const calle = i => (cols[orden[i + 1]] ? (cols[orden[i]].r + cols[orden[i + 1]].l) / 2 : null);
      const salida = [];
      aristas.forEach((a, i) => {
        const o = pos[a.desde], d = pos[a.hacia];
        if (!o || !d) return;
        const dx = ((i % 5) - 2) * 4, dy = ((i % 3) - 1) * 3;
        if (d.n <= o.n) { // mismo semestre o hacia atrás: curva directa, siempre en rojo
          const k = Math.max(30, Math.abs(d.l - o.r) / 2);
          salida.push({ ...a, malo: true, trazo: `M${o.r},${o.y} C${o.r + k},${o.y} ${d.l - k},${d.y} ${d.l},${d.y}` });
          return;
        }
        const pts = [[o.r, o.y]];
        let y = o.y;
        for (let g = orden.indexOf(o.n), fin = orden.indexOf(d.n); g < fin; g++) {
          const x = calle(g);
          if (x === null) break;
          pts.push([x + dx, y]);
          if (g + 1 < fin) {
            const hs = cols[orden[g + 1]].huecos;
            const ny = hs.reduce((m, h) => (Math.abs(h - y) < Math.abs(m - y) ? h : m), hs[0]) + dy;
            pts.push([x + dx, ny]); y = ny;
          } else { pts.push([x + dx, d.y]); pts.push([d.l, d.y]); }
        }
        salida.push({ ...a, trazo: redondeada(pts) });
      });
      setFlechas(prev => (JSON.stringify(prev) === JSON.stringify(salida) ? prev : salida));
    };
    calcular();
    const ro = new ResizeObserver(calcular);
    ro.observe(el);
    window.addEventListener("resize", calcular);
    return () => { ro.disconnect(); window.removeEventListener("resize", calcular); };
  }, [aristas, nodos, sinCeros, sinAprobadas, ocultas]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flechas de la cadena: las que entran o salen de la materia en foco y las que unen sus prerrequisitos entre sí
  const enCadena = f => !!foco && (f.desde === foco || f.hacia === foco || (cadena.has(f.desde) && cadena.has(f.hacia)));
  // Las de la cadena se dibujan al final para que queden encima de las demás
  const visibles = flechas.filter(f => modoFlechas === "todas" || (modoFlechas === "foco" && enCadena(f)))
    .sort((a, b) => Number(enCadena(a)) - Number(enCadena(b)));
  // La última columna es la zona para crear un semestre. Sin aprobadas se ocultan los semestres pasados
  // y nunca se muestran semestres sin materias (salvo el actual)
  const columnasLista = Array.from({ length: columnas }, (_, i) => i + 1)
    .filter(n => n === columnas || n === cursados || (!(sinAprobadas && n < cursados) && nodos.some(x => x.numero === n)));
  const sinUbicar = nodos.filter(n => n.numero === null);
  const ocultasLista = nodos.filter(n => ocultas.includes(n.key));
  const alternativas = selNodo?.grupo && selNodo.estado !== "aprobada" && selNodo.estado !== "curso" ? GRUPOS_INSTITUCIONALES.find(g => g.id === selNodo.grupo) : null;
  const nombreCol = n => (n > cursados ? "Plan" : n === cursados && plan.academico.proyeccion[0]?.enCurso ? "En curso" : "Cursado");

  return (
    <div>
      <p style={{ margin: "0 0 8px", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
        Arrastre un bloque a otro semestre, o tóquelo y use «Mover aquí». Las pendientes pasan al plan con 📌; las ya cursadas solo reorganizan la vista.
        Una flecha roja indica que el prerrequisito queda en el mismo semestre o después.
      </p>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginBottom: "8px", fontSize: "10px", color: "var(--text-secondary)" }}>
        {presentes.map(c => (
          <span key={c} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
            <span style={{ width: "11px", height: "11px", borderRadius: "3px", background: CATEGORIAS[c].fondo, border: `1px solid ${CATEGORIAS[c].borde}` }} />{CATEGORIAS[c].nombre}
          </span>
        ))}
        <label style={{ ...etiqueta, flexDirection: "row", alignItems: "center", gap: "5px", marginLeft: "auto" }}>Flechas
          <select value={modoFlechas} onChange={e => setModoFlechas(e.target.value)} style={{ ...campo, padding: "3px 5px", fontSize: "11px" }}>
            <option value="todas">Todas</option><option value="foco">Solo de la materia elegida</option><option value="ninguna">Ocultas</option>
          </select>
        </label>
        <button type="button" style={botonMini} onClick={onRestablecer}>Restablecer vista de cursadas</button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", alignItems: "center", marginBottom: "8px", fontSize: "11px", color: "var(--text-secondary)" }}>
        <label style={{ display: "inline-flex", gap: "5px", alignItems: "center" }}><input type="checkbox" checked={sinCeros} onChange={e => setSinCeros(e.target.checked)} />Ocultar las de 0 créditos (charlas)</label>
        <label style={{ display: "inline-flex", gap: "5px", alignItems: "center" }}><input type="checkbox" checked={sinAprobadas} onChange={e => setSinAprobadas(e.target.checked)} />Ocultar las aprobadas</label>
        {ocultas.length > 0 && <button type="button" style={botonMini} onClick={() => onOcultas([])}>Mostrar las {ocultas.length} ocultas a mano</button>}
      </div>
      {sinColor.length > 0 && <p style={{ margin: "0 0 8px", fontSize: "10px", color: "var(--text-tertiary)" }}>Líneas sin color asignado: {sinColor.join(", ")}.</p>}
      {aviso && <p role="alert" style={{ margin: "0 0 8px", padding: "6px 9px", borderRadius: "7px", fontSize: "12px", color: "var(--amber)", background: "var(--amber-bg-3)", border: "1px solid var(--amber-44)" }}>{aviso}</p>}

      {selNodo && (
        <div style={{ margin: "0 0 8px", padding: "8px 10px", borderRadius: "8px", fontSize: "12px", lineHeight: 1.6, background: "var(--bg-inset)", border: "1px solid var(--border-default)" }}>
          <strong>{selNodo.nombre}</strong> {selNodo.codigo && <span style={{ color: "var(--text-tertiary)" }}>· {selNodo.codigo}</span>} · {selNodo.creditos} cr · {selNodo.porInscribir ? "Por inscribir" : ESTADOS[selNodo.estado]}
          {selNodo.numero !== null && <> · Semestre {selNodo.numero}</>}
          {selNodo.motivo && <div style={{ color: "var(--red)" }}>{selNodo.motivo}</div>}
          {selNodo.creditosMinimos > 0 && <div>Requiere {selNodo.creditosMinimos} créditos aprobados.</div>}
          {selNodo.movible && <div style={{ color: "var(--text-secondary)" }}>Elija «Mover aquí» en el semestre destino.</div>}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px", alignItems: "center" }}>
            {alternativas && (
              <label style={{ ...etiqueta, flexDirection: "row", alignItems: "center", gap: "6px" }}>Cambiar por
                <select value={selNodo.sustituida ? selNodo.codigo : selNodo.original} onChange={e => onSustituir(selNodo.original, e.target.value === selNodo.original ? "" : e.target.value)} style={{ ...campo, maxWidth: "260px" }}>
                  {alternativas.alternativas.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
                </select>
              </label>
            )}
            <button type="button" style={botonMini} onClick={() => { onOcultas([...ocultas, selNodo.key]); setSel(null); }}>Ocultar</button>
            {selNodo.propio && <button type="button" style={botonMini} onClick={() => { setSel(null); onBloques(bloques.filter(b => b.id !== selNodo.id)); }}>Eliminar bloque</button>}
            <button type="button" style={botonMini} onClick={() => setSel(null)}>Cerrar</button>
          </div>
        </div>
      )}

      <div style={{ overflowX: "auto", paddingBottom: "6px" }}>
        <div ref={interior} style={{ position: "relative", display: "grid", gridTemplateColumns: `repeat(${columnasLista.length}, minmax(${ANCHO}px, 1fr))`, gap: `${HUECO}px`, minWidth: `${columnasLista.length * (ANCHO + HUECO)}px` }}>
          {columnasLista.map(n => {
            const items = visiblesNodos.filter(x => x.numero === n).sort(ordenColumna);
            const total = nodos.filter(x => x.numero === n).reduce((s, x) => s + x.creditos, 0);
            const pasado = n <= cursados, nueva = n === columnas;
            const fondo = pasado ? "var(--bg-surface)" : "var(--bg-inset)";
            return (
              <div key={n} ref={c => { colRefs.current[n] = c; }} onDragOver={e => e.preventDefault()} onDrop={e => soltar(e, n)}
                style={{ minHeight: "120px", padding: "6px 6px 16px", borderRadius: "9px", background: fondo, border: `1px ${pasado ? "solid" : "dashed"} var(--border-default)` }}>
                {/* La cabecera va sobre las flechas para que no la corten */}
                <div data-cabecera style={{ position: "relative", zIndex: 3, background: fondo, marginBottom: `${HUECO / 2}px` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", marginBottom: "6px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 800, color: "var(--text-primary)" }}>{nueva ? "+ Nuevo semestre" : `Semestre ${n}`}</span>
                  <span style={{ fontSize: "10px", color: "var(--text-tertiary)" }}>{nueva ? `Semestre ${n}` : `${nombreCol(n)} · ${total} cr`}</span>
                </div>
                {!nueva && n >= primero && (
                  <button type="button" style={{ ...botonMini, width: "100%", marginBottom: "6px" }} title="Armar horario de este semestre" aria-label={`Armar horario del semestre ${n}`} onClick={() => onArmar(n)}>📅 Armar horario</button>
                )}
                {selNodo?.movible && selNodo.numero !== n && (
                  <button type="button" style={{ ...botonMini, width: "100%", marginBottom: "6px", color: "var(--amber)", borderColor: "var(--amber-44)" }} onClick={() => { mover(selNodo, n); setSel(null); }}>Mover aquí</button>
                )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: `${HUECO / 2}px` }}>
                  {items.map(x => <Bloque key={x.key} x={x} sel={sel === x.key} resaltado={foco && (foco === x.key || (modoFlechas !== "ninguna" && (cadena.has(x.key) || aristas.some(a => a.desde === foco && a.hacia === x.key))))}
                    refs={refs} onSel={() => setSel(sel === x.key ? null : x.key)} onHover={setHover} />)}
                </div>
              </div>
            );
          })}
          <svg aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", overflow: "visible", zIndex: 2 }}>
            <defs>
              {[...Object.keys(CATEGORIAS), "mal"].map(id => (
                <marker key={id} id={`ah-flecha-${id}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M0,0 L8,4 L0,8 z" style={{ fill: id === "mal" ? "var(--red)" : CATEGORIAS[id].borde }} /></marker>
              ))}
            </defs>
            {visibles.map((f, i) => {
              const activa = enCadena(f);
              const color = f.malo ? "var(--red)" : (CATEGORIAS[f.cat] || CATEGORIAS.otra).borde;
              return <path key={i} d={f.trazo} fill="none" markerEnd={`url(#ah-flecha-${f.malo ? "mal" : (CATEGORIAS[f.cat] ? f.cat : "otra")})`} strokeDasharray={f.alterno ? "4 3" : undefined}
                style={{ stroke: color, strokeWidth: activa ? 2.6 : 1.5, opacity: activa || f.malo ? 1 : foco ? 0.25 : 0.7 }} />;
            })}
          </svg>
        </div>
      </div>

      {ocultasLista.length > 0 && <p style={{ margin: "8px 0 0", fontSize: "10px", color: "var(--text-tertiary)" }}>Ocultas a mano: {ocultasLista.map(n => n.nombre).join(", ")}.</p>}
      {sinUbicar.length > 0 && (
        <p style={{ margin: "8px 0 0", fontSize: "11px", color: "var(--red)" }}>Sin ubicar en el plan: {sinUbicar.map(n => n.nombre).join(", ")}. Toque una para ver el motivo.</p>
      )}

      <form onSubmit={agregarBloque} style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "flex-end", marginTop: "12px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)" }}>
        <label style={etiqueta}>Bloque
          <select value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })} style={campo}>
            <option value="electivas">Electiva</option><option value="complementarias">Complementaria</option>
          </select>
        </label>
        <label style={etiqueta}>Código (id)
          <input required value={form.codigo} onChange={e => setForm({ ...form, codigo: e.target.value })} inputMode="numeric" maxLength={6} placeholder="Ej. 034755" style={{ ...campo, width: "90px" }} />
        </label>
        <label style={etiqueta}>Nombre
          <input value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} maxLength={60} style={{ ...campo, width: "190px" }} />
        </label>
        <label style={etiqueta}>Créditos
          <input type="number" min="1" max="12" value={form.creditos} onChange={e => setForm({ ...form, creditos: e.target.value })} style={{ ...campo, width: "70px" }} />
        </label>
        <label style={etiqueta}>Semestre
          <input type="number" min={primero} max={cursados + 12} value={form.semestre} onChange={e => setForm({ ...form, semestre: e.target.value })} style={{ ...campo, width: "70px" }} />
        </label>
        <button type="submit" style={{ ...botonMini, padding: "8px 12px", color: "var(--amber)", borderColor: "var(--amber-44)" }}>Añadir bloque</button>
      </form>
    </div>
  );
}

function Bloque({ x, sel, resaltado, refs, onSel, onHover }) {
  const c = CATEGORIAS[x.cat] || CATEGORIAS.otra;
  const estado = x.estado === "aprobada" ? "✓" : x.estado === "curso" ? "●" : x.fijada ? "📌" : "";
  const nombreEstado = x.porInscribir ? "Por inscribir" : ESTADOS[x.estado];
  return (
    <div ref={el => { refs.current[x.key] = el; }} tabIndex={0} role="button" aria-pressed={sel}
      aria-label={`${x.nombre}, ${x.creditos} créditos, ${nombreEstado}`}
      draggable={!!x.movible} onDragStart={e => { e.dataTransfer.setData("text/plain", x.key); e.dataTransfer.effectAllowed = "move"; }}
      onClick={onSel} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSel(); } }}
      onMouseEnter={() => onHover(x.key)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(x.key)} onBlur={() => onHover(null)}
      style={{ position: "relative", zIndex: 1, padding: "5px 7px", borderRadius: "7px", fontSize: "11px", lineHeight: 1.3, cursor: x.movible ? "grab" : "pointer", color: TEXTO_BLOQUE,
        background: c.fondo, border: `${x.generico || x.estado === "sinubicar" ? "1.5px dashed" : "1.5px solid"} ${x.estado === "sinubicar" ? "var(--red)" : c.borde}`,
        outline: sel ? "2px solid var(--amber)" : resaltado ? "2px solid var(--text-primary)" : "none", outlineOffset: "1px",
        opacity: x.estado === "aprobada" ? 0.78 : 1, boxShadow: x.estado === "curso" ? "inset 0 0 0 1.5px var(--blue)" : "none" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "4px", fontSize: "9px", opacity: 0.75, fontVariantNumeric: "tabular-nums" }}>
        <span>{x.codigo || (x.generico ? "—" : "")}</span><span>{x.creditos} cr {estado}</span>
      </div>
      <div style={{ fontWeight: 700, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical" }}>{x.nombre}</div>
      {x.porInscribir && <div style={{ fontSize: "9px", fontWeight: 800, textTransform: "uppercase" }}>Por inscribir</div>}
      {x.sustituida && <div style={{ fontSize: "9px", opacity: 0.7 }}>Alternativa</div>}
    </div>
  );
}
