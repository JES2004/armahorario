// Cifra los datos privados antes de publicarlos: privado/materias.txt -> catalogo/catalogo.enc
// Uso: node scripts/cifrar-datos.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { cifrar, descifrar } from "../src/cifrado.js";

const ruta = r => fileURLToPath(new URL(`../${r}`, import.meta.url));
const ORIGEN = ruta("privado/materias.txt");
const DESTINO = ruta("catalogo/catalogo.enc");

// Lee la clave sin mostrarla en la consola
function preguntar(texto) {
  let mudo = false;
  const salida = new Writable({ write(c, _, fin) { if (!mudo) process.stdout.write(c); fin(); } });
  const rl = createInterface({ input: process.stdin, output: salida, terminal: true });
  return new Promise(ok => {
    rl.question(texto, r => { rl.close(); process.stdout.write("\n"); ok(r.trim()); });
    mudo = true;
  });
}

export async function pedirClave() {
  if (process.env.ARMAHORARIO_CLAVE) return process.env.ARMAHORARIO_CLAVE.trim();
  const clave = await preguntar("Clave de cifrado: ");
  if (clave.length < 8) throw new Error("La clave debe tener al menos 8 caracteres.");
  const anterior = await readFile(DESTINO, "utf8").catch(() => null);
  // Si ya abre el archivo publicado no hace falta confirmarla
  if (anterior && await descifrar(anterior, clave).then(() => true, () => false)) return clave;
  if (anterior) console.log("Aviso: es una clave distinta de la anterior; los usuarios deberán escribir la nueva.");
  if (await preguntar("Repita la clave: ") !== clave) throw new Error("Las claves no coinciden.");
  return clave;
}

export async function cifrarCatalogo(clave) {
  const texto = await readFile(ORIGEN, "utf8");
  const sobre = await cifrar(texto, clave || await pedirClave());
  await mkdir(ruta("catalogo"), { recursive: true });
  await writeFile(DESTINO, sobre, "utf8");
  console.log("Cifrado: catalogo/catalogo.enc");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  cifrarCatalogo().catch(e => { console.error(`Error: ${e.message}`); process.exit(1); });
}
