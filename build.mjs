// Compila src/ en un solo archivo: dist/ArmaHorario.html (y su copia dist/index.html)
//   node build.mjs           compila una vez
//   node build.mjs --watch   recompila cada vez que se guarda un archivo
import * as esbuild from "esbuild";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const watch = process.argv.includes("--watch");

// Fuente Outfit (licencia SIL OFL 1.1) incrustada para que funcione sin internet
const outfit = await readFile(
  new URL("./node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2", import.meta.url),
  "base64"
);

// Aplica el tema antes del primer pintado para evitar el destello
const scriptTema = `
(function () {
  var t;
  try { t = JSON.parse(localStorage.getItem("armahorario-theme")); } catch (e) {}
  if (t !== "light" && t !== "dark") t = window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", t);
})();
`;

const hash = (txt) => "'sha256-" + createHash("sha256").update(txt, "utf8").digest("base64") + "'";

// Política de seguridad: solo corren los dos scripts en línea (por hash) y el lector de PDF publicado.
// Sin red salvo el sitio publicado (catálogo y lector de PDF); sin plugins ni formularios.
const SITIO_PUBLICADO = "https://jes2004.github.io";
const csp = (js) => [
  "default-src 'none'",
  `script-src ${hash(scriptTema)} ${hash(js)} 'self' ${SITIO_PUBLICADO} 'wasm-unsafe-eval'`,
  "style-src 'unsafe-inline'",
  "font-src data:",
  "img-src data: blob:",
  `connect-src 'self' ${SITIO_PUBLICADO}`,
  "worker-src blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const plantilla = (js) => `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp(js)}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>ArmaHorario</title>
<style>@font-face{font-family:"Outfit";font-style:normal;font-weight:100 900;font-display:block;src:url(data:font/woff2;base64,${outfit}) format("woff2")}
html{background:#070c14}html[data-theme="light"]{background:#f7f8fa}body{margin:0;padding:0}</style>
<script>${scriptTema}</script>
</head>
<body>
<div id="root"></div>
<script>${js}</script>
</body>
</html>
`;

const generarHtml = {
  name: "generar-html",
  setup(build) {
    build.onEnd(async (result) => {
      const hora = new Date().toLocaleTimeString("es-CO");
      if (result.errors.length) {
        console.log(`[${hora}] Error de compilación. Se conserva el HTML anterior.`);
        return;
      }
      // Evita que una cadena del código cierre la etiqueta <script> antes de tiempo
      const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
      const html = plantilla(js);
      await mkdir("dist", { recursive: true });
      await writeFile("dist/ArmaHorario.html", html, "utf8");
      await writeFile("dist/index.html", html, "utf8"); // página de inicio en GitHub Pages
      // Solo se publica la versión cifrada
      const cifrados = (await readdir("catalogo").catch(() => [])).filter(n => n.endsWith(".enc"));
      for (const n of cifrados) await copyFile(`catalogo/${n}`, `dist/${n}`);
      for (const n of ["catalogo.enc", "malla-mecatronica.enc"])
        if (!cifrados.includes(n)) console.log(`Aviso: falta catalogo/${n}. Ejecute node scripts/cifrar-datos.mjs`);
      const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
      console.log(`[${hora}] Listo: dist/ArmaHorario.html y dist/index.html (${kb} KB)`);
    });
  },
};

// Lector de PDF aparte: se descarga solo al subir un informe
await esbuild.build({
  entryPoints: ["src/lectorPdf.js"],
  outfile: "dist/lector-pdf.js",
  bundle: true,
  minify: true,
  format: "iife",
  charset: "utf8",
  logLevel: "error",
});

// Hash de integridad del lector (sha384): la aplicación lo exige al cargarlo desde el sitio publicado
const sriLector = "sha384-" + createHash("sha384").update(await readFile("dist/lector-pdf.js")).digest("base64");

const opciones = {
  entryPoints: ["src/index.jsx"],
  bundle: true,
  minify: true,
  jsx: "automatic",
  format: "iife",
  charset: "utf8",
  define: { "process.env.NODE_ENV": '"production"', __LECTOR_SRI__: JSON.stringify(sriLector), __SITIO__: JSON.stringify(SITIO_PUBLICADO + "/armahorario/") },
  write: false,
  logLevel: "warning",
  plugins: [generarHtml],
};

if (watch) {
  const ctx = await esbuild.context(opciones);
  await ctx.watch();
  console.log("Observando cambios en src/. Pulse Ctrl+C para detener.");
} else {
  await esbuild.build(opciones);
}
