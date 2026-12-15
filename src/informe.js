// Lee el informe de avance. Recibe líneas de texto, así sirve igual en el navegador y en Node.
// No conserva nombre ni identificación del estudiante.

// Une los fragmentos de cada página que comparten altura, de izquierda a derecha
export async function lineasDePdf(pdfjs, datos) {
  const tarea = pdfjs.getDocument({ data: datos, verbosity: 0 });
  const pdf = await tarea.promise;
  const lineas = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    const filas = [];
    for (const it of items) {
      if (!it.str.trim()) continue;
      const [x, y] = [it.transform[4], it.transform[5]];
      let fila = filas.find(f => Math.abs(f.y - y) < 3);
      if (!fila) filas.push(fila = { y, partes: [] });
      fila.partes.push({ x, s: it.str });
    }
    for (const f of filas.sort((a, b) => b.y - a.y))
      lineas.push(f.partes.sort((a, b) => a.x - b.x).map(p => p.s).join(" ").replace(/\s+/g, " ").trim());
  }
  await tarea.destroy();
  return lineas;
}

// Ciclo, materia, N° de catálogo y código de curso
const CURSO = /^([A-Za-z]+Pe)\s?(\d{4}) (\S+) (\d+) (\d{6}) (.+)$/;
// Título, calificación opcional (número o "A" de aprobado), créditos y tipo
const RESTO = /^(.*?)(?: (\d\.\d|A))? (\d{1,2}\.\d{2}) (\S{1,3})$/;

const componenteDe = titulo =>
  /énfasis/i.test(titulo) ? "enfasis"
  : /complementarias/i.test(titulo) ? "complementarias"
  : /electivas/i.test(titulo) ? "electivas" : null;

export function analizarInforme(lineas, notaMinima = 3) {
  const componentes = {};   // código -> componente en el que el informe lo cuenta
  const cursos = [];
  let seccion = "", enHistorial = false, programa = "", totales = null;
  for (const linea of lineas) {
    const estado = linea.match(/^(?:No )?Satisfecho: (.+)$/);
    if (estado) { seccion = estado[1]; continue; }
    if (/^Historial de Cursos/i.test(linea)) { enHistorial = true; continue; }
    if (!programa) programa = linea.match(/^(Ingeniería .+?) (?:Programa|Profesional)\b/)?.[1] || "";
    // Las primeras "Unidades:" son las de la carrera completa
    const u = !totales && linea.match(/Unidades: ([\d.]+) Obligatorias, ([\d.]+)/);
    if (u) totales = { requeridos: Number(u[1]), inscritos: Number(u[2]) };

    const c = linea.match(CURSO);
    if (!c) continue;
    const [, periodo, anio, materia, , codigo, resto] = c;
    if (!enHistorial) {
      const comp = componenteDe(seccion);
      if (comp) componentes[codigo] = comp;
      continue;
    }
    const r = resto.match(RESTO);
    if (!r) continue;
    const [, nombre, calif, creditos] = r;
    const nota = calif && calif !== "A" ? Number(calif) : null;
    cursos.push({
      codigo, materia, nombre: nombre.trim(), periodo: periodo + anio, nota, creditos: Number(creditos),
      // Sin calificación todavía se entiende como materia en curso
      estado: !calif ? "en curso" : nota !== null && nota < notaMinima ? "reprobada" : "aprobada",
    });
  }
  if (!cursos.length) throw new Error("No se encontró el historial de cursos. ¿Es el informe de avance en PDF?");
  for (const c of cursos) c.componente = componentes[c.codigo] || null;
  return { programa, totales, cursos, promedio: promedioPonderado(cursos) };
}

export function promedioPonderado(cursos) {
  const con = cursos.filter(c => c.nota !== null && c.creditos > 0);
  const creditos = con.reduce((s, c) => s + c.creditos, 0);
  return creditos ? con.reduce((s, c) => s + c.nota * c.creditos, 0) / creditos : null;
}

const r2 = x => Math.round(x * 100) / 100;
const ORDEN = { Pri: 1, Seg: 2, Ter: 3 };
export const ordenPeriodo = p => {
  const m = p.match(/^([A-Za-z]+?)Pe(\d{4})$/);
  return m ? Number(m[2]) * 10 + (ORDEN[m[1].slice(0, 3)] || 0) : 0;
};

// Prueba académica: promedio acumulado <= 3,25 o promedio del periodo <= 2,5 (a dos decimales).
// Tres periodos seguidos en prueba excluyen del programa.
export function estadoAcademico(cursos, cfg = {}) {
  const { pruebaPromedio = 3.25, pruebaPeriodo = 2.5, periodosExclusion = 3 } = cfg;
  const periodos = [...new Set(cursos.filter(c => c.nota !== null && c.creditos > 0).map(c => c.periodo))]
    .sort((a, b) => ordenPeriodo(a) - ordenPeriodo(b));
  let seguidos = 0;
  const detalle = periodos.map(periodo => {
    const acumulado = r2(promedioPonderado(cursos.filter(c => ordenPeriodo(c.periodo) <= ordenPeriodo(periodo))));
    const delPeriodo = r2(promedioPonderado(cursos.filter(c => c.periodo === periodo)));
    const enPrueba = acumulado <= pruebaPromedio || delPeriodo <= pruebaPeriodo;
    seguidos = enPrueba ? seguidos + 1 : 0;
    return { periodo, acumulado, promedioPeriodo: delPeriodo, enPrueba, seguidos };
  });
  return { detalle, enPrueba: seguidos > 0, seguidos, excluido: seguidos >= periodosExclusion };
}

// Cruza el informe con la malla. El informe deja en electivas lo que no es del núcleo:
//  - una materia de la lista de énfasis pasa a énfasis;
//  - sin clasificar (en curso), va a complementarias si su línea (campo "Materia") llega a 9 créditos
//    fuera del pensum y complementarias aún no se cumple; si no, a electivas.
export function estadoDeMalla(malla, informe) {
  const nucleo = new Set(malla.materias.map(m => m.codigo));
  const enfasis = new Set(malla.enfasis.map(m => m.codigo));
  const cursos = informe.cursos.map(c => ({ ...c }));
  for (const c of cursos) {
    if (nucleo.has(c.codigo)) c.componente = "nucleo";
    else if (enfasis.has(c.codigo)) c.componente = "enfasis";
  }
  const meta = malla.reglas?.complementarias?.creditosMismaLinea ?? 9;
  const sumar = (lista, f) => lista.reduce((s, c) => s + c.creditos, 0);
  const porLinea = {};
  for (const c of cursos) if (c.estado !== "reprobada" && c.componente !== "nucleo" && c.componente !== "enfasis")
    porLinea[c.materia] = (porLinea[c.materia] || 0) + c.creditos;
  const compAprobadas = () => sumar(cursos.filter(c => c.componente === "complementarias" && c.estado === "aprobada"));
  for (const c of cursos)
    if (!c.componente && c.estado !== "reprobada")
      c.componente = porLinea[c.materia] >= meta && compAprobadas() < malla.componentes.complementarias
        ? "complementarias" : "electivas";

  const hechas = new Set(cursos.filter(c => c.estado === "aprobada").map(c => c.codigo));
  const enCurso = new Set(cursos.filter(c => c.estado === "en curso").map(c => c.codigo));
  const tot = (nombre, estado) => sumar(cursos.filter(c => c.componente === nombre && c.estado === estado));
  const tabla = {};
  for (const nombre of ["enfasis", "electivas", "complementarias"])
    tabla[nombre] = { nombre, requeridos: malla.componentes[nombre], aprobados: tot(nombre, "aprobada"), cursando: tot(nombre, "en curso") };
  // Lo que excede el énfasis requerido cuenta como electiva
  const e = tabla.enfasis, ap = Math.min(e.aprobados, e.requeridos), cu = Math.min(e.cursando, e.requeridos - ap);
  const resto = e.aprobados + e.cursando - ap - cu, restoAp = Math.min(resto, e.aprobados - ap);
  tabla.electivas.aprobados += restoAp; tabla.electivas.cursando += resto - restoAp;
  Object.assign(e, { aprobados: ap, cursando: cu });
  const componentes = Object.values(tabla).map(t => ({ ...t, faltan: Math.max(0, t.requeridos - t.aprobados - t.cursando) }));

  return {
    cursos,
    componentes,
    faltantes: malla.materias.filter(m => !hechas.has(m.codigo) && !enCurso.has(m.codigo)),
    enCurso: malla.materias.filter(m => enCurso.has(m.codigo)),
    practica: malla.practica,
    academico: estadoAcademico(cursos, malla.academico),
  };
}
