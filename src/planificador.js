// Planificador de semestres. Funciones puras: sirven igual en el navegador y en Node.
// Recibe la malla, el resultado de estadoDeMalla() y el informe; no guarda nada.
//
// Supuestos:
//  - Las materias en curso se aprueban al terminar el periodo, así que sus requisitos cuentan desde el semestre 1 del plan.
//  - Dentro de un mismo semestre una materia no sirve de requisito de otra.
//  - Los créditos de énfasis, electivas y complementarias se reparten en bloques; no se eligen materias concretas.

const r2 = x => Math.round(x * 100) / 100;
const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
const codigoDe = r => r?.codigo ?? r;
const BLOQUE = { enfasis: 3, complementarias: 3, electivas: 2 };
const ORDEN_TIPO = { nucleo: 0, practica: 1, enfasis: 2, complementarias: 3, electivas: 4 };
const esPractica = c => /pr[aá]ctica profesional/i.test(c.nombre || "");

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
const requisitosDe = m => [...(m.requisitos || []), ...(m.requisitosAlternos || [])].map(codigoDe);

// Largo de la cadena de materias que dependen de cada una: las más largas se programan primero
function prioridades(pendientes) {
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
// opciones: { tope (créditos por semestre, 20 por defecto), promedioEsperado, maxSemestres }
export function planificar(malla, estado, informe, opciones = {}) {
  const topes = malla.topes;
  const tope = opciones.tope ?? topes.normal;
  const maxSem = opciones.maxSemestres ?? 12;
  const cfg = malla.academico || {};
  const cursos = estado.cursos;
  const avisos = [];

  const calificados = cursos.filter(c => c.nota !== null && c.creditos > 0);
  const S = suma(calificados, c => c.nota * c.creditos), W = suma(calificados, c => c.creditos);
  const esperado = opciones.promedioEsperado ?? informe.promedio ?? 3.5;

  const encurso = cursos.filter(c => c.estado === "en curso");
  const credEnCurso = suma(encurso, c => c.creditos);
  const base = new Set([...cursos.filter(c => c.estado === "aprobada"), ...encurso].map(c => c.codigo));
  const credBase = suma(cursos.filter(c => c.estado === "aprobada"), c => c.creditos) + credEnCurso;

  // Un requisito que no está en la malla ni en el informe no se puede cumplir nunca: se ignora y se avisa
  const conocidos = new Set([...malla.materias.map(m => m.codigo), ...(malla.enfasis || []).map(m => m.codigo), ...cursos.map(c => c.codigo)]);
  const desconocidos = new Set();
  const cumple = (r, hechas) => {
    const c = codigoDe(r);
    if (!conocidos.has(c)) { desconocidos.add(c); return true; }
    return hechas.has(c);
  };
  const requisitosOk = (m, hechas, creditos) =>
    (m.requisitos || []).every(r => cumple(r, hechas))
    // En los alternos (OR) un código desconocido nunca cuenta como cumplido
    && (!m.requisitosAlternos?.length || m.requisitosAlternos.some(r => hechas.has(codigoDe(r))))
    && (!m.creditosMinimos || creditos >= m.creditosMinimos);

  // Acumulado esperado al comenzar cada semestre, con el promedio esperado en lo que falta por calificar
  const acumulado = previos => {
    const w = W + credEnCurso + previos;
    return w ? r2((S + esperado * (credEnCurso + previos)) / w) : null;
  };

  const sems = [];
  const nuevoSemestre = () => {
    const prev = sems[sems.length - 1];
    const previos = suma(sems, s => s.carga);
    const s = {
      items: [], carga: 0,
      hechas: new Set(prev ? [...prev.hechas, ...prev.items.filter(i => i.codigo).map(i => i.codigo)] : base),
      creditosInicio: prev ? prev.creditosInicio + prev.carga : credBase,
    };
    s.cap = topeEfectivo(tope, acumulado(previos), topes);
    sems.push(s);
    return s;
  };

  // 1) Núcleo: cada semestre, primero las materias con la cadena de dependientes más larga
  let pendientes = [...estado.faltantes];
  const prio = prioridades(pendientes);
  while (pendientes.length && sems.length < maxSem) {
    const s = nuevoSemestre();
    const disponibles = pendientes
      .filter(m => requisitosOk(m, s.hechas, s.creditosInicio))
      .sort((a, b) => prio.get(b.codigo) - prio.get(a.codigo) || a.semestre - b.semestre || a.codigo.localeCompare(b.codigo));
    for (const m of disponibles) {
      if (s.carga + m.creditos > s.cap) continue;
      s.items.push({ tipo: "nucleo", codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, linea: m.linea });
      s.carga += m.creditos;
    }
    if (!s.items.length) { sems.pop(); break; }
    const puestas = new Set(s.items.map(i => i.codigo));
    pendientes = pendientes.filter(m => !puestas.has(m.codigo));
  }
  const ultimo = sems[sems.length - 1];
  const sinPlan = pendientes.map(m => {
    const hechas = ultimo ? new Set([...ultimo.hechas, ...ultimo.items.map(i => i.codigo)]) : base;
    const faltan = requisitosDe(m).filter(r => conocidos.has(r) && !hechas.has(r));
    const llevados = ultimo ? ultimo.creditosInicio + ultimo.carga : credBase;
    const motivo = m.creditosMinimos && llevados < m.creditosMinimos
      ? `Requiere ${m.creditosMinimos} créditos aprobados (con el plan llegaría a ${llevados})`
      : faltan.length ? `Requisitos sin cumplir: ${faltan.join(", ")}` : `Sus ${m.creditos} créditos superan el tope de ${tope}`;
    return { codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, motivo };
  });

  // 2) Práctica profesional (cuenta como electiva) y bloques de componentes flexibles
  const faltan = nombre => estado.componentes.find(c => c.nombre === nombre)?.faltan ?? 0;
  const bloques = [];
  let electivas = faltan("electivas");
  if (!cursos.some(c => esPractica(c) && c.estado !== "reprobada")) {
    const p = malla.practica;
    bloques.push({ tipo: "practica", nombre: p.nombre, creditos: p.creditos, requisitos: p.requisitos || [] });
    if (electivas < p.creditos) avisos.push({ nivel: "aviso", texto: `La ${p.nombre} (${p.creditos} créditos) supera en ${p.creditos - electivas} los créditos de electivas que faltaban.` });
    electivas = Math.max(0, electivas - p.creditos);
  }
  for (const [tipo, pendiente] of [["enfasis", faltan("enfasis")], ["complementarias", faltan("complementarias")], ["electivas", electivas]]) {
    for (let n = pendiente; n > 0; n -= BLOQUE[tipo]) bloques.push({ tipo, creditos: Math.min(BLOQUE[tipo], n) });
  }

  for (const b of bloques) {
    // Semestre con menos carga donde quepa y cuyos requisitos ya estén cumplidos
    const sirve = s => s.carga + b.creditos <= s.cap && (b.requisitos || []).every(r => cumple(r, s.hechas));
    let mejor = null;
    for (const s of sems) if (sirve(s) && (!mejor || (b.tipo === "practica" ? s.carga <= mejor.carga : s.carga < mejor.carga))) mejor = s;
    while (!mejor && sems.length < maxSem) { const s = nuevoSemestre(); if (sirve(s)) mejor = s; }
    if (!mejor) { sinPlan.push({ nombre: b.nombre || b.tipo, creditos: b.creditos, motivo: "No cabe en los semestres planificados" }); continue; }
    mejor.items.push({ tipo: b.tipo, nombre: b.nombre, creditos: b.creditos });
    mejor.carga += b.creditos;
  }

  // 3) Une los bloques del mismo tipo en un semestre y agrega las opciones de énfasis disponibles
  const tomadas = new Set(cursos.filter(c => c.estado !== "reprobada").map(c => c.codigo));
  const semestres = sems.map((s, i) => {
    const items = [];
    for (const it of s.items) {
      const previo = it.tipo !== "nucleo" && it.tipo !== "practica" && items.find(x => x.tipo === it.tipo);
      if (previo) previo.creditos += it.creditos; else items.push({ ...it });
    }
    for (const it of items) if (it.tipo === "enfasis")
      it.opciones = (malla.enfasis || []).filter(e => !tomadas.has(e.codigo) && requisitosOk(e, s.hechas, s.creditosInicio)).map(e => e.nombre);
    items.sort((a, b) => ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo]);
    return {
      n: i + 1, items, carga: s.carga, tope: s.cap,
      ...recargoDe(s.carga, topes),
      limitadoPorPromedio: tope > topes.conRecargo && s.cap === topes.conRecargo,
    };
  });

  // 4) Prueba académica: promedio mínimo por periodo y proyección con el promedio esperado
  const periodos = [];
  if (credEnCurso) periodos.push({ etiqueta: "En curso", creditos: credEnCurso });
  semestres.forEach(s => periodos.push({ etiqueta: `Semestre ${s.n}`, creditos: s.carga, semestre: s.n }));
  let Sa = S, Wa = W, seguidos = estado.academico.seguidos;
  const periodoMax = cfg.periodosExclusion ?? 3;
  const proyeccion = periodos.map(p => {
    const { minimo, posible } = promedioMinimo(Sa, Wa, p.creditos, cfg);
    Sa += esperado * p.creditos; Wa += p.creditos;
    const acum = Wa ? r2(Sa / Wa) : null;
    const enPrueba = acum !== null && (acum <= (cfg.pruebaPromedio ?? 3.25) || r2(esperado) <= (cfg.pruebaPeriodo ?? 2.5));
    seguidos = enPrueba ? seguidos + 1 : 0;
    return { ...p, minimo, posible, acumuladoEsperado: acum, enPrueba, seguidos, excluido: seguidos >= periodoMax };
  });

  const a = estado.academico;
  if (a.excluido) avisos.unshift({ nivel: "error", texto: `El informe muestra ${a.seguidos} periodos seguidos en prueba académica: corresponde la exclusión del programa.` });
  else if (a.enPrueba) avisos.unshift({ nivel: "error", texto: `Está en prueba académica (${a.seguidos} de ${periodoMax} periodos seguidos).${a.seguidos === periodoMax - 1 ? " Un periodo más en prueba implica la exclusión." : ""}` });
  const imposible = proyeccion.find(p => p.minimo !== null && !p.posible);
  if (imposible) avisos.push({ nivel: "error", texto: `En «${imposible.etiqueta}» ni con 5,0 se evita la prueba académica con ${imposible.creditos} créditos.` });
  const futuro = proyeccion.find(p => p.excluido && !a.excluido);
  if (futuro) avisos.push({ nivel: "error", texto: `Con el promedio esperado (${esperado.toFixed(2).replace(".", ",")}) se llegaría a la exclusión en «${futuro.etiqueta}».` });
  if (semestres.some(s => s.limitadoPorPromedio)) avisos.push({ nivel: "aviso", texto: `Con el promedio esperado no se permiten más de ${topes.conRecargo} créditos; el plan se limitó a ese tope donde hacía falta.` });
  if (desconocidos.size) avisos.push({ nivel: "aviso", texto: `Se ignoraron requisitos que no están en la malla: ${[...desconocidos].join(", ")}.` });
  if (sinPlan.length) avisos.push({ nivel: "error", texto: "Hay materias que no se pudieron ubicar; revise la lista." });

  return {
    semestres, sinPlan, avisos,
    academico: { actual: a, proyeccion, promedioEsperado: esperado },
    resumen: { semestres: semestres.length, creditosPlan: suma(semestres, s => s.carga), promedio: informe.promedio, tope },
  };
}
