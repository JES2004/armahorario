// Estilos y piezas visuales compartidas por la pestaña Plan.

export const n2 = x => (x === null || x === undefined ? "—" : x.toFixed(2).replace(".", ","));
export const caja = { background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "10px", padding: "12px 14px", marginBottom: "12px" };
export const titulo = { margin: "0 0 8px", fontSize: "13px", fontWeight: 800, color: "var(--amber)" };
export const th = { textAlign: "left", padding: "6px 8px", fontSize: "11px", fontWeight: 700, color: "var(--text-tertiary)", borderBottom: "1px solid var(--border-default)", whiteSpace: "nowrap" };
export const td = { padding: "6px 8px", fontSize: "12px", borderBottom: "1px solid var(--border-subtle)", verticalAlign: "top" };
export const boton = { background: "var(--amber)", border: "none", borderRadius: "7px", padding: "8px 14px", color: "var(--on-accent)", fontWeight: 700, cursor: "pointer", fontFamily: "inherit", fontSize: "12px" };
export const campo = { padding: "7px 8px", borderRadius: "7px", border: "1px solid var(--border-default)", background: "var(--bg-input)", color: "inherit", fontFamily: "inherit", fontSize: "12px" };
export const etiqueta = { display: "flex", flexDirection: "column", gap: "3px", fontSize: "11px", color: "var(--text-secondary)" };
export const NIVELES = {
  error: { color: "var(--red)", fondo: "var(--red-bg)", borde: "var(--red-border-2)" },
  aviso: { color: "var(--amber)", fondo: "var(--amber-bg-3)", borde: "var(--amber-44)" },
  ok:    { color: "var(--green)", fondo: "var(--green-bg)", borde: "var(--green-border)" },
};
// Colores de las barras: avance de la carrera y tipo de materia dentro de un semestre
export const AVANCE = { aprobado: "var(--green)", enCurso: "var(--blue)", plan: "var(--amber)", falta: "var(--border-strong)" };
export const COLOR_TIPO = { nucleo: "var(--blue)", prepractica: "var(--orange)", practica: "var(--amber)", enfasis: "var(--purple)", complementarias: "var(--green)", electivas: "var(--yellow)" };
export const NOMBRE_TIPO = { nucleo: "Núcleo", prepractica: "Prepráctica", practica: "Práctica profesional", enfasis: "Énfasis", complementarias: "Complementarias", electivas: "Electivas" };

export const botonMini = { background: "transparent", border: "1px solid var(--border-strong)", borderRadius: "5px", color: "var(--text-secondary)", cursor: "pointer", fontSize: "11px", lineHeight: 1, padding: "2px 5px", fontFamily: "inherit" };


export const Aviso = ({ nivel, children }) => (
  <p role={nivel === "error" ? "alert" : "status"}
    style={{ margin: "0 0 8px", padding: "8px 10px", borderRadius: "7px", fontSize: "12px", lineHeight: 1.5,
      color: NIVELES[nivel].color, background: NIVELES[nivel].fondo, border: `1px solid ${NIVELES[nivel].borde}` }}>
    {children}
  </p>
);
export const Insignia = ({ nivel, children }) => (
  <span style={{ display: "inline-block", padding: "1px 7px", borderRadius: "10px", fontSize: "10px", fontWeight: 700,
    color: NIVELES[nivel].color, background: NIVELES[nivel].fondo, border: `1px solid ${NIVELES[nivel].borde}` }}>{children}</span>
);
export const Dato = ({ rotulo, valor, nivel }) => (
  <div style={{ flex: "1 1 120px", background: "var(--bg-inset)", border: "1px solid var(--border-subtle)", borderRadius: "8px", padding: "8px 10px" }}>
    <div style={{ fontSize: "10px", color: "var(--text-tertiary)" }}>{rotulo}</div>
    <div style={{ fontSize: "17px", fontWeight: 800, color: nivel ? NIVELES[nivel].color : "var(--text-primary)" }}>{valor}</div>
  </div>
);

// Barra apilada: cada segmento es { valor, color, nombre }. Si la suma pasa del total, la escala se ajusta.
export function Barra({ segmentos, total, alto = 12, marca }) {
  const suma = segmentos.reduce((s, x) => s + x.valor, 0);
  const escala = Math.max(total, suma) || 1;
  return (
    <div role="img" aria-label={segmentos.map(s => `${s.nombre} ${s.valor}`).join(", ")}
      style={{ position: "relative", display: "flex", height: `${alto}px`, borderRadius: `${alto / 2}px`, overflow: "hidden",
        background: "var(--bg-inset)", border: "1px solid var(--border-default)" }}>
      {segmentos.filter(s => s.valor > 0).map(s => (
        <div key={s.nombre} title={`${s.nombre}: ${s.valor}`} style={{ width: `${(s.valor / escala) * 100}%`, background: s.color, transition: "width .3s" }} />
      ))}
      {marca && marca < escala && <div title={`Tope normal: ${marca}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${(marca / escala) * 100}%`, width: "2px", background: "var(--text-primary)", opacity: 0.55 }} />}
    </div>
  );
}
export const Leyenda = ({ items }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", margin: "6px 0 0", fontSize: "10px", color: "var(--text-secondary)" }}>
    {items.map(([color, nombre]) => (
      <span key={nombre} style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
        <span style={{ width: "9px", height: "9px", borderRadius: "50%", background: color, display: "inline-block" }} />{nombre}
      </span>
    ))}
  </div>
);
export const LEYENDA_AVANCE = [[AVANCE.aprobado, "Aprobados"], [AVANCE.enCurso, "En curso"], [AVANCE.plan, "En el plan"], [AVANCE.falta, "Sin cubrir"]];

export function Minimo({ p }) {
  return (
    <div style={{ marginTop: "6px", paddingTop: "6px", borderTop: "1px solid var(--border-default)", fontSize: "11px", lineHeight: 1.5,
      color: p.posible ? "var(--text-secondary)" : "var(--red)" }}>
      {p.posible ? <>Promedio mínimo del periodo para evitar la prueba: <strong>{n2(p.minimo)}</strong></> : "No se evita la prueba ni con 5,0 en este periodo."}
    </div>
  );
}
