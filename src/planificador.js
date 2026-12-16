// Planificador de semestres. Funciones puras: sirven igual en el navegador y en Node.
// Recibe la malla, el resultado de estadoDeMalla() y el informe; no guarda nada.
// Las reglas propias de cada programa están en programas.js.
//
// Supuestos:
//  - Las materias en curso se aprueban al terminar el periodo, así que sus requisitos cuentan desde el primer semestre del plan.
//  - Dentro de un mismo semestre una materia no sirve de requisito de otra.
//  - Los semestres se numeran contando los periodos del informe (los de `periodosSemestre`).
//  - Todos los intentos cuentan en el promedio: los reprobados siguen en él y la repetición suma encima.

import { ordenPeriodo } from "./informe.js";
import { reglasDe } from "./programas.js";

const r2 = x => Math.round(x * 100) / 100;
const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
const codigoDe = r => r?.codigo ?? r;
const ORDEN_TIPO = { nucleo: 0, prepractica: 1, practica: 2, enfasis: 3, complementarias: 4, electivas: 5 };

// ── Periodos ─────────────────────────────────────────────────────────────────
const partesPeriodo = p => {
  const m = p?.match(/^([A-Za-z]+?)Pe(\d{4})$/);
  return m ? { prefijo: m[1].slice(0, 3), anio: Number(m[2]) } : null;
};
const NOMBRES = { Pri: "Primer periodo", Seg: "Segundo periodo", Ter: "Tercer periodo" };
export const nombrePeriodo = p => {
  const x = partesPeriodo(p);
  return x ? `${NOMBRES[x.prefijo] || x.prefijo} ${x.anio}` : p || "";
};
const siguientePeriodo = p => {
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
// opciones: {
//   tope (créditos por semestre, 20 por defecto), promedioEsperado, maxSemestres,
//   practica: { incluir (true por defecto), semestre (número real del semestre, o vacío para automático) },
//   enfasis: códigos de las materias de énfasis que el estudiante quiere cursar
// }
export function planificar(malla, estado, informe, opciones = {}) {
  const reglas = reglasDe(malla.id);
  const { practica: rp } = reglas, prep = rp.prepractica;
  const topes = malla.topes;
  const tope = opciones.tope ?? topes.normal;
  const maxSem = opciones.maxSemestres ?? 12;
  const cfg = malla.academico || {};
  const cursos = estado.cursos;
  const avisos = [];

  // Numeración real: cada periodo del informe es un semestre cursado o en curso
  const prefijos = new Set(reglas.periodosSemestre);
  const periodos = [...new Set(cursos.map(c => c.periodo))]
    .filter(p => prefijos.has(partesPeriodo(p)?.prefijo))
    .sort((a, b) => ordenPeriodo(a) - ordenPeriodo(b));
  const contados = periodos.length;
  // El estudiante puede corregir el número si hubo periodos de pausa; el desfase se aplica a los periodos ya cursados
  const cursados = opciones.semestresCursados > 0 ? Math.floor(opciones.semestresCursados) : contados;
  const desfase = cursados - contados;
  const numeroDe = p => periodos.filter(q => ordenPeriodo(q) <= ordenPeriodo(p)).length + desfase;
  // Periodos entre el primero y el último del informe en los que no hubo materias (posibles pausas)
  const posicion = p => { const x = partesPeriodo(p); return x.anio * 2 + (x.prefijo === "Ter" ? 1 : 0); };
  const periodosSinMaterias = contados ? posicion(periodos[contados - 1]) - posicion(periodos[0]) + 1 - contados : 0;
  const periodoDe = j => {
    let p = periodos[periodos.length - 1];
    if (!p) return "";
    for (let i = 0; i < j; i++) p = siguientePeriodo(p);
    return nombrePeriodo(p);
  };

  // Promedio: se usan todos los intentos con nota, también los reprobados
  const calificados = cursos.filter(c => c.nota !== null && c.creditos > 0);
  const S = suma(calificados, c => c.nota * c.creditos), W = suma(calificados, c => c.creditos);
  const esperado = opciones.promedioEsperado ?? informe.promedio ?? 3.5;

  const intentosFallidos = new Map();
  for (const c of cursos) if (c.estado === "reprobada") {
    if (!intentosFallidos.has(c.codigo)) intentosFallidos.set(c.codigo, []);
    intentosFallidos.get(c.codigo).push(c.nota);
  }

  const encurso = cursos.filter(c => c.estado === "en curso");
  let credEnCurso = suma(encurso, c => c.creditos);
  const hechasBase = new Set([...cursos.filter(c => c.estado === "aprobada"), ...encurso].map(c => c.codigo));
  let credBase = suma(cursos.filter(c => c.estado === "aprobada"), c => c.creditos) + credEnCurso;

  const repeticiones = [...intentosFallidos].map(([codigo, notas]) => {
    const c = cursos.find(x => x.codigo === codigo);
    return { codigo, nombre: c.nombre, creditos: c.creditos, notas, estado: cursos.some(x => x.codigo === codigo && x.estado === "aprobada") ? "aprobada" : encurso.some(x => x.codigo === codigo) ? "en curso" : "pendiente" };
  });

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

  // Práctica profesional y prepráctica
  const esPrep = c => prep.patron.test(c.nombre || "");
  const esPractica = c => rp.patron.test(c.nombre || "") && !esPrep(c);
  const prepCurso = cursos.find(c => esPrep(c) && (c.estado === "aprobada" || c.estado === "en curso"));
  const planPractica = (opciones.practica?.incluir ?? true) && !cursos.some(c => esPractica(c) && c.estado !== "reprobada");
  // La prepráctica vence: solo sirve si quedó a `anticipacion` periodos o menos de la práctica
  const prepNumero = prepCurso ? numeroDe(prepCurso.periodo) : null;
  const prepVigente = i => !!prepCurso && cursados + i - prepNumero <= prep.anticipacion;
  const minIndice = prepVigente(1) ? 1 : 2; // sin prepráctica vigente, la práctica va al menos un semestre después
  let indiceElegido = planPractica && opciones.practica?.semestre ? opciones.practica.semestre - cursados : null;
  if (indiceElegido !== null && (indiceElegido < minIndice || indiceElegido > maxSem)) {
    avisos.push({ nivel: "aviso", texto: indiceElegido < 1
      ? `El semestre ${opciones.practica.semestre} ya pasó; la práctica se ubicó automáticamente.`
      : `No se puede hacer la práctica en el semestre ${opciones.practica.semestre}: antes necesita ver la prepráctica. Se ubicó automáticamente.` });
    indiceElegido = null;
  }

  // Materias que el estudiante fijó a mano en un semestre: { codigo: número real del semestre }
  // Lo pendiente también puede ir en el semestre actual (materias que se verán este periodo pero aún no están inscritas)
  const propios = (opciones.bloquesPropios || []).filter(b => b && (b.tipo === "electivas" || b.tipo === "complementarias") && Number(b.creditos) > 0 && b.nombre);
  const hayActual = credEnCurso > 0, credEnCursoReal = credEnCurso;
  const actual = { items: [], extra: 0 };
  const actualCodigos = new Set();
  const aActual = item => { actual.items.push(item); actual.extra += item.creditos; if (item.codigo) actualCodigos.add(item.codigo); };
  const fijas = {};
  for (const [codigo, numero] of Object.entries(opciones.fijadas || {})) {
    const i = Number(numero) - cursados;
    if (i === 0 && hayActual) {
      const m = estado.faltantes.find(x => x.codigo === codigo);
      const e = !m && (malla.enfasis || []).find(x => x.codigo === codigo && !cursos.some(c => c.codigo === x.codigo && c.estado !== "reprobada"));
      if (m) aActual({ tipo: "nucleo", codigo, nombre: m.nombre, creditos: m.creditos, linea: m.linea, fijada: true });
      else if (e) aActual({ tipo: "enfasis", codigo, nombre: e.nombre, creditos: e.creditos ?? reglas.creditosEnfasis, fijada: true });
      else avisos.push({ nivel: "aviso", texto: `Se ignoró el cambio manual de la materia ${codigo}: no está pendiente.` });
    }
    else if (i >= 1 && i <= maxSem) fijas[codigo] = i;
    else avisos.push({ nivel: "aviso", texto: `Se ignoró el cambio manual de la materia ${codigo}: el semestre ${numero} no es válido.` });
  }

  for (const b of propios) if (hayActual && Number(b.semestre) === cursados)
    aActual({ tipo: b.tipo, codigo: b.codigo || undefined, nombre: b.nombre, creditos: Number(b.creditos), fijada: true, propio: b.id });
  // Lo del semestre actual cuenta como cursado para los semestres siguientes
  credEnCurso += actual.extra; credBase += actual.extra;
  actualCodigos.forEach(c => hechasBase.add(c));

  const sems = [];
  const nuevoSemestre = () => {
    const prev = sems[sems.length - 1];
    const previos = suma(sems, s => s.carga);
    const s = {
      items: [], carga: 0,
      hechas: new Set(prev ? [...prev.hechas, ...prev.items.filter(i => i.codigo).map(i => i.codigo)] : hechasBase),
      creditosInicio: prev ? prev.creditosInicio + prev.carga : credBase,
    };
    s.cap = topeEfectivo(tope, acumulado(previos), topes);
    sems.push(s);
    return s;
  };

  // 1) Núcleo: cada semestre, primero las materias con la cadena de dependientes más larga.
  //    Si se eligió el semestre de la práctica, se le deja espacio.
  // Con práctica en el plan, las materias que la exigen se ubican después de ella (paso 2)
  const despues = new Set(planPractica ? reglas.despuesDePractica || [] : []);
  const diferidas = estado.faltantes.filter(m => despues.has(m.codigo));
  let pendientes = estado.faltantes.filter(m => !despues.has(m.codigo) && !actualCodigos.has(m.codigo));
  const prio = prioridades(pendientes);
  const itemNucleo = (m, fijada) => ({ tipo: "nucleo", codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, linea: m.linea, fijada,
    repeticion: intentosFallidos.has(m.codigo), notasPrevias: intentosFallidos.get(m.codigo) || [] });
  while (pendientes.length && sems.length < maxSem) {
    const s = nuevoSemestre();
    const j = sems.length;
    const cap = s.cap - (indiceElegido === j ? malla.practica.creditos : 0);
    // Primero las que el estudiante fijó en este semestre; se respetan aunque no cumplan requisitos (se avisa al final)
    for (const m of pendientes.filter(m => fijas[m.codigo] === j)) { s.items.push(itemNucleo(m, true)); s.carga += m.creditos; }
    const disponibles = pendientes
      .filter(m => !fijas[m.codigo] && requisitosOk(m, s.hechas, s.creditosInicio))
      .sort((a, b) => prio.get(b.codigo) - prio.get(a.codigo) || a.semestre - b.semestre || a.codigo.localeCompare(b.codigo));
    for (const m of disponibles) {
      if (s.carga + m.creditos > cap) continue;
      s.items.push(itemNucleo(m, false));
      s.carga += m.creditos;
    }
    const puestas = new Set(s.items.map(i => i.codigo));
    pendientes = pendientes.filter(m => !puestas.has(m.codigo));
    // Un semestre vacío corta el plan, salvo que aún haya materias fijadas en semestres posteriores
    if (!s.items.length && !pendientes.some(m => fijas[m.codigo] > j)) { sems.pop(); break; }
  }
  const ultimo = sems[sems.length - 1];
  const sinPlan = pendientes.map(m => {
    const hechas = ultimo ? new Set([...ultimo.hechas, ...ultimo.items.map(i => i.codigo)]) : hechasBase;
    const faltan = requisitosDe(m).filter(r => conocidos.has(r) && !hechas.has(r));
    const llevados = ultimo ? ultimo.creditosInicio + ultimo.carga : credBase;
    const motivo = m.creditosMinimos && llevados < m.creditosMinimos
      ? `Requiere ${m.creditosMinimos} créditos aprobados (con el plan llegaría a ${llevados})`
      : faltan.length ? `Requisitos sin cumplir: ${faltan.join(", ")}` : `Sus ${m.creditos} créditos superan el tope de ${tope}`;
    return { codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, motivo };
  });

  // 2) Componentes flexibles: práctica, énfasis concretos y bloques de créditos
  const faltan = nombre => estado.componentes.find(c => c.nombre === nombre)?.faltan ?? 0;
  const bloques = [];
  // Bloques de electivas y complementarias que el estudiante definió (con id, nombre y créditos): reducen lo que falta
  const aportan = t => suma(propios.filter(b => b.tipo === t), b => Number(b.creditos));
  const faltaFlex = t => Math.max(0, faltan(t) - aportan(t));
  for (const t of ["electivas", "complementarias"]) if (aportan(t) > faltan(t))
    avisos.push({ nivel: "aviso", texto: `Los bloques propios de ${t} suman ${aportan(t)} créditos y solo faltan ${faltan(t)}.` });
  let electivas = faltaFlex("electivas");
  if (planPractica) {
    const p = malla.practica;
    bloques.push({ tipo: "practica", nombre: p.nombre, creditos: p.creditos, requisitos: p.requisitos || [], minIndice });
    if (electivas < p.creditos) avisos.push({ nivel: "aviso", texto: `La ${p.nombre} (${p.creditos} créditos) supera en ${p.creditos - electivas} los créditos de electivas que faltaban.` });
    electivas = Math.max(0, electivas - p.creditos);
    for (const m of diferidas) bloques.push({ tipo: "nucleo", codigo: m.codigo, nombre: m.nombre, creditos: m.creditos, curso: m, despuesDePractica: true });
  }

  // ¿Se podrá cumplir alguna vez con lo que ya está en el plan?
  const alcanzable = b => {
    const todas = new Set([...hechasBase, ...sems.flatMap(s => s.items.filter(i => i.codigo).map(i => i.codigo))]);
    return (b.requisitos || []).every(r => cumple(r, todas)) && (!b.curso || requisitosOk(b.curso, todas, credBase + suma(sems, s => s.carga)));
  };

  const credE = e => e.creditos ?? reglas.creditosEnfasis;
  const tomadas = new Set(cursos.filter(c => c.estado !== "reprobada").map(c => c.codigo));
  const candidatos = (malla.enfasis || []).filter(e => !tomadas.has(e.codigo));
  const necesarias = Math.ceil(faltan("enfasis") / reglas.creditosEnfasis);
  const elegidas = (opciones.enfasis || []).map(c => candidatos.find(e => e.codigo === c)).filter(Boolean).slice(0, necesarias);
  // Sin sugerencias: solo se planifican las materias de énfasis que el estudiante eligió
  const lista = elegidas;
  let creditosEnfasisSueltos = faltan("enfasis");
  for (const e of lista) {
    bloques.push({ tipo: "enfasis", codigo: e.codigo, nombre: e.nombre, creditos: credE(e), curso: e });
    creditosEnfasisSueltos -= credE(e);
  }
  if (creditosEnfasisSueltos > 0) {
    avisos.push({ nivel: "aviso", texto: `Faltan ${creditosEnfasisSueltos} créditos de énfasis por elegir; se reservan como bloque sin materia concreta.` });
    bloques.push({ tipo: "enfasis", creditos: creditosEnfasisSueltos });
  }
  for (const [tipo, pendiente] of [["complementarias", faltaFlex("complementarias")], ["electivas", electivas]])
    for (let n = pendiente; n > 0; n -= reglas.bloques[tipo]) bloques.push({ tipo, creditos: Math.min(reglas.bloques[tipo], n) });

  const indiceDe = s => sems.indexOf(s) + 1;
  let indicePractica = null;
  const sirve = (s, b) => s.carga + b.creditos <= s.cap
    && indiceDe(s) >= (b.minIndice || 1)
    && (!b.despuesDePractica || (indicePractica !== null && indiceDe(s) > indicePractica))
    && (b.requisitos || []).every(r => cumple(r, s.hechas))
    && (!b.curso || requisitosOk(b.curso, s.hechas, s.creditosInicio));

  for (const b of propios) {
    const i = Number(b.semestre) - cursados;
    if (i === 0 && hayActual) continue;
    if (!(i >= 1 && i <= maxSem)) { avisos.push({ nivel: "aviso", texto: `Se ignoró el bloque «${b.nombre}»: el semestre ${b.semestre} no es válido.` }); continue; }
    while (sems.length < i) nuevoSemestre();
    sems[i - 1].items.push({ tipo: b.tipo, codigo: b.codigo || undefined, nombre: b.nombre, creditos: Number(b.creditos), fijada: true, propio: b.id });
    sems[i - 1].carga += Number(b.creditos);
  }

  for (const b of bloques) {
    if (b.codigo && actualCodigos.has(b.codigo)) continue;
    // Énfasis fijado a mano: va al semestre pedido aunque no cumpla requisitos (se avisa al final)
    if (b.codigo && fijas[b.codigo]) {
      while (sems.length < fijas[b.codigo] && sems.length < maxSem) nuevoSemestre();
      const s = sems[fijas[b.codigo] - 1];
      s.items.push({ tipo: b.tipo, codigo: b.codigo, nombre: b.nombre, creditos: b.creditos, fijada: true });
      s.carga += b.creditos;
      continue;
    }
    if (!alcanzable(b)) { sinPlan.push({ codigo: b.codigo, nombre: b.nombre || b.tipo, creditos: b.creditos, motivo: "Sus requisitos no se alcanzan a cumplir" }); continue; }
    let mejor = null, fijada = false;
    if (b.tipo === "practica" && indiceElegido !== null) {
      while (sems.length < indiceElegido && sems.length < maxSem) nuevoSemestre();
      const s = sems[indiceElegido - 1];
      if (s && sirve(s, b)) { mejor = s; fijada = true; }
      else avisos.push({ nivel: "aviso", texto: `La práctica no cabe en el semestre ${opciones.practica.semestre} (créditos o requisitos); se ubicó automáticamente.` });
    }
    if (!mejor) {
      // Semestre con menos carga donde quepa y cuyos requisitos ya estén cumplidos
      for (const s of sems) if (sirve(s, b) && (!mejor || (b.tipo === "practica" ? s.carga <= mejor.carga : s.carga < mejor.carga))) mejor = s;
      while (!mejor && sems.length < maxSem) { const s = nuevoSemestre(); if (sirve(s, b)) mejor = s; }
    }
    if (!mejor) { sinPlan.push({ codigo: b.codigo, nombre: b.nombre || b.tipo, creditos: b.creditos, motivo: "No cabe en los semestres planificados" }); continue; }
    mejor.items.push({ tipo: b.tipo, codigo: b.codigo, nombre: b.nombre, creditos: b.creditos, fijada });
    mejor.carga += b.creditos;
    if (b.tipo === "practica") {
      const i = indiceDe(mejor);
      indicePractica = i;
      if (!prepVigente(i)) {
        sems[i - 2].items.push({ tipo: "prepractica", nombre: prep.nombre, creditos: prep.creditos });
        if (prepCurso) avisos.push({ nivel: "aviso", texto: `La ${prep.nombre} del semestre ${prepNumero} vence: quedaría ${cursados + i - prepNumero} periodos antes de la práctica y el máximo es ${prep.anticipacion}. Se planifica de nuevo en el semestre ${cursados + i - 1}.` });
      }
    }
  }

  // 3) Une los bloques sin materia concreta del mismo tipo dentro de un semestre
  const semestres = sems.map((s, i) => {
    const items = [];
    for (const it of s.items) {
      const previo = !it.codigo && !it.propio && it.tipo !== "practica" && it.tipo !== "prepractica" && items.find(x => x.tipo === it.tipo && !x.codigo);
      if (previo) previo.creditos += it.creditos; else items.push({ ...it });
    }
    items.sort((a, b) => ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo]);
    return {
      n: i + 1, numero: cursados + i + 1, periodo: periodoDe(i + 1),
      items, carga: s.carga, tope: s.cap,
      ...recargoDe(s.carga, topes),
      limitadoPorPromedio: tope > topes.conRecargo && s.cap === topes.conRecargo,
    };
  });

  // 4) Prueba académica: promedio mínimo por periodo y proyección con el promedio esperado
  const periodosPlan = [];
  if (credEnCurso) periodosPlan.push({ etiqueta: "En curso", numero: cursados, enCurso: true, creditos: credEnCurso });
  semestres.forEach(s => periodosPlan.push({ etiqueta: `Semestre ${s.numero}`, numero: s.numero, creditos: s.carga }));
  let Sa = S, Wa = W, seguidos = estado.academico.seguidos;
  const periodoMax = cfg.periodosExclusion ?? 3;
  const proyeccion = periodosPlan.map(p => {
    const { minimo, posible } = promedioMinimo(Sa, Wa, p.creditos, cfg);
    Sa += esperado * p.creditos; Wa += p.creditos;
    const acum = Wa ? r2(Sa / Wa) : null;
    const enPrueba = acum !== null && (acum <= (cfg.pruebaPromedio ?? 3.25) || r2(esperado) <= (cfg.pruebaPeriodo ?? 2.5));
    seguidos = enPrueba ? seguidos + 1 : 0;
    return { ...p, minimo, posible, acumuladoEsperado: acum, enPrueba, seguidos, excluido: seguidos >= periodoMax };
  });

  // 5) Validación: requisitos y tope de cada semestre, útil sobre todo con cambios manuales
  const buscar = codigo => malla.materias.find(m => m.codigo === codigo) || (malla.enfasis || []).find(e => e.codigo === codigo);
  const nombreDe = codigo => buscar(codigo)?.nombre || codigo;
  const aprobadasHasta = new Set(hechasBase);
  let creditosHasta = credBase;
  for (const s of semestres) {
    for (const it of s.items) {
      const c = it.codigo && buscar(it.codigo);
      if (!c || requisitosOk(c, aprobadasHasta, creditosHasta)) continue;
      const faltantes = (c.requisitos || []).filter(r => conocidos.has(r) && !aprobadasHasta.has(r)).map(nombreDe);
      if (c.requisitosAlternos?.length && !c.requisitosAlternos.some(r => aprobadasHasta.has(codigoDe(r))))
        faltantes.push("una de: " + c.requisitosAlternos.map(r => r.nombre || nombreDe(codigoDe(r))).join(", "));
      if (c.creditosMinimos && creditosHasta < c.creditosMinimos) faltantes.push(`${c.creditosMinimos} créditos aprobados`);
      avisos.push({ nivel: "error", texto: `«${it.nombre}» está en el semestre ${s.numero} sin cumplir sus requisitos: ${faltantes.join(", ")}.` });
    }
    s.items.filter(i => i.codigo).forEach(i => aprobadasHasta.add(i.codigo));
    creditosHasta += s.carga;
    if (s.carga > topes.maximo) avisos.push({ nivel: "error", texto: `El semestre ${s.numero} tiene ${s.carga} créditos y el máximo permitido es ${topes.maximo}.` });
    else if (s.carga > s.tope) avisos.push({ nivel: "aviso", texto: `El semestre ${s.numero} tiene ${s.carga} créditos y supera el tope de ${s.tope} para ese semestre.` });
  }

  // Lo del semestre actual solo puede apoyarse en lo ya aprobado (lo que está en curso aún no cuenta)
  if (actual.items.length) {
    const aprobadas = new Set(cursos.filter(c => c.estado === "aprobada").map(c => c.codigo));
    const credAprob = suma(cursos.filter(c => c.estado === "aprobada"), c => c.creditos);
    for (const it of actual.items) {
      const m = it.codigo && buscar(it.codigo);
      if (m && !requisitosOk(m, aprobadas, credAprob)) {
        const f = (m.requisitos || []).filter(r => conocidos.has(r) && !aprobadas.has(r)).map(nombreDe);
        if (m.requisitosAlternos?.length && !m.requisitosAlternos.some(r => aprobadas.has(codigoDe(r)))) f.push("una de: " + m.requisitosAlternos.map(r => r.nombre || nombreDe(codigoDe(r))).join(", "));
        if (m.creditosMinimos && credAprob < m.creditosMinimos) f.push(`${m.creditosMinimos} créditos aprobados`);
        avisos.push({ nivel: "error", texto: `«${it.nombre}» está en el semestre actual sin tener aprobados sus requisitos: ${f.join(", ")}. Lo que está en curso aún no cuenta.` });
      }
    }
    if (credEnCurso > topes.maximo) avisos.push({ nivel: "error", texto: `El semestre actual suma ${credEnCurso} créditos y el máximo es ${topes.maximo}.` });
    else if (credEnCurso > tope) avisos.push({ nivel: "aviso", texto: `El semestre actual suma ${credEnCurso} créditos, más que el tope elegido (${tope}).` });
  }

  // Lo que exige la práctica debe ir en un semestre posterior
  const numPractica = semestres.find(s => s.items.some(i => i.tipo === "practica"))?.numero;
  if (numPractica) for (const c of despues) {
    const n = semestres.find(s => s.items.some(i => i.codigo === c))?.numero;
    if (n && n <= numPractica) avisos.push({ nivel: "error", texto: `«${nombreDe(c)}» está en el semestre ${n} y debe ir después de la práctica (semestre ${numPractica}).` });
  }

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
    semestres, sinPlan, avisos, repeticiones,
    // Pendientes que se verán en el semestre actual aunque aún no estén inscritas
    actual: hayActual ? { numero: cursados, items: actual.items, extra: actual.extra, creditosEnCurso: credEnCursoReal } : null,
    // Todos los intentos del informe con el número de semestre en que se cursaron (para el pensum en bloques)
    tomadas: cursos.map(c => ({ codigo: c.codigo, nombre: c.nombre, creditos: c.creditos, estado: c.estado, nota: c.nota, periodo: c.periodo,
      componente: c.componente, alterno: c.alterno, numero: partesPeriodo(c.periodo) ? Math.max(1, numeroDe(c.periodo)) : null })),
    enfasis: {
      necesarias, creditos: reglas.creditosEnfasis, elegidas: lista.map(e => e.codigo),
      disponibles: candidatos.map(e => ({ codigo: e.codigo, nombre: e.nombre, creditos: credE(e), cumple: requisitosOk(e, hechasBase, credBase) })),
    },
    practica: { incluida: planPractica, hecha: !planPractica && cursos.some(c => esPractica(c) && c.estado !== "reprobada"), prepracticaHecha: !!prepCurso },
    academico: { actual: a, proyeccion, promedioEsperado: esperado },
    resumen: {
      semestres: semestres.length, creditosPlan: suma(semestres, s => s.carga), promedio: informe.promedio, tope,
      cursados, contados, periodosSinMaterias, primerSemestre: cursados + 1,
      // Para comparar escenarios
      fin: semestres.length ? { numero: semestres[semestres.length - 1].numero, periodo: semestres[semestres.length - 1].periodo } : null,
      cargaMaxima: Math.max(0, ...semestres.map(s => s.carga)),
      conRecargo: semestres.filter(s => s.recargo).length,
      promedioMinimoMaximo: Math.max(0, ...proyeccion.filter(p => p.minimo !== null).map(p => p.minimo)),
      semestrePractica: semestres.find(s => s.items.some(i => i.tipo === "practica"))?.numero ?? null,
      errores: avisos.filter(x => x.nivel === "error").length,
    },
  };
}
