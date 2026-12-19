// Pruebas del núcleo (sin navegador). Ejecutar: npm test
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

let U, C;
before(async () => {
  const dir = mkdtempSync(join(tmpdir(), "ah-test-"));
  const stub = join(dir, "stub.js"); writeFileSync(stub, "export default () => {};");
  const out = async (entry, name) => {
    const f = join(dir, name);
    await build({ entryPoints: [entry], bundle: true, format: "esm", platform: "node", outfile: f, logLevel: "silent", alias: { html2canvas: stub } });
    return import(pathToFileURL(f).href);
  };
  U = await out("src/utils.js", "utils.mjs");
  C = await out("src/cifrado.js", "cifrado.mjs");
});

const sec = (id, ...slots) => {
  const s = { id, classNbr: id, slots: slots.map(([day, start, end]) => ({ day, start, end })) };
  s.weekMask = U.computeWeekMask(s.slots); return s;
};

test("sanitizarProyecto tolera tipos incorrectos (respaldo con favorites: 5)", () => {
  const d = U.sanitizarProyecto({ favorites: 5, disabledSubs: 7, lockedSecs: [], prefs: "x", subs: "no" }, { sort: "compact" });
  assert.deepEqual(d.favorites, []); assert.deepEqual(d.disabledSubs, []);
  assert.deepEqual(d.lockedSecs, {}); assert.deepEqual(d.subs, []); assert.equal(d.prefs.sort, "compact");
});

test("los mapas descartan claves peligrosas (__proto__, constructor)", () => {
  const m = U.sanitizarMapaClave(JSON.parse('{"__proto__":"x","constructor":"y","ok":"z"}'));
  assert.deepEqual(Object.keys(m), ["ok"]); assert.equal({}.x, undefined);
});

test("sanitizarSlots descarta horas inválidas y fines anteriores al inicio", () => {
  const r = U.sanitizarSlots([{ day: "L", start: "07:00", end: "09:00" }, { day: "L", start: "9:00", end: "10:00" },
    { day: "Q", start: "07:00", end: "09:00" }, { day: "M", start: "10:00", end: "09:00" }]);
  assert.equal(r.length, 1);
});

test("sanitizarSubs corrige color, rol e ids repetidos", () => {
  const r = U.sanitizarSubs([{ id: "a", name: "A", color: "rojo", role: "?", sections: [{ id: "s" }, { id: "s" }] }, { id: "a", name: "B" }]);
  assert.equal(r[0].color, U.PAL[0]); assert.equal(r[0].role, "core");
  assert.notEqual(r[0].sections[0].id, r[0].sections[1].id); assert.notEqual(r[0].id, r[1].id);
});

test("sanitizarPrefs acepta solo valores válidos", () => {
  const base = { minStart: "07:00", sort: "compact" };
  const r = U.sanitizarPrefs({ minStart: "25:00", sort: "inventado", lunchEnabled: "si" }, base);
  assert.equal(r.minStart, "07:00"); assert.equal(r.sort, "compact"); assert.equal(r.lunchEnabled, undefined);
});

test("backtrackCombos evita choques y encuentra todas las combinaciones", () => {
  const A = [sec("a1", ["L", "07:00", "09:00"]), sec("a2", ["M", "07:00", "09:00"])];
  const B = [sec("b1", ["L", "08:00", "10:00"]), sec("b2", ["X", "08:00", "10:00"])];
  const r = U.backtrackCombos([A, B]);
  assert.equal(r.combos.length, 3); assert.equal(r.truncated, false); assert.equal(r.agotado, false);
  assert.ok(!r.combos.some(c => c[0].id === "a1" && c[1].id === "b1"));
});

test("backtrackCombos respeta el tope de resultados y el de nodos", () => {
  const mk = (day) => Array.from({ length: 6 }, (_, i) => sec(day + i, [day, "07:00", "08:00"]));
  const pools = ["L", "M", "X", "J", "V", "S"].map(mk);
  assert.equal(U.backtrackCombos(pools, 10).truncated, true);
  assert.equal(U.backtrackCombos(pools, 1e9, 50).agotado, true);
});

test("sin horario posible termina rápido gracias al presupuesto de nodos", () => {
  const pools = Array.from({ length: 18 }, (_, s) => Array.from({ length: 12 }, (_, k) => sec(`s${s}-${k}`, ["L", "07:00", "09:00"])));
  const t = Date.now(); const r = U.backtrackCombos(pools);
  assert.equal(r.combos.length, 0); assert.ok(Date.now() - t < 3000);
});

test("cifrar y descifrar son inversos; iter fuera de rango se rechaza", async () => {
  const env = await C.cifrar("hola mundo", "clave-de-prueba");
  assert.equal(await C.descifrar(env, "clave-de-prueba"), "hola mundo");
  const mal = typeof env === "string" ? JSON.parse(env.replace(/^\uFEFF/, "")) : { ...env };
  mal.iter = 1e9;
  await assert.rejects(C.descifrar(typeof env === "string" ? JSON.stringify(mal) : mal, "clave-de-prueba"));
  await assert.rejects(C.descifrar(env, "otra-clave"));
});
