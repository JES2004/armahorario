import { Component } from "react";
import { LS_KEYS, removeLS } from "./utils.js";

// Evita la pantalla en blanco si un dato guardado o importado rompe la interfaz.
// «Restablecer» borra los datos locales (no el tema ni la clave del catálogo); conviene descargar antes un respaldo si se puede.
export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  restablecer = () => {
    for (const [k, v] of Object.entries(LS_KEYS)) if (k !== "theme" && k !== "dataKey") removeLS(v);
    location.reload();
  };
  render() {
    if (!this.state.error) return this.props.children;
    const btn = { padding: "8px 14px", borderRadius: "6px", border: "1px solid var(--border-strong)", background: "var(--bg-surface)", color: "var(--text-primary)", cursor: "pointer", fontFamily: "inherit" };
    return (
      <div role="alert" style={{ fontFamily: "system-ui,sans-serif", background: "var(--bg-app)", color: "var(--text-primary)", minHeight: "100vh", padding: "32px 16px" }}>
        <div style={{ maxWidth: 480, margin: "0 auto" }}>
          <h1 style={{ fontSize: 18 }}>ArmaHorario encontró un error</h1>
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>Puede deberse a datos guardados o importados con un formato inesperado.</p>
          <pre style={{ fontSize: 11, whiteSpace: "pre-wrap", color: "var(--red)" }}>{String(this.state.error?.message || this.state.error).slice(0, 300)}</pre>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={btn} onClick={() => location.reload()}>Recargar</button>
            <button style={btn} onClick={() => { if (confirm("Se borrarán los datos guardados en este navegador. ¿Continuar?")) this.restablecer(); }}>Restablecer datos locales</button>
          </div>
        </div>
      </div>
    );
  }
}
