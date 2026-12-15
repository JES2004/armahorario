// Prueba local del lector: no envía ni guarda nada.
// Uso: node scripts/probar-informe.mjs informe.pdf
import { readFile } from "node:fs/promises";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { analizarInforme, estadoDeMalla, lineasDePdf } from "../src/informe.js";

try {
  const ruta = process.argv[2];
  if (!ruta) throw new Error("Indique el PDF: node scripts/probar-informe.mjs informe.pdf");
  const informe = analizarInforme(await lineasDePdf(pdfjs, new Uint8Array(await readFile(ruta))));
  const malla = JSON.parse(await readFile(new URL("../privado/malla-mecatronica.json", import.meta.url), "utf8"));
  const estado = estadoDeMalla(malla, informe);
  const cuenta = e => informe.cursos.filter(c => c.estado === e).length;

  console.log(`Programa: ${informe.programa || "(no detectado)"}`);
  console.log(`Cursos: ${cuenta("aprobada")} aprobados, ${cuenta("en curso")} en curso, ${cuenta("reprobada")} reprobados`);
  console.log(`Créditos según el informe: ${informe.totales?.inscritos} de ${informe.totales?.requeridos}`);
  console.log(`Promedio ponderado calculado: ${informe.promedio?.toFixed(2)}`);
  console.log("\nFaltan del núcleo:");
  for (const m of estado.faltantes) console.log(`  ${m.codigo}  ${m.creditos} cr  semestre ${m.semestre}  ${m.nombre}`);
  console.log("\nComponentes flexibles:");
  console.table(estado.componentes);
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
