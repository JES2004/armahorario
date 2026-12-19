import { useState, useRef, useEffect } from "react";
import { downloadTextFile, MAX_ARCHIVO, sanitizarSubs } from "../utils.js";

export function useProjectIO({
  // Valores actuales para exportación
  subs, prefs, skipClosed, lockedSecs, excludedSecs,
  favorites, manualSel, disabledSubs, origenPlan,
  // Callback que el padre ejecuta para restaurar todo el estado
  onRestoreProject,
}) {
  const [projectModal, setProjectModal]         = useState(null); // null | "export" | "import"
  const [copiedProject, setCopiedProject]       = useState(false);
  const [projectImportText, setProjectImportText] = useState("");
  const [projectImportData, setProjectImportData] = useState(null);
  const [projectImportMsg, setProjectImportMsg]   = useState({ text: "", ok: false });
  const [projectJSON, setProjectJSON]           = useState("");
  const copyTimerRef = useRef(null);

  useEffect(() => () => { if (copyTimerRef.current) clearTimeout(copyTimerRef.current); }, []);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const _parseJSON = raw => {
    setProjectImportMsg({ text: "", ok: false });
    setProjectImportData(null);
    try {
      const data = JSON.parse(raw);
      if (data.v !== 1 || data.type !== "armahorario-project" || !Array.isArray(data.subs)) {
        setProjectImportMsg({ text: "El archivo no es un respaldo válido de ArmaHorario.", ok: false });
        return;
      }
      setProjectImportData({ ...data, subs: sanitizarSubs(data.subs) });
    } catch {
      setProjectImportMsg({ text: "No se pudo leer el JSON. ¿Está completo?", ok: false });
    }
  };

  // ── Handlers ───────────────────────────────────────────────────────────────
  // M1: JSON generado en el momento de abrir el modal → exportedAt preciso
  const buildProjectJSON = () => JSON.stringify({
    v: 1, type: "armahorario-project", exportedAt: new Date().toISOString(),
    subs, prefs, skipClosed, lockedSecs, excludedSecs,
    favorites: Array.from(favorites),
    manualSel,
    disabledSubs: Array.from(disabledSubs),
    origenPlan,
  }, null, 2);

  const openExport = () => {
    setProjectJSON(buildProjectJSON());
    setProjectModal("export");
  };

  const downloadBackup = () => {
    const d = new Date();
    const date = [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map(n => String(n).padStart(2, "0")).join("-");
    downloadTextFile(`armahorario-respaldo-${date}.json`, buildProjectJSON(), "application/json");
  };

  const openImport = () => {
    setProjectModal("import");
    setProjectImportText("");
    setProjectImportData(null);
    setProjectImportMsg({ text: "", ok: false });
  };

  const closeModal = () => {
    if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    setProjectModal(null);
    setCopiedProject(false);
    setProjectImportText("");
    setProjectImportData(null);
    setProjectImportMsg({ text: "", ok: false });
  };

  const copyJSON = async () => {
    try {
      await navigator.clipboard.writeText(projectJSON);
      setCopiedProject(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; setCopiedProject(false); }, 2500);
    } catch { setProjectImportMsg({ text: "No se pudo copiar al portapapeles. Use «Descargar».", ok: false }); }
  };

  const handleFile = e => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > MAX_ARCHIVO) {
      setProjectImportMsg({ text: "El archivo es demasiado grande (máximo 2 MB).", ok: false });
      e.target.value = ""; return;
    }
    const reader = new FileReader();
    reader.onload = ev => _parseJSON(ev.target.result || "");
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const detectPaste = () => {
    const t = projectImportText.trim();
    if (t.length > MAX_ARCHIVO) { setProjectImportMsg({ text: "El texto es demasiado grande (máximo 2 MB).", ok: false }); return; }
    _parseJSON(t);
  };

  const confirmImport = () => {
    if (!projectImportData) return;
    try { onRestoreProject(projectImportData); }
    catch { setProjectImportMsg({ text: "No se pudo restaurar el respaldo.", ok: false }); return; }
    closeModal();
  };

  return {
    projectModal, projectJSON, copiedProject,
    projectImportText, setProjectImportText,
    projectImportData, projectImportMsg,
    openExport, openImport, closeModal, copyJSON,
    handleFile, detectPaste, confirmImport, downloadBackup,
  };
}
