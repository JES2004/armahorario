// Combina una biblioteca exportada con el catálogo publicado sin borrar nada.
// Por defecto actualiza profesor, horario, estado y salón y añade lo nuevo.
// --reemplazar (nuevo semestre) conserva materias y códigos, borra todas las clases y las llena con el archivo nuevo.
// --borrar vacía el catálogo. Antes de --reemplazar y --borrar se guarda privado/materias.anterior.txt.
// Cada materia va como «### Nombre [código] {créditos}» (código y créditos opcionales). Los códigos que falten se toman de privado/malla-*.json por nombre.
// Uso: node scripts/actualizar-catalogo.mjs [archivo.txt] [--reemplazar] [--prueba]
//      node scripts/actualizar-catalogo.mjs --borrar [--prueba]
//      node scripts/actualizar-catalogo.mjs --codigos   (solo asigna códigos al catálogo actual)
import { readFile, writeFile, readdir, stat, mkdir, copyFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cifrarCatalogo, pedirClave } from "./cifrar-datos.mjs";
import { descifrar, estaCifrado } from "../src/cifrado.js";

const CATALOGO = fileURLToPath(new URL("../privado/materias.txt", import.meta.url));
const SECCION = /<span id="MTG_CLASS_NBR\$span\$(\d+)">([^<]*)<\/span>\s*<div id="MTG_DAYTIME\$\1">([^<]*)<\/div>\s*<div id="MTG_ROOM\$\1">([^<]*)<\/div>\s*<div id="MTG_INSTR\$\1">([^<]*)<\/div>\s*<div id="win0divDERIVED_CLSRCH_SSR_STATUS_LONG\$\1"><img alt="([^"]*)"\/><\/div>/g;
const CAMPOS = ["nbr", "horario", "salon", "profesor", "estado"];

// Si algo no se entiende se detiene, para no perder datos en silencio
function leer(texto, origen) {
  const limpio = texto.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const [previo, ...partes] = limpio.split(/^[ \t]*###[ \t]*/m);
  if (previo.trim()) throw new Error(`${origen}: hay contenido antes de la primera línea "###".`);
  return partes.map(parte => {
    const salto = parte.indexOf("\n");
    const titulo = (salto < 0 ? parte : parte.slice(0, salto)).trim();
    const [, nombre = titulo, codigo = "", cr = ""] = titulo.match(/^(.*?)\s*(?:\[(\d{6})\])?\s*(?:\{(\d{1,2})\})?$/) || [];
    const cuerpo = salto < 0 ? "" : parte.slice(salto + 1);
    const secciones = [...cuerpo.matchAll(SECCION)].map(m =>
      Object.fromEntries(CAMPOS.map((c, i) => [c, m[i + 2].trim()])));
    if (!nombre || cuerpo.replace(SECCION, "").trim())
      throw new Error(`${origen}: la materia "${nombre}" no tiene el formato de exportación de la biblioteca.`);
    return { nombre, codigo, creditos: Number(cr) || 0, secciones };
  });
}

// Misma regla de la aplicación: materia por código o nombre, sección por número de clase
function combinar(materias, entrantes, cuenta) {
  for (const { nombre, codigo, creditos, secciones } of entrantes) {
    let materia = (codigo && materias.find(m => m.codigo === codigo))
      || materias.find(m => m.nombre.toLowerCase() === nombre.toLowerCase() && (!codigo || !m.codigo));
    if (!materia) {
      materias.push(materia = { nombre, codigo, creditos: 0, secciones: [] });
      cuenta.materiasNuevas.push(nombre);
    }
    materia.codigo = codigo || materia.codigo;
    materia.creditos = creditos || materia.creditos || 0;
    for (const nueva of secciones) {
      const actual = materia.secciones.find(s => nueva.nbr
        ? s.nbr === nueva.nbr
        : !s.nbr && ["horario", "salon", "profesor"].every(c => s[c] === nueva[c]));
      if (!actual) { materia.secciones.push({ ...nueva }); cuenta.nuevas++; continue; }
      // Un campo vacío no reemplaza un dato que ya existe
      const cambios = CAMPOS.filter(c => nueva[c] && nueva[c] !== actual[c]);
      for (const c of cambios) actual[c] = nueva[c];
      if (cambios.length) cuenta.actualizadas++;
    }
  }
}

function escribir(materias) {
  const orden = new Intl.Collator("es", { sensitivity: "base", numeric: true });
  return [...materias].sort((a, b) => orden.compare(a.nombre, b.nombre)).map(m => [
    `### ${m.nombre}${m.codigo ? ` [${m.codigo}]` : ""}${m.creditos > 0 ? ` {${m.creditos}}` : ""}`,
    ...m.secciones.flatMap((s, i) => [
      `<span id="MTG_CLASS_NBR$span$${i}">${s.nbr}</span>`,
      `<div id="MTG_DAYTIME$${i}">${s.horario}</div>`,
      `<div id="MTG_ROOM$${i}">${s.salon}</div>`,
      `<div id="MTG_INSTR$${i}">${s.profesor}</div>`,
      `<div id="win0divDERIVED_CLSRCH_SSR_STATUS_LONG$${i}"><img alt="${s.estado}"/></div>`,
    ]),
    "",
  ].join("\n")).join("\n");
}

const clavear = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Completa códigos con las mallas cuando el nombre coincide con una sola materia
async function asignarCodigos(materias) {
  const carpeta = dirname(CATALOGO), porNombre = new Map();
  for (const archivo of (await readdir(carpeta)).filter(n => /^malla-.*\.json$/.test(n))) {
    const malla = JSON.parse((await readFile(join(carpeta, archivo), "utf8")).replace(/^\uFEFF/, ""));
    for (const { nombre, codigo } of [...malla.materias, ...(malla.enfasis || [])])
      porNombre.set(clavear(nombre), (porNombre.get(clavear(nombre)) || new Set()).add(codigo));
  }
  const usados = new Set(materias.map(m => m.codigo).filter(Boolean));
  let asignados = 0;
  for (const m of materias) {
    const [codigo, otro] = porNombre.get(clavear(m.nombre)) || [];
    if (!m.codigo && codigo && !otro && !usados.has(codigo)) { m.codigo = codigo; usados.add(codigo); asignados++; }
  }
  const sin = materias.filter(m => !m.codigo);
  console.log(`Códigos asignados desde la malla: ${asignados} | materias sin código: ${sin.length}`);
  for (const m of sin) console.log(`  ? ${m.nombre}`);
}

async function ultimaDescarga() {
  const carpeta = join(homedir(), "Downloads");
  const nombres = (await readdir(carpeta)).filter(n => /^armahorario-biblioteca.*\.txt$/i.test(n));
  if (!nombres.length) throw new Error(`No hay ninguna biblioteca exportada en ${carpeta}.`);
  const archivos = await Promise.all(nombres.map(async n => {
    const ruta = join(carpeta, n);
    return { ruta, fecha: (await stat(ruta)).mtimeMs };
  }));
  return archivos.sort((a, b) => b.fecha - a.fecha)[0].ruta;
}

try {
  const args = process.argv.slice(2);
  const desconocida = args.find(a => a.startsWith("-") && !["--prueba", "--reemplazar", "--borrar", "--codigos"].includes(a));
  if (desconocida) throw new Error(`Opción desconocida: ${desconocida}`);
  const prueba = args.includes("--prueba");
  const reemplazar = args.includes("--reemplazar");
  const soloCodigos = args.includes("--codigos");
  const borrar = args.includes("--borrar");
  if ([reemplazar, borrar, soloCodigos].filter(Boolean).length > 1) throw new Error("Use solo una opción: --reemplazar, --borrar o --codigos.");
  // El catálogo anterior queda a mano antes de cualquier operación que borre
  const respaldar = () => copyFile(CATALOGO, CATALOGO.replace(/\.txt$/, ".anterior.txt"))
    .catch(e => { if (e.code !== "ENOENT") throw e; });
  if (borrar) {
    if (prueba) console.log("Modo de prueba: no se modificó el catálogo.");
    else {
      await respaldar();
      await writeFile(CATALOGO, "", "utf8");
      console.log("Catálogo vaciado.");
      await cifrarCatalogo();
    }
    process.exit(0);
  }
  const origen = soloCodigos ? CATALOGO : args.find(a => !a.startsWith("-")) || await ultimaDescarga();

  let texto = await readFile(origen, "utf8"), clave;
  if (estaCifrado(texto)) {
    clave = await pedirClave();
    texto = await descifrar(texto.replace(/^\uFEFF/, "").trim(), clave).catch(() => {
      throw new Error(`${origen}: la clave no abre el archivo exportado.`);
    });
  }
  const entrantes = leer(texto, origen);
  if (!entrantes.length) throw new Error(`${origen}: no contiene materias.`);
  // Al reemplazar no se lee el contenido anterior como base, solo para informar lo que sale
  const anteriores = leer(await readFile(CATALOGO, "utf8").catch(e => { if (e.code === "ENOENT") return ""; throw e; }), CATALOGO);
  const antes = anteriores.length;
  const materias = reemplazar ? anteriores.map(m => ({ ...m, secciones: [] })) : anteriores;
  const cuenta = { materiasNuevas: [], nuevas: 0, actualizadas: 0 };
  combinar(materias, entrantes, cuenta);
  await asignarCodigos(materias);

  console.log(`Archivo nuevo: ${origen}`);
  console.log(`Materias: ${antes} -> ${materias.length}`);
  for (const nombre of cuenta.materiasNuevas) console.log(`  + ${nombre}`);
  if (reemplazar) {
    for (const { nombre, secciones } of materias) if (!secciones.length) console.log(`  - sin clases: ${nombre}`);
    console.log(`Secciones en el catálogo: ${cuenta.nuevas}`);
  } else console.log(`Secciones nuevas: ${cuenta.nuevas} | actualizadas: ${cuenta.actualizadas}`);
  if (prueba) console.log("Modo de prueba: no se modificó el catálogo.");
  else {
    await mkdir(dirname(CATALOGO), { recursive: true });
    if (reemplazar) await respaldar();
    await writeFile(CATALOGO, escribir(materias), "utf8");
    console.log(reemplazar
      ? "Clases reemplazadas; las materias se conservaron."
      : "Catálogo actualizado. No se borró ninguna materia ni sección.");
    await cifrarCatalogo(clave);
  }
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
