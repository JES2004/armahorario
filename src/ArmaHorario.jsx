import { useState, useMemo, useEffect, useRef } from "react";
import {
  EMPTY_SF, uid, mergeSections, mergeImport, reemplazarSecciones,
  secKey, siguienteColor, parseBulkHTML, parseFromHTML, parsePeopleSoft, parseLibraryFile,
  exportLibraryTxt, downloadTextFile, separarCodigo, buscarMateria, normalizarCodigo, fetchCatalog, compareByName,
  LS_KEYS, EVENTO_LS_LLENO, loadLS, saveLS, leerVista, guardarVista, MAX_ARCHIVO, sanitizarSubs, sanitizarPrefs, sanitizarProyecto, sanitizarMapaClave, sanitizarMapaLista, sanitizarLista, sanitizarOrigen,
} from "./utils.js";
import { cifrar, descifrar, estaCifrado } from "./cifrado.js";
import { THEME_CSS, initialTheme } from "./theme.js";
import { MOBILE_CSS } from "./mobile.js";
import { useComboEngine }    from "./hooks/useComboEngine.js";
import { useManualSchedule } from "./hooks/useManualSchedule.js";
import { useFriendSlots }    from "./hooks/useFriendSlots.js";
import { useProjectIO }      from "./hooks/useProjectIO.js";
import ExportModal  from "./ExportModal.jsx";
import ProjectModal from "./ProjectModal.jsx";
import HelpModal    from "./HelpModal.jsx";
import KeyModal     from "./KeyModal.jsx";
import MateriasTab  from "./MateriasTab.jsx";
import HorariosTab  from "./HorariosTab.jsx";
import ManualTab    from "./ManualTab.jsx";
import OrigenPlan from "./OrigenPlan.jsx";
import { agregarSecciones } from "./enlace.js";
import PlanificadorTab from "./PlanificadorTab.jsx";

const DEFAULT_PREFS = {
  minStart: "06:00", maxEnd: "22:00", sort: "compact",
  lunchEnabled: false, lunchFrom: "12:00", lunchTo: "13:00",
  customSortKeys: [{ key: "span", dir: "asc" }, { key: "totalDays", dir: "asc" }, { key: "avgStartMin", dir: "asc" }],
};

export default function App() {
  // ── Estado principal ───────────────────────────────────────────────────────
  const [subs, setSubs]           = useState(() => sanitizarSubs(loadLS(LS_KEYS.subs, [])));
  const [prefs, setPrefs]         = useState(() => sanitizarPrefs(loadLS(LS_KEYS.prefs, {}), DEFAULT_PREFS));
  // La pestaña abierta se recuerda para que al recargar no vuelva a Materias
  const [tab, setTab]                 = useState(() => { const t = leerVista().tab; return ["m", "h", "a", "p"].includes(t) ? t : "m"; });
  useEffect(() => { guardarVista({ tab }); }, [tab]);
  const [lsLleno, setLsLleno] = useState(false);
  useEffect(() => {
    const f = () => setLsLleno(true);
    window.addEventListener(EVENTO_LS_LLENO, f);
    return () => window.removeEventListener(EVENTO_LS_LLENO, f);
  }, []);
  const [theme, setTheme]         = useState(initialTheme);
  const [skipClosed, setSkipClosed] = useState(() => { const v = loadLS(LS_KEYS.skipClosed, true); return typeof v === "boolean" ? v : true; });
  const [lockedSecs, setLockedSecs]   = useState(() => sanitizarMapaClave(loadLS(LS_KEYS.locked, {})));
  const [excludedSecs, setExcludedSecs] = useState(() => sanitizarMapaLista(loadLS(LS_KEYS.excluded, {})));
  const [disabledSubs, setDisabledSubs] = useState(() => new Set(sanitizarLista(loadLS(LS_KEYS.disabled, []))));
  // La ayuda se abre sola en la primera visita, si aún no hay materias
  const [showHelp, setShowHelp] = useState(() => !loadLS(LS_KEYS.helpSeen, false) && !sanitizarSubs(loadLS(LS_KEYS.subs, [])).length);
  const closeHelp = () => { setShowHelp(false); saveLS(LS_KEYS.helpSeen, true); };

  // Estado formulario de sección
  const [exp, setExp]           = useState(null);
  const [newName, setNewName]   = useState("");
  const [newCode, setNewCode]   = useState("");
  const [newCredits, setNewCredits] = useState("");
  const [addMsg, setAddMsg]     = useState("");
  const [editSubId, setEditSubId]     = useState(null);
  const [editSubName, setEditSubName] = useState("");
  const [addSecId, setAddSecId]   = useState(null);
  const [editSecId, setEditSecId] = useState(null);
  const [sf, setSf]               = useState(EMPTY_SF);
  const [showImp, setShowImp]     = useState(false);
  const [impText, setImpText]     = useState("");
  const [impMsg, setImpMsg]       = useState({ text: "", ok: false });
  const [bulkSecs, setBulkSecs]   = useState(null);
  const [reImpSubId, setReImpSubId] = useState(null);
  const [reImpText, setReImpText]   = useState("");
  const [reImpMsg, setReImpMsg]     = useState({ text: "", ok: false });
  const [reImpSecs, setReImpSecs]   = useState(null);
  const [txtImport, setTxtImport]   = useState(null);
  const [libraryImport, setLibraryImport] = useState(null);
  const [origen, setOrigen] = useState(() => sanitizarOrigen(loadLS(LS_KEYS.origen, null))); // semestre del plan llevado al generador
  const [libraryMsg, setLibraryMsg]       = useState({ text: "", ok: false });
  const [keyPrompt, setKeyPrompt]         = useState(null); // { error, busy } mientras se pide la clave
  const subsRef = useRef(subs);
  subsRef.current = subs;
  const [exportModal, setExportModal]   = useState(null);
  const [copiedExport, setCopiedExport] = useState(false);

  // ── Refs ───────────────────────────────────────────────────────────────────
  const reImpTimerRef    = useRef(null);
  const copyTimerRef     = useRef(null);
  const viewCombosLenRef = useRef(0);

  useEffect(() => () => {
    if (reImpTimerRef.current) clearTimeout(reImpTimerRef.current);
    if (copyTimerRef.current)  clearTimeout(copyTimerRef.current);
  }, []);

  // ── Custom hooks ───────────────────────────────────────────────────────────
  // Orden: useFriendSlots → useComboEngine → useManualSchedule → useProjectIO
  const friendHook = useFriendSlots({ setPrefs });
  const { friendSlots } = friendHook;

  const comboHook = useComboEngine({
    subs, prefs, friendSlots, lockedSecs, skipClosed, excludedSecs, disabledSubs,
  });

  const manualHook = useManualSchedule({ subs });

  const projectHook = useProjectIO({
    subs, prefs, skipClosed, lockedSecs, excludedSecs,
    favorites: comboHook.favorites,
    manualSel: manualHook.manualSel,
    disabledSubs,
    origenPlan: origen,
    // Todo pasa por sanitizarProyecto: así la restauración se aplica completa o no falla por un campo mal formado
    onRestoreProject: data => {
      const d = sanitizarProyecto(data, DEFAULT_PREFS);
      setSubs(d.subs);
      setPrefs(d.prefs);
      setSkipClosed(d.skipClosed);
      setLockedSecs(d.lockedSecs);
      setExcludedSecs(d.excludedSecs);
      comboHook.setFavorites(new Set(d.favorites));
      manualHook.setManualSel(d.manualSel);
      setDisabledSubs(new Set(d.disabledSubs));
      setOrigen(d.origenPlan);
    },
  });

  // ── Derivados ──────────────────────────────────────────────────────────────
  const displaySubs = useMemo(() =>
    [...subs].sort(compareByName),
    [subs]);

  // Ref para navegación con teclado sin closure stale
  viewCombosLenRef.current = comboHook.viewCombos.length;

  // ── Persistencia LS ────────────────────────────────────────────────────────
  useEffect(() => saveLS(LS_KEYS.subs, subs), [subs]);
  useEffect(() => saveLS(LS_KEYS.origen, origen), [origen]);
  useEffect(() => saveLS(LS_KEYS.prefs, prefs), [prefs]);
  useEffect(() => saveLS(LS_KEYS.skipClosed, skipClosed), [skipClosed]);
  useEffect(() => saveLS(LS_KEYS.locked, lockedSecs), [lockedSecs]);
  useEffect(() => saveLS(LS_KEYS.excluded, excludedSecs), [excludedSecs]);
  useEffect(() => saveLS(LS_KEYS.disabled, Array.from(disabledSubs)), [disabledSubs]);
  useEffect(() => {
    saveLS(LS_KEYS.theme, theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Limpiar materias pausadas que ya no existen
  useEffect(() => {
    setDisabledSubs(prev => {
      const ids = new Set(subs.map(s => s.id));
      const next = new Set([...prev].filter(id => ids.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [subs]);

  // Limpiar anclajes huérfanos al cambiar subs
  useEffect(() => {
    setLockedSecs(prev => {
      const subMap = Object.fromEntries(subs.map(s => [s.id, s]));
      let dirty = false; const next = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!v) continue;
        const sub = subMap[k];
        if (!sub || !sub.sections.some(s => secKey(s) === v)) { dirty = true; continue; }
        next[k] = v;
      }
      return dirty ? next : prev;
    });
  }, [subs]);

  // Limpiar exclusiones huérfanas al cambiar subs
  useEffect(() => {
    setExcludedSecs(prev => {
      const subMap = Object.fromEntries(subs.map(s => [s.id, s]));
      let dirty = false; const next = {};
      for (const [k, v] of Object.entries(prev)) {
        const sub = subMap[k];
        if (!sub) { dirty = true; continue; }
        const filtered = (v || []).filter(id => sub.sections.some(s => secKey(s) === id));
        if (filtered.length !== (v || []).length) dirty = true;
        if (filtered.length) next[k] = filtered;
      }
      return dirty ? next : prev;
    });
  }, [subs]);

  // Navegación por teclado en pestaña Horarios
  useEffect(() => {
    const handler = e => {
      if (tab !== "h") return;
      const tg = e.target.tagName;
      if (tg === "INPUT" || tg === "TEXTAREA" || tg === "SELECT") return;
      if (e.key === "ArrowLeft")  { e.preventDefault(); comboHook.setIdx(p => Math.max(0, p - 1)); }
      if (e.key === "ArrowRight") { e.preventDefault(); comboHook.setIdx(p => Math.min(viewCombosLenRef.current - 1, p + 1)); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [tab]); // setIdx estable; viewCombosLenRef es ref → sin deps adicionales

  // ── Handlers: materias ─────────────────────────────────────────────────────
  const handleAddSub = () => {
    const name = newName.trim(), codigo = normalizarCodigo(newCode.trim());
    if (!name) return setAddMsg("Escriba el nombre de la materia.");
    if (!codigo) return setAddMsg("Escriba el código de la materia: hasta 6 dígitos.");
    if (newCredits === "" || Number(newCredits) > 20) return setAddMsg("Escriba los créditos de la materia: de 0 a 20.");
    const otra = subs.find(s => s.codigo === codigo);
    if (otra) return setAddMsg(`El código ${codigo} ya lo tiene «${otra.name}».`);
    setSubs(p => [...p, { id: uid(), name, codigo, color: siguienteColor(p), sections: [], role: "core", credits: Number(newCredits) }]);
    setNewName(""); setNewCode(""); setNewCredits(""); setAddMsg("");
  };
  const editCode = sub => {
    const texto = window.prompt(`Código de «${sub.name}», hasta 6 dígitos (vacío para quitarlo)`, sub.codigo || "")?.trim();
    if (texto === undefined) return;
    const codigo = normalizarCodigo(texto);
    const otra = codigo && subs.find(s => s.codigo === codigo && s.id !== sub.id);
    if (texto && !codigo) return window.alert("El código debe tener solo números, máximo 6 dígitos.");
    if (otra) return window.alert(`El código ${codigo} ya lo tiene «${otra.name}».`);
    setSubs(p => p.map(s => s.id === sub.id ? { ...s, codigo: codigo || undefined } : s));
  };
  const toggleRole      = (subId, e) => { e.stopPropagation(); setSubs(p => p.map(s => s.id === subId ? { ...s, role: s.role === "elective" ? "core" : "elective" } : s)); };
  const startEditSub    = sub => { setEditSubId(sub.id); setEditSubName(sub.name); };
  const saveSubName     = () => { if (editSubName.trim()) setSubs(p => p.map(s => s.id === editSubId ? { ...s, name: editSubName.trim() } : s)); setEditSubId(null); setEditSubName(""); };
  const handleExpand    = subId => { if (exp !== subId) { closeSecForm(); closeReImp(); } setExp(p => p === subId ? null : subId); };
  const handleDeleteSub    = subId => setSubs(p => p.filter(s => s.id !== subId));
  const handleDeleteSec    = (subId, secId) => setSubs(p => p.map(s => s.id === subId ? { ...s, sections: s.sections.filter(sc => sc.id !== secId) } : s));
  // Alterna manualmente el estado de una sección (ABIERTA <-> CERRADA), útil para
  // actualizar sin tener que re-importar el HTML de PeopleSoft cada vez que cambia.
  const toggleSecStatus    = (subId, secId) => setSubs(p => p.map(s => s.id === subId ? { ...s, sections: s.sections.map(sc => sc.id === secId ? { ...sc, status: /cerr/i.test(sc.status) ? "Abierta" : "Cerrada" } : sc) } : s));
  const handleCreditChange = (subId, v) => setSubs(p => p.map(s => s.id === subId ? { ...s, credits: Math.max(0, parseInt(v) || 0) } : s));
  const toggleDisableSub = subId => setDisabledSubs(prev => { const n = new Set(prev); n.has(subId) ? n.delete(subId) : n.add(subId); return n; });

  // ── Handlers: formulario sección ───────────────────────────────────────────
  const closeSecForm = () => { setAddSecId(null); setEditSecId(null); setSf(EMPTY_SF); setShowImp(false); setImpText(""); setImpMsg({ text: "", ok: false }); setBulkSecs(null); };
  const openAddSec   = subId => { closeReImp(); closeSecForm(); setAddSecId(subId); setExp(subId); };
  const openEditSec  = (subId, sec) => {
    closeReImp(); closeSecForm(); setAddSecId(subId); setExp(subId); setEditSecId(sec.id);
    setSf({ classNbr: sec.classNbr || "", professor: sec.professor || "", classroom: sec.classroom || "", slots: sec.slots.map(s => ({ ...s })), status: sec.status || "" });
  };
  const saveSec = subId => {
    if (!sf.classNbr && !sf.professor && !sf.slots.length) return;
    const target = subs.find(s => s.id === subId); if (!target) return;
    const repetida = sf.classNbr && target.sections.find(sec => sec.classNbr === sf.classNbr && sec.id !== editSecId);
    let sections;
    if (editSecId) {
      if (repetida) { window.alert(`Otra sección de esta materia ya tiene el Nº de clase ${sf.classNbr}.`); return; }
      sections = target.sections.map(sec => sec.id === editSecId ? { id: sec.id, ...sf } : sec);
    } else {
      if (repetida && !window.confirm(`Ya existe la sección #${sf.classNbr}. ¿Actualizarla con estos datos?`)) return;
      const r = mergeSections(target.sections, [sf]);
      if (!r.added && !r.updated) { window.alert("Esa sección ya existe. No se hicieron cambios."); return; }
      sections = r.sections;
    }
    setSubs(p => p.map(s => s.id === subId ? { ...s, sections } : s));
    closeSecForm();
  };
  const addBulk = subId => {
    if (!bulkSecs?.length) return;
    const target = subs.find(s => s.id === subId); if (!target) return;
    const r = mergeSections(target.sections, bulkSecs);
    setSubs(p => p.map(s => s.id === subId ? { ...s, sections: r.sections } : s));
    setImpMsg({ text: `✓ ${resumenImport(r)}.`, ok: true });
    setBulkSecs(null); setShowImp(false); setImpText("");
  };
  const handleDetect = () => {
    setImpMsg({ text: "", ok: false }); setBulkSecs(null);
    if (!impText.trim()) { setImpMsg({ text: "Pega el HTML o texto primero.", ok: false }); return; }
    try {
      const r = parsePeopleSoft(impText);
      if (r.multiple) {
        const v = r.sections.filter(s => s.classNbr || s.slots.length > 0);
        if (!v.length) { setImpMsg({ text: "No se detectaron secciones.", ok: false }); return; }
        setBulkSecs(v);
      } else {
        if (!r.classNbr && !r.professor && !r.slots.length) { setImpMsg({ text: "No se detectaron datos.", ok: false }); return; }
        setSf(f => ({ classNbr: r.classNbr || f.classNbr, professor: r.professor || f.professor, classroom: r.classroom || f.classroom, slots: r.slots.length > 0 ? r.slots : f.slots, status: r.status || f.status }));
        if (!r.slots.length) setImpMsg({ text: "⚠️ Horario no detectado.", ok: false });
        else { setShowImp(false); setImpText(""); setImpMsg({ text: `✓ Importado (${r.slots.length} franja${r.slots.length > 1 ? "s" : ""}).`, ok: true }); }
      }
    } catch { setImpMsg({ text: "Error al procesar.", ok: false }); }
  };
  const updateSlot          = (i, field, val) => setSf(x => { const s = [...x.slots]; s[i] = { ...s[i], [field]: val }; return { ...x, slots: s }; });
  const handleSfFieldChange = (field, val) => setSf(f => ({ ...f, [field]: val }));
  const handleAddSlot       = () => setSf(f => ({ ...f, slots: [...f.slots, { day: "L", start: "07:00", end: "09:00" }] }));
  const handleRemoveSlot    = i => setSf(f => ({ ...f, slots: f.slots.filter((_, j) => j !== i) }));
  const handleToggleShowImp = () => { setShowImp(p => !p); setImpMsg({ text: "", ok: false }); setBulkSecs(null); };
  const handleImpTextChange = v => { setImpText(v); setImpMsg({ text: "", ok: false }); setBulkSecs(null); };
  const handleCancelBulk    = () => { setBulkSecs(null); setImpMsg({ text: "", ok: false }); };

  const resumenImport = r => `secciones nuevas: ${r.added}, actualizadas: ${r.updated}`;

  // ── Handlers: re-importar ──────────────────────────────────────────────────
  const closeReImp = () => {
    if (reImpTimerRef.current) { clearTimeout(reImpTimerRef.current); reImpTimerRef.current = null; }
    setReImpSubId(null); setReImpText(""); setReImpMsg({ text: "", ok: false }); setReImpSecs(null);
  };
  const openReImp  = subId => { closeSecForm(); setReImpSubId(subId); setExp(subId); };
  const handleReImpDetect = () => {
    setReImpMsg({ text: "", ok: false }); setReImpSecs(null);
    if (!reImpText.trim()) { setReImpMsg({ text: "Pega el HTML primero.", ok: false }); return; }
    try {
      const r = parsePeopleSoft(reImpText);
      const v = r.multiple ? r.sections.filter(s => s.classNbr || s.slots.length > 0) : (r.classNbr || r.slots.length > 0 ? [r] : []);
      if (!v.length) { setReImpMsg({ text: "No se detectaron secciones.", ok: false }); return; }
      setReImpSecs(v);
    } catch { setReImpMsg({ text: "Error al procesar.", ok: false }); }
  };
  const doReImp = (subId, mode) => {
    if (!reImpSecs?.length) return;
    const target = subs.find(sub => sub.id === subId); if (!target) return;
    const r = mode === "replace"
      ? { sections: reImpSecs.map(sec => ({ id: uid(), ...sec })) }
      : mergeSections(target.sections, reImpSecs);
    setSubs(p => p.map(sub => sub.id === subId ? { ...sub, sections: r.sections } : sub));
    setReImpMsg({ ok: true, text: mode === "replace"
      ? `✓ ${reImpSecs.length} secciones reemplazadas.`
      : `✓ ${resumenImport(r)}.` });
    setReImpSecs(null); setReImpText("");
    if (reImpTimerRef.current) clearTimeout(reImpTimerRef.current);
    reImpTimerRef.current = setTimeout(() => { reImpTimerRef.current = null; closeReImp(); }, 2000);
  };
  const handleReImpTextChange = v => { setReImpText(v); setReImpMsg({ text: "", ok: false }); setReImpSecs(null); };

  // ── Handlers: anclajes y exclusiones ──────────────────────────────────────
  const toggleLock = (subId, secId) => {
    setLockedSecs(prev => ({ ...prev, [subId]: prev[subId] === secId ? null : secId }));
    setExcludedSecs(prev => {
      const cur = prev[subId] || [];
      if (!cur.includes(secId)) return prev;
      return { ...prev, [subId]: cur.filter(k => k !== secId) };
    });
  };
  const toggleExcludeSec = (subId, secId) => {
    setExcludedSecs(prev => {
      const cur = prev[subId] || [];
      return { ...prev, [subId]: cur.includes(secId) ? cur.filter(k => k !== secId) : [...cur, secId] };
    });
    setLockedSecs(prev => prev[subId] === secId ? { ...prev, [subId]: null } : prev);
  };
  const removeExcludedSec = (subId, secId) => setExcludedSecs(prev => ({ ...prev, [subId]: (prev[subId] || []).filter(k => k !== secId) }));
  const clearExcludedSecs = () => setExcludedSecs({});

  // ── Handlers: importar .txt (uno o varios archivos a la vez) ──────────────
  const handleTxtFile = e => {
    const files = Array.from(e.target.files || []); if (!files.length) return;
    if (files.some(f => f.size > MAX_ARCHIVO)) { alert("Algún archivo supera los 2 MB y no se importó."); e.target.value = ""; return; }
    Promise.all(files.map(file => new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = ev => resolve(ev.target.result || "");
      reader.readAsText(file, "UTF-8");
    }))).then(texts => {
      const items = texts.map(text => {
        const nl   = text.indexOf("\n");
        const { name, codigo } = separarCodigo((nl === -1 ? text : text.substring(0, nl)).replace(/^\s*###/, ""));
        const html = nl === -1 ? "" : text.substring(nl + 1).trim();
        if (!name) return null;
        const sections  = parseBulkHTML(html);
        const finalSecs = sections.length > 0 ? sections : (() => { const s = parseFromHTML(html); return (s.classNbr || s.slots.length) ? [s] : []; })();
        return { name, codigo, sections: finalSecs, existingSub: subs[buscarMateria(subs, { name, codigo })] || null, selected: finalSecs.length > 0 };
      }).filter(Boolean);
      if (!items.length) { alert("Ningún archivo tenía nombre de materia en la primera línea."); return; }
      setTxtImport({ items });
    });
    e.target.value = "";
  };
  const toggleTxtImportItem      = i => setTxtImport(p => ({ items: p.items.map((it, j) => j === i ? { ...it, selected: !it.selected } : it) }));
  const toggleTxtImportSelectAll = () => setTxtImport(p => { const all = p.items.every(it => it.selected || !it.sections.length); return { items: p.items.map(it => it.sections.length ? { ...it, selected: !all } : it) }; });
  const confirmTxtImport = () => {
    if (!txtImport) return;
    const toAdd = txtImport.items.filter(it => it.selected && it.sections.length > 0);
    if (!toAdd.length) return;
    const r = mergeImport(subs, toAdd);
    setSubs(r.subs);
    setLibraryMsg({ text: `✓ .txt importado: ${resumenImport(r)}.`, ok: true });
    setTxtImport(null);
  };

  // ── Handlers: biblioteca ───────────────────────────────────────────────────
  const openLibrary = (text, emptyMsg) => {
    const blocks = parseLibraryFile(text).sort(compareByName);
    if (!blocks.length) { setLibraryMsg({ text: emptyMsg, ok: false }); setLibraryImport(null); return; }
    setLibraryMsg({ text: "", ok: false });
    // subsRef: el catálogo llega de forma asíncrona y las materias pueden haber cambiado
    setLibraryImport({ items: blocks.map(b => ({ ...b, existingSub: subsRef.current[buscarMateria(subsRef.current, b)] || null, selected: true })) });
  };
  const loadCatalog = async clave => {
    setLibraryImport(null);
    setKeyPrompt(p => p && { error: "", busy: true });
    setLibraryMsg({ text: "Consultando el catálogo…", ok: true });
    try {
      const text = await fetchCatalog(clave);
      saveLS(LS_KEYS.dataKey, clave);
      setKeyPrompt(null);
      openLibrary(text, "El catálogo todavía no tiene materias.");
    } catch (e) {
      if (e.name === "OperationError") {
        setLibraryMsg({ text: "", ok: false });
        setKeyPrompt({ error: "Clave incorrecta. Intente de nuevo.", busy: false, retry: loadCatalog });
      } else {
        setKeyPrompt(null);
        setLibraryMsg({ text: "No se pudo cargar el catálogo. Revise su conexión e intente de nuevo.", ok: false });
      }
    }
  };
  const handleCatalog = () => {
    const clave = loadLS(LS_KEYS.dataKey, "");
    if (clave) loadCatalog(clave);
    else setKeyPrompt({ error: "", busy: false, retry: loadCatalog });
  };
  const openLibraryFile = async (content, clave) => {
    const emptyMsg = 'No se detectaron materias. Cada una debe empezar con "### Nombre".';
    if (!estaCifrado(content)) { openLibrary(content, emptyMsg); return; }
    const retry = c => openLibraryFile(content, c);
    if (!clave) { setKeyPrompt({ error: "", busy: false, retry }); return; }
    setKeyPrompt(p => p && { ...p, error: "", busy: true });
    try {
      const text = await descifrar(content.trim(), clave);
      saveLS(LS_KEYS.dataKey, clave);
      setKeyPrompt(null);
      openLibrary(text, emptyMsg);
    } catch (e) {
      if (e.name === "OperationError") setKeyPrompt({ error: "Clave incorrecta. Intente de nuevo.", busy: false, retry });
      else { setKeyPrompt(null); setLibraryMsg({ text: "El archivo cifrado está dañado.", ok: false }); }
    }
  };
  const handleLibraryFile = e => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > MAX_ARCHIVO) { alert("El archivo supera los 2 MB y no se importó."); e.target.value = ""; return; }
    const reader = new FileReader();
    reader.onload = ev => openLibraryFile(ev.target.result || "", loadLS(LS_KEYS.dataKey, ""));
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };
  const toggleLibraryItem      = i => setLibraryImport(p => ({ items: p.items.map((it, j) => j === i ? { ...it, selected: !it.selected } : it) }));
  // Recibe los índices visibles para respetar el filtro del buscador
  const toggleLibrarySelectAll = indices => setLibraryImport(p => {
    const set = new Set(indices);
    const all = p.items.every((it, j) => !set.has(j) || it.selected);
    return { items: p.items.map((it, j) => set.has(j) ? { ...it, selected: !all } : it) };
  });
  const cancelLibraryImport    = () => { setLibraryImport(null); setLibraryMsg({ text: "", ok: false }); };
  const confirmLibraryImport   = () => {
    if (!libraryImport) return;
    const toAdd = libraryImport.items.filter(it => it.selected);
    if (!toAdd.length) return;
    const r = mergeImport(subs, toAdd);
    setSubs(r.subs);
    setLibraryMsg({ text: `✓ ${toAdd.length} materia${toAdd.length > 1 ? "s" : ""} importada${toAdd.length > 1 ? "s" : ""}: ${resumenImport(r)}.`, ok: true });
    setLibraryImport(null);
  };

  // Las materias se quedan; las clases se cambian por las del archivo (la selección no aplica)
  const replaceFromLibrary = () => {
    if (!libraryImport || !subs.length) return;
    const r = reemplazarSecciones(subs, libraryImport.items);
    if (!r.added) { setLibraryMsg({ text: "Ninguna de sus materias está en este archivo; no se cambió nada.", ok: false }); return; }
    if (!window.confirm(
      `Se borrarán las clases de sus ${subs.length} materia(s) y se llenarán con las de este archivo.\n` +
      (r.sinOferta.length ? `\nQuedarán sin clases: ${r.sinOferta.join(", ")}.\n` : "") +
      "\nTambién se quitan anclas, exclusiones, favoritos y horario manual. Antes se descarga un respaldo .json.\n\n¿Continuar?"
    )) return;
    projectHook.downloadBackup();
    setSubs(r.subs);
    setLockedSecs({});
    setExcludedSecs({});
    comboHook.setFavorites(new Set());
    comboHook.resetView();
    manualHook.setManualSel({});
    setExp(null); closeSecForm(); closeReImp();
    setLibraryMsg({ text: `✓ Clases reemplazadas: ${r.added}.${r.sinOferta.length ? ` Sin clases: ${r.sinOferta.join(", ")}.` : ""}`, ok: true });
    setLibraryImport(null);
  };

  // ── Handlers: exportar horario ─────────────────────────────────────────────
  const slotsForExport = combo => combo.flatMap(sec => sec.slots.map(sl => ({
    day: sl.day, start: sl.start, end: sl.end, subject: sec.sName,
    professor: sec.professor || "", classroom: sec.classroom || "",
    classNbr: sec.classNbr || "", credits: sec.credits || 0,
  })));
  const exportSchedule = () => {
    if (!comboHook.viewCombos[comboHook.si]) return;
    setExportModal(JSON.stringify({ v: 1, slots: slotsForExport(comboHook.viewCombos[comboHook.si]) }, null, 2));
  };
  const exportManualSchedule = () => {
    if (!manualHook.manualCombo.length) return;
    setExportModal(JSON.stringify({ v: 1, slots: slotsForExport(manualHook.manualCombo) }, null, 2));
  };
  const copyExport = async () => {
    if (!exportModal) return;
    try {
      await navigator.clipboard.writeText(exportModal);
      setCopiedExport(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => { copyTimerRef.current = null; setCopiedExport(false); }, 2500);
    } catch {}
  };
  const closeExportModal = () => {
    if (copyTimerRef.current) { clearTimeout(copyTimerRef.current); copyTimerRef.current = null; }
    setExportModal(null); setCopiedExport(false);
  };

  // ── Handler: exportar biblioteca ──────────────────────────────────────────
  // Con clave guardada la biblioteca sale cifrada; sin ella (quien no usa el catálogo), en texto plano
  const handleExportLibrary = async () => {
    if (!subs.length) return;
    const txt = exportLibraryTxt(subs);
    const clave = loadLS(LS_KEYS.dataKey, "");
    downloadTextFile("armahorario-biblioteca.txt", clave ? await cifrar(txt, clave) : txt);
    setLibraryMsg({ text: clave ? "✓ Biblioteca exportada cifrada." : "✓ Biblioteca exportada sin cifrar (no hay clave guardada).", ok: true });
  };

  // ── Handlers: horario desde el plan ───────────────────────────────────────
  // Carga las materias del semestre elegido y pone en pausa el resto; anclas, exclusiones y favoritos no se tocan
  const armarHorario = ({ materias, ...info }) => {
    const next = [...subs], usados = new Set();
    for (const m of materias) {
      let i = next.findIndex(s => m.subId ? s.id === m.subId : s.name.toLowerCase() === m.nombre.toLowerCase());
      if (i < 0) i = next.push({ id: uid(), name: m.nombre, color: siguienteColor(next), sections: [], role: "core", credits: 0 }) - 1;
      next[i] = { ...next[i], codigo: m.codigo, credits: m.creditos, role: "core", sections: agregarSecciones(next[i].sections, m.sections) };
      usados.add(next[i].id);
    }
    const nuevas = next.filter(s => !usados.has(s.id) && !disabledSubs.has(s.id)).map(s => s.id);
    setSubs(next);
    setDisabledSubs(prev => {
      const n = new Set([...prev, ...nuevas]);
      usados.forEach(id => n.delete(id));
      return n;
    });
    setOrigen({ ...info, pausadas: [...(origen?.pausadas || []), ...nuevas].filter(id => !usados.has(id)) });
    comboHook.resetView();
    setTab("h");
  };
  const pausadasPlan = (origen?.pausadas || []).filter(id => disabledSubs.has(id) && subs.some(s => s.id === id));
  const reactivarPausadas = () => {
    setDisabledSubs(prev => new Set([...prev].filter(id => !pausadasPlan.includes(id))));
    setOrigen(o => ({ ...o, pausadas: [] }));
  };

  // ── Handler: nuevo semestre ───────────────────────────────────────────────
  // Descarga un respaldo completo y vacía todo lo que depende de las materias.
  // Preferencias, tema y "omitir cerradas" se conservan.
  const handleNewSemester = () => {
    if (!subs.length) return;
    if (!window.confirm(
      `Se eliminarán las ${subs.length} materia(s) cargadas, junto con anclas, exclusiones, favoritos y horario manual.\n\n` +
      "Antes de borrar se descargará un respaldo .json que puede restaurar con el botón 📂.\n\n¿Continuar?"
    )) return;
    projectHook.downloadBackup();
    setSubs([]);
    setLockedSecs({});
    setExcludedSecs({});
    setDisabledSubs(new Set());
    setOrigen(null);
    comboHook.setFavorites(new Set());
    comboHook.resetView();
    manualHook.setManualSel({});
    if (friendSlots) friendHook.removeFriend();
    setExp(null); setNewName(""); setEditSubId(null); setEditSubName("");
    closeSecForm(); closeReImp();
    setTxtImport(null); cancelLibraryImport();
  };

  const INP = { background: "var(--bg-input)", border: "1px solid var(--border-strong)", borderRadius: "6px", padding: "7px 10px", color: "var(--text-primary)", fontSize: "12px", fontFamily: "inherit" };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: "'Outfit','DM Sans',system-ui,sans-serif", backgroundColor: "var(--bg-app)", minHeight: "100vh", color: "var(--text-primary)" }}>
      <style>{`
${THEME_CSS}
*{box-sizing:border-box} input:focus:not(:focus-visible),select:focus:not(:focus-visible),textarea:focus:not(:focus-visible){outline:none}
:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
::-webkit-scrollbar{width:4px;height:4px} ::-webkit-scrollbar-track{background:var(--border-subtle)}
::-webkit-scrollbar-thumb{background:var(--border-strong);border-radius:2px}
button{transition:opacity .12s} button:hover:not(:disabled){opacity:.82}
.sec-card{transition:border-color .12s,background .12s,transform .08s}
.sec-card:hover{transform:translateY(-1px)}
body{transition:background-color .2s}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition-duration:.01ms !important;animation-duration:.01ms !important;scroll-behavior:auto !important}.sec-card:hover{transform:none}}
.ah-help{width:calc(100% - 24px);max-width:520px;max-height:85vh;padding:0;overflow-y:auto;border:1px solid var(--border-strong);border-radius:12px;background:var(--bg-surface);color:var(--text-primary)}
.ah-help::backdrop{background:rgba(0,0,0,0.7)}
${MOBILE_CSS}`}</style>

      {/* Cabecera */}
      <header className="ah-header" style={{ borderBottom: "1px solid var(--border-subtle)", padding: "13px 18px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "17px", fontWeight: 900, letterSpacing: "-0.02em" }}>
            <span style={{ color: "var(--amber)" }}>◈</span> ArmaHorario
          </h1>
          <p style={{ margin: "1px 0 0", fontSize: "10px", color: "var(--text-faint)" }}>Combinador de horarios</p>
        </div>
        <div className="ah-header-actions" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <div className="ah-tabs" style={{ display: "flex", background: "var(--bg-surface)", borderRadius: "7px", padding: "3px", gap: "2px" }}>
            {[["m", "📚 Materias"], ["h", "📅 Horarios"], ["a", "✏️ Manual"], ["p", "🎓 Plan"]].map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)} aria-current={tab === t ? "page" : undefined}
                style={{ padding: "5px 12px", borderRadius: "5px", border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: "11px", fontWeight: 600, backgroundColor: tab === t ? "var(--border-default)" : "transparent", color: tab === t ? "var(--text-primary)" : "var(--text-tertiary)" }}>
                {label}
                {t === "h" && comboHook.combos.length > 0 && (
                  <span style={{ marginLeft: "5px", background: "var(--amber)", color: "var(--on-accent)", borderRadius: "3px", padding: "0 4px", fontSize: "10px", fontWeight: 700 }}>{comboHook.combos.length}</span>
                )}
                {t === "a" && manualHook.manualCombo.length > 0 && (
                  <span style={{ marginLeft: "5px", background: "var(--purple)", color: "var(--on-accent)", borderRadius: "3px", padding: "0 4px", fontSize: "10px", fontWeight: 700 }}>{manualHook.manualCombo.length}</span>
                )}
              </button>
            ))}
          </div>
          <button onClick={() => setShowHelp(true)} title="Qué hace y cómo funciona" aria-label="Ayuda"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "7px 9px", color: "var(--text-muted)", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}>
            ❓
          </button>
          <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")} title={theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "7px 9px", color: "var(--text-muted)", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}>
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          <button onClick={projectHook.openExport} title="Exportar todo tu proyecto (respaldo)"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "7px 9px", color: "var(--text-muted)", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}>💾</button>
          <button onClick={projectHook.openImport} title="Importar un respaldo de proyecto"
            style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "7px 9px", color: "var(--text-muted)", cursor: "pointer", fontSize: "14px", lineHeight: 1 }}>📂</button>
        </div>
      </header>

      {/* Contenido por pestaña */}
      <main className="ah-main" style={{ padding: "14px 18px", maxWidth: "860px", margin: "0 auto" }}>
        {lsLleno && (
          <div role="alert" style={{ background: "var(--bg-surface)", border: "1px solid var(--amber)", borderRadius: "8px", padding: "10px 12px", marginBottom: "12px", fontSize: "13px", color: "var(--text-primary)", display: "flex", gap: "10px", alignItems: "center", justifyContent: "space-between" }}>
            <span>⚠️ El navegador se quedó sin espacio y los últimos cambios no se guardaron. Descarga un respaldo (💾) y borra materias o datos que ya no uses.</span>
            <button onClick={() => setLsLleno(false)} aria-label="Cerrar aviso" style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", fontSize: "16px" }}>×</button>
          </div>
        )}
        {tab === "m" && (
          <MateriasTab
            displaySubs={displaySubs} exSub={comboHook.exSub}
            combosCount={comboHook.combos.length} showGoButton={comboHook.coreSubs.length > 0}
            newName={newName} onNewNameChange={setNewName} onAddSub={handleAddSub}
            newCode={newCode} onNewCodeChange={setNewCode} newCredits={newCredits} onNewCreditsChange={setNewCredits} addMsg={addMsg} onEditCode={editCode}
            onTxtFile={handleTxtFile} txtImport={txtImport}
            onToggleTxtImportItem={toggleTxtImportItem} onToggleTxtImportSelectAll={toggleTxtImportSelectAll}
            onConfirmTxtImport={confirmTxtImport} onCancelTxtImport={() => setTxtImport(null)}
            onLibraryFile={handleLibraryFile} libraryImport={libraryImport} libraryMsg={libraryMsg}
            onToggleLibraryItem={toggleLibraryItem} onToggleLibrarySelectAll={toggleLibrarySelectAll}
            onConfirmLibraryImport={confirmLibraryImport} onReplaceLibrary={replaceFromLibrary} onCancelLibraryImport={cancelLibraryImport}
            onExportLibrary={handleExportLibrary} onLoadCatalog={handleCatalog}
            onNewSemester={handleNewSemester}
            onGoToHorarios={() => setTab("h")}
            disabledSubs={disabledSubs} onToggleDisableSub={toggleDisableSub}
            exp={exp} lockedSecs={lockedSecs} skipClosed={skipClosed}
            excludedSecs={excludedSecs} onToggleExclude={toggleExcludeSec}
            editSubId={editSubId} editSubName={editSubName}
            addSecId={addSecId} editSecId={editSecId}
            sf={sf} showImp={showImp} impText={impText} impMsg={impMsg} bulkSecs={bulkSecs}
            reImpSubId={reImpSubId} reImpText={reImpText} reImpMsg={reImpMsg} reImpSecs={reImpSecs}
            onStartEditSub={startEditSub} onEditSubNameChange={setEditSubName}
            onSaveSubName={saveSubName} onCancelEditSub={() => { setEditSubId(null); setEditSubName(""); }}
            onExpandSub={handleExpand} onToggleRole={toggleRole}
            onDeleteSub={handleDeleteSub} onCreditChange={handleCreditChange}
            onToggleLock={toggleLock} onDeleteSec={handleDeleteSec} onOpenEditSec={openEditSec}
            onToggleSecStatus={toggleSecStatus}
            onOpenAddSec={openAddSec} onCloseSecForm={closeSecForm} onSaveSec={saveSec}
            onToggleShowImp={handleToggleShowImp} onImpTextChange={handleImpTextChange}
            onDetect={handleDetect} onAddBulk={addBulk} onCancelBulk={handleCancelBulk}
            onUpdateSlot={updateSlot} onAddSlot={handleAddSlot} onRemoveSlot={handleRemoveSlot}
            onSfFieldChange={handleSfFieldChange}
            onOpenReImp={openReImp} onCloseReImp={closeReImp}
            onReImpTextChange={handleReImpTextChange}
            onReImpDetect={handleReImpDetect} onDoReImp={doReImp}
            INP={INP}
          />
        )}
        {tab === "h" && origen && (
          <OrigenPlan origen={origen} creditosCombo={comboHook.totalCredits} pausadas={pausadasPlan.length}
            onReactivar={reactivarPausadas} onCerrar={() => setOrigen(null)} />
        )}
        {tab === "h" && (
          <HorariosTab
            subs={subs} coreSubs={comboHook.coreSubs} exSub={comboHook.exSub} truncated={comboHook.truncated} agotado={comboHook.agotado}
            lockedSecs={lockedSecs} onRemoveLockedSec={toggleLock} onClearLockedSecs={() => setLockedSecs({})}
            excludedSecs={excludedSecs} onRemoveExcludedSec={removeExcludedSec} onClearExcludedSecs={clearExcludedSecs}
            prefs={prefs} setPrefs={setPrefs} skipClosed={skipClosed} setSkipClosed={setSkipClosed}
            friendSlots={friendHook.friendSlots} onFriendImport={friendHook.importFriend}
            friendPasteMode={friendHook.friendPasteMode} onToggleFriendPasteMode={friendHook.togglePasteMode}
            friendPasteText={friendHook.friendPasteText} setFriendPasteText={friendHook.setFriendPasteText}
            friendPasteMsg={friendHook.friendPasteMsg} setFriendPasteMsg={friendHook.setFriendPasteMsg}
            onFriendPaste={friendHook.pasteFriend} onCancelFriendPaste={friendHook.cancelPaste}
            onRemoveFriendSlots={friendHook.removeFriend}
            combos={comboHook.combos} viewCombos={comboHook.viewCombos}
            si={comboHook.si} idx={comboHook.idx} setIdx={comboHook.setIdx}
            favorites={comboHook.favorites} isFav={comboHook.isFav} favCount={comboHook.favCount}
            showOnlyFavs={comboHook.showOnlyFavs} onToggleShowOnlyFavs={comboHook.toggleShowOnlyFavs}
            onToggleFav={comboHook.toggleFav}
            electSubs={comboHook.electSubs} previewElect={comboHook.previewElect}
            onTogglePreview={comboHook.togglePreview} fittingElectives={comboHook.fittingElectives}
            totalCredits={comboHook.totalCredits} weeklyMinutes={comboHook.weeklyMinutes}
            avgStart={comboHook.avgStart} freeDays={comboHook.freeDays} noClassroomCount={comboHook.noClassroomCount}
            currentDays={comboHook.currentDays} currentSharedFree={comboHook.currentSharedFree}
            onExportSchedule={exportSchedule} onGoToMaterias={() => setTab("m")}
            INP={INP}
          />
        )}
        {tab === "a" && (
          <ManualTab
            displaySubs={displaySubs}
            manualSel={manualHook.manualSel} manualCombo={manualHook.manualCombo}
            manualClashIds={manualHook.manualClashIds} manualTotalCredits={manualHook.manualTotalCredits}
            onToggleManualSelect={manualHook.toggleManualSelect}
            onDeselectSub={manualHook.deselectSub}
            onClearManualSel={manualHook.clearManualSel}
            wouldClashWith={manualHook.wouldClashWith}
            onExportManual={exportManualSchedule}
            onGoToMaterias={() => setTab("m")}
          />
        )}
        {tab === "p" && <PlanificadorTab subs={subs} skipClosed={skipClosed} onArmar={armarHorario} />}
      </main>

      {exportModal && (
        <ExportModal json={exportModal} copied={copiedExport} onClose={closeExportModal} onCopy={copyExport} />
      )}
      {showHelp && <HelpModal onClose={closeHelp} />}

      {keyPrompt && <KeyModal error={keyPrompt.error} busy={keyPrompt.busy} onSubmit={keyPrompt.retry} onClose={() => setKeyPrompt(null)} />}
      {projectHook.projectModal && (
        <ProjectModal
          mode={projectHook.projectModal} json={projectHook.projectJSON} copied={projectHook.copiedProject}
          onClose={projectHook.closeModal} onCopy={projectHook.copyJSON}
          importText={projectHook.projectImportText} onImportTextChange={projectHook.setProjectImportText}
          onFile={projectHook.handleFile} onDetect={projectHook.detectPaste}
          importData={projectHook.projectImportData} importMsg={projectHook.projectImportMsg}
          onConfirmImport={projectHook.confirmImport}
        />
      )}
    </div>
  );
}
