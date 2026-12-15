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

export function analizarInforme(lineas) {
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
    const [, periodo, anio, , , codigo, resto] = c;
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
      codigo, nombre: nombre.trim(), periodo: periodo + anio, nota, creditos: Number(creditos),
      // Sin calificación todavía se entiende como materia en curso
      estado: !calif ? "en curso" : nota !== null && nota < 3 ? "reprobada" : "aprobada",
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

// Cruza el informe con la malla: qué falta del núcleo y cuántos créditos de cada componente
export function estadoDeMalla(malla, informe) {
  const hechas = new Set(informe.cursos.filter(c => c.estado === "aprobada").map(c => c.codigo));
  const enCurso = new Set(informe.cursos.filter(c => c.estado === "en curso").map(c => c.codigo));
  const faltantes = malla.materias.filter(m => !hechas.has(m.codigo) && !enCurso.has(m.codigo));
  const componentes = Object.entries(malla.componentes).filter(([k]) => k !== "nucleo").map(([nombre, requeridos]) => {
    const suma = estado => informe.cursos.filter(c => c.componente === nombre && c.estado === estado)
      .reduce((s, c) => s + c.creditos, 0);
    const aprobados = suma("aprobada"), cursando = suma("en curso");
    return { nombre, requeridos, aprobados, cursando, faltan: Math.max(0, requeridos - aprobados - cursando) };
  });
  return { faltantes, enCurso: malla.materias.filter(m => enCurso.has(m.codigo)), componentes };
}
