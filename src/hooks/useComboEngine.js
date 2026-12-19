import { useState, useMemo, useEffect, useDeferredValue } from "react";
import {
  toMin, secKey, computeWeekMask, backtrackCombos,
  puntuarCombos, ordenarCombos, clavesDeOrden, mejoresCombos, fusionarCombos, fmtTime, clashesWithCombo,
  LS_KEYS, loadLS, saveLS, sanitizarLista,
} from "../utils.js";

export function useComboEngine({ subs, prefs, friendSlots, lockedSecs, skipClosed, excludedSecs, disabledSubs }) {
  const [idx, setIdx]               = useState(0);
  const [showOnlyFavs, setShowOnlyFavs] = useState(false);
  const [favorites, setFavorites]   = useState(() => new Set(sanitizarLista(loadLS(LS_KEYS.favorites, []))));
  const [previewElect, setPreviewElect] = useState(null);

  // ── Subconjuntos de materias ───────────────────────────────────────────────
  const coreSubs = useMemo(() =>
    subs.filter(s => s.role !== "elective" && s.sections.length > 0 && !disabledSubs.has(s.id)),
    [subs, disabledSubs]);

  const electSubs = useMemo(() =>
    subs.filter(s => s.role === "elective" && s.sections.length > 0 && !disabledSubs.has(s.id)),
    [subs, disabledSubs]);

  // ── Motor de combinaciones, en tres etapas independientes ───────────────────
  // 1) generar: solo depende de materias, filtros y horario permitido.
  // 2) puntuar: solo depende de lo generado y del amigo.
  // 3) ordenar: solo depende del criterio. Cambiar el criterio ya no regenera ni repuntúa.
  // Las horas se difieren para que escribir en un campo de hora no bloquee la pantalla.
  const lunchOn = prefs.lunchEnabled;
  const minStart = useDeferredValue(prefs.minStart), maxEnd = useDeferredValue(prefs.maxEnd);
  const lunchFromD = useDeferredValue(prefs.lunchFrom), lunchToD = useDeferredValue(prefs.lunchTo);
  const lunchFrom = lunchOn ? lunchFromD : null, lunchTo = lunchOn ? lunchToD : null;

  const genData = useMemo(() => {
    const vacio = { combos: [], exSub: null, truncated: false, agotado: false };
    if (!coreSubs.length) return vacio;
    const minStartMin = toMin(minStart), maxEndMin = toMin(maxEnd);
    const lunchFromMin = lunchOn ? toMin(lunchFrom) : 0;
    const lunchToMin   = lunchOn ? toMin(lunchTo)   : 0;

    const generate = (subjects, maxNodos) => {
      if (!subjects.length) return { combos: [], truncated: false, agotado: false, pools: [] };
      const pools = subjects.map(s => {
        const locked   = lockedSecs[s.id];
        const excluded = new Set(excludedSecs[s.id] || []);
        const base = locked
          ? s.sections.filter(sec => secKey(sec) === locked)
          : s.sections.filter(sec => (!skipClosed || !/cerr/i.test(sec.status)) && !excluded.has(secKey(sec)));
        const inPrefs = base.filter(sec => sec.slots.every(sl => {
          if (toMin(sl.start) < minStartMin || toMin(sl.end) > maxEndMin) return false;
          if (lunchOn && toMin(sl.start) < lunchToMin && toMin(sl.end) > lunchFromMin) return false;
          return true;
        }));
        return inPrefs.map(sec => ({
          ...sec, color: s.color, sName: s.name, credits: s.credits || 0,
          weekMask: computeWeekMask(sec.slots),
        }));
      });
      return { ...backtrackCombos(pools, undefined, maxNodos), pools };
    };

    const all = generate(coreSubs);
    if (all.combos.length > 0) return { combos: all.combos, exSub: null, truncated: all.truncated, agotado: all.agotado, pools: all.pools };
    if (coreSubs.length < 2)  return vacio;

    // Fallback: excluir una materia a la vez y ver cuál genera más combos (sin puntuar ni ordenar en cada intento)
    // El presupuesto de nodos se reparte entre los intentos para que el total siga acotado
    const porIntento = Math.max(100000, Math.floor(1500000 / coreSubs.length));
    let best = { combos: [], sub: null, truncated: false, pools: null }, agotado = all.agotado;
    for (const sub of coreSubs) {
      const c = generate(coreSubs.filter(s => s.id !== sub.id), porIntento);
      agotado ||= c.agotado;
      if (c.combos.length > best.combos.length) best = { combos: c.combos, sub, truncated: c.truncated, pools: c.pools };
    }
    if (best.sub && best.combos.length > 0) return { combos: best.combos, exSub: best.sub, truncated: best.truncated, agotado, pools: best.pools };
    return { ...vacio, agotado };
  }, [coreSubs, minStart, maxEnd, lunchOn, lunchFrom, lunchTo, lockedSecs, skipClosed, excludedSecs]);

  // Si hay más combinaciones que el tope, se buscan además las mejores según el orden elegido
  // y se ponen primero; el resto del recorrido se conserva (favoritas, números de la lista).
  const candidatas = useMemo(() => {
    if (!genData.truncated || !genData.pools) return genData.combos;
    const keys = clavesDeOrden(prefs.sort, prefs.customSortKeys);
    return fusionarCombos(mejoresCombos(genData.pools, keys, friendSlots).combos, genData.combos);
  }, [genData, prefs.sort, prefs.customSortKeys, friendSlots]);

  const scoreData = useMemo(() => puntuarCombos(candidatas, friendSlots), [candidatas, friendSlots]);
  const combos = useMemo(() => ordenarCombos(scoreData.scored, prefs.sort, prefs.customSortKeys),
    [scoreData, prefs.sort, prefs.customSortKeys]);
  const { scoreMap } = scoreData;
  const { exSub, truncated, agotado } = genData;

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
  // Solo vuelve al inicio si cambian las combinaciones o el filtro; quitar una favorita con el filtro activo conserva la posición
  useEffect(() => setIdx(0), [combos, showOnlyFavs]);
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
    combos, scoreMap, exSub, truncated, agotado,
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
