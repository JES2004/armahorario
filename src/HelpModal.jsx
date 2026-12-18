import { useEffect, useRef } from "react";

// Guía de uso: qué hace la aplicación y cómo funciona.
const PASOS_INFORME = [
  "Entre a la Intranet y abra Centro de Alumnado.",
  "En Mis Datos Académicos, elija «Consulte su informe de orientación».",
  "En Tipo Informe seleccione «Informe de Avance» y pulse Procesar Petición.",
  "Pulse «Ver Informe en PDF» y descargue el archivo.",
  "En la pestaña 🎓 Plan pulse «📄 Cargar informe PDF» y elija el archivo descargado.",
];

export const PasosInforme = () => (
  <ol style={{ margin: "7px 0 0", paddingLeft: "20px", fontSize: "12px", lineHeight: 1.7, color: "var(--text-secondary)" }}>
    {PASOS_INFORME.map(t => <li key={t}>{t}</li>)}
  </ol>
);

const TOPICS = [
  ["🚀 Primeros pasos", [
    "En Materias, escriba el nombre, el código y los créditos y pulse + Añadir (si tiene menos de 6 dígitos se completa con ceros), o cargue materias con 🌐 Catálogo o 📁 .txt.",
    "El código aparece en cada materia; tóquelo para cambiarlo o para agregarlo si falta.",
    "Para agregar secciones a mano, abra la materia, entre a «Pegar desde PeopleSoft», pegue el HTML del inspector o el texto de la clase y detecte los datos.",
    "Marque cada materia como FIJA (obligatoria) o POSIBLE (electiva).",
    "Abra Horarios para comparar las combinaciones.",
  ]],
  ["⚙️ Cómo se arman los horarios", [
    "Se prueba una sección de cada materia FIJA y se descartan las combinaciones con choques.",
    "Sus preferencias de horario filtran y ordenan los resultados.",
    "En las materias POSIBLES se muestra cuáles caben en el horario que está viendo.",
    "Si hay demasiadas combinaciones, se muestran las primeras 25.000.",
  ]],
  ["🎯 Ajustar los resultados", [
    "🔒 Anclar: obliga a usar esa sección.",
    "👁️ / 🚫 Excluir: saca una sección de las combinaciones automáticas.",
    "⊙ / ⊘ Pausar: deja una materia por fuera sin borrarla.",
    "☆ Favorito: guarda las combinaciones que le interesen.",
    "Para cambiar de combinación, use las flechas ← y → del teclado; en el celular, deslice el calendario o use la barra inferior.",
  ]],
  ["🎓 Plan de la carrera", [
    "Elija el programa, cargue la malla con la clave y suba su informe de avance.",
    "Verá el avance con porcentajes, las materias que faltan, el plan por semestres y el promedio mínimo para evitar la prueba académica.",
    "Ajuste el tope de créditos (general o por semestre), el promedio esperado, la práctica y las materias de énfasis.",
    "Los escenarios guardan sus ajustes para comparar planes.",
  ]],
  ["🧩 Pensum en bloques", [
    "Arrastre un bloque a otro semestre, o tóquelo y use «Mover aquí». Para crear un semestre, llévelo a «+ Nuevo semestre».",
    "Un semestre que queda vacío se elimina y los siguientes corren.",
    "Lo que ponga en el semestre actual queda como «Por inscribir».",
    "«Ocultar las aprobadas» también oculta los semestres pasados.",
    "Las flechas muestran los prerrequisitos; en rojo, los que no se cumplen.",
    "Puede añadir electivas y complementarias propias con código, nombre y créditos.",
  ]],
  ["📅 Del plan al horario", [
    "Pulse «Armar horario» en un semestre del plan o del pensum.",
    "Revise qué materias están en el catálogo. Si alguna no se encuentra, enlácela a mano; el enlace queda recordado.",
    "Al generar, las demás materias cargadas quedan en pausa y puede reactivarlas desde Horarios.",
  ]],
  ["🧰 Otras funciones", [
    "Horario manual: elija las secciones usted mismo y revise los choques.",
    "Compañero: cada uno exporta su horario y, al cargar el otro, se puede ordenar por tiempo libre compartido.",
    "El calendario se puede descargar como imagen PNG.",
    "📚 Biblioteca importa o exporta sus materias en un archivo .txt.",
    "Al abrir el catálogo o una biblioteca: Actualizar cambia profesor, horario, estado y salón sin borrar nada.",
    "Reemplazar clases (nuevo semestre) conserva sus materias y cambia todas sus clases por las del archivo.",
    "🗑 Borrar todo elimina materias y clases. Reemplazar y Borrar todo descargan antes un respaldo.",
  ]],
  ["💾 Sus datos", [
    "Todo se guarda únicamente en este navegador.",
    "Use 💾 para descargar un respaldo y 📂 para restaurarlo en otro equipo o navegador.",
    "El catálogo, la malla y el lector de PDF necesitan internet. Catálogo y malla están cifrados y piden una clave la primera vez.",
    "El informe de avance se lee en su navegador y no se envía a ningún servidor. Sus cursos y notas (sin nombre ni identificación) se recuerdan solo en este navegador; «Olvidar informe» los borra, y no van en el respaldo.",
  ]],
];

export default function HelpModal({ onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d.open) d.showModal();
  }, []);
  const close = () => ref.current.close();

  return (
    // Un clic fuera del contenido llega al propio <dialog> y lo cierra
    <dialog ref={ref} className="ah-help" aria-labelledby="ah-help-title"
      onClose={onClose} onClick={e => { if (e.target === ref.current) close(); }}>
      <div style={{ padding:"18px" }}>
        <h2 id="ah-help-title" style={{ margin:"0 0 5px", fontSize:"15px", color:"var(--amber)" }}>
          ¿Qué hace ArmaHorario?
        </h2>
        <p style={{ margin:"0 0 12px", fontSize:"12px", lineHeight:1.6, color:"var(--text-secondary)" }}>
          Usted indica sus materias y la aplicación genera los horarios sin choques para que elija el mejor.
        </p>
        {TOPICS.map(([title, items], i) => (
          <details key={title} open={i === 0}
            style={{ borderTop:"1px solid var(--border-default)", padding:"9px 0" }}>
            <summary style={{ cursor:"pointer", fontSize:"13px", fontWeight:700 }}>{title}</summary>
            <ul style={{ margin:"7px 0 0", paddingLeft:"20px", fontSize:"12px", lineHeight:1.7,
              color:"var(--text-secondary)" }}>
              {items.map(t => <li key={t}>{t}</li>)}
            </ul>
          </details>
        ))}
        <details style={{ borderTop:"1px solid var(--border-default)", padding:"9px 0" }}>
          <summary style={{ cursor:"pointer", fontSize:"13px", fontWeight:700 }}>📄 Descargar el informe de avance</summary>
          <PasosInforme />
        </details>
        <button type="button" onClick={close}
          style={{ width:"100%", marginTop:"8px", background:"var(--amber)", border:"none", borderRadius:"7px",
            padding:"10px", color:"var(--on-accent)", fontWeight:700, cursor:"pointer",
            fontFamily:"inherit", fontSize:"12px" }}>
          Entendido
        </button>
      </div>
    </dialog>
  );
}
