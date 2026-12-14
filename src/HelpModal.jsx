import { useEffect, useRef } from "react";

// Guía de uso: qué hace la aplicación y cómo funciona.
const TOPICS = [
  ["🚀 Primeros pasos", [
    "En Materias, escriba el nombre y pulse + Añadir, o cargue materias con 🌐 Catálogo o 📁 .txt.",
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
  ["🧰 Otras funciones", [
    "Horario manual: elija las secciones usted mismo y revise los choques.",
    "Compañero: cada uno exporta su horario y, al cargar el otro, se puede ordenar por tiempo libre compartido.",
    "El calendario se puede descargar como imagen PNG.",
    "📚 Biblioteca importa o exporta sus materias en un archivo .txt.",
    "🗑 Nuevo semestre descarga un respaldo y borra las materias.",
  ]],
  ["💾 Sus datos", [
    "Todo se guarda únicamente en este navegador.",
    "Use 💾 para descargar un respaldo y 📂 para restaurarlo en otro equipo o navegador.",
    "Solo el catálogo necesita internet. Está cifrado y pide una clave la primera vez.",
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
