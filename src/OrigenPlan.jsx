// Aviso en la pestaña Horarios: de qué semestre del plan vienen las materias
import { botonMini, caja, Aviso } from "./planUI.jsx";

export default function OrigenPlan({ origen, creditosCombo, pausadas, onReactivar, onCerrar }) {
  const { numero, periodo, carga, tope, avisos = [], pendientes = [] } = origen;
  return (
    <div style={{ ...caja, fontSize: "12px", lineHeight: 1.6 }}>
      <strong>🎓 Plan · Semestre {numero}</strong>{periodo ? ` · ${periodo} (estimado)` : ""}
      <div style={{ color: "var(--text-secondary)" }}>
        {carga} créditos en el plan · {creditosCombo} en la combinación mostrada · tope {tope}
      </div>
      {Math.max(carga, creditosCombo) > tope && <Aviso nivel="aviso">Se supera el tope de {tope} créditos de este semestre.</Aviso>}
      {avisos.map(a => <Aviso key={a} nivel="error">{a}</Aviso>)}
      {pendientes.length > 0 && (
        <div style={{ color: "var(--text-tertiary)", fontSize: "11px" }}>Sin incluir: {pendientes.map(p => `${p.nombre} (${p.creditos} cr)`).join(", ")}.</div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "6px" }}>
        {pausadas > 0 && <button type="button" style={botonMini} onClick={onReactivar}>Reactivar {pausadas} {pausadas === 1 ? "materia pausada" : "materias pausadas"}</button>}
        <button type="button" style={botonMini} onClick={onCerrar}>Quitar este aviso</button>
      </div>
    </div>
  );
}
