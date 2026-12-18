import { useEffect, useMemo, useState } from "react";
import { fetchMalla, leerInforme, LS_KEYS, loadLS, saveLS, removeLS, normalizeText } from "./utils.js";
import { estadoDeMalla } from "./informe.js";
import { planificar, opcionesTope, etiquetaTope } from "./planificador.js";
import { PROGRAMAS, reglasDe } from "./programas.js";
import { aplicarAlternativas, ordenarItems, CATEGORIAS, ORDEN_CAT } from "./pensum.js";
import PensumBoard from "./PensumBoard.jsx";
import ArmarSemestre from "./ArmarSemestre.jsx";
import { separarItems } from "./enlace.js";
import KeyModal from "./KeyModal.jsx";
import { PasosInforme } from "./HelpModal.jsx";
import EscenariosPlan from "./EscenariosPlan.jsx";
import { n2, caja, titulo, th, td, boton, campo, etiqueta, NIVELES, AVANCE, NOMBRE_TIPO, botonMini, Aviso, Insignia, Dato, Barra, Leyenda, LEYENDA_AVANCE, Minimo } from "./planUI.jsx";

const pct = (v, total) => `${total ? Math.round((v / total) * 100) : 0} %`;
const LISTA_PROGRAMAS = Object.values(PROGRAMAS);
const TOPES_BASE = [10, 20, 21, 22, 23, 24];

// Memoria de la sesión (mallas) y datos del informe ya leídos. El PDF nunca se guarda ni se envía a ningún servidor;
// del informe solo se conservan en este navegador (LS_KEYS.informe) los cursos, sin nombre ni identificación.
const informeGuardado = () => { const g = loadLS(LS_KEYS.informe, null); return g && Array.isArray(g.cursos) ? g : null; };
const memoria = { mallas: {}, informe: informeGuardado() };

// Los ajustes de un plan (lo único que se guarda en un escenario) se traducen a opciones del planificador
const numeroValido = v => { const n = Number(String(v).replace(",", ".")); return String(v) !== "" && n >= 0 && n <= 5 ? n : undefined; };
const opcionesDe = a => ({
  tope: a.tope, promedioEsperado: numeroValido(a.esperado),
  practica: { incluir: a.practica !== false, semestre: Number(a.practicaSemestre) || null },
  enfasis: a.enfasis || [], fijadas: a.fijadas || {}, bloquesPropios: a.bloques || [], semestresCursados: Number(a.cursados) || undefined, topesPorSemestre: a.topesSem || {},
});

export default function PlanificadorTab({ subs, skipClosed, onArmar }) {
  const [pref, setPref] = useState(() => ({ programa: LISTA_PROGRAMAS[0].id, tope: 20, esperado: "", practica: true, practicaSemestre: "", enfasis: {}, fijadas: {}, cursados: "", escenarios: [], bloques: {}, tablero: {}, sustituciones: {}, ocultas: {}, topesSem: {}, ...loadLS(LS_KEYS.planificador, {}) }));
  const [malla, setMalla] = useState(() => memoria.mallas[pref.programa] || null);
  const [informe, setInforme] = useState(() => memoria.informe);
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [keyPrompt, setKeyPrompt] = useState(null);
  const [moviendo, setMoviendo] = useState(null);
  const [nombreEscenario, setNombreEscenario] = useState("");
  const [armar, setArmar] = useState(null); // número del semestre que se está llevando al generador

  useEffect(() => { saveLS(LS_KEYS.planificador, pref); }, [pref]);
  const cambiar = parche => setPref(p => ({ ...p, ...parche }));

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
    cambiar({ programa: id });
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
      saveLS(LS_KEYS.informe, inf);
      setInforme(inf);
    } catch (err) {
      setMensaje({ nivel: "error", texto: err.message || "No se pudo leer el PDF." });
    } finally { setOcupado(false); }
  };
  const olvidarInforme = () => { memoria.informe = null; removeLS(LS_KEYS.informe); setInforme(null); };

  const enfasisPropias = useMemo(() => pref.enfasis?.[pref.programa] || [], [pref.enfasis, pref.programa]);
  const reglas = useMemo(() => reglasDe(pref.programa), [pref.programa]);
  const bloquesProp = useMemo(() => pref.bloques?.[pref.programa] || [], [pref.bloques, pref.programa]);
  const tableroProg = useMemo(() => pref.tablero?.[pref.programa] || {}, [pref.tablero, pref.programa]);
  const topesSemProg = useMemo(() => pref.topesSem?.[pref.programa] || {}, [pref.topesSem, pref.programa]);
  const ocultasProg = useMemo(() => pref.ocultas?.[pref.programa] || [], [pref.ocultas, pref.programa]);
  const sustProg = useMemo(() => pref.sustituciones?.[pref.programa] || {}, [pref.sustituciones, pref.programa]);
  // Si el informe trae una alternativa institucional, cuenta como la materia de la malla que reemplaza
  const informeUsado = useMemo(() => (informe && malla ? aplicarAlternativas(malla, informe) : informe), [informe, malla]);
  const ajustes = useMemo(() => ({
    tope: pref.tope, esperado: pref.esperado, practica: pref.practica !== false, practicaSemestre: pref.practicaSemestre,
    enfasis: enfasisPropias, fijadas: pref.fijadas || {}, cursados: pref.cursados || "", bloques: bloquesProp, topesSem: topesSemProg,
  }), [pref.tope, pref.esperado, pref.practica, pref.practicaSemestre, enfasisPropias, pref.fijadas, pref.cursados, bloquesProp, topesSemProg]);

  // La malla con los requisitos extra del programa (por ejemplo Sentido de mi práctica antes de Proyecto Social)
  const mallaPlan = useMemo(() => {
    const extra = reglas.requisitosExtra || {};
    if (!malla || !Object.keys(extra).length) return malla;
    return { ...malla, materias: malla.materias.map(m => (extra[m.codigo] ? { ...m, requisitos: [...new Set([...(m.requisitos || []), ...extra[m.codigo]])] } : m)) };
  }, [malla, reglas]);

  const { estado, plan, error } = useMemo(() => {
    if (!mallaPlan || !informe) return {};
    try {
      const estado = estadoDeMalla(mallaPlan, informeUsado);
      return { estado, plan: planificar(mallaPlan, estado, informeUsado, opcionesDe(ajustes)) };
    } catch (e) { return { error: e.message }; }
  }, [mallaPlan, informe, informeUsado, ajustes]);

  // Si el plan eliminó semestres vacíos, los números guardados se corren igual
  useEffect(() => {
    const r = plan?.renumerados;
    if (!r || !Object.keys(r).length) return;
    setPref(p => {
      let cambio = false;
      const nuevo = n => { if (!(n in r)) return n; cambio = true; return r[n]; };
      const fijadas = Object.fromEntries(Object.entries(p.fijadas || {}).map(([k, v]) => [k, nuevo(v)]).filter(([, v]) => v));
      const bloques = (p.bloques?.[p.programa] || []).map(b => ({ ...b, semestre: nuevo(b.semestre) || b.semestre }));
      const practicaSemestre = p.practicaSemestre ? String(nuevo(p.practicaSemestre) || "") : "";
      const topes = Object.fromEntries(Object.entries(p.topesSem?.[p.programa] || {}).map(([k, v]) => [nuevo(k), v]).filter(([k]) => k !== null));
      return cambio ? { ...p, fijadas, practicaSemestre, bloques: { ...p.bloques, [p.programa]: bloques }, topesSem: { ...p.topesSem, [p.programa]: topes } } : p;
    });
  }, [plan]);

  // Escenarios guardados: cada uno se recalcula con el informe actual para poder compararlos
  const escenarios = useMemo(() => (pref.escenarios || []).filter(e => e.programa === pref.programa), [pref.escenarios, pref.programa]);
  const comparacion = useMemo(() => {
    if (!malla || !informe || !estado || !plan) return [];
    const filas = [{ id: "actual", nombre: "Plan actual", plan }];
    for (const e of escenarios) {
      try { filas.push({ id: e.id, nombre: e.nombre, plan: planificar(mallaPlan, estado, informeUsado, opcionesDe(e.ajustes)) }); } catch { /* escenario que ya no aplica */ }
    }
    return filas;
  }, [mallaPlan, informe, informeUsado, estado, plan, escenarios]);

  const fijarItem = (item, valor) => {
    setMoviendo(null);
    if (item.tipo === "practica") return cambiar({ practicaSemestre: valor });
    setPref(p => {
      const f = { ...(p.fijadas || {}) };
      const clave = item.tipo === "prepractica" ? "prep" : item.codigo;
      if (valor) f[clave] = Number(valor); else delete f[clave];
      return { ...p, fijadas: f };
    });
  };
  const guardarEscenario = () => {
    const nombre = nombreEscenario.trim() || `Escenario ${escenarios.length + 1}`;
    setPref(p => ({ ...p, escenarios: [...(p.escenarios || []), { id: Date.now().toString(36), programa: p.programa, nombre, ajustes: JSON.parse(JSON.stringify(ajustes)) }].slice(-8) }));
    setNombreEscenario("");
  };
  const cargarEscenario = a => setPref(p => ({
    ...p, tope: a.tope, esperado: a.esperado, practica: a.practica, practicaSemestre: a.practicaSemestre,
    fijadas: a.fijadas || {}, cursados: a.cursados || "", enfasis: { ...p.enfasis, [p.programa]: a.enfasis || [] },
    bloques: { ...p.bloques, [p.programa]: a.bloques || [] },
    topesSem: { ...p.topesSem, [p.programa]: a.topesSem || {} },
  }));
  const borrarEscenario = id => setPref(p => ({ ...p, escenarios: (p.escenarios || []).filter(e => e.id !== id) }));
  // Posiciones de las materias ya cursadas (solo vista), bloques propios y alternativas institucionales
  const porPrograma = (campo, valor) => setPref(p => ({ ...p, [campo]: { ...p[campo], [p.programa]: valor(p[campo]?.[p.programa]) } }));
  const moverCursada = (key, numero) => porPrograma("tablero", t => { const n = { ...(t || {}) }; if (numero === null) delete n[key]; else n[key] = numero; return n; });
  const sustituir = (codigo, alt) => porPrograma("sustituciones", t => { const n = { ...(t || {}) }; if (alt) n[codigo] = alt; else delete n[codigo]; return n; });
  // Tope de créditos propio de un semestre ("" vuelve al general)
  const topeSemestre = (numero, valor) => porPrograma("topesSem", t => { const n = { ...(t || {}) }; if (valor) n[numero] = Number(valor); else delete n[numero]; return n; });
  const selectorTope = numero => (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "10px", color: "var(--text-tertiary)" }}>Tope
      <select aria-label={`Tope de créditos del semestre ${numero}`} value={topesSemProg[numero] ?? ""} onChange={e => topeSemestre(numero, e.target.value)} style={{ ...campo, padding: "2px 4px", fontSize: "11px" }}>
        <option value="">General ({topes.includes(pref.tope) ? pref.tope : 20})</option>
        {topes.map(c => <option key={c} value={c}>{malla ? etiquetaTope(c, malla.topes) : c}</option>)}
      </select>
    </label>
  );
  const cambiosManuales = Object.keys(pref.fijadas || {}).length;

  const alternarEnfasis = codigo => setPref(p => {
    const actual = p.enfasis?.[p.programa] || [];
    const nuevo = actual.includes(codigo) ? actual.filter(c => c !== codigo) : [...actual, codigo];
    return { ...p, enfasis: { ...p.enfasis, [p.programa]: nuevo } };
  });

  const topes = malla ? opcionesTope(malla.topes) : TOPES_BASE;
  const otroPrograma = malla && informe?.programa && !normalizeText(informe.programa).includes(normalizeText(malla.programa || ""));

  // Datos auxiliares para las tablas
  const hechas = useMemo(() => estado && new Set(estado.cursos.filter(c => c.estado === "aprobada").map(c => c.codigo)), [estado]);
  const cursando = useMemo(() => estado && new Set(estado.enCurso.map(c => c.codigo)), [estado]);
  const nombres = useMemo(() => malla && new Map([...malla.materias, ...(malla.enfasis || [])].map(m => [m.codigo, m.nombre])), [malla]);
  const semestreDe = useMemo(() => {
    const mapa = new Map();
    plan?.semestres.forEach(s => s.items.forEach(i => i.codigo && mapa.set(i.codigo, s.numero)));
    plan?.actual?.items.forEach(i => i.codigo && mapa.set(i.codigo, `${plan.actual.numero} · por inscribir`));
    return mapa;
  }, [plan]);
  const marca = c => hechas.has(c) ? " ✓" : cursando.has(c) ? " (en curso)" : "";
  const requisitosTexto = m => {
    const partes = (m.requisitos || []).map(r => `${nombres.get(r) || r}${marca(r)}`);
    if (m.requisitosAlternos?.length) partes.push("una de: " + m.requisitosAlternos.map(r => `${r.nombre || nombres.get(r.codigo) || r.codigo}${marca(r.codigo)}`).join(", "));
    if (m.creditosMinimos) partes.push(`${m.creditosMinimos} créditos aprobados`);
    return partes.join(" · ") || "Ninguno";
  };
  const notasDe = codigo => plan?.repeticiones.find(r => r.codigo === codigo)?.notas;
  const minimoDe = (numero, enCurso) => plan?.academico.proyeccion.find(p => (enCurso ? p.enCurso : !p.enCurso && p.numero === numero));

  // Avance por componente: lo aprobado, lo que está en curso, lo que ya ubicó el plan y lo que sigue sin cubrir
  const avance = useMemo(() => {
    if (!estado || !plan || !malla) return null;
    // Lo que está por inscribir en el semestre actual también cuenta como ubicado en el plan
    const delPlan = tipos => [...plan.semestres, ...(plan.actual ? [plan.actual] : [])].reduce((s, x) => s + x.items.filter(i => tipos.includes(i.tipo)).reduce((t, i) => t + i.creditos, 0), 0);
    const nucleo = est => estado.cursos.filter(c => c.componente === "nucleo" && c.estado === est).reduce((s, c) => s + c.creditos, 0);
    const fila = (nombre, requeridos, aprobados, enCurso, enPlan) =>
      ({ nombre, requeridos, aprobados, enCurso, enPlan, falta: Math.max(0, requeridos - aprobados - enCurso - enPlan) });
    const flex = n => estado.componentes.find(c => c.nombre === n);
    const filas = [
      fila("Núcleo", malla.componentes.nucleo, nucleo("aprobada"), nucleo("en curso"), delPlan(["nucleo"])),
      fila("Énfasis", flex("enfasis").requeridos, flex("enfasis").aprobados, flex("enfasis").cursando, delPlan(["enfasis"])),
      fila("Electivas", flex("electivas").requeridos, flex("electivas").aprobados, flex("electivas").cursando, delPlan(["electivas", "practica"])),
      fila("Complementarias", flex("complementarias").requeridos, flex("complementarias").aprobados, flex("complementarias").cursando, delPlan(["complementarias"])),
    ];
    const total = fila("Carrera completa", malla.creditos, filas.reduce((s, f) => s + f.aprobados, 0), filas.reduce((s, f) => s + f.enCurso, 0), filas.reduce((s, f) => s + f.enPlan, 0));
    return { filas, total };
  }, [estado, plan, malla]);

  const segmentosAvance = f => [
    { nombre: "Aprobados", valor: f.aprobados, color: AVANCE.aprobado }, { nombre: "En curso", valor: f.enCurso, color: AVANCE.enCurso },
    { nombre: "En el plan", valor: f.enPlan, color: AVANCE.plan }, { nombre: "Sin cubrir", valor: f.falta, color: AVANCE.falta },
  ];

  // Todo lo inscrito este semestre (no solo núcleo), con el componente que le da su color
  const enCursoItems = !plan ? [] : estado.cursos.filter(c => c.estado === "en curso").map(c => ({
    original: c.codigo,
    codigo: c.alterno?.codigo ?? c.codigo,
    nombre: c.alterno?.nombre ?? estado.enCurso.find(m => m.codigo === c.codigo)?.nombre ?? c.nombre,
    creditos: c.creditos,
    tipo: reglas.practica.prepractica.patron.test(c.nombre || "") ? "prepractica"
      : reglas.practica.patron.test(c.nombre || "") ? "practica" : c.componente || "electivas",
  }));
  // Color y orden por línea, igual que las columnas del pensum
  const lineaDe = new Map((plan ? malla.materias : []).map(m => [m.codigo, m.linea]));
  const porLinea = items => ordenarItems(items.map(i => ({ ...i, linea: i.linea || lineaDe.get(i.original || i.codigo) })));
  const segmentos = items => ORDEN_CAT.map(c => ({ nombre: CATEGORIAS[c].nombre, color: CATEGORIAS[c].borde, valor: porLinea(items).filter(i => i.cat === c).reduce((x, i) => x + i.creditos, 0) }));
  const borde = i => `3px solid ${CATEGORIAS[i.cat].borde}`;
  const delSemestre = porLinea([...enCursoItems, ...(plan?.actual?.items || []).map(i => ({ ...i, porInscribir: true }))]);
  const lineasVisibles = new Set([...delSemestre, ...porLinea((plan?.semestres || []).flatMap(s => s.items))].map(i => i.cat));
  const cargaActual = delSemestre.reduce((s, i) => s + i.creditos, 0);
  const topeActual = plan ? Number(topesSemProg[plan.resumen.cursados]) || Number(pref.tope) : 0;

  // Materias del semestre elegido, separadas entre las que tienen código y las pendientes de definir
  const semestreArmar = (() => {
    if (armar === null || !plan) return null;
    const actual = !!plan.actual && armar === plan.resumen.cursados;
    const s = plan.semestres.find(x => x.numero === armar);
    if (!actual && !s) return null;
    const items = actual ? plan.actual.items : s.items;
    const enCurso = actual ? estado.cursos.filter(c => c.estado === "en curso")
      .map(c => ({ tipo: "nucleo", codigo: c.alterno?.codigo ?? c.codigo, nombre: c.alterno?.nombre ?? c.nombre, creditos: c.creditos })) : [];
    return {
      numero: armar, periodo: actual ? "" : s.periodo, enCurso,
      carga: actual ? plan.academico.proyeccion.find(p => p.enCurso)?.creditos ?? plan.actual.extra : s.carga,
      tope: actual ? Number(topesSemProg[armar]) || pref.tope : s.tope,
      avisos: plan.avisos.filter(a => a.nivel === "error" && a.texto.includes("requisitos") && items.some(i => a.texto.startsWith(`«${i.nombre}»`))).map(a => a.texto),
      ...separarItems(items, { reglas, malla, sustituciones: sustProg }),
    };
  })();
  const botonArmar = numero => (
    <button type="button" style={{ ...botonMini, width: "100%", marginTop: "8px", color: "var(--amber)", borderColor: "var(--amber-44)" }} onClick={() => setArmar(numero)}>📅 Armar horario de este semestre</button>
  );

  // Semestres a los que se puede mover una materia: los del plan y uno más al final
  const opcionesSemestre = plan ? Array.from({ length: plan.semestres.length + 1 + (plan.actual ? 1 : 0) }, (_, k) => plan.resumen.primerSemestre - (plan.actual ? 1 : 0) + k) : [];

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
      <div style={caja}>
        <h2 style={titulo}>🎓 Planificador de semestres</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "flex-end" }}>
          <label style={etiqueta}>Programa
            <select value={pref.programa} onChange={e => elegirPrograma(e.target.value)} style={campo}>
              {LISTA_PROGRAMAS.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label style={etiqueta}>Créditos por semestre
            <select value={topes.includes(pref.tope) ? pref.tope : 20} onChange={e => cambiar({ tope: Number(e.target.value) })} style={campo}>
              {topes.map(c => <option key={c} value={c}>{malla ? etiquetaTope(c, malla.topes) : c}</option>)}
            </select>
          </label>
          <label style={etiqueta}>Promedio esperado por periodo
            <input type="number" inputMode="decimal" min="0" max="5" step="0.1" placeholder="Igual al actual" value={pref.esperado}
              onChange={e => cambiar({ esperado: e.target.value })} style={{ ...campo, width: "130px" }} />
          </label>
          {plan && (
            <label style={etiqueta}>Semestres cursados
              <input type="number" inputMode="numeric" min="1" max="20" step="1" placeholder={`Automático (${plan.resumen.contados})`} value={pref.cursados}
                onChange={e => cambiar({ cursados: e.target.value })} style={{ ...campo, width: "150px" }} />
            </label>
          )}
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
        {plan && !plan.practica.hecha && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 16px", alignItems: "flex-end", marginTop: "10px", paddingTop: "10px", borderTop: "1px solid var(--border-subtle)" }}>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px" }}>
              <input type="checkbox" checked={pref.practica !== false} onChange={e => cambiar({ practica: e.target.checked })} />
              Hacer la práctica profesional
            </label>
            {pref.practica !== false && (
              <label style={etiqueta}>Semestre de la práctica
                <select value={pref.practicaSemestre} onChange={e => cambiar({ practicaSemestre: e.target.value })} style={campo}>
                  <option value="">Automático</option>
                  {[0, 1, 2, 3, 4, 5].map(k => <option key={k} value={plan.resumen.primerSemestre + k}>Semestre {plan.resumen.primerSemestre + k}</option>)}
                </select>
              </label>
            )}
            <span style={{ fontSize: "11px", color: "var(--text-tertiary)", maxWidth: "420px", lineHeight: 1.5 }}>
              {pref.practica !== false
                ? "Antes de la práctica hay que ver la prepráctica, que no tiene créditos, se cursa hasta 2 periodos antes y vence si queda más lejos."
                : "Sin la práctica, esos créditos se cubren con electivas normales."}
            </span>
          </div>
        )}
        <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
          El informe de avance se procesa en este navegador. No se envía a ningún servidor, no se guarda el PDF y no se conserva el nombre ni la identificación.
          Los cursos y las notas se recuerdan solo en este navegador para no cargar el informe cada vez; use «Olvidar informe» para borrarlos.
        </p>
        <details style={{ marginTop: "6px", fontSize: "12px", color: "var(--text-secondary)" }}>
          <summary style={{ cursor: "pointer" }}>¿Cómo descargar el informe de avance?</summary>
          <PasosInforme />
        </details>
      </div>

      {mensaje && <Aviso nivel={mensaje.nivel}>{mensaje.texto}</Aviso>}
      {error && <Aviso nivel="error">No se pudo calcular el plan: {error}</Aviso>}
      {otroPrograma && <Aviso nivel="aviso">El informe parece ser de «{informe.programa}», distinto de la malla elegida. Revise que sea el programa correcto.</Aviso>}
      {malla && !informe && !mensaje && <Aviso nivel="ok">Malla cargada. Suba el informe de avance en PDF para ver lo que le falta y el plan por semestres.</Aviso>}

      {estado && plan && avance && (<>
        {plan.resumen.periodosSinMaterias > 0 && !pref.cursados && (
          <Aviso nivel="aviso">
            El informe tiene {plan.resumen.periodosSinMaterias} {plan.resumen.periodosSinMaterias === 1 ? "periodo" : "periodos"} sin materias, posibles pausas.
            El plan cuenta {plan.resumen.contados} semestres cursados. Si las pausas cuentan como semestre, escriba el número correcto en «Semestres cursados».
          </Aviso>
        )}
        {plan.avisos.map((a, i) => <Aviso key={i} nivel={a.nivel}>{a.texto}</Aviso>)}

        <div style={{ ...caja, display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <Dato rotulo="Promedio ponderado" valor={n2(informe.promedio)}
            nivel={informe.promedio !== null && informe.promedio <= (malla.academico?.pruebaPromedio ?? 3.25) ? "error" : undefined} />
          <Dato rotulo="Créditos del informe" valor={informe.totales ? `${informe.totales.inscritos} de ${informe.totales.requeridos}` : "—"} />
          <Dato rotulo="Semestres cursados" valor={plan.resumen.cursados} />
          <Dato rotulo="Materias faltantes" valor={`${estado.faltantes.length} · ${estado.faltantes.reduce((s, m) => s + m.creditos, 0)} cr`} />
          <Dato rotulo="Semestres por cursar" valor={plan.resumen.semestres} />
        </div>

        <div style={caja}>
          <h3 style={titulo}>Avance de la carrera</h3>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", marginBottom: "4px" }}>
            <strong>{avance.total.nombre}</strong>
            <span style={{ color: "var(--text-secondary)" }}><strong style={{ color: "var(--green)" }}>{pct(avance.total.aprobados, avance.total.requeridos)} aprobado</strong> · {avance.total.aprobados + avance.total.enCurso} de {avance.total.requeridos} créditos cursados o en curso</span>
          </div>
          <Barra segmentos={segmentosAvance(avance.total)} total={avance.total.requeridos} alto={16} />
          <div style={{ fontSize: "11px", color: "var(--text-tertiary)", marginTop: "3px" }}>
            Aprobado {pct(avance.total.aprobados, avance.total.requeridos)} · En curso {pct(avance.total.enCurso, avance.total.requeridos)} · En el plan {pct(avance.total.enPlan, avance.total.requeridos)} · Sin cubrir {pct(avance.total.falta, avance.total.requeridos)}
          </div>
          <Leyenda items={LEYENDA_AVANCE} />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px 18px", marginTop: "14px" }}>
            {avance.filas.map(f => (
              <div key={f.nombre}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", fontSize: "12px", marginBottom: "3px" }}>
                  <strong>{f.nombre} · {pct(f.aprobados, f.requeridos)}</strong>
                  <span style={{ color: f.falta ? "var(--text-secondary)" : "var(--green)" }}>{f.falta ? `Sin cubrir ${f.falta}` : "Cubierto"} de {f.requeridos}</span>
                </div>
                <Barra segmentos={segmentosAvance(f)} total={f.requeridos} />
                <div style={{ fontSize: "10px", color: "var(--text-tertiary)", marginTop: "3px" }}>
                  Aprobados {f.aprobados} ({pct(f.aprobados, f.requeridos)}) · En curso {f.enCurso} ({pct(f.enCurso, f.requeridos)}) · En el plan {f.enPlan} ({pct(f.enPlan, f.requeridos)})
                </div>
              </div>
            ))}
          </div>
          <p style={{ margin: "10px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
            Lo que exceda el énfasis cuenta como electiva. Las electivas incluyen la práctica profesional de {malla.practica.creditos} créditos.
            Las complementarias son {malla.componentes.complementarias} créditos en una misma línea fuera del pensum.
          </p>
        </div>

        {plan.enfasis.necesarias > 0 && (
          <div style={caja}>
            <h3 style={titulo}>Materias de énfasis</h3>
            <p style={{ margin: "0 0 8px", fontSize: "12px", lineHeight: 1.6, color: "var(--text-secondary)" }}>
              Faltan {plan.enfasis.necesarias} materias de {plan.enfasis.creditos} créditos. Elija las que prefiera; el resto queda como bloque de énfasis sin materia concreta.
              Elegidas por usted: {Math.min(enfasisPropias.length, plan.enfasis.necesarias)} de {plan.enfasis.necesarias}.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "6px" }}>
              {plan.enfasis.disponibles.map(e => {
                const propia = enfasisPropias.includes(e.codigo);
                const lleno = enfasisPropias.length >= plan.enfasis.necesarias && !propia;
                return (
                  <label key={e.codigo} style={{ display: "flex", gap: "8px", alignItems: "flex-start", padding: "7px 9px", borderRadius: "8px", cursor: lleno ? "default" : "pointer", opacity: lleno ? 0.5 : 1,
                    border: `1px solid ${propia ? "var(--purple)" : "var(--border-default)"}`, background: propia ? "var(--purple-bg)" : "var(--bg-inset)", fontSize: "12px" }}>
                    <input type="checkbox" checked={propia} disabled={lleno} onChange={() => alternarEnfasis(e.codigo)} style={{ marginTop: "2px" }} />
                    <span>
                      <span style={{ fontWeight: propia ? 700 : 500 }}>{e.nombre}</span>
                      <span style={{ display: "block", fontSize: "10px", color: "var(--text-tertiary)" }}>
                        {e.creditos} créditos · {propia ? "Elegida" : "Disponible"}{e.cumple ? "" : " · Aún no cumple requisitos"}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <div style={caja}>
          <h3 style={titulo}>Promedio y prueba académica</h3>
          <p style={{ margin: "0 0 8px", fontSize: "12px", lineHeight: 1.6, color: "var(--text-secondary)" }}>
            Hay prueba académica con promedio ponderado de {n2(malla.academico?.pruebaPromedio ?? 3.25)} o menos, o con promedio del periodo de {n2(malla.academico?.pruebaPeriodo ?? 2.5)} o menos,
            a dos decimales. {malla.academico?.periodosExclusion ?? 3} periodos seguidos implican exclusión.
            Se proyecta con un promedio esperado de {n2(plan.academico.promedioEsperado)} en cada periodo.
            Todos los intentos cuentan en el promedio, también los reprobados, y una repetición suma encima del intento anterior.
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
          {plan.repeticiones.length > 0 && (
            <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-secondary)" }}>
              Intentos reprobados que cuentan en el promedio: {plan.repeticiones.map(r => `${r.nombre} (${r.notas.map(n2).join(", ")}${r.estado === "aprobada" ? ", ya aprobada" : r.estado === "en curso" ? ", repitiendo" : ", pendiente"})`).join("; ")}.
            </p>
          )}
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
                      <td style={td}>{m.nombre}{notasDe(m.codigo) && <> <Insignia nivel="aviso">Repetición, nota previa {notasDe(m.codigo).map(n2).join(", ")}</Insignia></>}</td>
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
          {enCursoItems.length > 0 && (
            <p style={{ margin: "8px 0 0", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
              En curso, que se asumen aprobadas al terminar el periodo: {enCursoItems.map(m => m.nombre).join(", ")}.
            </p>
          )}
        </div>

        <div style={caja}>
          <h3 style={titulo}>Pensum en bloques</h3>
          <PensumBoard malla={mallaPlan} plan={plan} reglas={reglas} tablero={tableroProg} sustituciones={sustProg} bloques={bloquesProp} ocultas={ocultasProg} onOcultas={l => porPrograma("ocultas", () => l)}
            onFijar={fijarItem} onTablero={moverCursada} onBloques={l => porPrograma("bloques", () => l)} onSustituir={sustituir} onRestablecer={() => porPrograma("tablero", () => ({}))} onArmar={setArmar} />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ ...titulo, margin: "0 0 4px" }}>Plan por semestres</h3>
          {cambiosManuales > 0 && (
            <button type="button" style={botonMini} onClick={() => cambiar({ fijadas: {} })}>📌 Quitar {cambiosManuales} {cambiosManuales === 1 ? "cambio manual" : "cambios manuales"}</button>
          )}
        </div>
        <p style={{ margin: "0 0 2px", fontSize: "11px", color: "var(--text-tertiary)" }}>Use ⇄ en una materia para moverla a otro semestre. El plan acomoda el resto y avisa si algo deja de cumplirse.</p>
        <Leyenda items={ORDEN_CAT.filter(c => lineasVisibles.has(c)).map(c => [CATEGORIAS[c].borde, CATEGORIAS[c].nombre])} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: "10px", margin: "8px 0 12px" }}>
          {enCursoItems.length > 0 && (
            <div style={{ ...caja, marginBottom: 0, borderStyle: "dashed" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", marginBottom: "6px" }}>
                <strong style={{ fontSize: "13px" }}>En curso · Semestre {plan.resumen.cursados}</strong>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{cargaActual} de {topeActual} cr · {pct(cargaActual, topeActual)}</span>
              </div>
              <Barra alto={9} total={topeActual} marca={malla.topes.normal} segmentos={segmentos(delSemestre)} />
              <div style={{ marginTop: "6px" }}>
                {delSemestre.map((i, k) => {
                  if (!i.porInscribir) return (
                  <div key={i.codigo || k} style={{ display: "flex", justifyContent: "space-between", gap: "8px", fontSize: "12px", padding: "3px 0 3px 8px", marginTop: "2px", borderLeft: borde(i) }}>
                    <span>{i.nombre}{i.tipo === "enfasis" && <span style={{ color: "var(--text-tertiary)" }}> · énfasis</span>}</span>
                    <span style={{ color: "var(--text-tertiary)", whiteSpace: "nowrap" }}>{i.creditos ? `${i.creditos} cr` : "sin créditos"}</span>
                  </div>
                  );
                  const clave = "actual" + (i.codigo || k);
                  return (
                  <div key={clave} style={{ fontSize: "12px", padding: "3px 0 3px 8px", marginTop: "3px", borderLeft: borde(i) }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", alignItems: "center" }}>
                      <span>{i.nombre} <span style={{ color: "var(--text-tertiary)" }}>· por inscribir</span></span>
                      <span style={{ display: "inline-flex", gap: "6px", alignItems: "center", whiteSpace: "nowrap", color: "var(--text-tertiary)" }}>
                        <span role="img" aria-label="Fijada a mano">📌</span>{i.creditos} cr
                        {(i.codigo || i.tipo === "prepractica") && !i.propio && <button type="button" style={botonMini} title="Mover a otro semestre" aria-label={`Mover ${i.nombre} a otro semestre`} onClick={() => setMoviendo(moviendo === clave ? null : clave)}>⇄</button>}
                      </span>
                    </div>
                    {moviendo === clave && (
                      <select autoFocus aria-label={`Semestre de ${i.nombre}`} value={String(plan.actual.numero)} onChange={e => fijarItem(i, e.target.value)} style={{ ...campo, width: "100%", marginTop: "4px", fontSize: "11px" }}>
                        <option value="">Automático</option>
                        {opcionesSemestre.map(n => <option key={n} value={n}>Semestre {n}</option>)}
                      </select>
                    )}
                  </div>
                  );
                })}
              </div>
              <div style={{ marginTop: "4px" }}>{selectorTope(plan.resumen.cursados)}</div>
              {minimoDe(0, true) && <Minimo p={minimoDe(0, true)} />}
              {plan.actual && botonArmar(plan.resumen.cursados)}
            </div>
          )}
          {plan.semestres.map(s => (
            <div key={s.numero} style={{ ...caja, marginBottom: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", alignItems: "baseline" }}>
                <strong style={{ fontSize: "13px" }}>Semestre {s.numero}</strong>
                <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{s.carga} de {s.tope} cr · {pct(s.carga, s.tope)}</span>
              </div>
              <div style={{ margin: "2px 0 4px" }}>{selectorTope(s.numero)}</div>
              {s.periodo && <div style={{ fontSize: "10px", color: "var(--text-tertiary)", marginBottom: "5px" }}>{s.periodo} (estimado)</div>}
              <Barra alto={9} total={s.tope} marca={malla.topes.normal}
                segmentos={segmentos(s.items)} />
              {(s.recargo || s.requierePromedio) && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", margin: "6px 0 0" }}>
                  {s.recargo && <Insignia nivel="aviso">Con recargo por más de {malla.topes.normal} créditos</Insignia>}
                  {s.requierePromedio && <Insignia nivel="aviso">Exige promedio de {String(malla.topes.promedioParaExceder).replace(".", ",")} o más</Insignia>}
                </div>
              )}
              <div style={{ marginTop: "6px" }}>
                {porLinea(s.items).map((i, k) => {
                  const clave = i.codigo || i.tipo + k;
                  const movible = i.tipo === "practica" || i.tipo === "prepractica" || ((i.tipo === "nucleo" || i.tipo === "enfasis") && i.codigo);
                  return (
                  <div key={clave} style={{ fontSize: "12px", padding: "3px 0 3px 8px", marginTop: "2px", borderLeft: borde(i) }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                      <span>
                        {i.tipo === "complementarias" ? "Complementarias (una misma línea fuera del pensum)"
                          : i.tipo === "enfasis" && !i.codigo ? "Énfasis por definir"
                          : i.nombre || NOMBRE_TIPO[i.tipo]}
                        {i.tipo === "enfasis" && i.codigo && <span style={{ color: "var(--text-tertiary)" }}> · énfasis</span>}
                        {i.repeticion && <> <Insignia nivel="aviso">Repetición</Insignia></>}
                      </span>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-tertiary)", whiteSpace: "nowrap" }}>
                        {i.fijada && <span title="Fijada a mano" role="img" aria-label="Fijada a mano">📌</span>}
                        {i.creditos ? `${i.creditos} cr` : "sin créditos"}
                        {movible && <button type="button" style={botonMini} title="Mover a otro semestre" aria-label={`Mover ${i.nombre} a otro semestre`}
                          onClick={() => setMoviendo(moviendo === clave ? null : clave)}>⇄</button>}
                      </span>
                    </div>
                    {moviendo === clave && (
                      <select autoFocus aria-label={`Semestre de ${i.nombre}`} value={i.fijada ? String(s.numero) : ""} onChange={e => fijarItem(i, e.target.value)}
                        style={{ ...campo, width: "100%", marginTop: "4px", fontSize: "11px" }}>
                        <option value="">Automático</option>
                        {opcionesSemestre.map(n => <option key={n} value={n}>Semestre {n}</option>)}
                      </select>
                    )}
                  </div>
                  );
                })}
              </div>
              {minimoDe(s.numero, false) && <Minimo p={minimoDe(s.numero, false)} />}
              {s.items.length > 0 && botonArmar(s.numero)}
            </div>
          ))}
        </div>

        {plan.sinPlan.length > 0 && (
          <div style={caja}>
            <h3 style={{ ...titulo, color: "var(--red)" }}>No se pudieron ubicar</h3>
            {plan.sinPlan.map((m, i) => <p key={i} style={{ margin: "0 0 4px", fontSize: "12px" }}>{m.nombre} ({m.creditos} cr): {m.motivo}</p>)}
          </div>
        )}

        <EscenariosPlan escenarios={escenarios} comparacion={comparacion} nombre={nombreEscenario} onNombre={setNombreEscenario}
          onGuardar={guardarEscenario} onCargar={cargarEscenario} onBorrar={borrarEscenario} />
      </>)}

      {semestreArmar && (
        <ArmarSemestre key={armar} semestre={semestreArmar} subs={subs} skipClosed={skipClosed} enlaces={pref.enlaces?.[pref.programa] || {}}
          onEnlace={(codigo, nombre) => porPrograma("enlaces", e => ({ ...e, [codigo]: nombre }))}
          onBloque={b => {
            porPrograma("bloques", l => [...(l || []), { ...b, id: Date.now().toString(36), semestre: armar }]);
            porPrograma("enlaces", e => ({ ...e, [b.codigo]: b.nombre }));
          }}
          onArmar={datos => { setArmar(null); onArmar(datos); }} onClose={() => setArmar(null)} />
      )}

      {keyPrompt && <KeyModal error={keyPrompt.error} busy={keyPrompt.busy} onSubmit={keyPrompt.retry} onClose={() => setKeyPrompt(null)} />}
    </div>
  );
}
