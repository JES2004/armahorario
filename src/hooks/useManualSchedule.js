import { useState, useMemo, useEffect } from "react";
import { secKey, findByKey, clashesWithCombo, toMin, LS_KEYS, loadLS, saveLS, sanitizarMapaClave } from "../utils.js";

export function useManualSchedule({ subs }) {
  const [manualSel, setManualSel] = useState(() => sanitizarMapaClave(loadLS(LS_KEYS.manual, {})));

  // Limpiar entradas que ya no corresponden a secciones existentes
  useEffect(() => {
    setManualSel(prev => {
      const subMap = Object.fromEntries(subs.map(s => [s.id, s]));
      let dirty = false;
      const next = {};
      for (const [k, v] of Object.entries(prev)) {
        const sub = subMap[k];
        if (!sub || !sub.sections.some(s => secKey(s) === v)) { dirty = true; continue; }
        next[k] = v;
      }
      return dirty ? next : prev;
    });
  }, [subs]);

  useEffect(() => saveLS(LS_KEYS.manual, manualSel), [manualSel]);

  // ── Derivados ──────────────────────────────────────────────────────────────
  const manualCombo = useMemo(() =>
    subs.filter(s => manualSel[s.id])
      .map(s => {
        const sec = findByKey(s.sections, manualSel[s.id]);
        return sec ? { ...sec, color: s.color, sName: s.name, credits: s.credits || 0 } : null;
      })
      .filter(Boolean),
    [subs, manualSel]);

  const manualClashIds = useMemo(() => {
    const out = new Set();
    for (let i = 0; i < manualCombo.length; i++)
      for (let j = i + 1; j < manualCombo.length; j++) {
        const a = manualCombo[i], b = manualCombo[j];
        if (a.slots.some(sa => b.slots.some(sb =>
          sa.day === sb.day && toMin(sa.start) < toMin(sb.end) && toMin(sb.start) < toMin(sa.end)
        ))) { out.add(a.id); out.add(b.id); }
      }
    return out;
  }, [manualCombo]);

  const manualTotalCredits = useMemo(() =>
    manualCombo.reduce((acc, sec) => acc + (sec.credits || 0), 0),
    [manualCombo]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const toggleManualSelect = (subId, secId) =>
    setManualSel(p => ({ ...p, [subId]: p[subId] === secId ? null : secId }));

  const deselectSub = subId =>
    setManualSel(p => ({ ...p, [subId]: null }));

  const clearManualSel = () => setManualSel({});

  const wouldClashWith = (subId, sec) => {
    const others = subs
      .filter(s => s.id !== subId && manualSel[s.id])
      .map(s => findByKey(s.sections, manualSel[s.id]))
      .filter(Boolean);
    return clashesWithCombo(sec, others);
  };

  return {
    manualSel, setManualSel,
    manualCombo, manualClashIds, manualTotalCredits,
    toggleManualSelect, deselectSub, clearManualSel, wouldClashWith,
  };
}
