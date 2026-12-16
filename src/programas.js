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
  practica: {
    patron: /pr[aá]ctica profesional/i,
    // La prepráctica no tiene créditos y se ve hasta `anticipacion` periodos antes de la práctica
    prepractica: { nombre: "Prepráctica", patron: /pre[\s-]?pr[aá]ctica/i, creditos: 0, anticipacion: 2, requisitos: [] },
  },
};

export const PROGRAMAS = {
  mecatronica: { id: "mecatronica", nombre: "Ingeniería Mecatrónica", reglas: {} },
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
