// Cruce entre las materias del plan (código de 6 dígitos) y las del catálogo (identificadas por nombre). Funciones puras.
import { normalizeText, mergeSections } from "./utils.js";
import { grupoDe } from "./pensum.js";

const ID = /(?<!\d)\d{6}(?!\d)/g;
export const esId = c => /^\d{6}$/.test(c || "");
export const codigoEnNombre = n => n.match(ID)?.[0] || null;
const claveNombre = n => normalizeText(n).replace(ID, " ").replace(/[^a-z0-9]+/g, " ").trim();
const mismoNombre = (a, b) => a.toLowerCase() === b.toLowerCase();

// Separa los ítems de un semestre en los que se pueden buscar (con código) y los pendientes de definir
export function separarItems(items, { reglas, malla, sustituciones }) {
  const conId = [], pendientes = [];
  for (const i of items) {
    let codigo = i.tipo === "practica" ? reglas.practica.codigo : i.codigo, nombre = i.nombre;
    const m = i.tipo === "nucleo" && malla.materias.find(x => x.codigo === codigo);
    const alt = m && sustituciones[codigo] && grupoDe(m)?.alternativas.find(a => a[0] === sustituciones[codigo]);
    if (alt) [codigo, nombre] = alt;
    const fila = { tipo: i.tipo, nombre, creditos: i.creditos };
    if (esId(codigo) && i.tipo !== "prepractica") conId.push({ ...fila, codigo });
    else pendientes.push(fila);
  }
  return { conId, pendientes };
}

// Agrega secciones nuevas sin pisar las ya cargadas (conserva estados cambiados a mano y anclas)
export const agregarSecciones = (actuales, nuevas) =>
  mergeSections(actuales, nuevas.filter(n => !n.classNbr || !actuales.some(s => s.classNbr === n.classNbr))).sections;

// Une las materias ya cargadas con las del catálogo
export function juntarMaterias(subs, catalogo) {
  const pool = subs.map(s => ({ nombre: s.name, codigo: s.codigo || codigoEnNombre(s.name), sections: s.sections, subId: s.id }));
  for (const b of catalogo || []) {
    const codigo = b.codigo || codigoEnNombre(b.name);
    const e = (codigo && pool.find(p => p.codigo === codigo)) || pool.find(p => mismoNombre(p.nombre, b.name));
    if (e) { e.sections = agregarSecciones(e.sections, b.sections); e.codigo ||= codigo; }
    else pool.push({ nombre: b.name, codigo, sections: b.sections });
  }
  return pool;
}

// Orden de búsqueda: enlace guardado, código y nombre idéntico (sin tildes). Nunca coincidencias aproximadas.
export function cubrir(items, pool, enlaces, omitirCerradas) {
  return items.map(it => {
    let via = "enlace", e = enlaces[it.codigo] && pool.find(p => mismoNombre(p.nombre, enlaces[it.codigo]));
    if (!e) { via = "código"; e = pool.find(p => p.codigo === it.codigo); }
    if (!e) { via = "nombre"; e = pool.find(p => (!p.codigo || p.codigo === it.codigo) && claveNombre(p.nombre) === claveNombre(it.nombre)); }
    if (!e) return { ...it, estado: "noEncontrada" };
    const abiertas = e.sections.filter(s => !omitirCerradas || !/cerr/i.test(s.status)).length;
    return { ...it, entrada: e, via, abiertas, estado: abiertas ? "ofrecida" : "sinOferta" };
  });
}

// Materias del catálogo ordenadas por palabras en común con el nombre buscado
export function sugerencias(pool, nombre) {
  const palabras = new Set(claveNombre(nombre || "").split(" ").filter(p => p.length > 3));
  const puntos = p => claveNombre(p.nombre).split(" ").filter(x => palabras.has(x)).length;
  return [...pool].sort((a, b) => puntos(b) - puntos(a) || a.nombre.localeCompare(b.nombre, "es"));
}
