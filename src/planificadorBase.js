// Piezas puras del planificador: periodos, topes de créditos, promedio mínimo y prioridad de las materias.
// Las usa planificador.js, que las vuelve a exportar para no cambiar los imports de quien ya las usa.

import { ordenPeriodo } from "./informe.js";

export const r2 = x => Math.round(x * 100) / 100;
export const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
export const codigoDe = r => r?.codigo ?? r;
export const ORDEN_TIPO = { nucleo: 0, prepractica: 1, practica: 2, enfasis: 3, complementarias: 4, electivas: 5 };

// ── Periodos ─────────────────────────────────────────────────────────────────
export const partesPeriodo = p => {
  const m = p?.match(/^([A-Za-z]+?)Pe(\d{4})$/);
  return m ? { prefijo: m[1].slice(0, 3), anio: Number(m[2]) } : null;
};
const NOMBRES = { Pri: "Primer periodo", Seg: "Segundo periodo", Ter: "Tercer periodo" };
export const nombrePeriodo = p => {
  const x = partesPeriodo(p);
  return x ? `${NOMBRES[x.prefijo] || x.prefijo} ${x.anio}` : p || "";
};
export const siguientePeriodo = p => {
  const x = partesPeriodo(p);
  return x.prefijo === "Pri" ? `TerPe${x.anio}` : `PriPe${x.anio + 1}`;
};

// ── Topes de créditos ────────────────────────────────────────────────────────
// 10 (media matrícula), 20 (normal), 21 (recargo) y 22 a 24 (recargo y promedio mínimo)
export function opcionesTope(topes) {
  const o = [topes.mediaMatricula, topes.normal];
  for (let c = topes.conRecargo; c <= topes.maximo; c++) o.push(c);
  return o;
}

export function etiquetaTope(c, topes) {
  if (c === topes.mediaMatricula) return `${c} (media matrícula)`;
  if (c <= topes.normal) return `${c} (normal)`;
  if (c <= topes.conRecargo) return `${c} (con recargo)`;
  return `${c} (recargo y promedio de ${String(topes.promedioParaExceder).replace(".", ",")} o más)`;
}

// Por encima del máximo normal hay recargo; por encima del tope con recargo se exige promedio
export const recargoDe = (creditos, topes) => ({
  recargo: creditos > topes.normal,
  requierePromedio: creditos > topes.conRecargo,
});

export function topeEfectivo(tope, acumulado, topes) {
  const puede = acumulado !== null && acumulado >= topes.promedioParaExceder;
  return tope > topes.conRecargo && !puede ? topes.conRecargo : tope;
}

// ── Prueba académica ─────────────────────────────────────────────────────────
// Promedio mínimo que se necesita en un periodo para no quedar en prueba.
// El acumulado, redondeado a dos decimales, debe superar 3,25 y el del periodo 2,50.
export function promedioMinimo(sumaNotas, creditosPrevios, creditos, cfg = {}) {
  if (!creditos) return { minimo: null, posible: true };
  const { pruebaPromedio: pp = 3.25, pruebaPeriodo: pe = 2.5 } = cfg;
  const x = Math.max(((pp + 0.005) * (creditosPrevios + creditos) - sumaNotas) / creditos, pe + 0.005, 0);
  const minimo = Math.ceil(x * 100 - 1e-9) / 100;
  return { minimo, posible: minimo <= 5 };
}

// ── Orden de las materias ────────────────────────────────────────────────────
export const requisitosDe = m => [...(m.requisitos || []), ...(m.requisitosAlternos || [])].map(codigoDe);

// Largo de la cadena de materias que dependen de cada una: las más largas se programan primero
export function prioridades(pendientes) {
  const porCodigo = new Map(pendientes.map(m => [m.codigo, m]));
  const hijos = new Map(pendientes.map(m => [m.codigo, []]));
  for (const m of pendientes) for (const r of requisitosDe(m)) if (porCodigo.has(r)) hijos.get(r).push(m.codigo);
  const memo = new Map(), visitando = new Set();
  const largo = c => {
    if (memo.has(c)) return memo.get(c);
    if (visitando.has(c)) return 0; // ciclo en la malla: se corta
    visitando.add(c);
    const v = 1 + Math.max(0, ...hijos.get(c).map(largo));
    visitando.delete(c);
    memo.set(c, v);
    return v;
  };
  pendientes.forEach(m => largo(m.codigo));
  return memo;
}

// ── Planificador ─────────────────────────────────────────────────────────────
// opciones: {
//   tope (créditos por semestre, 20 por defecto), promedioEsperado, maxSemestres,
//   practica: { incluir (true por defecto), semestre (número real del semestre, o vacío para automático) },
//   enfasis: códigos de las materias de énfasis que el estudiante quiere cursar
// }
