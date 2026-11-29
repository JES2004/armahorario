export default function StatusBadge({ status, onToggle }) {
  if (!status) return null;
  const closed = /cerr/i.test(status);
  const style = {
    fontSize:"10px", fontWeight:700, padding:"1px 5px", borderRadius:"3px",
    background:closed?"var(--red-border)":"var(--green-bg)",
    color:closed?"var(--red)":"var(--green)",
    border:`1px solid ${closed?"var(--red-border-3)":"var(--green-border)"}`,
  };
  // Sin onToggle: badge de solo lectura, igual que antes (usado en ManualTab/HorariosTab).
  if (!onToggle) return <span style={style}>{closed ? "CERRADA" : "ABIERTA"}</span>;
  // Con onToggle: botón clickeable para alternar manualmente el estado de la sección.
  return (
    <button
      onClick={e => { e.stopPropagation(); onToggle(); }}
      title={closed ? "Marcar como ABIERTA" : "Marcar como CERRADA"}
      style={{ ...style, cursor:"pointer", fontFamily:"inherit", lineHeight:1.4 }}>
      {closed ? "CERRADA" : "ABIERTA"}
    </button>
  );
}
