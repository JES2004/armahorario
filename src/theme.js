// Colores de los temas claro y oscuro, y tema inicial.
// Los fondos de --bg-app se repiten en build.mjs para pintar antes de cargar.
import { LS_KEYS, loadLS } from "./utils.js";

// Tema guardado; si no hay ninguno, el del sistema operativo.
export function initialTheme() {
  const saved = loadLS(LS_KEYS.theme, null);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export const THEME_CSS = `
:root{
  color-scheme:dark;
  --bg-app:#070c14;--bg-deep:#0a0a0a;--bg-inset:#060b12;--bg-input:#0a0f1a;--bg-chip-alt:#0d1420;
  --bg-surface:#0f141d;--border-subtle:#111827;--bg-chip:#1a2030;--border-default:#1f2937;
  --text-faint:#818b9c;--border-strong:#5b6678;--text-tertiary:#8d97a7;--text-secondary:#9ea7b5;
  --text-muted:#b7bec9;--text-light:#d1d5dc;--text-primary:#f0f0f0;
  --on-accent-blue:#000;--on-accent:#000;
  --amber:#f59e0b;--amber-deep:#d97706;--amber-bg:#3a2200;--amber-bg-2:#2a1800;--amber-bg-3:#1e1500;--amber-bg-4:#1a1200;
  --amber-44:#f59e0b44;--amber-55:#f59e0b55;--amber-66:#f59e0b66;--amber-33:#f59e0b33;
  --green:#22c55e;--green-bg:#052010;--green-border:#1e3a2a;--green-border-2:#2d4a3e;--green-border-3:#3a5a4a;
  --green-66:#22c55e66;--green-44:#22c55e44;
  --red:#f87171;--red-bg:#1a0808;--red-bg-2:#160808;--red-border:#3a1010;--red-border-2:#5a1010;--red-border-3:#5a2020;--red-40:#f8717140;
  --purple:#a78bfa;--prof:#c084fc;--purple-bg:#1e1040;--purple-deep-bg:#2d1a6e;
  --purple-44:#a78bfa44;--purple-99:#a78bfa99;--purple-deep-44:#2d1a6e44;
  --blue:#3b82f6;--blue-light:#93c5fd;--blue-bg:#0c1a2e;--blue-bg-2:#1e3a4a;--blue-44:#3b82f644;
  --orange:#fb923c;--yellow:#fbbf24;
  --ink-f59e0b:#f59e0b;--ink-3b82f6:#5895f7;--ink-ec4899:#ef61a7;--ink-22c55e:#22c55e;--ink-a78bfa:#a78bfa;--ink-06b6d4:#06b6d4;--ink-f43f5e:#f65e78;--ink-84cc16:#84cc16;--ink-8b5cf6:#a37ef8;--ink-fb923c:#fb923c;--ink-14b8a6:#14b8a6;--ink-e879f9:#e879f9;--ink-facc15:#facc15;--ink-60a5fa:#60a5fa;--ink-fb7185:#fb7185;--ink-4ade80:#4ade80;
}
:root[data-theme="light"]{
  color-scheme:light;
  --bg-app:#f7f8fa;--bg-deep:#e5e7eb;--bg-inset:#eef1f5;--bg-input:#ffffff;--bg-chip-alt:#eef1f5;
  --bg-surface:#ffffff;--border-subtle:#e5e7eb;--bg-chip:#f1f3f6;--border-default:#d1d5db;
  --text-faint:#5f6877;--border-strong:#858d9b;--text-tertiary:#556070;--text-secondary:#4b5563;
  --text-muted:#374151;--text-light:#4b5563;--text-primary:#0f1419;
  --on-accent-blue:#fff;--on-accent:#fff;
  --amber:#a34a07;--amber-deep:#92400e;--amber-bg:#fef3e2;--amber-bg-2:#fde9c8;--amber-bg-3:#fef9e7;--amber-bg-4:#fde9c8;
  --amber-44:#f59e0b44;--amber-55:#f59e0b55;--amber-66:#f59e0b66;--amber-33:#f59e0b33;
  --green:#137a39;--green-bg:#ecfdf3;--green-border:#bbf7d0;--green-border-2:#c8e6d2;--green-border-3:#b8ddc7;
  --green-66:#22c55e66;--green-44:#22c55e44;
  --red:#b01818;--red-bg:#fef2f2;--red-bg-2:#fde8e8;--red-border:#fecaca;--red-border-2:#fca5a5;--red-border-3:#fca5a5;--red-40:#f8717140;
  --purple:#7c3aed;--prof:#9333ea;--purple-bg:#f3e8ff;--purple-deep-bg:#ede9fe;
  --purple-44:#a78bfa44;--purple-99:#a78bfa99;--purple-deep-44:#2d1a6e44;
  --blue:#2563eb;--blue-light:#1d4ed8;--blue-bg:#eff6ff;--blue-bg-2:#dbeafe;--blue-44:#3b82f644;
  --orange:#a84a0c;--yellow:#854d0e;
  --ink-f59e0b:#8f5c06;--ink-3b82f6:#0a5add;--ink-ec4899:#bd1467;--ink-22c55e:#147538;--ink-a78bfa:#6c3df7;--ink-06b6d4:#047082;--ink-f43f5e:#c40b2b;--ink-84cc16:#4a720c;--ink-8b5cf6:#6f35f4;--ink-fb923c:#a74d03;--ink-14b8a6:#0d7368;--ink-e879f9:#af09c8;--ink-facc15:#806703;--ink-60a5fa:#0761d1;--ink-fb7185:#cd0623;--ink-4ade80:#167739;
}
`;
