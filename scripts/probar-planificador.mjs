// Prueba local del planificador: no envía ni guarda nada.
// Uso: node scripts/probar-planificador.mjs informe.pdf [tope] [promedioEsperado] [semestreDePractica|sin]
import { readFile } from "node:fs/promises";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { analizarInforme, estadoDeMalla, lineasDePdf } from "../src/informe.js";
import { planificar } from "../src/planificador.js";

try {
  const [ruta, tope, esperado, practica] = process.argv.slice(2);
  if (!ruta) throw new Error("Indique el PDF: node scripts/probar-planificador.mjs informe.pdf [tope] [promedioEsperado] [semestreDePractica|sin]");
  const malla = JSON.parse(await readFile(new URL("../privado/malla-mecatronica.json", import.meta.url), "utf8"));
  const informe = analizarInforme(await lineasDePdf(pdfjs, new Uint8Array(await readFile(ruta))), malla.academico?.notaMinima);
  const plan = planificar(malla, estadoDeMalla(malla, informe), informe, {
    tope: tope ? Number(tope) : undefined,
    promedioEsperado: esperado ? Number(esperado.replace(",", ".")) : undefined,
    practica: practica === "sin" ? { incluir: false } : { incluir: true, semestre: Number(practica) || null },
  });
  const n2 = x => (x === null ? "—" : x.toFixed(2));

  console.log(`Promedio ponderado: ${n2(informe.promedio)}  |  Promedio esperado: ${n2(plan.academico.promedioEsperado)}  |  Tope: ${plan.resumen.tope}`);
  for (const s of plan.semestres) {
    console.log(`\nSemestre ${s.numero} (${s.periodo}, estimado): ${s.carga} de ${s.tope} créditos${s.recargo ? "  (CON RECARGO)" : ""}${s.requierePromedio ? "  (exige promedio)" : ""}`);
    for (const i of s.items)
      console.log(`  ${i.codigo || "      "}  ${String(i.creditos).padStart(2)} cr  ${i.nombre || i.tipo}${i.repeticion ? "  (repetición)" : ""}`);
  }
  console.log("\nPromedio mínimo para evitar la prueba académica:");
  console.table(plan.academico.proyeccion.map(p => ({ periodo: p.etiqueta, creditos: p.creditos, minimo: p.posible ? n2(p.minimo) : "imposible", acumuladoEsperado: n2(p.acumuladoEsperado), prueba: p.excluido ? "EXCLUSIÓN" : p.enPrueba ? "sí" : "no" })));
  for (const a of plan.avisos) console.log(`${a.nivel === "error" ? "ERROR" : "Aviso"}: ${a.texto}`);
  for (const m of plan.sinPlan) console.log(`Sin ubicar: ${m.nombre} (${m.creditos} cr): ${m.motivo}`);
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
