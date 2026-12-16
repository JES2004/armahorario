// Reglas por programa. Para agregar una carrera: una entrada en PROGRAMAS y su malla en
// privado/malla-<id>.json (se cifra con scripts/cifrar-datos.mjs).
// Aquí va el comportamiento; los datos de la malla (materias, créditos, topes) viven en la malla cifrada.
// Todos los intentos de una materia cuentan en el promedio ponderado, también los reprobados.

export const REGLAS_BASE = {
  // Créditos de cada bloque en que se reparten los componentes flexibles que no tienen materia concreta
  bloques: { enfasis: 3, complementarias: 3, electivas: 2 },
  // Todas las materias de énfasis valen lo mismo, salvo que la malla indique `creditos` en alguna
  creditosEnfasis: 3,
  // Prefijos de periodo (PriPe2026, TerPe2026) que cuentan como semestre; Seg es intersemestral y no cuenta
  periodosSemestre: ["Pri", "Ter"],
  // Materias que exigen haber cursado la práctica antes (códigos de la malla)
  despuesDePractica: [],
  // Requisitos que la malla no trae: { códigoDeLaMateria: [códigos que debe haber aprobado antes] }
  requisitosExtra: {},
  practica: {
    patron: /pr[aá]ctica profesional/i,
    // La prepráctica no tiene créditos y se ve hasta `anticipacion` periodos antes de la práctica
    prepractica: { nombre: "Prepráctica", patron: /pre[\s-]?pr[aá]ctica/i, creditos: 0, anticipacion: 2, requisitos: [] },
  },
};

// Materias institucionales: se pueden cambiar por otra del mismo grupo. `patron` reconoce la materia de la malla por su nombre
// (texto sin tildes y en minúsculas); si su código está en `alternativas` también cuenta como miembro del grupo.
export const GRUPOS_INSTITUCIONALES = [
  { id: "filosofia", nombre: "Filosofía", patron: /epistemolog/, alternativas: [
    ["002356", "Epistemología de la ingeniería"], ["022721", "Desastres en ingeniería"], ["019707", "Tecnología y sociedad"],
    ["002379", "Filosofía de la ciencia"], ["027621", "Mente y Cuerpo: El autómata"], ["002358", "Espacio y objeto"],
    ["002348", "Construir y fabricar"], ["022722", "La ingeniería en el cine"] ] },
  { id: "teologia", nombre: "Teología", patron: /fe y compromiso|significacion teologica/, alternativas: [
    ["002476", "Fe y Compromiso del ingeniero"], ["002544", "Significación Teológica"], ["002475", "Vida y horizontes creativos"],
    ["002430", "Arte y espiritualidad"], ["005005", "Organizaciones y Comunidad"], ["003275", "Antropología y Teología"],
    ["005004", "Instituciones culturas Teol."], ["015872", "Teología, ciudad de la vida"], ["003286", "Ser, trascendencia y profesión"],
    ["002514", "Moral Social Cristiana"], ["018478", "Ciencias, fe cristiana y moral"], ["016017", "Teología y sociedad"],
    ["024029", "Intro. a civilización Judía"], ["002424", "Academia y formación social"] ] },
  { id: "constitucion", nombre: "Constitución", patron: /constitucion politica/, alternativas: [
    ["001505", "Constitución Política"], ["016143", "Constitución y Derecho civil"], ["002218", "Derecho constitucional"] ] },
];

// Colores del pensum por categoría. Los patrones se aplican al nombre o a la línea de la malla (sin tildes, en minúsculas).
export const CLASIFICACION = {
  final: /seminario de trabajo de grado|trabajo de grado|proyecto social universitario|emprendimiento tecnologico/,
  institucional: /significacion teologica|constitucion politica|etica,? tecnologia|fe y compromiso|epistemolog/,
  lineas: [["mat", /^mat|matem/], ["fis", /^fis/], ["prog", /^prog/], ["elec", /^elec/], ["prod", /^prod/], ["inst", /institu/]],
};

export const PROGRAMAS = {
  mecatronica: { id: "mecatronica", nombre: "Ingeniería Mecatrónica", reglas: { practica: { codigo: "034755" }, requisitosExtra: { "032997": ["035393"] } } },
};

// Reglas base con las del programa encima (la práctica se combina campo a campo)
export function reglasDe(id) {
  const propias = PROGRAMAS[id]?.reglas || {};
  return {
    ...REGLAS_BASE, ...propias,
    practica: {
      ...REGLAS_BASE.practica, ...propias.practica,
      prepractica: { ...REGLAS_BASE.practica.prepractica, ...propias.practica?.prepractica },
    },
  };
}
