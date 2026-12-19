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
- Cada materia del catálogo y de la biblioteca es `### Nombre [código] {créditos}` (código de 6 dígitos y créditos, ambos opcionales al importar; los créditos del archivo solo completan los que la materia no tiene). El selector deja cargar también las materias sin clases. `sub.codigo` y los créditos se piden al añadir una materia; la biblioteca exporta también las materias sin clases; `buscarMateria` empareja por código y luego por nombre. `actualizar-catalogo.mjs --codigos` completa los códigos desde la malla.
- Al abrir catálogo o biblioteca hay tres acciones: Actualizar (`mergeImport` de lo marcado), Reemplazar clases (`reemplazarSecciones`, ignora las casillas, conserva materias) y Borrar todo (`handleNewSemester`). El script tiene las equivalentes: sin opción, `--reemplazar`, `--borrar`.
- Las tarjetas de «Plan por semestres» usan color y orden por línea (`CATEGORIAS`, `ordenarItems`), como las columnas del pensum.
- Mallas: `privado/malla-*.json` -> `catalogo/malla-*.enc` con el mismo script y la misma clave.

## Informe de avance

- `src/informe.js` lee el PDF y lo cruza con la malla. No guardar nombre ni identificación; no subir informes reales al repositorio.
- `src/lectorPdf.js` (pdf.js) se compila aparte en `dist/lector-pdf.js`.
- `node scripts/probar-informe.mjs informe.pdf` prueba el lector en consola.

## Planificador

- `src/programas.js`: reglas por programa (bloques de créditos, créditos de énfasis, periodos que cuentan como semestre, práctica y prepráctica). Para agregar una carrera: una entrada en `PROGRAMAS` y su `privado/malla-<id>.json`.
- `src/planificadorBase.js`: piezas puras (periodos, topes, `promedioMinimo`, prioridades). `src/planificador.js` las vuelve a exportar, así que los imports existentes no cambian.
- `src/planificador.js`: funciones puras. Numera los semestres contando los periodos Pri y Ter del informe (Seg es intersemestral y no cuenta); la prepráctica (sin créditos) va hasta 2 periodos antes de la práctica; todos los intentos cuentan en el promedio. `planificar(malla, estadoDeMalla(...), informe, { tope, promedioEsperado, practica: { incluir, semestre }, enfasis: [códigos], fijadas: {código: semestre}, semestresCursados, topesPorSemestre: {número: tope} })` ordena lo que falta por semestre (requisitos AND, `requisitosAlternos` OR, `creditosMinimos`), reparte las materias de énfasis elegidas (sin sugerencias; lo no elegido queda como bloque), electivas, complementarias y la práctica, y calcula el promedio mínimo para evitar la prueba académica.
- `src/planUI.jsx` (estilos y piezas visuales) y `src/EscenariosPlan.jsx` (escenarios y comparación) salen de la pestaña.
- `src/PlanificadorTab.jsx`: pestaña "Plan". La malla vive solo en memoria de la sesión (`memoria`). Los datos ya leídos del informe (sin PDF, nombre ni identificación) se guardan en `LS_KEYS.informe` para no recargarlo; «Olvidar informe» los borra y nunca van en el respaldo JSON ni en los escenarios. Solo se persisten ajustes (`LS_KEYS.planificador`): programa, tope, promedio esperado, práctica, énfasis, `fijadas` (materias movidas a mano, pueden incumplir requisitos y se marcan como error), `topesSem` (tope de créditos propio de cada semestre; sin valor usa el general), `cursados` (corrige el número de semestre si hubo pausas) y `escenarios` (máx. 8, solo ajustes, nunca datos del informe). La prepráctica vence si queda a más de 2 periodos de la práctica y se vuelve a planificar.
- `src/pensum.js` y `src/PensumBoard.jsx`: pensum en bloques dentro de la pestaña Plan (columna por semestre, flechas de prerrequisito, arrastre o «Mover aquí»). Los colores por categoría están en `CATEGORIAS` y su clasificación en `CLASIFICACION` y `GRUPOS_INSTITUCIONALES` (`programas.js`). Las ya cursadas solo reorganizan la vista (`tablero`); las pendientes se fijan en el plan (`fijadas`); los bloques propios de electivas y complementarias (`bloques`, con id, nombre y créditos) los coloca el planificador (`bloquesPropios`). Una alternativa institucional del informe cuenta como la materia que reemplaza (`aplicarAlternativas`). Todo se guarda por programa en `LS_KEYS.planificador`; la práctica (034755) lleva su código en `reglas.practica.codigo`. `reglas.requisitosExtra` agrega requisitos que la malla no trae (Proyecto Social 032997 exige Sentido de mi práctica 035393; se aplican en `mallaPlan`). Lo pendiente también puede fijarse en el semestre actual (`plan.actual`, solo si hay materias en curso): suma créditos al periodo en curso, cuenta como hecho para los siguientes y se valida contra lo ya aprobado, sin contar lo que está en curso. `reglas.despuesDePractica` queda vacío y sirve si otra carrera exige la práctica antes. El código (id) de un bloque propio es obligatorio, numérico y de 6 dígitos, porque la sesión 4 lo usará. La prepráctica también se mueve (`fijadas.prep`): la práctica se ubica después y se avisa si la prepráctica vence. En el tablero y en las tarjetas del plan (`ordenarItems`) cada semestre se ordena por línea (`ORDEN_CAT`), alfabético dentro de cada línea, y las de 0 créditos van al final y las flechas se enrutan por las calles y huecos entre bloques, con el color de la línea de la materia que es prerrequisito.
- Enlace con el generador: `src/enlace.js` (puro), `src/ArmarSemestre.jsx` (informe de cobertura) y `src/OrigenPlan.jsx` (aviso en Horarios). El cruce es: enlace manual guardado (`LS_KEYS.planificador`, `enlaces[programa][código]`), código de 6 dígitos en `sub.codigo` o en el nombre `###`, y nombre idéntico sin tildes. Sin coincidencias aproximadas. `armarHorario` (en `App`) solo agrega secciones nuevas (no pisa las cargadas), asigna `codigo` y créditos del plan, y pone en pausa las demás materias; anclas, exclusiones y favoritos no cambian. El origen se guarda en `LS_KEYS.origen` y en el respaldo como `origenPlan`.
- El plan no deja semestres vacíos: `planificar` los elimina y devuelve `renumerados`, que la pestaña aplica a `fijadas`, `bloques`, `topesSem` y `practicaSemestre`. La última columna del pensum es «+ Nuevo semestre».
- `node scripts/probar-planificador.mjs informe.pdf [tope] [promedioEsperado] [semestreDePractica|sin]` prueba el plan en consola.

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
- Todo lo que entra (localStorage y respaldos) pasa por los sanitizadores de `utils.js` (`sanitizarProyecto`, `sanitizarPrefs`, `sanitizarMapaClave`, `sanitizarMapaLista`, `sanitizarLista`, `sanitizarOrigen`); ningún estado se inicializa con `loadLS` crudo.
- `backtrackCombos` tiene presupuesto de nodos (`DEFAULT_MAX_NODOS`); si se agota devuelve `agotado` y la UI lo avisa. No quitar el tope.
- `lector-pdf.js` se carga con SRI (`__LECTOR_SRI__`, calculado en `build.mjs`); `descifrar` acota `iter` a 100000..2000000; `leerInforme` limita el PDF a 15 MB.
- Los datos importados o guardados pasan por `sanitizarSubs`/`sanitizarSlots`; los archivos se limitan a `MAX_ARCHIVO` (2 MB); `exportLibraryTxt` escapa con `escapeHtml`.
- `build.mjs` emite una CSP por hash: un `<script>` en línea nuevo, un `fetch` a otro dominio o un `eval` quedan bloqueados hasta ajustarla.
- Estilos en línea; los colores de tema usan variables CSS en claro y oscuro.
- Pruebas: `npm test` (node:test, carpeta `test/`) cubre sanitizadores, búsqueda, cifrado, importación de texto, fusión de materias y puntaje/orden (el HTML de PeopleSoft necesita DOM y no se prueba aquí); corre en CI antes de compilar. Al cambiar esas piezas, añadir o ajustar su prueba.
