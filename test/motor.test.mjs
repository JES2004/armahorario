// Importación (texto), fusión de materias y motor de puntaje/orden. Ejecutar: npm test
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { cargar } from "./cargar.mjs";

let U;
before(async () => { U = await cargar("src/utils.js"); });

const sec = (id, classroom, ...slots) => {
  const s = { id, classNbr: id, classroom, slots: slots.map(([day, start, end]) => ({ day, start, end })) };
  s.weekMask = U.computeWeekMask(s.slots); return s;
};

test("parseDaytime lee días y horas AM/PM en formato PeopleSoft", () => {
  assert.deepEqual(U.parseDaytime("LU MI 7:00AM - 9:00AM"), [
    { day: "L", start: "07:00", end: "09:00" }, { day: "X", start: "07:00", end: "09:00" }]);
  assert.deepEqual(U.parseDaytime("VI 12:00PM - 1:30PM\nSA 12:00AM - 1:00AM"), [
    { day: "V", start: "12:00", end: "13:30" }, { day: "S", start: "00:00", end: "01:00" }]);
  assert.deepEqual(U.parseDaytime(""), []);
  assert.deepEqual(U.parseDaytime("texto sin horas"), []);
});

test("parsePeopleSoft interpreta texto plano de una sección", () => {
  const r = U.parsePeopleSoft("Clase: 1234\nDías y Horas: LU 7:00AM - 9:00AM Aula: ID-301\nInstructor: Ana Pérez Estado: Abierta");
  assert.equal(r.multiple, false); assert.equal(r.classNbr, "1234");
  assert.equal(r.professor, "Ana Pérez"); assert.equal(r.classroom, "ID-301");
  assert.deepEqual(r.slots, [{ day: "L", start: "07:00", end: "09:00" }]);
});

test("separarCodigo y normalizarCodigo", () => {
  assert.deepEqual(U.separarCodigo("Cálculo [000123] {3}"), { name: "Cálculo", codigo: "000123", credits: 3 });
  assert.deepEqual(U.separarCodigo("Solo nombre"), { name: "Solo nombre" });
  assert.equal(U.normalizarCodigo("45"), "000045"); assert.equal(U.normalizarCodigo("abc"), "");
  assert.equal(U.normalizarCodigo("1234567"), "");
});

test("mergeSections actualiza por classNbr sin borrar campos con uno vacío", () => {
  const ex = [{ id: "i1", classNbr: "10", professor: "Ana", classroom: "A1", slots: [{ day: "L", start: "07:00", end: "09:00" }], status: "" }];
  const r = U.mergeSections(ex, [{ classNbr: "10", professor: "", classroom: "B2", slots: [], status: "Abierta" },
    { classNbr: "11", professor: "Luis", classroom: "", slots: [], status: "" }]);
  assert.equal(r.added, 1); assert.equal(r.updated, 1);
  assert.equal(r.sections[0].id, "i1"); assert.equal(r.sections[0].professor, "Ana");
  assert.equal(r.sections[0].classroom, "B2"); assert.equal(r.sections[0].slots.length, 1);
});

test("mergeImport empareja por código y reemplazarSecciones vacía las que no tienen oferta", () => {
  const subs = [{ id: "a", name: "Física", codigo: "000001", color: "#f59e0b", credits: 3, role: "core", sections: [{ id: "x", classNbr: "1", slots: [] }] },
    { id: "b", name: "Química", codigo: "000002", color: "#f59e0b", credits: 3, role: "core", sections: [{ id: "y", classNbr: "2", slots: [] }] }];
  const m = U.mergeImport(subs, [{ name: "Otro nombre", codigo: "000001", sections: [{ classNbr: "9", professor: "", classroom: "", slots: [], status: "" }] }]);
  assert.equal(m.subs.length, 2); assert.equal(m.subs[0].sections.length, 2);
  const r = U.reemplazarSecciones(subs, [{ name: "Física", codigo: "000001", sections: [{ classNbr: "7", professor: "", classroom: "", slots: [], status: "" }] }]);
  assert.deepEqual(r.sinOferta, ["Química"]); assert.equal(r.subs[0].sections[0].classNbr, "7");
});

test("computeComboScore calcula días, tramo, minutos y secciones sin aula", () => {
  const c = [sec("a", "A1", ["L", "07:00", "09:00"], ["M", "08:00", "10:00"]), sec("b", "", ["L", "11:00", "12:00"])];
  const s = U.computeComboScore(c, []);
  assert.equal(s.totalDays, 2); assert.equal(s.weeklyMinutes, 120 + 120 + 60);
  assert.equal(s.span, (12 * 60 - 7 * 60) + (10 * 60 - 8 * 60));
  assert.equal(s.minStartMin, 420); assert.equal(s.maxEndMin, 720);
  assert.equal(s.freeDays, 4); assert.equal(s.noClassroomCount, 1);
});

test("ordenarCombos aplica el criterio y desempata en cascada", () => {
  const compacto = [sec("a", "x", ["L", "07:00", "09:00"]), sec("b", "x", ["L", "09:00", "10:00"])];
  const disperso = [sec("c", "x", ["L", "07:00", "09:00"]), sec("d", "x", ["L", "15:00", "16:00"])];
  const dosDias = [sec("e", "x", ["L", "07:00", "09:00"]), sec("f", "x", ["M", "07:00", "08:00"])];
  const { scored } = U.puntuarCombos([disperso, dosDias, compacto], []);
  assert.equal(U.ordenarCombos(scored, "compact", [])[0], compacto);
  assert.equal(U.ordenarCombos(scored, "fewer_days", [])[0], compacto);
  assert.equal(U.ordenarCombos(scored, "fewer_days", []).at(-1), dosDias);
  const pers = U.ordenarCombos(scored, "custom", [{ key: "totalDays", dir: "desc" }]);
  assert.equal(pers[0], dosDias);
});

test("fusionarCombos quita repetidas conservando el orden de la primera lista", () => {
  const a = [sec("a", "x", ["L", "07:00", "08:00"])], b = [sec("b", "x", ["M", "07:00", "08:00"])];
  const r = U.fusionarCombos([a, b], [b, a]);
  assert.equal(r.length, 2); assert.equal(r[0], a); assert.equal(r[1], b);
});

test("mejoresCombos coincide con el óptimo exhaustivo cuando k alcanza", () => {
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32; const D = U.DAYS;
  const pools = Array.from({ length: 4 }, (_, s) => Array.from({ length: 5 }, (_, k) => {
    const st = 7 + Math.floor(rnd() * 10);
    return sec(`${s}-${k}`, "x", [D[Math.floor(rnd() * 6)], `${String(st).padStart(2, "0")}:00`, `${String(st + 2).padStart(2, "0")}:00`]);
  }));
  const todas = U.backtrackCombos(pools).combos;
  for (const modo of ["compact", "fewer_days", "late", "early_end"]) {
    const keys = U.clavesDeOrden(modo, []);
    const optimo = U.computeComboScore(U.ordenarCombos(U.puntuarCombos(todas, []).scored, modo, [])[0], []);
    const mejor = U.mejoresCombos(pools, keys, [], { k: 20 }).combos;
    const obtenido = U.computeComboScore(U.ordenarCombos(U.puntuarCombos(mejor, []).scored, modo, [])[0], []);
    assert.equal(U.compareScores(optimo, obtenido, keys), 0, modo);
  }
});
