// Lógica pura del pensum en bloques: clasificación por colores, alternativas institucionales y armado de los nodos.
import { normalizeText } from "./utils.js";
import { GRUPOS_INSTITUCIONALES, CLASIFICACION } from "./programas.js";

// Pasteles con la misma saturación y luminosidad para que combinen entre sí; el texto de los bloques es siempre oscuro.
export const TEXTO_BLOQUE = "#20242c";
export const CATEGORIAS = {
  mat:             { nombre: "Matemáticas",              fondo: "hsl(214 62% 84%)", borde: "hsl(214 42% 52%)" },
  fis:             { nombre: "Físicas",                  fondo: "hsl(178 48% 80%)", borde: "hsl(178 40% 40%)" },
  prog:            { nombre: "Programación",             fondo: "hsl(28 85% 82%)",  borde: "hsl(28 62% 50%)" },
  elec:            { nombre: "Electrónica",              fondo: "hsl(318 62% 81%)", borde: "hsl(318 46% 48%)" },
  prod:            { nombre: "Producto",                 fondo: "hsl(50 92% 78%)",  borde: "hsl(46 70% 44%)" },
  inst:            { nombre: "Institucionales",          fondo: "hsl(212 8% 72%)",  borde: "hsl(212 8% 40%)" },
  electivas:       { nombre: "Electivas",                fondo: "hsl(138 42% 80%)", borde: "hsl(138 32% 42%)" },
  enfasis:         { nombre: "Énfasis",                  fondo: "hsl(266 68% 82%)", borde: "hsl(266 46% 50%)" },
  complementarias: { nombre: "Complementarias",          fondo: "hsl(80 52% 76%)",  borde: "hsl(80 40% 38%)" },
  final:           { nombre: "Grado y proyecto social",  fondo: "hsl(2 74% 83%)",   borde: "hsl(2 52% 52%)" },
  otra:            { nombre: "Sin clasificar",           fondo: "hsl(40 18% 86%)",  borde: "hsl(40 12% 52%)" },
};

const limpio = t => normalizeText(t || "");

// Grupo institucional al que pertenece una materia de la malla (por nombre o por código), o null
export const grupoDe = m => GRUPOS_INSTITUCIONALES.find(g => g.alternativas.some(a => a[0] === m.codigo) || g.patron.test(limpio(m.nombre))) || null;

export function categoriaDe(m) {
  const nombre = limpio(m.nombre);
  if (CLASIFICACION.final.test(nombre)) return "final";
  if (CLASIFICACION.institucional.test(nombre) || grupoDe(m)) return "inst";
  const linea = limpio(m.linea);
  for (const [cat, patron] of CLASIFICACION.lineas) if (patron.test(linea)) return cat;
  return "otra";
}

// Si el informe tiene una alternativa institucional aprobada o en curso en lugar de la materia de la malla,
// se le pone el código de la materia de la malla para que cuente como cursada (queda `alterno` con lo que se vio).
export function aplicarAlternativas(malla, informe) {
  const enMalla = new Set(malla.materias.map(m => m.codigo));
  const cursos = informe.cursos.map(c => ({ ...c }));
  const tomado = new Set(cursos.filter(c => c.estado !== "reprobada").map(c => c.codigo));
  for (const g of GRUPOS_INSTITUCIONALES) {
    const faltan = malla.materias.filter(m => grupoDe(m) === g && !tomado.has(m.codigo));
    const extras = cursos.filter(c => c.estado !== "reprobada" && !enMalla.has(c.codigo) && g.alternativas.some(a => a[0] === c.codigo));
    extras.forEach((c, i) => {
      const m = faltan[i];
      if (m) { c.alterno = { codigo: c.codigo, nombre: c.nombre }; c.codigo = m.codigo; }
    });
  }
  return { ...informe, cursos };
}

// Nodos del tablero: una materia o bloque por nodo, con su semestre, categoría y requisitos.
// movible: "plan" (pendiente, se fija en el planificador), "tablero" (ya cursada, solo reorganiza la vista), "bloque" (propio) o null.
export function construirNodos({ malla, plan, reglas, tablero = {}, sustituciones = {}, bloques = [] }) {
  const nodos = [];
  const cursados = plan.resumen.cursados;
  const nucleo = new Map(malla.materias.map(m => [m.codigo, m]));
  const enfasisMalla = new Map((malla.enfasis || []).map(e => [e.codigo, e]));
  const rp = reglas.practica, prep = rp.prepractica;
  const reqDe = m => [...(m.requisitos || []).map(c => ({ codigo: c, alterno: false })), ...(m.requisitosAlternos || []).map(r => ({ codigo: r.codigo, alterno: true }))];

  // Último intento aprobado o en curso de cada materia
  const tomadas = new Map();
  for (const t of plan.tomadas) if (t.estado !== "reprobada") tomadas.set(t.codigo, t);
  const ubicadas = new Set();
  const itemsPlan = [];
  plan.semestres.forEach(s => s.items.forEach(i => itemsPlan.push({ ...i, numero: s.numero })));
  if (plan.actual) plan.actual.items.forEach(i => itemsPlan.push({ ...i, numero: plan.actual.numero }));
  const enPlan = codigo => itemsPlan.find(i => i.codigo === codigo && !i.propio);

  const agregar = n => nodos.push({ requisitos: [], ...n });
  const estadoDe = t => (t.estado === "aprobada" ? "aprobada" : "curso");

  for (const m of malla.materias) {
    const t = tomadas.get(m.codigo), p = !t && enPlan(m.codigo);
    const sust = sustituciones[m.codigo] && grupoDe(m)?.alternativas.find(a => a[0] === sustituciones[m.codigo]);
    const base = { key: m.codigo, codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, cat: categoriaDe(m), grupo: grupoDe(m)?.id || null,
      requisitos: reqDe(m), creditosMinimos: m.creditosMinimos, linea: m.linea, original: m.codigo };
    if (reglas.despuesDePractica?.includes(m.codigo)) base.requisitos = [...base.requisitos, { codigo: "practica", alterno: false }];
    if (!t && sust && sust[0] !== m.codigo) { base.codigo = sust[0]; base.nombre = sust[1]; base.sustituida = true; }
    if (t) {
      if (t.alterno) { base.codigo = t.alterno.codigo; base.nombre = t.alterno.nombre; base.sustituida = true; }
      const original = t.numero || 1;
      agregar({ ...base, estado: estadoDe(t), numero: tablero[m.codigo] ?? original, numeroOriginal: original, movible: "tablero", nota: t.nota });
    } else if (p) agregar({ ...base, estado: "plan", numero: p.numero, movible: "plan", item: { tipo: "nucleo", codigo: m.codigo }, fijada: p.fijada, repeticion: p.repeticion });
    else {
      const s = plan.sinPlan.find(x => x.codigo === m.codigo);
      agregar({ ...base, estado: "sinubicar", numero: null, motivo: s?.motivo, movible: null });
    }
  }

  // Énfasis: los ya cursados y los elegidos en el plan
  for (const t of tomadas.values()) {
    if (nucleo.has(t.codigo) || !enfasisMalla.has(t.codigo)) continue;
    const e = enfasisMalla.get(t.codigo), original = t.numero || 1;
    agregar({ key: t.codigo, codigo: t.codigo, nombre: e.nombre, creditos: t.creditos, cat: "enfasis", requisitos: reqDe(e), estado: estadoDe(t),
      numero: tablero[t.codigo] ?? original, numeroOriginal: original, movible: "tablero" });
  }
  for (const i of itemsPlan) if (i.tipo === "enfasis" && i.codigo && !i.propio) {
    const e = enfasisMalla.get(i.codigo);
    agregar({ key: i.codigo, codigo: i.codigo, nombre: i.nombre, creditos: i.creditos, cat: "enfasis", requisitos: e ? reqDe(e) : [], estado: "plan",
      numero: i.numero, movible: "plan", item: { tipo: "enfasis", codigo: i.codigo }, fijada: i.fijada });
  }

  // Práctica y prepráctica (ya cursadas o planificadas)
  const esPrep = t => prep.patron.test(t.nombre || ""), esPractica = t => rp.patron.test(t.nombre || "") && !esPrep(t);
  for (const t of tomadas.values()) {
    if (nucleo.has(t.codigo) || enfasisMalla.has(t.codigo)) continue;
    const original = t.numero || 1, k = `${t.codigo}@${t.periodo}`;
    const comun = { key: k, codigo: t.codigo, nombre: t.nombre, creditos: t.creditos, estado: estadoDe(t), numero: tablero[k] ?? original, numeroOriginal: original, movible: "tablero" };
    if (esPractica(t)) agregar({ ...comun, key: "practica", codigo: rp.codigo || t.codigo, cat: "electivas", requisitos: reqDe(malla.practica), numero: tablero.practica ?? original });
    else if (esPrep(t)) agregar({ ...comun, key: "prep", cat: "electivas", numero: tablero.prep ?? original });
    else agregar({ ...comun, cat: t.componente === "complementarias" ? "complementarias" : "electivas" });
  }
  for (const i of itemsPlan) {
    if (i.tipo === "practica" && !nodos.some(n => n.key === "practica"))
      agregar({ key: "practica", codigo: rp.codigo, nombre: i.nombre, creditos: i.creditos, cat: "electivas", requisitos: reqDe(malla.practica), estado: "plan",
        numero: i.numero, movible: "plan", item: { tipo: "practica" }, fijada: i.fijada });
    if (i.tipo === "prepractica" && !nodos.some(n => n.key === "prep"))
      agregar({ key: "prep", codigo: "", nombre: i.nombre, creditos: 0, cat: "electivas", estado: "plan", numero: i.numero, movible: "plan", item: { tipo: "prepractica" }, fijada: i.fijada });
    // Bloques generados por el plan sin materia concreta
    if (!i.codigo && !i.propio && ["electivas", "complementarias", "enfasis"].includes(i.tipo))
      agregar({ key: `g:${i.tipo}:${i.numero}`, codigo: "", nombre: `${CATEGORIAS[i.tipo].nombre} por definir`, creditos: i.creditos, cat: i.tipo, estado: "plan", numero: i.numero, movible: null, generico: true });
  }
  const practicaNodo = nodos.find(n => n.key === "practica"), prepNodo = nodos.find(n => n.key === "prep");
  if (practicaNodo && prepNodo) practicaNodo.requisitos = [...practicaNodo.requisitos, { codigo: "prep", alterno: false }];

  // Bloques propios de electivas y complementarias
  for (const b of bloques)
    agregar({ key: `b:${b.id}`, id: b.id, codigo: b.codigo || "", nombre: b.nombre, creditos: Number(b.creditos), cat: b.tipo, estado: "plan", numero: Number(b.semestre), movible: "bloque", propio: true });

  // Lo pendiente ubicado en el semestre actual aún hay que inscribirlo
  if (plan.actual) for (const n of nodos) if (n.estado === "plan" && n.numero === plan.actual.numero) n.porInscribir = true;

  // Aristas: de cada requisito a la materia que lo necesita
  const porCodigo = new Map();
  for (const n of nodos) { porCodigo.set(n.original || n.codigo, n); if (n.codigo) porCodigo.set(n.codigo, n); }
  porCodigo.set("prep", prepNodo);
  porCodigo.set("practica", practicaNodo);
  const aristas = [];
  for (const n of nodos) for (const r of n.requisitos) {
    const a = porCodigo.get(r.codigo);
    if (a && a !== n) aristas.push({ desde: a.key, hacia: n.key, cat: a.cat, alterno: r.alterno, malo: a.numero !== null && n.numero !== null && a.numero >= n.numero });
  }

  const maximo = Math.max(cursados, plan.resumen.fin?.numero || 0, ...nodos.map(n => n.numero || 0));
  const presentes = [...new Set(nodos.map(n => n.cat))];
  const sinColor = [...new Set(nodos.filter(n => n.cat === "otra" && n.linea).map(n => n.linea))];
  return { nodos, aristas, columnas: maximo + 1, presentes, sinColor, cursados };
}

// Orden dentro de un semestre: líneas agrupadas (matemáticas, físicas...), alfabético por nombre en cada una y las de 0 créditos al final
export const ORDEN_CAT = ["mat", "fis", "prog", "elec", "prod", "inst", "final", "enfasis", "electivas", "complementarias", "otra"];
export const ordenColumna = (x, y) => (x.creditos === 0) - (y.creditos === 0) || ORDEN_CAT.indexOf(x.cat) - ORDEN_CAT.indexOf(y.cat) || (x.nombre || "").localeCompare(y.nombre || "", "es", { sensitivity: "base" });

// Categoría de un ítem del plan (materia del núcleo, énfasis, práctica, bloques...)
export const catDeItem = i => (i.tipo === "nucleo" ? categoriaDe(i) : i.tipo === "enfasis" ? "enfasis" : i.tipo === "complementarias" ? "complementarias" : "electivas");
export const ordenarItems = items => items.map(i => ({ ...i, cat: catDeItem(i) })).sort(ordenColumna);
