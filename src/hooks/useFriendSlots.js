import { useState } from "react";

export function useFriendSlots({ setPrefs }) {
  const [friendSlots, setFriendSlots]       = useState(null);
  const [friendPasteMode, setFriendPasteMode] = useState(false);
  const [friendPasteText, setFriendPasteText] = useState("");
  const [friendPasteMsg, setFriendPasteMsg]   = useState({ text: "", ok: false });

  // ── Helpers internos ───────────────────────────────────────────────────────
  const _applySlots = slots => {
    setFriendSlots(slots);
    setPrefs(p => ({ ...p, sort: "shared_free" }));
    setFriendPasteMode(false);
  };

  // ── Handlers ───────────────────────────────────────────────────────────────
  const importFriend = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result || "{}");
        if (data.v === 1 && Array.isArray(data.slots) && data.slots.length > 0)
          _applySlots(data.slots);
        else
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
      if (data.v === 1 && Array.isArray(data.slots) && data.slots.length > 0) {
        _applySlots(data.slots);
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
