# ArmaHorario

Combinador de horarios para estudiantes universitarios. Genera y compara combinaciones de clases sin choques a partir de las secciones de PeopleSoft. El resultado es un único archivo HTML que se abre en el navegador.

## Funciones principales

- Materias **Fijas** y **Posibles** (electivas).
- Generación de combinaciones sin choques, con ordenamiento por preferencias.
- Anclar, excluir secciones y desactivar materias.
- Favoritos, horario manual y comparación de tiempo libre con un compañero.
- Exportación del calendario como imagen.
- Respaldo del proyecto en JSON y biblioteca de materias en `.txt`.
- Tema claro y oscuro.
- Guía de uso integrada (botón ❓), visible en la primera visita.
- Vista adaptada a celulares.
- Catálogo común de materias (requiere internet).
- Funciona sin internet, con la fuente Outfit incluida (licencia SIL OFL 1.1).

## Requisitos (Windows)

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
```

## Instalación

```powershell
git clone https://github.com/<usuario>/armahorario.git
cd armahorario
npm ci
npm run build
start dist\ArmaHorario.html
```

Si PowerShell bloquea `npm`: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Desarrollo

| Comando | Acción |
|---|---|
| `npm run build` | Genera `dist/ArmaHorario.html` y `dist/index.html` una vez |
| `npm run watch` | Recompila al guardar (refrescar con F5, detener con Ctrl+C) |

```powershell
git add .
git commit -m "Describa el cambio"
git push
```

## Publicación en GitHub Pages

Cada `push` a `main` compila el proyecto y lo publica en <https://jes2004.github.io/armahorario/> mediante `.github/workflows/pages.yml`. También se puede ejecutar manualmente desde la pestaña **Actions**.

Configuración única: en **Settings > Pages > Build and deployment > Source**, seleccione **GitHub Actions**.

Los datos del sitio publicado y los del archivo local se guardan por separado. Para pasarlos de uno a otro, use un respaldo.

## Catálogo común de materias

El botón **🌐 Catálogo** carga las materias publicadas en `catalogo/materias.txt`. Cada persona elige cuáles importar y sus preferencias siguen en su navegador. Importar de nuevo actualiza las secciones por número de clase.

Para publicar una versión nueva, exporte la biblioteca desde la aplicación (**📚 Biblioteca ▾ > Exportar**) y ejecute:

```powershell
git pull --ff-only
node scripts/actualizar-catalogo.mjs
git add catalogo/materias.txt
git commit -m "Actualizar catálogo"
git push
```

El script toma la biblioteca más reciente de `Descargas`, agrega lo nuevo y actualiza lo repetido (materia por nombre, sección por número de clase). No borra materias ni secciones que falten en el archivo. Para quitar alguna, edite `catalogo/materias.txt` a mano.

Con `--prueba` muestra el resumen sin modificar nada. También acepta la ruta de otro archivo. El catálogo es público: revíselo antes de publicarlo.

## Uso de la aplicación

1. En **Materias**, agregue una materia y pegue las secciones copiadas desde el inspector del navegador en PeopleSoft (HTML o texto).
2. Marque cada materia como Fija o Posible.
3. En **Horarios**, revise las combinaciones. En el celular, deslice el calendario o use la barra inferior para cambiar de combinación y marcar favoritas; en el computador, use las flechas izquierda y derecha.
4. Guarde un respaldo con 💾 y restáurelo con 📂.

Los datos se guardan en el `localStorage` del navegador. Exporte un respaldo antes de cambiar de equipo o navegador.

### Formato de biblioteca (`.txt`)

Cada materia empieza con una línea `### Nombre de la materia`, seguida del contenido copiado de PeopleSoft.

## Estructura

```text
build.mjs              Compila y genera el HTML
src/
  index.jsx            Punto de entrada
  ArmaHorario.jsx      Componente principal, estado y temas
  theme.js             Colores de los temas y tema inicial
  mobile.js            Ajustes para celular
  utils.js             Constantes, analizadores, combinaciones y puntajes
  MateriasTab.jsx      Pestaña de materias
  HorariosTab.jsx      Pestaña de combinaciones
  ManualTab.jsx        Pestaña de horario manual
  SubjectCard.jsx      Tarjeta de materia
  Calendar.jsx         Calendario semanal
  StatusBadge.jsx      Estado de la sección
  LibraryMenu.jsx      Menú de biblioteca
  ExportModal.jsx      Exportación de horario
  ProjectModal.jsx     Respaldo del proyecto
  HelpModal.jsx        Guía de uso
  hooks/               Lógica de estado
```
