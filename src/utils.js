// ─────────────────────────────────────────────────────────────────────────────
// Constantes
// ─────────────────────────────────────────────────────────────────────────────
import { descifrar } from "./cifrado.js";
import { analizarInforme } from "./informe.js";
import html2canvas from "html2canvas";

export const DAYS = ["L","M","X","J","V","S"];
export const DS   = { L:"Lun", M:"Mar", X:"Mié", J:"Jue", V:"Vie", S:"Sáb" };
// 16 tonos en vez de 8, ordenados para que dos colores consecutivos en el
// ciclo (p.ej. la 1ª y 2ª materia agregada) queden lo más separados posible
// en el círculo cromático. Antes el ámbar (índice 0) y el naranja (índice 5)
// eran vecinos y se confundían con apenas 6 materias — ahora colores de la
// misma familia de tono (p.ej. ámbar/naranja) quedan a 9 posiciones de
// distancia, así que hacen falta 10+ materias para que se repita la familia.
export const PAL  = [
  "#f59e0b", // ámbar
  "#3b82f6", // azul
  "#ec4899", // rosa
  "#22c55e", // verde
  "#a78bfa", // violeta
  "#06b6d4", // cian
  "#f43f5e", // rojo rosado
  "#84cc16", // lima
  "#8b5cf6", // morado
  "#fb923c", // naranja
  "#14b8a6", // verde azulado
  "#e879f9", // fucsia
  "#facc15", // amarillo
  "#60a5fa", // azul cielo
  "#fb7185", // coral
  "#4ade80", // menta
];
// Versión legible del color de una materia para usarlo como texto.
// Las variables --ink-* se definen por tema en ArmaHorario.jsx; un color
// ajeno a PAL (proyectos importados) se devuelve sin cambios.
export const ink = c => PAL.includes(c) ? `var(--ink-${c.slice(1)}, ${c})` : c;
export const H0 = 6, H1 = 22, PH = 60;
// Color de la paleta menos usado por las materias actuales (el primero si hay empate).
// Con materias sin borrar da lo mismo que PAL[n % PAL.length]; tras borrar una del medio evita repetir un color en uso.
export const siguienteColor = subs => {
  const uso = PAL.map(c => subs.filter(s => s.color === c).length);
  return PAL[uso.indexOf(Math.min(...uso))];
};
export const EMPTY_SF = { classNbr:"", professor:"", classroom:"", slots:[{day:"L",start:"07:00",end:"09:00"}], status:"" };

// ─────────────────────────────────────────────────────────────────────────────
// Tiempo
// ─────────────────────────────────────────────────────────────────────────────
const _toMinCache = Object.create(null);
export const toMin = t => {
  if (t in _toMinCache) return _toMinCache[t];
  const [h,m] = t.split(":").map(Number);
  return (_toMinCache[t] = h*60+m);
};

// ─────────────────────────────────────────────────────────────────────────────
// Identificadores
// ─────────────────────────────────────────────────────────────────────────────
// crypto.randomUUID() (UUID v4 nativo) es la opción ideal, pero solo está
// disponible en "contexto seguro" (HTTPS, localhost o file://) — si este HTML
// se aloja en un sitio sin HTTPS, el método ni siquiera existe ahí (queda
// undefined, no tira error). Para ese caso usamos crypto.getRandomValues(),
// que SÍ funciona sin contexto seguro y tiene soporte desde 2011 (incluso
// IE11) — con eso armamos un UUID v4 a mano, igual de robusto contra
// colisiones que randomUUID(). Math.random() queda solo como último recurso
// para un entorno sin Web Crypto API en absoluto (no debería pasar hoy).
export const uid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40; // versión 4
    b[8] = (b[8] & 0x3f) | 0x80; // variante RFC 4122
    const h = [...b].map(x => x.toString(16).padStart(2,"0"));
    return `${h.slice(0,4).join("")}-${h.slice(4,6).join("")}-${h.slice(6,8).join("")}-${h.slice(8,10).join("")}-${h.slice(10,16).join("")}`;
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// Persistencia local (localStorage)
// ─────────────────────────────────────────────────────────────────────────────
// Defensivo a propósito: si este HTML se previsualiza dentro de un iframe con
// sandbox (p.ej. la vista de artifacts de Claude.ai) leer/escribir localStorage
// puede lanzar una excepción. Por eso todo acceso va envuelto en try/catch —
// si falla, la app sigue funcionando normal, simplemente sin persistencia.
// Abierto como archivo local o alojado en un sitio normal, funciona sin problema.
export const LS_KEYS = {
  subs:       "armahorario-subs",
  prefs:      "armahorario-prefs",
  skipClosed: "armahorario-skip-closed",
  locked:     "armahorario-locked",
  excluded:   "armahorario-excluded",
  favorites:  "armahorario-favorites",
  manual:     "armahorario-manual",
  theme:      "armahorario-theme",
  disabled:   "armahorario-disabled-subs",
  helpSeen:   "armahorario-help-seen",
  dataKey:    "armahorario-data-key",
  planificador: "armahorario-planificador",
  origen:     "armahorario-origen-plan",
  informe:    "armahorario-informe-avance",
  vista:      "armahorario-vista",
  // Claves anteriores de la vista: solo se leen una vez para migrar y luego se borran
  tab:        "armahorario-tab",
  vistaPensum: "armahorario-vista-pensum",
};

export function downloadTextFile(filename, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function loadLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch { return fallback; }
}

export const EVENTO_LS_LLENO = "armahorario-ls-lleno";
export function saveLS(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (e) {
    // Cuota llena: se avisa a la interfaz (un bloqueo de sandbox se sigue ignorando en silencio)
    if (e && (e.name === "QuotaExceededError" || e.code === 22 || e.code === 1014)) {
      try { window.dispatchEvent(new Event(EVENTO_LS_LLENO)); } catch { /* ignorar */ }
    }
  }
}

export function removeLS(key) {
  try { localStorage.removeItem(key); } catch { /* ignorar */ }
}

// ── Validación de datos que no son de confianza (archivos, JSON pegado, localStorage) ──
export const MAX_ARCHIVO = 2 * 1024 * 1024; // 2 MB: sobra para cualquier horario o respaldo

export const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const _HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const _COLOR = /^#[0-9a-fA-F]{6}$/;
const _txt = (v, max = 200) => typeof v === "string" ? v.slice(0, max) : typeof v === "number" ? String(v) : "";
const _num = (v, max = 99) => Math.min(max, Math.max(0, Math.trunc(Number(v)) || 0));

// Franjas {day,start,end} válidas: día conocido, horas HH:MM y fin posterior al inicio.
export function sanitizarSlots(slots) {
  if (!Array.isArray(slots)) return [];
  return slots.slice(0, 100)
    .filter(s => s && DAYS.includes(s.day) && _HORA.test(s.start) && _HORA.test(s.end) && toMin(s.end) > toMin(s.start))
    .map(s => ({ day: s.day, start: s.start, end: s.end }));
}

const _LISTA_MAX = 20000;
const _lista = (v, max = _LISTA_MAX) => Array.isArray(v) ? v.filter(x => typeof x === "string").slice(0, max).map(x => x.slice(0, 64)) : [];
const _PELIGRO = new Set(["__proto__", "constructor", "prototype"]);
const _mapa = (v, f) => {
  const o = {};
  if (v && typeof v === "object" && !Array.isArray(v))
    for (const [k, x] of Object.entries(v).slice(0, 2000)) {
      if (_PELIGRO.has(k)) continue;
      const y = f(x); if (y != null) o[k.slice(0, 64)] = y;
    }
  return o;
};
const _id = x => typeof x === "string" && x ? x.slice(0, 64) : null;

// Mapas {materia: clave} y {materia: [claves]} de anclajes, exclusiones y selección manual
export const sanitizarMapaClave = v => _mapa(v, _id);
export const sanitizarMapaLista = v => _mapa(v, x => Array.isArray(x) ? _lista(x, 500) : null);
export const sanitizarLista = v => _lista(v);

// Preferencias: solo valores con forma válida; el resto toma el valor por defecto de `base`
export function sanitizarPrefs(p, base) {
  const o = { ...base };
  if (!p || typeof p !== "object" || Array.isArray(p)) return o;
  for (const k of ["minStart", "maxEnd", "lunchFrom", "lunchTo"]) if (typeof p[k] === "string" && _HORA.test(p[k])) o[k] = p[k];
  if (typeof p.lunchEnabled === "boolean") o.lunchEnabled = p.lunchEnabled;
  if (typeof p.sort === "string" && (p.sort === "custom" || SORT_KEYS[p.sort])) o.sort = p.sort;
  if (Array.isArray(p.customSortKeys)) {
    const ks = p.customSortKeys.filter(c => c && CRITERIA_OPTIONS.some(x => x.key === c.key))
      .slice(0, 3).map(c => ({ key: c.key, dir: c.dir === "desc" ? "desc" : "asc" }));
    if (ks.length) o.customSortKeys = ks;
  }
  return o;
}

// Origen del plan (aviso en Horarios): objeto con la forma que lee OrigenPlan, o null
export function sanitizarOrigen(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  return {
    numero: _num(o.numero, 99), periodo: _txt(o.periodo, 20), carga: _num(o.carga, 99), tope: _num(o.tope, 99),
    avisos: _lista(o.avisos, 50),
    pendientes: (Array.isArray(o.pendientes) ? o.pendientes : []).slice(0, 200)
      .filter(p => p && typeof p === "object").map(p => ({ nombre: _txt(p.nombre), creditos: _num(p.creditos, 99) })),
    pausadas: _lista(o.pausadas, 500),
  };
}

// Respaldo completo: devuelve siempre un objeto con todos los campos y los tipos correctos,
// de modo que restaurarlo nunca falle a medias.
export function sanitizarProyecto(d, prefsBase) {
  const subs = sanitizarSubs(d?.subs);
  return {
    subs,
    prefs: sanitizarPrefs(d?.prefs, prefsBase),
    skipClosed: typeof d?.skipClosed === "boolean" ? d.skipClosed : true,
    lockedSecs: sanitizarMapaClave(d?.lockedSecs),
    excludedSecs: sanitizarMapaLista(d?.excludedSecs),
    favorites: sanitizarLista(d?.favorites),
    manualSel: sanitizarMapaClave(d?.manualSel),
    disabledSubs: sanitizarLista(d?.disabledSubs),
    origenPlan: sanitizarOrigen(d?.origenPlan),
  };
}

// Devuelve materias con la forma que espera la interfaz; descarta lo que no tiene arreglo.
// Conserva los campos extra de cada materia y sección (compatibilidad hacia adelante).
export function sanitizarSubs(raw) {
  if (!Array.isArray(raw)) return [];
  const ids = new Set();
  return raw.slice(0, 500).filter(s => s && typeof s === "object" && !Array.isArray(s)).map(s => {
    let id = _txt(s.id, 64); if (!id || ids.has(id)) id = uid(); ids.add(id);
    const secIds = new Set();
    const sections = (Array.isArray(s.sections) ? s.sections : []).slice(0, 500)
      .filter(x => x && typeof x === "object" && !Array.isArray(x)).map(x => {
        let sid = _txt(x.id, 64); if (!sid || secIds.has(sid)) sid = uid(); secIds.add(sid);
        return { ...x, id: sid, classNbr: _txt(x.classNbr, 20), professor: _txt(x.professor), classroom: _txt(x.classroom),
          status: _txt(x.status, 30), slots: sanitizarSlots(x.slots) };
      });
    return { ...s, id, name: _txt(s.name) || "Sin nombre", codigo: _txt(s.codigo, 12), color: _COLOR.test(s.color) ? s.color : PAL[0],
      credits: _num(s.credits), role: s.role === "elective" ? "elective" : "core", sections };
  });
}

// Preferencias de vista en una sola clave: { tab, pensum: { modoFlechas, sinCeros, sinAprobadas } }
export function leerVista() {
  const v = loadLS(LS_KEYS.vista, null);
  if (v && typeof v === "object") return v;
  return { tab: loadLS(LS_KEYS.tab, undefined), pensum: loadLS(LS_KEYS.vistaPensum, undefined) };
}
export function guardarVista(parche) {
  saveLS(LS_KEYS.vista, { ...leerVista(), ...parche });
  removeLS(LS_KEYS.tab); removeLS(LS_KEYS.vistaPensum);
}

// ─────────────────────────────────────────────────────────────────────────────
// Choque de horarios
// ─────────────────────────────────────────────────────────────────────────────
export function clashesWithCombo(section, combo) {
  for (const ex of combo)
    for (const slA of section.slots)
      for (const slB of ex.slots)
        if (slA.day===slB.day && toMin(slA.start)<toMin(slB.end) && toMin(slB.start)<toMin(slA.end))
          return true;
  return false;
}

// ─────────────────────────────────────────────────────────────────────────────
// Representación binaria del horario semanal (weekMask)
// ─────────────────────────────────────────────────────────────────────────────
// Resolución de 5 min por bloque. 1 bit = 1 bloque ocupado. Permite detectar
// choques con (maskA & maskB) !== 0n en tiempo O(1) en vez de comparar franja
// por franja (O(slotsA × slotsB)).
const BLOCK_MIN  = 5;
const DAY_BLOCKS = ((H1 - H0) * 60) / BLOCK_MIN;
const DAY_IDX    = { L:0, M:1, X:2, J:3, V:4, S:5 };

export function computeWeekMask(slots) {
  let mask = 0n;
  for (const sl of slots) {
    const dayIdx = DAY_IDX[sl.day];
    if (dayIdx === undefined) continue;
    const startMin = Math.max(0, toMin(sl.start) - H0*60);
    const endMin   = Math.min(DAY_BLOCKS*BLOCK_MIN, toMin(sl.end) - H0*60);
    if (endMin <= startMin) continue;
    const startBlock = Math.floor(startMin / BLOCK_MIN);
    const endBlock   = Math.ceil(endMin / BLOCK_MIN);
    const width = BigInt(endBlock - startBlock);
    mask |= ((1n << width) - 1n) << BigInt(dayIdx*DAY_BLOCKS + startBlock);
  }
  return mask;
}

// ─────────────────────────────────────────────────────────────────────────────
// Generador de combinaciones por backtracking con poda
// ─────────────────────────────────────────────────────────────────────────────
// Reemplaza el viejo cartProd(...).filter(hasClash). En vez de construir TODAS
// las combinaciones y descartar las inválidas después, descarta una sección en
// cuanto choca con lo ya elegido, sin seguir explorando ese camino. Cada
// sección en `pools` debe traer `weekMask` precalculado (ver computeWeekMask).
//
// maxResults es un límite de seguridad: incluso con poda perfecta, si el
// número de combinaciones VÁLIDAS es enorme (pocas materias con muy poco
// choque entre ellas), seguir generando y luego ordenar/guardar/renderizar
// todo puede congelar el navegador. Al llegar al límite se corta la búsqueda
// y se marca `truncated:true` para que la interfaz pueda avisar.
export const DEFAULT_MAX_COMBOS = 25000;
// Tope de nodos visitados (determinista). El de resultados no basta: sin horarios posibles
// la búsqueda puede recorrer millones de ramas sin producir ninguna y congelar la página.
// Si se agota, `agotado:true` avisa de que el resultado puede estar incompleto.
export const DEFAULT_MAX_NODOS = 1000000;

export function backtrackCombos(pools, maxResults = DEFAULT_MAX_COMBOS, maxNodos = DEFAULT_MAX_NODOS) {
  const n = pools.length;
  if (n === 0) return { combos:[], truncated:false, agotado:false };
  for (let i=0; i<n; i++) if (pools[i].length === 0) return { combos:[], truncated:false, agotado:false };
  const results = [];
  const combo = new Array(n);
  let truncated = false, agotado = false, nodos = 0;

  function go(i, usedMask) {
    const pool = pools[i];
    const isLast = i === n-1;
    for (let k=0; k<pool.length; k++) {
      const sec = pool[k];
      if ((sec.weekMask & usedMask) !== 0n) continue; // poda: ni se construye el resto
      if (++nodos > maxNodos) { agotado = true; return; }
      combo[i] = sec;
      if (isLast) {
        results.push(combo.slice());
        if (results.length >= maxResults) { truncated = true; return; }
      } else {
        go(i+1, usedMask | sec.weekMask);
        if (truncated || agotado) return;
      }
    }
  }
  go(0, 0n);
  return { combos:results, truncated, agotado };
}

// ─────────────────────────────────────────────────────────────────────────────
// Clave estable de sección (classNbr > id)
// ─────────────────────────────────────────────────────────────────────────────
// El id interno de una sección cambia al re-importar (sobre todo en modo
// "Reemplazar todo"), pero classNbr (Nro de Clase de PeopleSoft) no — viene del
// sistema y se mantiene igual entre re-importaciones. Por eso, todo lo que
// necesite "recordar" una sección específica entre sesiones o re-imports
// (favoritos, anclajes, selección manual) debe guardar esta clave en vez del
// id crudo. Si una sección no tiene classNbr (creada/editada a mano), cae a
// su id, igual que antes.
export const secKey = sec => sec.classNbr || sec.id;

// Fusiona secciones importadas con las existentes sin duplicar.
// Con classNbr: actualiza la existente conservando su id; un campo vacío no borra el anterior.
// Sin classNbr: solo se omite si es idéntica a otra que tampoco lo tenga.
export function mergeSections(existing, incoming) {
  const sections = [...existing];
  const firma = s => JSON.stringify([s.professor || "", s.classroom || "", (s.slots || []).map(f => [f.day, f.start, f.end])]);
  let added = 0, updated = 0;
  for (const ns of incoming) {
    const i = sections.findIndex(s => ns.classNbr
      ? s.classNbr === ns.classNbr
      : !s.classNbr && firma(s) === firma(ns));
    if (i < 0) { sections.push({ id: uid(), ...ns }); added++; continue; }
    const cambios = Object.fromEntries(Object.entries(ns).filter(([k, v]) =>
      k !== "id" && (Array.isArray(v) ? v.length > 0 : v !== "" && v != null)));
    const nueva = { ...sections[i], ...cambios };
    if (JSON.stringify(nueva) !== JSON.stringify(sections[i])) { sections[i] = nueva; updated++; }
  }
  return { sections, added, updated };
}

// Importación de varias materias (.txt y biblioteca): empareja por código o nombre.
// Busca la materia por código y, si no, por nombre (sin juntar códigos distintos)
export function buscarMateria(subs, { name, codigo }) {
  const porCodigo = codigo ? subs.findIndex(s => s.codigo === codigo) : -1;
  return porCodigo >= 0 ? porCodigo : subs.findIndex(s => normalizeText(s.name) === normalizeText(name) && (!codigo || !s.codigo || s.codigo === codigo));
}

// Código de materia: hasta 6 dígitos, completado con ceros a la izquierda; "" si no es válido
export const normalizarCodigo = t => (/^\d{1,6}$/.test(t) ? t.padStart(6, "0") : "");

// «Nombre [000123] {3}» -> { name, codigo, credits } (código y créditos son opcionales)
export function separarCodigo(titulo) {
  const m = titulo.match(/^(.*?)\s*(?:\[(\d{6})\])?\s*(?:\{(\d{1,2})\})?\s*$/);
  if (!m || !m[1].trim() || (!m[2] && !m[3])) return { name: titulo.trim() };
  return { name: m[1].trim(), ...(m[2] && { codigo: m[2] }), ...(m[3] && { credits: Number(m[3]) }) };
}

export function mergeImport(subs, items) {
  const next = [...subs];
  let added = 0, updated = 0;
  for (const it of items) {
    let i = buscarMateria(next, it);
    if (i < 0) {
      i = next.push({ id: uid(), name: it.name, color: siguienteColor(next), sections: [], role: "core", credits: it.credits || 0 }) - 1;
    }
    const r = mergeSections(next[i].sections, it.sections);
    next[i] = { ...next[i], sections: r.sections, ...(it.codigo && { codigo: it.codigo }),
      // Los créditos del catálogo solo completan los que faltan; no pisan los que el usuario ya puso
      ...(it.credits && !next[i].credits && { credits: it.credits }) };
    added += r.added; updated += r.updated;
  }
  return { subs: next, added, updated };
}

// Nuevo semestre: se conservan las materias y todas sus secciones salen del archivo
export function reemplazarSecciones(subs, items) {
  const vacias = subs.map(s => ({ ...s, sections: [] }));
  const r = mergeImport(vacias, items.filter(it => buscarMateria(vacias, it) >= 0));
  return { subs: r.subs, added: r.added, sinOferta: r.subs.filter(s => !s.sections.length).map(s => s.name) };
}
export const findByKey = (sections, key) => sections.find(s => secKey(s) === key);

// ─────────────────────────────────────────────────────────────────────────────
// Combinaciones
// ─────────────────────────────────────────────────────────────────────────────
export const comboKey = combo => combo.map(secKey).sort().join("|");

export const dailySpan = slots => {
  const d={};
  for (const s of slots) { if(!d[s.day]) d[s.day]=[]; d[s.day].push(s); }
  return Object.values(d).reduce(
    (sum,v) => sum + Math.max(...v.map(s=>toMin(s.end))) - Math.min(...v.map(s=>toMin(s.start))), 0
  );
};

export const countDays = slots => new Set(slots.map(s=>s.day)).size;

// ─────────────────────────────────────────────────────────────────────────────
// Tiempo libre compartido
// ─────────────────────────────────────────────────────────────────────────────
export function sharedFreeMinutes(friendSlots, mySlots) {
  const W0=H0*60, W1=H1*60;
  let total=0;
  for (const day of DAYS) {
    const busy = [...friendSlots,...mySlots]
      .filter(sl=>sl.day===day)
      .map(sl=>[toMin(sl.start),toMin(sl.end)])
      .sort((a,b)=>a[0]-b[0]);
    const merged=[];
    for (const [s,e] of busy) {
      if (merged.length && s<=merged[merged.length-1][1])
        merged[merged.length-1][1]=Math.max(merged[merged.length-1][1],e);
      else merged.push([s,e]);
    }
    let usedMin=0;
    for (const [s,e] of merged) {
      const cs=Math.max(s,W0), ce=Math.min(e,W1);
      if (ce>cs) usedMin+=ce-cs;
    }
    total+=(W1-W0)-usedMin;
  }
  return total;
}

// ─────────────────────────────────────────────────────────────────────────────
// Motor de puntuación de combinaciones
// ─────────────────────────────────────────────────────────────────────────────
// Antes, cada modo de orden (sortArr en ArmaHorario.jsx) recalculaba flatMap,
// Math.min/max y demás métricas DENTRO del comparador de sort() — eso corre
// O(n log n) veces, una por cada comparación entre dos combinaciones, en vez
// de una vez por combinación. computeComboScore() hace un solo recorrido de
// las franjas de UNA combinación y deja cacheado todo lo que cualquier
// criterio de orden pueda necesitar; sortCombosByScore() la llama una vez por
// combinación (mapeo, O(n)) y luego ordena usando esos valores ya calculados.
// Una sola pasada por las franjas y con arreglos reutilizados: sin flatMap, sin
// propagación (...) y sin objetos temporales por combinación. Mismos valores que la
// versión anterior (comprobado con datos sintéticos).
const _ND = DAYS.length + 1; // el último lugar agrupa días desconocidos (no deberían existir)
const _dMin = new Int32Array(_ND), _dMax = new Int32Array(_ND);
export function computeComboScore(combo, friendSlots, n = combo.length) {
  _dMin.fill(1e9); _dMax.fill(-1);
  let weeklyMinutes = 0, minStartMin = Infinity, maxEndMin = -Infinity, nSlots = 0, noClassroomCount = 0;
  for (let i = 0; i < n; i++) {
    const sec = combo[i];
    if (!sec.classroom || !sec.classroom.trim()) noClassroomCount++;
    for (const sl of sec.slots) {
      const st = toMin(sl.start), en = toMin(sl.end);
      const d = DAY_IDX[sl.day] ?? _ND - 1;
      if (st < _dMin[d]) _dMin[d] = st;
      if (en > _dMax[d]) _dMax[d] = en;
      weeklyMinutes += en - st;
      if (st < minStartMin) minStartMin = st;
      if (en > maxEndMin) maxEndMin = en;
      nSlots++;
    }
  }
  let totalDays = 0, span = 0, sumStarts = 0;
  for (let d = 0; d < _ND; d++) {
    if (_dMax[d] < 0) continue;
    totalDays++; span += _dMax[d] - _dMin[d]; sumStarts += _dMin[d];
  }
  return {
    totalDays, span, weeklyMinutes,
    avgStartMin: totalDays ? sumStarts / totalDays : null,
    minStartMin: nSlots ? minStartMin : null,
    maxEndMin:   nSlots ? maxEndMin   : null,
    freeDays: DAYS.length - totalDays,
    // Secciones sin salón físico asignado (vacío en PeopleSoft = virtual o aún sin definir).
    noClassroomCount,
    sharedFree: friendSlots?.length ? sharedFreeMinutes(friendSlots, combo.slice(0, n).flatMap(s => s.slots)) : 0,
  };
}

export const fmtTime = m =>
  m == null ? null : `${String(Math.floor(m/60)).padStart(2,"0")}:${String(Math.round(m%60)).padStart(2,"0")}`;

// Cada modo de orden es una lista de [campo, dirección] aplicados en cascada:
// si el primer campo empata entre dos combinaciones, decide el segundo, y así
// sucesivamente ("primero menos días, luego más compacto, luego entra más
// temprano"). El desempate final — menos secciones sin salón asignado — aplica
// siempre, para todos los modos, como último criterio.
export const SORT_KEYS = {
  compact:     [["span","asc"],        ["totalDays","asc"], ["avgStartMin","asc"]],
  fewer_days:  [["totalDays","asc"],   ["span","asc"],      ["avgStartMin","asc"]],
  late:        [["minStartMin","desc"],["span","asc"],      ["totalDays","asc"]],
  early_end:   [["maxEndMin","asc"],   ["span","asc"],      ["totalDays","asc"]],
  shared_free: [["sharedFree","desc"], ["span","asc"],      ["totalDays","asc"]],
};

// Catálogo de criterios disponibles para el modo "Personalizado" — el usuario
// elige hasta 3, en el orden que quiera (1º decide, 2º desempata, 3º
// desempata el desempate). Reutiliza exactamente los mismos campos que ya
// calcula computeComboScore(), así que no hay que duplicar lógica de cálculo.
export const CRITERIA_OPTIONS = [
  { key:"span",             label:"Compactación (menos baches en el día)" },
  { key:"totalDays",        label:"Días a la semana" },
  { key:"avgStartMin",      label:"Hora de entrada promedio" },
  { key:"minStartMin",      label:"Hora de inicio" },
  { key:"maxEndMin",        label:"Hora de fin" },
  { key:"freeDays",         label:"Días completamente libres" },
  { key:"noClassroomCount", label:"Secciones sin aula asignada" },
  { key:"weeklyMinutes",    label:"Horas de clase por semana" },
  { key:"sharedFree",       label:"Tiempo libre compartido con amigo" },
];

export function compareScores(a, b, keys) {
  for (const [key, dir] of keys) {
    const av = a[key] ?? 0, bv = b[key] ?? 0;
    if (av !== bv) return dir === "asc" ? av - bv : bv - av;
  }
  return a.noClassroomCount - b.noClassroomCount;
}

// Etapa 1: puntaje y clave de cada combinación. Solo depende de las combinaciones y del
// amigo, no del criterio de orden; el resultado se puede reutilizar al cambiar el orden.
export function puntuarCombos(combos, friendSlots) {
  const scored = combos.map(combo => ({ combo, score: computeComboScore(combo, friendSlots), key: comboKey(combo) }));
  const scoreMap = new Map(scored.map(x => [x.combo, { score: x.score, key: x.key }]));
  return { scored, scoreMap };
}

// Etapa 2: ordena con los puntajes ya calculados. No modifica `scored`.
export function clavesDeOrden(sortMode, customKeys) {
  return sortMode === "custom" && customKeys?.length
    ? customKeys.filter(c => c?.key).map(c => [c.key, c.dir || "asc"])
    : (SORT_KEYS[sortMode] || SORT_KEYS.compact);
}

export function ordenarCombos(scored, sortMode, customKeys) {
  const keys = clavesDeOrden(sortMode, customKeys);
  return scored.slice().sort((a, b) => compareScores(a.score, b.score, keys)).map(x => x.combo);
}

// Paquete A – H2/B1: devuelve {sortedCombos, scoreMap: Map<combo,{score,key}>}.
// ArmaHorario.jsx lee scores en O(1) y filtra favoritos sin llamar comboKey() por render.
export function sortCombosByScore(combos, sortMode, friendSlots, customKeys) {
  const { scored, scoreMap } = puntuarCombos(combos, friendSlots);
  return { sortedCombos: ordenarCombos(scored, sortMode, customKeys), scoreMap };
}

// Búsqueda de las mejores combinaciones cuando hay más de las que caben en el tope.
// El recorrido en profundidad común se queda con las primeras 25.000 que encuentra, que
// favorecen las primeras secciones de la primera materia. Aquí se hace ramificación y poda:
// se conserva un montículo con las `k` mejores según el orden elegido y se descarta una rama
// cuando su criterio principal ya es peor que el de la k-ésima. La poda solo se aplica si ese
// criterio no puede mejorar al añadir secciones (días, horas de fin, aula, minutos semanales,
// días libres, tiempo compartido, hora de inicio tardía); si no, solo se recorre dentro del presupuesto.
// `maxNodos` fija el costo máximo (determinista): si se agota, el resultado es una buena aproximación.
const _CRITERIO_MONOTONO = { span: "asc", totalDays: "asc", maxEndMin: "asc", noClassroomCount: "asc",
  weeklyMinutes: "asc", freeDays: "desc", sharedFree: "desc", minStartMin: "desc" };

export function mejoresCombos(pools, keys, friendSlots, { k = 5000, maxNodos = 100000 } = {}) {
  const n = pools.length;
  if (!n || pools.some(p => !p.length) || !keys.length) return { combos: [], completo: true };
  const [kp, dp] = keys[0];
  const poda = _CRITERIO_MONOTONO[kp] === dp;
  if (kp === "sharedFree") maxNodos = Math.floor(maxNodos / 4); // cada nodo cuesta más al calcular el tiempo compartido
  const orden = pools.map((_, i) => i).sort((a, b) => pools[a].length - pools[b].length); // primero las materias con menos opciones
  const ps = pools.map(p => p
    .map(sec => ({ sec, v: computeComboScore([sec], null)[kp] ?? 0 }))
    .sort((a, b) => dp === "asc" ? a.v - b.v : b.v - a.v)   // primero las secciones más prometedoras
    .map(x => x.sec));
  const peor = (a, b) => { const c = compareScores(a.score, b.score, keys); return c > 0 || (c === 0 && a.seq > b.seq); };
  const heap = []; let seq = 0;
  const subir = i => { while (i > 0) { const p = (i - 1) >> 1; if (!peor(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const bajar = i => { for (;;) { let m = i; const l = 2 * i + 1, r = l + 1;
    if (l < heap.length && peor(heap[l], heap[m])) m = l;
    if (r < heap.length && peor(heap[r], heap[m])) m = r;
    if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } };
  const combo = new Array(n), prefijo = [];
  let nodos = 0, agotado = false, usado = 0n;
  const descartable = () => {
    if (!poda || heap.length < k) return false;
    const b = computeComboScore(prefijo, kp === "sharedFree" ? friendSlots : null)[kp];
    if (b == null) return false;
    const w = heap[0].score[kp];
    return dp === "asc" ? b > w : b < w; // estricto: los empates se siguen explorando
  };
  function ir(d) {
    const i = orden[d];
    for (const sec of ps[i]) {
      if ((sec.weekMask & usado) !== 0n) continue;
      if (++nodos > maxNodos) { agotado = true; return; }
      combo[i] = sec; prefijo.push(sec);
      if (d === n - 1) {
        const it = { combo: combo.slice(), score: computeComboScore(combo, friendSlots), seq: seq++ };
        if (heap.length < k) { heap.push(it); subir(heap.length - 1); }
        else if (peor(heap[0], it)) { heap[0] = it; bajar(0); }
      } else if (!descartable()) { const antes = usado; usado |= sec.weekMask; ir(d + 1); usado = antes; }
      prefijo.pop();
      if (agotado) return;
    }
  }
  ir(0);
  heap.sort((a, b) => peor(a, b) ? 1 : -1);
  return { combos: heap.map(x => x.combo), completo: !agotado };
}

// Une listas de combinaciones sin repetir (por clave de secciones); la primera lista va primero.
export function fusionarCombos(...listas) {
  const vistas = new Set(), out = [];
  for (const lista of listas) for (const c of lista) { const k = comboKey(c); if (!vistas.has(k)) { vistas.add(k); out.push(c); } }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Parser PeopleSoft
// ─────────────────────────────────────────────────────────────────────────────
function normDay(token) {
  const tl=token.trim().toLowerCase(); if(!tl) return null;
  if(tl==="l"||tl.startsWith("lu")) return "L";
  if(tl==="m"||tl.startsWith("ma")) return "M";
  if(tl==="x"||tl.startsWith("mi")) return "X";
  if(tl==="j"||tl.startsWith("ju")) return "J";
  if(tl==="v"||tl.startsWith("vi")) return "V";
  if(tl==="s"||tl.startsWith("sa")||tl.startsWith("sá")) return "S";
  return null;
}

function convertTime(raw) {
  const m=raw.replace(/\s/g,"").match(/^(\d+):(\d+)(AM|PM)$/i); if(!m) return null;
  let h=parseInt(m[1]); const mm=m[2],ap=m[3].toUpperCase();
  if(ap==="PM"&&h!==12) h+=12; if(ap==="AM"&&h===12) h=0;
  return `${String(h).padStart(2,"0")}:${mm}`;
}

export function parseDaytime(dt) {
  if(!dt) return [];
  const slots=[];
  for (const line of dt.split(/[\n\r]+/).map(l=>l.trim()).filter(Boolean)) {
    const re=/(\d+:\d+\s*[AP]M)\s*-\s*(\d+:\d+\s*[AP]M)/gi;
    let m,last=0;
    while((m=re.exec(line))!==null) {
      const start=convertTime(m[1]),end=convertTime(m[2]);
      if(!start||!end) { last=re.lastIndex; continue; }
      const prefix=line.substring(last,m.index).trim();
      prefix.split(/\s+/).map(normDay).filter(Boolean).forEach(day=>slots.push({day,start,end}));
      last=re.lastIndex;
    }
  }
  return slots;
}

export const dedup = (raw="") =>
  [...new Set(raw.split(/[\n\r]+/).map(s=>s.trim()).filter(Boolean))].join(" / ");

function mkSec(classNbr,dtText,roomText,instrText,statusText) {
  return { classNbr, professor:dedup(instrText), classroom:dedup(roomText), slots:parseDaytime(dtText), status:statusText };
}

function parseFromText(text) {
  const classNbr =(text.match(/Clase:\s*(\d+)/i)||[])[1]||"";
  const dtRaw    =(text.match(/D[ií]as y Horas:\s*(.+?)(?:\s+Aula:|$)/i)||[])[1]?.trim()||"";
  const classroom=dedup((text.match(/Aula:\s*([^\n]+)/i)||[])[1]||"");
  const professor=(text.match(/Instructor:\s*(.+?)(?:\s+Estado:|$)/i)||[])[1]?.trim()||"";
  return { classNbr, professor, classroom, slots:parseDaytime(dtRaw), status:"" };
}

// El HTML importado no es de confianza: DOMParser lo analiza en un documento
// aparte que no ejecuta scripts ni manejadores como onerror. No usar innerHTML.
const parseInerte = html => new DOMParser().parseFromString(html, "text/html");

export function parseFromHTML(html) {
  const div=parseInerte(html);
  const sp=div.querySelector("[id*=\"MTG_CLASS_NBR$span\"]");
  if(!sp) return { classNbr:"",professor:"",classroom:"",slots:[],status:"" };
  const n=(sp.id.match(/\$span\$(\d+)/)||[])[1]||"";
  const img=div.querySelector("[id^=\"win0divDERIVED_CLSRCH_SSR_STATUS_LONG\"]")?.querySelector("img");
  return mkSec(sp.textContent?.trim()||"",
    div.querySelector(`[id="MTG_DAYTIME$${n}"]`)?.textContent||"",
    div.querySelector(`[id="MTG_ROOM$${n}"]`)?.textContent||"",
    div.querySelector(`[id="MTG_INSTR$${n}"]`)?.textContent||"",
    img?.getAttribute("alt")||"");
}

export function parseBulkHTML(html) {
  const div=parseInerte(html);
  // Un solo recorrido indexa los ids (el primero gana, igual que querySelector); buscar cada uno con querySelector era cuadrático
  const porId=new Map();
  for(const el of div.querySelectorAll("[id]")) if(!porId.has(el.id)) porId.set(el.id,el);
  return Array.from(div.querySelectorAll("[id*=\"MTG_CLASS_NBR$span\"]")).map(sp=>{
    const n=(sp.id.match(/\$span\$(\d+)/)||[])[1]; if(!n) return null;
    const img=porId.get(`win0divDERIVED_CLSRCH_SSR_STATUS_LONG$${n}`)?.querySelector("img");
    return mkSec(sp.textContent?.trim()||"",
      porId.get(`MTG_DAYTIME$${n}`)?.textContent||"",
      porId.get(`MTG_ROOM$${n}`)?.textContent||"",
      porId.get(`MTG_INSTR$${n}`)?.textContent||"",
      img?.getAttribute("alt")||"");
  }).filter(s=>s&&(s.classNbr||s.slots.length>0));
}

export function parsePeopleSoft(input) {
  const t=input.trim();
  if(t.startsWith("<")||t.includes("MTG_CLASS_NBR")||t.includes("<tr")||t.includes("<td")) {
    const bulk=parseBulkHTML(t);
    if(bulk.length>1) return {multiple:true,sections:bulk};
    return {multiple:false,...parseFromHTML(t)};
  }
  return {multiple:false,...parseFromText(t)};
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers de presentación
// ─────────────────────────────────────────────────────────────────────────────
export const ANON = "A Anunciar";
export const profLabel = p => (!p||p===ANON) ? null : p;

// ─────────────────────────────────────────────────────────────────────────────
// Exportar calendario como imagen (Paquete G)
// ─────────────────────────────────────────────────────────────────────────────
// El nodo recibido es el contenedor que envuelve a <Calendar/>; adentro,
// Calendar.jsx marca su propio div scrolleable con la clase "ah-cal-capture".
// Para capturar el calendario COMPLETO (todas las horas, no solo lo visible
// en los 420px de scroll) quitamos temporalmente el límite de alto y el
// overflow antes de llamar a html2canvas, y los restauramos después aunque
// algo falle. Esto solo aplica al documento HTML final (abierto localmente);
// en el preview de artifacts de Claude.ai las descargas de blob están
// bloqueadas por el sandbox del iframe — eso es esperado, no es un bug.
export async function exportElementAsImage(containerNode, filename = "armahorario.png") {
  if (!containerNode) return false;
  const target = containerNode.querySelector(".ah-cal-capture") || containerNode;
  const prevMaxHeight = target.style.maxHeight;
  const prevOverflowY = target.style.overflowY;
  const prevOverflowX = target.style.overflowX;
  target.style.maxHeight = "none";
  target.style.overflowY = "visible";
  target.style.overflowX = "visible";
  // La imagen siempre sale a tamaño completo, aunque en celular se vea ajustada
  const wasFit = target.classList.contains("ah-cal-fit");
  target.classList.remove("ah-cal-fit");
  // En pantallas angostas el calendario se desplaza de lado: se ensancha el
  // contenedor mientras se captura para que la imagen salga completa.
  const prevWidth = containerNode.style.width;
  const extra = (target.firstElementChild?.offsetWidth || 0) - target.clientWidth;
  if (extra > 0) containerNode.style.width = `${containerNode.offsetWidth + extra}px`;
  try {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg-app").trim() || "#070c14";
    const canvas = await html2canvas(containerNode, { backgroundColor: bg, scale: 2, useCORS: true });
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  } finally {
    containerNode.style.width = prevWidth;
    if (wasFit) target.classList.add("ah-cal-fit");
    target.style.maxHeight = prevMaxHeight;
    target.style.overflowY = prevOverflowY;
    target.style.overflowX = prevOverflowX;
  }
}
// ─────────────────────────────────────────────────────────────────────────────
// Formato: cada materia empieza con una línea "### Nombre de la materia"
// seguida del HTML/texto pegado de PeopleSoft para esa materia (una o más
// secciones, igual que se pegaría al importar una sola). Reutiliza el mismo
// parser que la importación individual, así que el formato del HTML interno
// no cambia — sólo se le agregan los separadores "###" entre materias.
export function parseLibraryFile(text) {
  const lines = text.split(/\r\n|\r|\n/);
  const blocks = [];
  let current = null;
  for (const line of lines) {
    const m = line.match(/^\s*###\s*(.+?)\s*$/);
    if (m) {
      if (current) blocks.push(current);
      current = { name:m[1].trim(), raw:[] };
    } else if (current) {
      current.raw.push(line);
    }
  }
  if (current) blocks.push(current);
  return blocks
    .filter(b => b.name)
    .map(b => {
      const html = b.raw.join("\n").trim();
      const bulk = parseBulkHTML(html);
      const sections = bulk.length > 0 ? bulk
        : (() => { const s = parseFromHTML(html); return (s.classNbr || s.slots.length) ? [s] : []; })();
      return { ...separarCodigo(b.name), sections };
    });
}
// ─────────────────────────────────────────────────────────────────────────────
// Exportar biblioteca como archivo .txt (Paquete D)
// ─────────────────────────────────────────────────────────────────────────────
// Cierra el ciclo round-trip: importar biblioteca → trabajar → exportar.
// El HTML generado sigue exactamente el formato que parseLibraryFile +
// parseBulkHTML esperan, por lo que la re-importación es sin pérdida.
// Se incluyen también las materias sin secciones. Formato del título: «### Nombre [código] {créditos}».
const _DAY_TO_PS = { L:"LU", M:"MA", X:"MI", J:"JU", V:"VI", S:"SA" };

function _toAmPm(t) {
  const [h, m] = t.split(":").map(Number);
  return `${h===0?12:h>12?h-12:h}:${String(m).padStart(2,"0")}${h>=12?"PM":"AM"}`;
}

function _slotsToDatetime(slots) {
  // Agrupa franjas con igual start/end → "LU MI 7:00AM - 9:00AM"
  const byTime = {};
  for (const sl of slots) {
    const k = `${sl.start}|${sl.end}`;
    (byTime[k] || (byTime[k] = [])).push(sl.day);
  }
  return Object.entries(byTime)
    .map(([k, days]) => {
      const [s, e] = k.split("|");
      return `${days.map(d => _DAY_TO_PS[d] || d).join(" ")} ${_toAmPm(s)} - ${_toAmPm(e)}`;
    })
    .join("\n");
}

// Orden alfabético en español: ignora tildes y mayúsculas, y ordena números como números
const _collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });
export const compareByName = (a, b) => _collator.compare(a.name, b.name);

export function exportLibraryTxt(subs) {
  const parts = [];
  for (const sub of [...subs].sort(compareByName)) {
    parts.push(`### ${sub.name}${sub.codigo ? ` [${sub.codigo}]` : ""}${sub.credits > 0 ? ` {${sub.credits}}` : ""}`);
    sub.sections.forEach((sec, i) => {
      parts.push(
        `<span id="MTG_CLASS_NBR$span$${i}">${escapeHtml(sec.classNbr)}</span>`,
        `<div id="MTG_DAYTIME$${i}">${_slotsToDatetime(sec.slots)}</div>`,
        `<div id="MTG_ROOM$${i}">${escapeHtml(sec.classroom)}</div>`,
        `<div id="MTG_INSTR$${i}">${escapeHtml(sec.professor)}</div>`,
        `<div id="win0divDERIVED_CLSRCH_SSR_STATUS_LONG$${i}"><img alt="${/cerr/i.test(sec.status)?"Cerrada":"Abierta"}"/></div>`
      );
    });
    parts.push(""); // línea en blanco entre materias
  }
  return parts.join("\n");
}

// Archivos publicados junto al sitio. Al abrir el HTML como archivo local
// se consulta la copia publicada en GitHub Pages.
// La URL publicada se define una sola vez en build.mjs (__SITIO__)
const SITIO = typeof __SITIO__ !== "undefined" ? __SITIO__ : "https://jes2004.github.io/armahorario/";
const urlPublicada = nombre => (location.protocol.startsWith("http") ? "" : SITIO) + nombre;

async function descargarCifrado(nombre, clave) {
  const res = await fetch(urlPublicada(nombre), { cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return descifrar(await res.text(), clave);
}

// Catálogo común de materias
export const fetchCatalog = clave => descargarCifrado("catalogo.enc", clave);
export const fetchMalla = async (id, clave) => JSON.parse(await descargarCifrado(`malla-${id}.enc`, clave));

// El lector de PDF solo se descarga cuando alguien sube su informe
let lector;
function cargarLectorPdf() {
  return lector ||= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = urlPublicada("lector-pdf.js");
    // Integridad: el navegador rechaza el script si no coincide con el compilado junto a esta versión
    if (typeof __LECTOR_SRI__ !== "undefined" && __LECTOR_SRI__) { s.integrity = __LECTOR_SRI__; s.crossOrigin = "anonymous"; }
    s.onload = () => ok(globalThis.ArmaLectorPdf);
    s.onerror = () => { lector = null; s.remove(); mal(new Error("No se pudo descargar el lector de PDF. Si abriste una copia guardada de ArmaHorario.html, descarga la versión más reciente.")); };
    document.head.appendChild(s);
  });
}

// El PDF se procesa en el navegador; no se envía a ningún servidor
export async function leerInforme(archivo) {
  if (archivo.size > 15 * 1024 * 1024) throw new Error("El PDF supera los 15 MB; no parece un informe de avance.");
  const leer = await cargarLectorPdf();
  return analizarInforme(await leer(new Uint8Array(await archivo.arrayBuffer())));
}

// Para búsquedas: ignora mayúsculas y tildes
export const normalizeText = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
