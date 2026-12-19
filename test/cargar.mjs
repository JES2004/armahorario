// Compila los módulos de src/ a una carpeta temporal para probarlos en Node sin navegador.
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

let dir;
export async function cargar(entrada) {
  if (!dir) { dir = mkdtempSync(join(tmpdir(), "ah-test-")); writeFileSync(join(dir, "stub.js"), "export default () => {};"); }
  const f = join(dir, entrada.replace(/\W+/g, "_") + ".mjs");
  await build({ entryPoints: [entrada], bundle: true, format: "esm", platform: "node", outfile: f, logLevel: "silent", alias: { html2canvas: join(dir, "stub.js") } });
  return import(pathToFileURL(f).href);
}
