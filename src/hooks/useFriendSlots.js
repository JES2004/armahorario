import { useState } from "react";
import { MAX_ARCHIVO, sanitizarSlots } from "../utils.js";

export function useFriendSlots({ setPrefs }) {
  const [friendSlots, setFriendSlots]       = useState(null);
  const [friendPasteMode, setFriendPasteMode] = useState(false);
  const [friendPasteText, setFriendPasteText] = useState("");
  const [friendPasteMsg, setFriendPasteMsg]   = useState({ text: "", ok: false });

  // ── Helpers internos ───────────────────────────────────────────────────────
  const _applySlots = slots => {
    const limpias = sanitizarSlots(slots);
    if (!limpias.length) return false;
    setFriendSlots(limpias);
    setPrefs(p => ({ ...p, sort: "shared_free" }));
    setFriendPasteMode(false);
    return true;
  };

  // ── Handlers ───────────────────────────────────────────────────────────────
  const importFriend = e => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_ARCHIVO) { alert("El archivo es demasiado grande (máximo 2 MB)."); e.target.value = ""; return; }
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result || "{}");
        if (!(data.v === 1 && Array.isArray(data.slots) && _applySlots(data.slots)))
          alert("Archivo inválido o sin datos de horario.");
      } catch { alert("No se pudo leer el archivo."); }
    };
    reader.readAsText(file, "UTF-8");
    e.target.value = "";
  };

  const pasteFriend = () => {
    setFriendPasteMsg({ text: "", ok: false });
    try {
      const data = JSON.parse(friendPasteText.trim() || "{}");
      if (data.v === 1 && Array.isArray(data.slots) && _applySlots(data.slots)) {
        setFriendPasteText("");
      } else {
        setFriendPasteMsg({ text: "JSON inválido o sin datos de horario.", ok: false });
      }
    } catch {
      setFriendPasteMsg({ text: "No se pudo parsear el JSON. ¿Está completo?", ok: false });
    }
  };

  const removeFriend = () => {
    setFriendSlots(null);
    setPrefs(p => ({ ...p, sort: "compact" }));
    setFriendPasteMode(false);
    setFriendPasteText("");
  };

  const togglePasteMode = () => {
    setFriendPasteMode(p => !p);
    setFriendPasteMsg({ text: "", ok: false });
  };

  const cancelPaste = () => {
    setFriendPasteMode(false);
    setFriendPasteText("");
    setFriendPasteMsg({ text: "", ok: false });
  };

  return {
    friendSlots,
    friendPasteMode, friendPasteText, friendPasteMsg,
    setFriendPasteText, setFriendPasteMsg,
    importFriend, pasteFriend, removeFriend,
    togglePasteMode, cancelPaste,
  };
}
