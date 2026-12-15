# ArmaHorario

Aplicación React 18 que compila con esbuild a un solo `dist/ArmaHorario.html`. Se usa abriendo el archivo local, sin servidor.

## Forma de trabajo

- Responder en español. El usuario trabaja en Windows: dar comandos de PowerShell.
- No hacer `push` sin autorización.
- Entregar los archivos modificados, solo esos.
- Leer únicamente los archivos necesarios. Buscar antes de abrir `utils.js`, `ArmaHorario.jsx`, `HorariosTab.jsx` y `SubjectCard.jsx`, que son grandes.
- Ediciones puntuales en lugar de reescrituras.
- No leer `dist/`, `node_modules/` ni `package-lock.json`.

## Comandos

- `npm ci` instala las versiones fijadas.
- `npm run build` debe terminar sin errores antes de entregar.
- `npm run watch` recompila al guardar.
- La compilación también genera `dist/index.html`; `.github/workflows/pages.yml` publica `dist/` en GitHub Pages con cada `push` a `main`.

No hay pruebas automáticas ni linter.

## Mapa

- `src/utils.js`: constantes, `LS_KEYS`, analizadores de PeopleSoft y biblioteca, combinaciones, puntajes, exportación de imagen.
- `src/ArmaHorario.jsx`: componente `App`, estado principal y manejadores.
- `src/theme.js`: variables CSS de los temas y tema inicial.
- `src/mobile.js`: ajustes exclusivos de celular, aplicados con clases `ah-*`.
- `src/hooks/`: `useFriendSlots`, `useComboEngine`, `useManualSchedule`, `useProjectIO`.
- Los componentes de interfaz están en `src/*.jsx`.

## Catálogo

- Texto plano solo en `privado/` (ignorado por Git). Se publica `catalogo/catalogo.enc` (`src/cifrado.js`, `scripts/cifrar-datos.mjs`); `fetchCatalog(clave)` en `utils.js` lo descarga y descifra.
- La clave no va en el repositorio ni en el respaldo JSON.
- Mallas: `privado/malla-*.json` -> `catalogo/malla-*.enc` con el mismo script y la misma clave.

## Informe de avance

- `src/informe.js` lee el PDF y lo cruza con la malla. No guardar nombre ni identificación; no subir informes reales al repositorio.
- `src/lectorPdf.js` (pdf.js) se compila aparte en `dist/lector-pdf.js`.
- `node scripts/probar-informe.mjs informe.pdf` prueba el lector en consola.

## Planificador

- `src/planificador.js`: funciones puras. `planificar(malla, estadoDeMalla(...), informe, { tope, promedioEsperado })` ordena lo que falta por semestre (requisitos AND, `requisitosAlternos` OR, `creditosMinimos`), reparte énfasis, electivas, complementarias y la práctica, y calcula el promedio mínimo para evitar la prueba académica.
- `src/PlanificadorTab.jsx`: pestaña "Plan". El informe y la malla viven solo en memoria de la sesión (`memoria`); no se guardan en `localStorage`. Solo se persisten programa, tope y promedio esperado (`LS_KEYS.planificador`).
- `node scripts/probar-planificador.mjs informe.pdf [tope] [promedioEsperado]` prueba el plan en consola.

## Invariantes

- Identificar secciones con `secKey()` (`classNbr` y, si falta, `id`). Lo persistente (anclas, selección manual, favoritos, `comboKey`) debe sobrevivir a una reimportación; `uid()` no es estable.
- El JSON de proyecto es `v: 1`, `type: "armahorario-project"`. Solo se agregan campos; no cambiar la versión.
- Orden fijo de hooks: `useFriendSlots`, `useComboEngine`, `useManualSchedule`, `useProjectIO`.
- `showOnlyFavs` no se persiste.
- `viewCombosLenRef` vive en `App` para evitar valores obsoletos en la navegación por teclado.
- Los colores de `PAL` se concatenan con transparencia (`${sub.color}22`); no reemplazarlos por `var()`.
- Claves de `localStorage` solo mediante `LS_KEYS`.
- El generador se limita a `DEFAULT_MAX_COMBOS` y avisa cuando recorta.
- El HTML importado se analiza con `DOMParser`; no asignarlo a `innerHTML`.
- Estilos en línea; los colores de tema usan variables CSS en claro y oscuro.
