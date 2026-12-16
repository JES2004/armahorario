import { caja, titulo, etiqueta, campo, boton, botonMini, th, td, Insignia, n2 } from "./planUI.jsx";

// Escenarios guardados y tabla para compararlos.
export default function EscenariosPlan({ escenarios, comparacion, nombre, onNombre, onGuardar, onCargar, onBorrar }) {
  return (
    <div style={caja}>
      <h3 style={titulo}>Escenarios</h3>
      <p style={{ margin: "0 0 8px", fontSize: "11px", lineHeight: 1.6, color: "var(--text-tertiary)" }}>
        Guarde los ajustes actuales (tope, práctica, énfasis, cambios manuales y promedio esperado) para comparar planes, por ejemplo con y sin práctica.
        Solo se guardan los ajustes, nunca los datos del informe.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "flex-end", marginBottom: "10px" }}>
        <label style={etiqueta}>Nombre del escenario
          <input type="text" maxLength={40} placeholder={`Escenario ${escenarios.length + 1}`} value={nombre}
            onChange={e => onNombre(e.target.value)} style={{ ...campo, width: "200px" }} />
        </label>
        <button type="button" style={boton} onClick={onGuardar}>💾 Guardar plan actual</button>
      </div>
      {escenarios.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
          {escenarios.map(e => (
            <span key={e.id} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "4px 8px", borderRadius: "8px", border: "1px solid var(--border-default)", background: "var(--bg-inset)", fontSize: "12px" }}>
              {e.nombre}
              <button type="button" style={botonMini} onClick={() => onCargar(e.ajustes)} aria-label={`Cargar ${e.nombre}`}>Cargar</button>
              <button type="button" style={botonMini} onClick={() => onBorrar(e.id)} aria-label={`Borrar ${e.nombre}`}>Borrar</button>
            </span>
          ))}
        </div>
      )}
      {comparacion.length > 1 && (() => {
        const validos = comparacion.filter(f => f.plan.resumen.errores === 0).map(f => f.plan.resumen.semestres);
        const mejor = validos.length ? Math.min(...validos) : null;
        return (
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", width: "100%", minWidth: "640px" }}>
              <thead><tr>{["Escenario", "Termina", "Semestres", "Carga máxima", "Con recargo", "Práctica", "Promedio mínimo más exigente", "Alertas"].map(h => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {comparacion.map(f => {
                  const r = f.plan.resumen;
                  return (
                    <tr key={f.id}>
                      <td style={{ ...td, fontWeight: 700 }}>{f.nombre}</td>
                      <td style={td}>{r.fin ? `Semestre ${r.fin.numero}${r.fin.periodo ? `, ${r.fin.periodo}` : ""}` : "—"}</td>
                      <td style={td}>{r.semestres} {r.errores === 0 && r.semestres === mejor && <Insignia nivel="ok">Más corto</Insignia>}</td>
                      <td style={td}>{r.cargaMaxima} cr</td>
                      <td style={td}>{r.conRecargo ? `${r.conRecargo} ${r.conRecargo === 1 ? "semestre" : "semestres"}` : "No"}</td>
                      <td style={td}>{r.semestrePractica ? `Semestre ${r.semestrePractica}` : f.plan.practica.hecha ? "Ya hecha" : "No"}</td>
                      <td style={td}>{n2(r.promedioMinimoMaximo)}</td>
                      <td style={td}>{r.errores ? <Insignia nivel="error">{r.errores} {r.errores === 1 ? "error" : "errores"}</Insignia> : <Insignia nivel="ok">Sin errores</Insignia>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })()}
    </div>
  );
}
