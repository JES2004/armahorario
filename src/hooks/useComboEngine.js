import { useState, useMemo, useEffect } from "react";
import {
  toMin, secKey, computeWeekMask, backtrackCombos,
  sortCombosByScore, fmtTime, clashesWithCombo,
  LS_KEYS, loadLS, saveLS,
} from "../utils.js";

export function useComboEngine({ subs, prefs, friendSlots, lockedSecs, skipClosed, excludedSecs, disabledSubs }) {
  const [idx, setIdx]               = useState(0);
  const [showOnlyFavs, setShowOnlyFavs] = useState(false);
  const [favorites, setFavorites]   = useState(() => new Set(loadLS(LS_KEYS.favorites, [])));
  const [previewElect, setPreviewElect] = useState(null);

  // ── Subconjuntos de materias ───────────────────────────────────────────────
  const coreSubs = useMemo(() =>
    subs.filter(s => s.role !== "elective" && s.sections.length > 0 && !disabledSubs.has(s.id)),
    [subs, disabledSubs]);

  const electSubs = useMemo(() =>
    subs.filter(s => s.role === "elective" && s.sections.length > 0 && !disabledSubs.has(s.id)),
    [subs, disabledSubs]);

  // ── Motor de combinaciones ─────────────────────────────────────────────────
  const comboData = useMemo(() => {
    if (!coreSubs.length) return { combos: [], scoreMap: new Map(), exSub: null, truncated: false };
    const minStartMin = toMin(prefs.minStart), maxEndMin = toMin(prefs.maxEnd);
    const lunchFrom = prefs.lunchEnabled ? toMin(prefs.lunchFrom) : 0;
    const lunchTo   = prefs.lunchEnabled ? toMin(prefs.lunchTo)   : 0;

    const generate = subjects => {
      if (!subjects.length) return { combos: [], scoreMap: new Map(), truncated: false };
      const pools = subjects.map(s => {
        const locked   = lockedSecs[s.id];
        const excluded = new Set(excludedSecs[s.id] || []);
        const base = locked
          ? s.sections.filter(sec => secKey(sec) === locked)
          : s.sections.filter(sec => (!skipClosed || !/cerr/i.test(sec.status)) && !excluded.has(secKey(sec)));
        const inPrefs = base.filter(sec => sec.slots.every(sl => {
          if (toMin(sl.start) < minStartMin || toMin(sl.end) > maxEndMin) return false;
          if (prefs.lunchEnabled && toMin(sl.start) < lunchTo && toMin(sl.end) > lunchFrom) return false;
          return true;
        }));
        return inPrefs.map(sec => ({
          ...sec, color: s.color, sName: s.name, credits: s.credits || 0,
          weekMask: computeWeekMask(sec.slots),
        }));
      });
      const { combos: raw, truncated } = backtrackCombos(pools);
      const { sortedCombos, scoreMap }  = sortCombosByScore(raw, prefs.sort, friendSlots, prefs.customSortKeys);
      return { combos: sortedCombos, scoreMap, truncated };
    };

    const all = generate(coreSubs);
    if (all.combos.length > 0) return { combos: all.combos, scoreMap: all.scoreMap, exSub: null, truncated: all.truncated };
    if (coreSubs.length < 2)  return { combos: [], scoreMap: new Map(), exSub: null, truncated: false };

    // Fallback: excluir una materia a la vez y ver cuál genera más combos
    let best = { combos: [], scoreMap: new Map(), sub: null, truncated: false };
    for (const sub of coreSubs) {
      const c = generate(coreSubs.filter(s => s.id !== sub.id));
      if (c.combos.length > best.combos.length) best = { combos: c.combos, scoreMap: c.scoreMap, sub, truncated: c.truncated };
    }
    if (best.sub && best.combos.length > 0)
      return { combos: best.combos, scoreMap: best.scoreMap, exSub: best.sub, truncated: best.truncated };
    return { combos: [], scoreMap: new Map(), exSub: null, truncated: false };
  }, [coreSubs, prefs, friendSlots, lockedSecs, skipClosed, excludedSecs]);

  const { combos, scoreMap, exSub, truncated } = comboData;

  // ── Vista filtrada (favoritos o todo) ─────────────────────────────────────
  const viewCombos = useMemo(() =>
    showOnlyFavs ? combos.filter(c => favorites.has(scoreMap.get(c)?.key ?? "")) : combos,
    [combos, scoreMap, favorites, showOnlyFavs]);

  // si: índice seguro dentro del rango actual
  const si = viewCombos.length > 0 ? Math.min(idx, viewCombos.length - 1) : 0;

  // ── Métricas del combo visible ─────────────────────────────────────────────
  const totalCredits = useMemo(() =>
    viewCombos[si] ? viewCombos[si].reduce((acc, sec) => acc + (sec.credits || 0), 0) : 0,
    [viewCombos, si]);

  // O(1) desde scoreMap — no recomputa el score al navegar
  const currentScore = useMemo(() =>
    viewCombos[si] ? (scoreMap.get(viewCombos[si])?.score ?? null) : null,
    [viewCombos, si, scoreMap]);

  const weeklyMinutes    = currentScore?.weeklyMinutes ?? 0;
  const avgStart         = fmtTime(currentScore?.avgStartMin);
  const freeDays         = currentScore?.freeDays ?? 0;
  const noClassroomCount = currentScore?.noClassroomCount ?? 0;
  const currentDays      = currentScore?.totalDays ?? 0;
  const currentSharedFree = currentScore?.sharedFree ?? 0;

  // ── Electivas que encajan en el combo actual ───────────────────────────────
  const fittingElectives = useMemo(() => {
    if (!viewCombos[si] || !electSubs.length) return [];
    return electSubs.map(sub => {
      const sections = sub.sections.filter(sec => !clashesWithCombo(sec, viewCombos[si]));
      return sections.length > 0 ? { sub, sections } : null;
    }).filter(Boolean);
  }, [si, viewCombos, electSubs]);

  // ── Favoritos ──────────────────────────────────────────────────────────────
  // O(1) usando scoreMap pre-calculado
  const isFav    = viewCombos[si] ? favorites.has(scoreMap.get(viewCombos[si])?.key ?? "") : false;
  const favCount = useMemo(() =>
    combos.filter(c => favorites.has(scoreMap.get(c)?.key ?? "")).length,
    [combos, scoreMap, favorites]);

  // ── Efectos ────────────────────────────────────────────────────────────────
  useEffect(() => setIdx(0), [viewCombos]);
  useEffect(() => setPreviewElect(null), [idx]);
  useEffect(() => saveLS(LS_KEYS.favorites, Array.from(favorites)), [favorites]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const toggleFav = () => {
    if (!viewCombos[si]) return;
    const key = scoreMap.get(viewCombos[si])?.key;
    if (!key) return;
    setFavorites(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  };

  const toggleShowOnlyFavs = () => { setShowOnlyFavs(p => !p); setIdx(0); };

  const resetView = () => { setShowOnlyFavs(false); setPreviewElect(null); setIdx(0); };

  const togglePreview = (sub, sections) => {
    setPreviewElect(p => {
      if (!p || p.sub.id !== sub.id)
        return { sub, section: { ...sections[0], color: sub.color, sName: sub.name }, sections, secIdx: 0 };
      if (p.secIdx < sections.length - 1) {
        const next = p.secIdx + 1;
        return { sub, section: { ...sections[next], color: sub.color, sName: sub.name }, sections, secIdx: next };
      }
      return null;
    });
  };

  return {
    // Materias
    coreSubs, electSubs,
    // Combos
    combos, scoreMap, exSub, truncated,
    viewCombos, idx, setIdx, si,
    // Favoritos
    favorites, setFavorites, showOnlyFavs, resetView,
    // Preview electiva
    previewElect,
    // Métricas
    totalCredits, currentScore,
    weeklyMinutes, avgStart, freeDays, noClassroomCount,
    currentDays, currentSharedFree,
    fittingElectives, isFav, favCount,
    // Handlers
    toggleFav, toggleShowOnlyFavs, togglePreview,
  };
}
