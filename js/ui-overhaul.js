/* ==========================================================================
   n-gon UI Overhaul Mod (Local-Only)
   - 6-Zone Frosted-Slate HUD (Teammates, Match+Chat, Alerts, Status, Hotbar, Minimap)
   - Integrated Enter Chat + System Events (boss, pvp, down, revive, death only)
   - Idle Fade & Wake triggers
   - Full-Screen 8px Snap-Grid + 10px Magnetic Alignment Layout Editor
   ========================================================================== */
(function (root) {
  "use strict";

  const STORAGE_KEY = "ngon_ui_overhaul_v2";
  const TAU = Math.PI * 2;
  const SYSTEM_KINDS = new Set(["boss", "pvp", "down", "revive", "death"]);
  const CLASS_LABELS = {
    glass_cannon: "Glass Cannon",
    drone_swarm: "Swarm of Drones",
    tank: "Tank",
    vampire: "Vampire",
    ghost: "Ghost",
    gambler: "Gambler",
    sniper: "Sniper",
    medic: "Medic",
  };

  function defaultLayout() {
    return {
      groupStatusHotbar: true,
      idleFade: true,
      panels: {
        teammates: { enabled: true, scale: 100, opacity: 100, xPx: 12, yPx: 12, anchorX: "left", anchorY: "top" },
        matchChat: { enabled: true, scale: 100, opacity: 100, xPx: 12, yPx: 12, anchorX: "right", anchorY: "top" },
        alerts:    { enabled: true, scale: 100, opacity: 100, xPct: 50, yPx: 12, anchorX: "center", anchorY: "top" },
        status:    { enabled: true, scale: 100, opacity: 100, xPx: 12, yPx: 72, anchorX: "left", anchorY: "bottom" },
        hotbar:    { enabled: true, scale: 100, opacity: 100, xPx: 12, yPx: 12, anchorX: "left", anchorY: "bottom" },
        minimap:   { enabled: true, scale: 100, opacity: 100, xPx: 12, yPx: 12, anchorX: "right", anchorY: "bottom" },
      },
    };
  }

  function loadLayout() {
    const base = defaultLayout();
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return base;
      if (typeof parsed.groupStatusHotbar === "boolean") base.groupStatusHotbar = parsed.groupStatusHotbar;
      if (typeof parsed.idleFade === "boolean") base.idleFade = parsed.idleFade;
      if (parsed.panels && typeof parsed.panels === "object") {
        for (const k of Object.keys(base.panels)) {
          const sp = parsed.panels[k];
          if (!sp || typeof sp !== "object") continue;
          const dp = base.panels[k];
          if (typeof sp.enabled === "boolean") dp.enabled = sp.enabled;
          if (Number.isFinite(sp.scale)) dp.scale = Math.max(60, Math.min(140, Math.round(sp.scale)));
          if (Number.isFinite(sp.opacity)) dp.opacity = Math.max(25, Math.min(100, Math.round(sp.opacity)));
          if (Number.isFinite(sp.leftPx)) dp.leftPx = sp.leftPx;
          if (Number.isFinite(sp.topPx)) dp.topPx = sp.topPx;
        }
      }
    } catch (e) {}
    return base;
  }

  let layout = loadLayout();
  function saveLayout() {
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
    } catch (e) {}
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function hpColor(ratio) {
    const r = Math.max(0, Math.min(1, Number(ratio) || 0));
    if (r >= 0.5) {
      const t = (1 - r) * 2;
      const red = Math.round(22 + t * (217 - 22));
      const grn = Math.round(163 + t * (119 - 163));
      const blu = Math.round(74 + t * (6 - 74));
      return `rgb(${red},${grn},${blu})`;
    }
    const t = (0.5 - r) * 2;
    const red = Math.round(217 + t * (220 - 217));
    const grn = Math.round(119 + t * (38 - 119));
    const blu = Math.round(6 + t * (38 - 6));
    return `rgb(${red},${grn},${blu})`;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const mm = Math.floor(s / 60);
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  /* -------------------------------------------------------------- Mod Sync */
  function syncFromMod(explicitOn) {
    const nm = root.ngonMods;
    const mod = nm && nm.byId && nm.byId.ui_overhaul;
    if (mod && mod.cfg) {
      layout.groupStatusHotbar = mod.cfg.groupStatusHotbar !== false;
      layout.idleFade = mod.cfg.idleFade !== false;
      for (const k of ["teammates", "matchChat", "alerts", "status", "hotbar", "minimap"]) {
        const p = layout.panels[k];
        if (!p) continue;
        if (k + "Enabled" in mod.cfg) p.enabled = !!mod.cfg[k + "Enabled"];
        if (Number.isFinite(mod.cfg[k + "Scale"])) p.scale = Math.max(60, Math.min(140, mod.cfg[k + "Scale"]));
        if (Number.isFinite(mod.cfg[k + "Opacity"])) p.opacity = Math.max(25, Math.min(100, mod.cfg[k + "Opacity"]));
      }
      saveLayout();
    }
    if (explicitOn === false && chatOpen) closeChatInput();
    applyPanelStyles();
    syncBodyClass();
  }

  function pushToModCfg() {
    const nm = root.ngonMods;
    const mod = nm && nm.byId && nm.byId.ui_overhaul;
    if (!mod || !mod.cfg) return;
    mod.cfg.groupStatusHotbar = !!layout.groupStatusHotbar;
    mod.cfg.idleFade = !!layout.idleFade;
    for (const k of ["teammates", "matchChat", "alerts", "status", "hotbar", "minimap"]) {
      const p = layout.panels[k];
      if (!p) continue;
      mod.cfg[k + "Enabled"] = !!p.enabled;
      mod.cfg[k + "Scale"] = p.scale;
      mod.cfg[k + "Opacity"] = p.opacity;
    }
    nm.save && nm.save({ localOnlyOnly: true });
    nm.render && nm.render();
  }

  function resetLayout(modArg) {
    const fresh = defaultLayout();
    layout = fresh;
    saveLayout();
    pushToModCfg();
    if (modArg && modArg.cfg) {
      modArg.cfg.groupStatusHotbar = true;
      modArg.cfg.idleFade = true;
      for (const k of ["teammates", "matchChat", "alerts", "status", "hotbar", "minimap"]) {
        modArg.cfg[k + "Enabled"] = true;
        modArg.cfg[k + "Scale"] = 100;
        modArg.cfg[k + "Opacity"] = 100;
      }
    }
    applyPanelStyles();
    if (editorOpen) renderEditorMeta();
  }

  /* --------------------------------------------------------------- State */
  let rootEl = null;
  let editorEl = null;
  let stylesAdded = false;
  let editorOpen = false;
  let chatOpen = false;
  let lastWakeMs = performance.now();
  let lastStatusWakeMs = performance.now();
  let lastHotbarWakeMs = performance.now();
  let lastTeamWakeMs = performance.now();
  let lastChatActivityMs = 0;
  let matchStartMs = performance.now();
  let lastLevelCleared = -1;
  let lastPlayerHp = null;
  let lastPlayerEn = null;
  let lastHbActiveGun = null;
  let lastHbInvSig = "";
  let lastHbActiveAmmo = null;
  const chatLogItems = [];
  const alertsQueue = [];
  const dom = {};

  function isModEnabled() {
    const nm = root.ngonMods;
    const mod = nm && nm.byId && nm.byId.ui_overhaul;
    return !!(mod && (mod.on || (mod.sel && typeof simulation !== "undefined" && !simulation.onTitlePage)));
  }

  function isMatchView() {
    if (typeof simulation === "undefined") return false;
    if (simulation.onTitlePage) return false;
    if (typeof build !== "undefined" && build.isExperimentSelection) return false;
    if (typeof levelEditor !== "undefined" && levelEditor.isActive) return false;
    return true;
  }

  function isActive() {
    return isModEnabled() && isMatchView();
  }

  function wakeHud(zone, nowMs) {
    const now = Number.isFinite(nowMs) ? nowMs : performance.now();
    lastWakeMs = now;
    if (!zone || zone === "all") {
      lastStatusWakeMs = now;
      lastHotbarWakeMs = now;
      lastTeamWakeMs = now;
    } else if (zone === "status") {
      lastStatusWakeMs = now;
    } else if (zone === "hotbar") {
      lastHotbarWakeMs = now;
    } else if (zone === "teammates") {
      lastTeamWakeMs = now;
    }
  }

  function pushChatMessage(sender, text) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return;
    chatLogItems.push({
      type: "chat",
      sender: String(sender || "Player").slice(0, 22),
      text: cleanText.slice(0, 220),
      at: performance.now(),
    });
    if (chatLogItems.length > 24) chatLogItems.shift();
    lastChatActivityMs = performance.now();
    wakeHud();
  }

  const lastSysAt = {};
  function pushSystemEvent(kind, text, opts = {}) {
    const k = String(kind || "").toLowerCase();
    if (!SYSTEM_KINDS.has(k)) return; // strictly boss, pvp, down, revive, death only
    const cleanText = String(text || "").trim();
    if (!cleanText) return;
    const nowMs = performance.now();
    if (nowMs - (lastSysAt[k] || 0) < 650 && opts.dedupe !== false) return;
    lastSysAt[k] = nowMs;
    chatLogItems.push({
      type: "system",
      kind: k,
      text: cleanText.slice(0, 200),
      at: nowMs,
    });
    if (chatLogItems.length > 24) chatLogItems.shift();
    lastChatActivityMs = nowMs;
    wakeHud();
    if (opts.alert !== false) {
      pushAlert(k, opts.title || defaultAlertTitle(k), cleanText, opts.durationMs || 3600);
    }
  }

  function defaultAlertTitle(kind) {
    switch (kind) {
      case "boss": return "Boss Slain";
      case "pvp": return "Elimination";
      case "down": return "Ally Down";
      case "revive": return "Revived";
      case "death": return "Casualty";
      default: return "Alert";
    }
  }

  function pushAlert(kind, title, detail, durationMs = 3500) {
    alertsQueue.unshift({
      kind: kind || "info",
      title: String(title || "Notice"),
      detail: String(detail || ""),
      until: performance.now() + durationMs,
    });
    if (alertsQueue.length > 3) alertsQueue.length = 3;
    wakeHud();
  }

  /* ------------------------------------------------------------------ CSS */
  const HUD_CSS = `
body.ngon-ui-overhaul-active #guns,
body.ngon-ui-overhaul-active #field,
body.ngon-ui-overhaul-active #right-HUD,
body.ngon-ui-overhaul-active #right-HUD-constraint,
body.ngon-ui-overhaul-active #health,
body.ngon-ui-overhaul-active #health-bg,
body.ngon-ui-overhaul-active #defense-bar,
body.ngon-ui-overhaul-active #text-log,
body.ngon-ui-overhaul-active #mp-chat-log {
  display: none !important;
}
#ngon-ui-root {
  position: fixed;
  inset: 0;
  z-index: 8800;
  pointer-events: none;
  display: none;
  --ui-sans: "Plus Jakarta Sans", "Avenir Next", "Segoe UI", "Helvetica Neue", Arial, sans-serif;
  --ui-mono: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
  --ui-accent: #38bdf8;
  font-family: var(--ui-sans);
  color: #f8fafc;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
}
#ngon-ui-root.active,
#ngon-ui-root.editing {
  display: block;
}
#ngon-ui-root * { box-sizing: border-box; }
#ngon-ui-root .ui-panel {
  position: fixed;
  background: rgba(15, 23, 42, 0.58);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 9px;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.18);
  transition: opacity 0.3s ease, transform 0.16s cubic-bezier(0.16, 1, 0.3, 1);
  pointer-events: none;
  user-select: none;
}
#ngon-ui-root.editing .ui-panel {
  pointer-events: auto !important;
  cursor: grab;
  outline: 1.5px dashed rgba(56, 189, 248, 0.72);
  outline-offset: 2px;
}
#ngon-ui-root.editing .ui-panel:active { cursor: grabbing; }
#ngon-ui-root.editing .ui-panel.is-selected {
  outline: 2px solid #38bdf8;
  box-shadow: 0 8px 24px rgba(56, 189, 248, 0.25);
}
#ngon-ui-root .ui-panel.is-hidden { display: none !important; }
#ngon-ui-root.editing .ui-panel.is-disabled-preview { opacity: 0.35 !important; }

/* Zone 1: Compact Smoked-Dark Teammates (Top-Left) */
#ui-zone-teammates {
  width: 214px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ui-tm-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ui-tm-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: #f8fafc;
}
.ui-tm-swatch {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  flex: none;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.45);
}
.ui-tm-name { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ui-tm-meta {
  font-family: var(--ui-mono);
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
  white-space: nowrap;
}
.ui-bar-track {
  width: 100%;
  height: 5.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  overflow: hidden;
}
.ui-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 110ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease;
}
.ui-tm-down {
  font-size: 10.5px;
  font-weight: 700;
  color: #fca5a5;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.ui-tm-rev-track {
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: rgba(248, 113, 113, 0.24);
  overflow: hidden;
}
.ui-tm-rev-fill { height: 100%; background: #38bdf8; }

/* Zone 2: Compact Smoked-Dark Match Header + Chat (Top-Right) */
#ui-zone-matchChat {
  width: 268px;
  padding: 6px 9px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
}
.ui-mc-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}
.ui-mc-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-transform: capitalize;
}
.ui-mc-sub {
  font-family: var(--ui-mono);
  font-size: 11.5px;
  font-weight: 700;
  color: #38bdf8;
  white-space: nowrap;
}
.ui-chat-stream {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  width: 100%;
  max-height: 140px;
  overflow: hidden;
  padding-top: 4px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  transition: opacity 0.3s ease;
}
.ui-chat-msg {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.32;
  color: #e2e8f0;
  text-align: right;
  word-break: break-word;
  padding: 0;
  background: transparent;
}
.ui-chat-tag {
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.03em;
  margin-right: 5px;
}
.ui-chat-msg.sys-boss .ui-chat-tag { color: #fbbf24; }
.ui-chat-msg.sys-pvp .ui-chat-tag { color: #fb7185; }
.ui-chat-msg.sys-down .ui-chat-tag { color: #fb923c; }
.ui-chat-msg.sys-revive .ui-chat-tag { color: #34d399; }
.ui-chat-msg.sys-death .ui-chat-tag { color: #f87171; }
.ui-chat-sender { font-weight: 800; color: #38bdf8; margin-right: 4px; }
.ui-chat-input-wrap { display: none; width: 100%; pointer-events: auto; }
.ui-chat-input-wrap.open { display: block; }
#ui-chat-input {
  width: 100%;
  padding: 6px 9px;
  font-family: var(--ui-sans);
  font-size: 12px;
  font-weight: 600;
  color: #f8fafc;
  background: rgba(15, 23, 42, 0.88);
  border: 1.5px solid #38bdf8;
  border-radius: 6px;
  outline: none;
}
#ui-chat-input::placeholder { color: #94a3b8; }

/* Zone 3: Temporary Alert Banner (Top-Center) */
@keyframes uiAlertEnter {
  from { opacity: 0; transform: translateY(-8px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
#ui-zone-alerts {
  min-width: 220px;
  max-width: min(440px, 48vw);
  padding: 7px 16px;
  text-align: center;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.16);
  animation: uiAlertEnter 180ms cubic-bezier(0.16, 1, 0.3, 1);
}
.ui-al-title { font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #38bdf8; }
.ui-al-body { font-size: 13px; font-weight: 700; color: #f8fafc; margin-top: 1px; }
#ui-zone-alerts.kind-boss .ui-al-title { color: #fbbf24; }
#ui-zone-alerts.kind-down .ui-al-title,
#ui-zone-alerts.kind-death .ui-al-title,
#ui-zone-alerts.kind-pvp .ui-al-title { color: #f87171; }
#ui-zone-alerts.kind-revive .ui-al-title { color: #34d399; }

/* Zone 4: Compact Smoked-Dark Player Status (Bottom-Left, Above Hotbar) */
#ui-zone-status {
  width: 248px;
  padding: 7px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ui-st-bar-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
}
.ui-st-hp-val {
  font-family: var(--ui-mono);
  font-size: 14.5px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.02em;
}
.ui-st-def {
  font-family: var(--ui-mono);
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
  white-space: nowrap;
}
.ui-st-hp-track {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  overflow: hidden;
}
.ui-st-hp-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 110ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease;
}
.ui-st-en-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}
.ui-st-en-fill {
  height: 100%;
  border-radius: 999px;
  background: #38bdf8;
  transition: width 90ms linear;
}
.ui-st-bottom {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ui-st-field { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }
.ui-st-field .ngon-vec-icon {
  width: 18px;
  height: 18px;
  flex: none;
  color: #34d399;
}
.ui-st-field-name {
  font-size: 12px;
  font-weight: 700;
  color: #f1f5f9;
  text-transform: capitalize;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Zone 5: Compact Smoked-Dark 6-Slot Hotbar (Directly Under Health Bar) */
#ui-zone-hotbar {
  padding: 5px 6px;
  display: grid;
  grid-template-columns: repeat(6, 48px);
  gap: 4px;
  pointer-events: auto;
}
.ui-hb-slot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 2px;
  padding: 4px 3px 6px;
  min-height: 54px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 6px;
  cursor: pointer;
  color: #f1f5f9;
  transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease, background-color 160ms ease;
}
.ui-hb-slot::after {
  content: "";
  position: absolute;
  left: 7px;
  right: 7px;
  bottom: 1px;
  height: 2.5px;
  border-radius: 999px;
  background: #38bdf8;
  transform: scaleX(0);
  opacity: 0;
  transition: transform 160ms cubic-bezier(0.16, 1, 0.3, 1), opacity 140ms ease;
}
.ui-hb-slot.is-empty { opacity: 0.4; background: transparent; cursor: default; }
.ui-hb-slot:not(.is-empty):not(.is-active) { opacity: 0.86; }
.ui-hb-slot:not(.is-empty):hover { opacity: 1; background: rgba(255, 255, 255, 0.12); transform: translateY(-1px); }
.ui-hb-slot.is-active {
  opacity: 1;
  background: rgba(56, 189, 248, 0.20);
  transform: translateY(-2px) scale(1.04);
}
.ui-hb-slot.is-active::after {
  transform: scaleX(1);
  opacity: 1;
}
.ui-hb-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  font-family: var(--ui-mono);
  font-size: 10.5px;
  font-weight: 800;
  color: #cbd5e1;
  padding: 0 2px;
}
.ui-hb-slot.is-active .ui-hb-top { color: #38bdf8; }
.ui-hb-ico { display: flex; align-items: center; justify-content: center; min-height: 23px; }
.ui-hb-slot .ngon-vec-icon {
  width: 23px;
  height: 23px;
  flex: none;
  color: #f8fafc;
  transition: color 140ms ease;
}
.ui-hb-slot.is-active .ngon-vec-icon { color: #38bdf8; }
.ui-hb-name {
  width: 100%;
  font-size: 10.5px;
  font-weight: 700;
  color: #e2e8f0;
  text-transform: capitalize;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
  line-height: 1.15;
}
.ui-hb-slot.is-active .ui-hb-name { color: #ffffff; }

/* Zone 6: Borderless Smoked-Dark Smooth Radar Minimap (Bottom-Right) */
#ui-zone-minimap {
  width: 142px;
  height: 142px;
  padding: 0;
  background: transparent;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border: none;
  box-shadow: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
#ui-minimap-canvas {
  width: 142px;
  height: 142px;
  display: block;
  -webkit-mask-image: radial-gradient(circle, #000 58%, rgba(0, 0, 0, 0.78) 76%, transparent 99%);
  mask-image: radial-gradient(circle, #000 58%, rgba(0, 0, 0, 0.78) 76%, transparent 99%);
}

/* Snap-Grid Layout Editor Overlay */
#ngon-layout-editor {
  position: fixed;
  inset: 0;
  z-index: 8790;
  display: none;
  pointer-events: none;
  background-color: rgba(15, 23, 42, 0.14);
  background-image:
    linear-gradient(to right, rgba(8, 145, 178, 0.12) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(8, 145, 178, 0.12) 1px, transparent 1px);
  background-size: 8px 8px;
}
#ngon-layout-editor.open { display: block; }
#ngon-editor-guides { position: fixed; inset: 0; pointer-events: none; z-index: 8810; }
.ui-guide-x { position: fixed; top: 0; bottom: 0; width: 1.5px; background: #0891b2; }
.ui-guide-y { position: fixed; left: 0; right: 0; height: 1.5px; background: #0891b2; }
#ngon-editor-bar {
  position: fixed;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 8900;
  pointer-events: auto;
  display: none;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 10px 14px;
  max-width: min(920px, 94vw);
  background: rgba(250, 252, 253, 0.95);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(15, 23, 42, 0.18);
  border-radius: 10px;
  box-shadow: 0 14px 36px rgba(15, 23, 42, 0.18);
  font-family: "Helvetica", "Arial", sans-serif;
  font-size: 12.5px;
  color: #0f172a;
}
#ngon-editor-bar.open { display: flex; }
#ngon-editor-bar label { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; white-space: nowrap; }
#ngon-editor-bar select, #ngon-editor-bar button {
  padding: 5px 10px;
  border-radius: 6px;
  border: 1px solid rgba(15, 23, 42, 0.22);
  background: #fff;
  color: #0f172a;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
#ngon-editor-bar button.primary { background: #0891b2; color: #fff; border-color: #0891b2; }
#ngon-editor-bar button:hover { filter: brightness(0.95); }
#ngon-editor-bar input[type=range] { width: 84px; accent-color: #0891b2; }
`;

  const DEFAULT_BASE_SIZES = {
    teammates: { w: 214, h: 48 },
    matchChat: { w: 268, h: 36 },
    alerts: { w: 240, h: 48 },
    status: { w: 248, h: 66 },
    hotbar: { w: 320, h: 64 },
    minimap: { w: 142, h: 142 },
  };
  const slotDom = [];
  const lastSlotKey = [];
  const panelStyleCache = {};
  let lastFieldIconName = "";
  let lastTeammatesHtml = "";
  let lastChatHtml = "";
  let lastMmDpr = 0;
  const mmCam = { x: null, y: null };

  function ensureDOM() {
    if (typeof document === "undefined") return;
    if (!stylesAdded) {
      stylesAdded = true;
      const st = document.createElement("style");
      st.id = "ngon-ui-overhaul-style";
      st.textContent = HUD_CSS;
      document.head.appendChild(st);
    }
    if (rootEl) return;

    rootEl = document.createElement("div");
    rootEl.id = "ngon-ui-root";

    rootEl.innerHTML = `
      <div id="ui-zone-teammates" class="ui-panel" data-zone="teammates"></div>
      <div id="ui-zone-matchChat" class="ui-panel" data-zone="matchChat">
        <div class="ui-mc-head">
          <span class="ui-mc-title" id="ui-mc-title">Level 1</span>
          <span class="ui-mc-sub" id="ui-mc-sub">0:00</span>
        </div>
        <div class="ui-chat-stream" id="ui-chat-stream"></div>
        <div class="ui-chat-input-wrap" id="ui-chat-input-wrap">
          <input id="ui-chat-input" type="text" maxlength="200" placeholder="Message or /command (Enter send · Esc close)" autocomplete="off" spellcheck="false" />
        </div>
      </div>
      <div id="ui-zone-alerts" class="ui-panel" data-zone="alerts">
        <div class="ui-al-title" id="ui-al-title">Alert</div>
        <div class="ui-al-body" id="ui-al-body"></div>
      </div>
      <div id="ui-zone-status" class="ui-panel" data-zone="status">
        <div class="ui-st-bar-head">
          <span class="ui-st-hp-val" id="ui-st-hp-txt">100 / 100</span>
          <span class="ui-st-def" id="ui-st-def">0% DEF</span>
        </div>
        <div class="ui-st-hp-track"><div class="ui-st-hp-fill" id="ui-st-hp-fill"></div></div>
        <div class="ui-st-en-track"><div class="ui-st-en-fill" id="ui-st-en-fill"></div></div>
        <div class="ui-st-bottom">
          <div class="ui-st-field"><span id="ui-st-field-ico"></span><span class="ui-st-field-name" id="ui-st-field-name">Field Emitter</span></div>
        </div>
      </div>
      <div id="ui-zone-hotbar" class="ui-panel" data-zone="hotbar"></div>
      <div id="ui-zone-minimap" class="ui-panel" data-zone="minimap">
        <canvas id="ui-minimap-canvas" width="142" height="142"></canvas>
      </div>
    `;
    document.body.appendChild(rootEl);

    for (const k of ["teammates", "matchChat", "alerts", "status", "hotbar", "minimap"]) {
      dom[k] = rootEl.querySelector(`[data-zone="${k}"]`);
    }
    dom.mcTitle = rootEl.querySelector("#ui-mc-title");
    dom.mcSub = rootEl.querySelector("#ui-mc-sub");
    dom.chatStream = rootEl.querySelector("#ui-chat-stream");
    dom.chatWrap = rootEl.querySelector("#ui-chat-input-wrap");
    dom.chatInput = rootEl.querySelector("#ui-chat-input");
    dom.alTitle = rootEl.querySelector("#ui-al-title");
    dom.alBody = rootEl.querySelector("#ui-al-body");
    dom.hpTxt = rootEl.querySelector("#ui-st-hp-txt");
    dom.hpFill = rootEl.querySelector("#ui-st-hp-fill");
    dom.enFill = rootEl.querySelector("#ui-st-en-fill");
    dom.fieldIco = rootEl.querySelector("#ui-st-field-ico");
    dom.fieldName = rootEl.querySelector("#ui-st-field-name");
    dom.defTxt = rootEl.querySelector("#ui-st-def");
    dom.mmCanvas = rootEl.querySelector("#ui-minimap-canvas");
    dom.mmCtx = dom.mmCanvas.getContext("2d");

    // Pre-build 6 persistent hotbar slot DOM nodes so CSS transforms/transitions never reset
    slotDom.length = 0;
    lastSlotKey.length = 0;
    for (let i = 0; i < 6; i++) {
      const slotEl = document.createElement("div");
      slotEl.className = "ui-hb-slot is-empty";
      slotEl.dataset.hbSlot = String(i);
      slotEl.innerHTML = `<div class="ui-hb-top"><span class="ui-hb-idx">${i + 1}</span><span class="ui-hb-ammo">—</span></div><div class="ui-hb-ico"></div><div class="ui-hb-name">Empty</div>`;
      dom.hotbar.appendChild(slotEl);
      slotDom.push({
        root: slotEl,
        ammo: slotEl.querySelector(".ui-hb-ammo"),
        ico: slotEl.querySelector(".ui-hb-ico"),
        name: slotEl.querySelector(".ui-hb-name"),
      });
      lastSlotKey.push("");
    }

    // Hotbar click switches gun
    dom.hotbar.addEventListener("click", (e) => {
      if (editorOpen) return;
      const slot = e.target.closest("[data-hb-slot]");
      if (!slot) return;
      wakeHud("hotbar");
      const idx = parseInt(slot.dataset.hbSlot, 10);
      if (typeof b !== "undefined" && Array.isArray(b.inventory) && b.inventory[idx] !== undefined && typeof simulation !== "undefined") {
        if (!(typeof tech !== "undefined" && (tech.isGunChoice || tech.isGunCycle))) {
          simulation.switchToGunInInventory(idx);
        }
      }
    });

    buildEditorDOM();
    attachChatKeys();
    applyPanelStyles();
  }

  /* ------------------------------------------------- Panel Placement & Clamp */
  function getBaseRectSize(zoneEl, key) {
    const fb = DEFAULT_BASE_SIZES[key] || { w: 200, h: 56 };
    return {
      w: Math.max(44, zoneEl.offsetWidth || parseInt(getComputedStyle(zoneEl).width, 10) || fb.w),
      h: Math.max(24, zoneEl.offsetHeight || parseInt(getComputedStyle(zoneEl).height, 10) || fb.h),
    };
  }

  function resolvePanelXY(key) {
    const p = layout.panels[key];
    const el = dom[key];
    if (!p || !el) return { left: 12, top: 12, w: 200, h: 56, sc: 1 };
    const W = window.innerWidth || 1280;
    const H = window.innerHeight || 720;
    const sc = (p.scale || 100) / 100;
    const base = getBaseRectSize(el, key);
    const w = base.w * sc;
    const h = base.h * sc;
    let left, top;

    if (Number.isFinite(p.leftPx) && Number.isFinite(p.topPx)) {
      left = p.leftPx;
      top = p.topPx;
    } else {
      if (key === "teammates") { left = 12; top = 12; }
      else if (key === "matchChat") { left = W - w - 12; top = 12; }
      else if (key === "alerts") { left = (W - w) / 2; top = 12; }
      else if (key === "hotbar") { left = 12; top = H - h - 12; }
      else if (key === "status") {
        const hbEl = dom.hotbar;
        const hbP = layout.panels.hotbar;
        const hbSc = ((hbP && hbP.scale) || 100) / 100;
        const hbBase = hbEl ? getBaseRectSize(hbEl, "hotbar") : DEFAULT_BASE_SIZES.hotbar;
        const hbH = hbBase.h * hbSc;
        const hbLeft = hbP && Number.isFinite(hbP.leftPx) ? hbP.leftPx : 12;
        const hbTop = hbP && Number.isFinite(hbP.topPx) ? hbP.topPx : (H - hbH - 12);
        left = hbLeft;
        top = hbTop - h - 6;
      } else { left = W - w - 12; top = H - h - 12; }
    }

    left = Math.max(6, Math.min(Math.max(6, W - w - 6), left));
    top = Math.max(6, Math.min(Math.max(6, H - h - 6), top));
    return { left, top, w, h, sc };
  }

  function applyPanelStyles(dimMap) {
    if (!rootEl) return;
    for (const k of ["teammates", "matchChat", "alerts", "status", "hotbar", "minimap"]) {
      const el = dom[k];
      const p = layout.panels[k];
      if (!el || !p) continue;
      const pos = resolvePanelXY(k);
      const l = Math.round(pos.left);
      const t = Math.round(pos.top);
      // Minimap, matchChat header (level name & timer), and alerts never idle-dim
      const dim = (k === "minimap" || k === "matchChat" || k === "alerts" || editorOpen)
        ? 1
        : (dimMap && typeof dimMap[k] === "number" ? dimMap[k] : 1);
      const rawOp = editorOpen && !p.enabled ? 0.35 : (((p.opacity ?? 100) / 100) * dim);
      const op = Math.round(rawOp * 1000) / 1000;
      const sig = `${l}|${t}|${pos.sc}|${op}|${editorOpen ? 1 : 0}|${p.enabled ? 1 : 0}`;
      if (panelStyleCache[k] === sig) continue;
      panelStyleCache[k] = sig;
      el.style.transformOrigin = "top left";
      el.style.left = l + "px";
      el.style.top = t + "px";
      el.style.transform = `scale(${pos.sc})`;
      el.style.opacity = String(op);
      el.classList.toggle("is-disabled-preview", editorOpen && !p.enabled);
    }
  }

  /* --------------------------------------------------------------- Chat Input */
  function openChatInput() {
    if (!dom.chatWrap || !dom.chatInput || chatOpen) return;
    chatOpen = true;
    dom.chatWrap.classList.add("open");
    dom.chatInput.value = "";
    wakeHud();
    if (dom.matchChat) dom.matchChat.style.pointerEvents = "auto";
    setTimeout(() => { try { dom.chatInput.focus(); } catch (e) {} }, 0);
  }

  function closeChatInput() {
    if (!dom.chatWrap || !dom.chatInput) return;
    chatOpen = false;
    dom.chatWrap.classList.remove("open");
    dom.chatInput.blur();
    if (dom.matchChat && !editorOpen) dom.matchChat.style.pointerEvents = "none";
  }

  function submitChat(rawText) {
    const t = String(rawText || "").trim();
    if (!t) return;
    if (t.startsWith("/") && root.ngonMPModes && typeof root.ngonMPModes.handleCommand === "function") {
      if (root.ngonMPModes.handleCommand(t)) return;
    }
    if (root.ngonMP && root.ngonMP.lobby && typeof root.ngonMP.lobby.sendChat === "function") {
      root.ngonMP.lobby.sendChat(t);
    } else {
      pushChatMessage("You", t);
    }
  }

  function attachChatKeys() {
    window.addEventListener("keydown", (e) => {
      if (!isActive() || editorOpen) return;
      if (root.ngonSwapModal && root.ngonSwapModal.isOpen()) return;
      if (chatOpen) {
        e.stopImmediatePropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          const val = dom.chatInput.value;
          closeChatInput();
          submitChat(val);
        } else if (e.key === "Escape") {
          e.preventDefault();
          closeChatInput();
        }
        return;
      }
      if (e.key === "Enter") {
        const tgt = e.target;
        const typing = tgt && (tgt.tagName === "TEXTAREA" || tgt.isContentEditable || (tgt.tagName === "INPUT" && !["button", "submit", "checkbox", "radio", "range", "color", "file"].includes(tgt.type)));
        if (!typing && !(typeof simulation !== "undefined" && simulation.isChoosing)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          openChatInput();
        }
      }
    }, true);
  }

  /* ---------------------------------------------------------- Snap Layout Editor */
  let editorSelectedKey = "status";
  let edBar, edGuides, edSelect, edEnable, edScale, edOpacity, edGroup;

  function buildEditorDOM() {
    editorEl = document.createElement("div");
    editorEl.id = "ngon-layout-editor";
    document.body.appendChild(editorEl);

    edGuides = document.createElement("div");
    edGuides.id = "ngon-editor-guides";
    document.body.appendChild(edGuides);

    edBar = document.createElement("div");
    edBar.id = "ngon-editor-bar";
    edBar.innerHTML = `
      <strong style="color:#0891b2">HUD Layout Editor</strong>
      <label>Panel
        <select id="ui-ed-panel">
          <option value="status">Player Status</option>
          <option value="hotbar">6-Slot Hotbar</option>
          <option value="teammates">Teammates</option>
          <option value="matchChat">Match Info + Chat</option>
          <option value="alerts">Alert Banner</option>
          <option value="minimap">Minimap</option>
        </select>
      </label>
      <label><input type="checkbox" id="ui-ed-en"> Enabled</label>
      <label>Scale <input type="range" id="ui-ed-sc" min="60" max="140" step="5"><span id="ui-ed-sc-v">100%</span></label>
      <label>Opacity <input type="range" id="ui-ed-op" min="25" max="100" step="5"><span id="ui-ed-op-v">96%</span></label>
      <label><input type="checkbox" id="ui-ed-grp"> Group Status + Hotbar</label>
      <button type="button" id="ui-ed-reset">Reset</button>
      <button type="button" class="primary" id="ui-ed-done">Save & Close</button>
    `;
    document.body.appendChild(edBar);

    edSelect = edBar.querySelector("#ui-ed-panel");
    edEnable = edBar.querySelector("#ui-ed-en");
    edScale = edBar.querySelector("#ui-ed-sc");
    edOpacity = edBar.querySelector("#ui-ed-op");
    edGroup = edBar.querySelector("#ui-ed-grp");

    for (const ev of ["mousedown", "pointerdown", "click", "wheel"]) edBar.addEventListener(ev, (e) => e.stopPropagation());

    edSelect.onchange = () => { editorSelectedKey = edSelect.value; renderEditorMeta(); };
    edEnable.onchange = () => {
      layout.panels[editorSelectedKey].enabled = !!edEnable.checked;
      saveLayout(); pushToModCfg(); applyPanelStyles();
    };
    edScale.oninput = () => {
      const val = parseInt(edScale.value, 10) || 100;
      layout.panels[editorSelectedKey].scale = val;
      edBar.querySelector("#ui-ed-sc-v").textContent = val + "%";
      saveLayout(); pushToModCfg(); applyPanelStyles();
    };
    edOpacity.oninput = () => {
      const val = parseInt(edOpacity.value, 10) || 96;
      layout.panels[editorSelectedKey].opacity = val;
      edBar.querySelector("#ui-ed-op-v").textContent = val + "%";
      saveLayout(); pushToModCfg(); applyPanelStyles();
    };
    edGroup.onchange = () => {
      layout.groupStatusHotbar = !!edGroup.checked;
      saveLayout(); pushToModCfg(); applyPanelStyles();
    };
    edBar.querySelector("#ui-ed-reset").onclick = () => resetLayout(root.ngonMods?.byId?.ui_overhaul);
    edBar.querySelector("#ui-ed-done").onclick = () => closeLayoutEditor();

    // Drag with 8px grid snap + 10px magnetic sibling edge/center alignment
    let dragState = null;
    rootEl.addEventListener("pointerdown", (e) => {
      if (!editorOpen) return;
      const panel = e.target.closest(".ui-panel[data-zone]");
      if (!panel) return;
      e.preventDefault();
      e.stopPropagation();
      const key = panel.dataset.zone;
      editorSelectedKey = key;
      renderEditorMeta();

      const linkedKeys = layout.groupStatusHotbar && (key === "status" || key === "hotbar")
        ? ["status", "hotbar"] : [key];

      const startRects = {};
      for (const k of linkedKeys) {
        const r = resolvePanelXY(k);
        startRects[k] = { left: r.left, top: r.top, w: r.w, h: r.h };
      }

      dragState = {
        key,
        linkedKeys,
        startX: e.clientX,
        startY: e.clientY,
        startRects,
        pointerId: e.pointerId,
      };
      try { panel.setPointerCapture(e.pointerId); } catch (err) {}
    });

    window.addEventListener("pointermove", (e) => {
      if (!dragState || !editorOpen) return;
      const W = window.innerWidth || 1280;
      const H = window.innerHeight || 720;
      const dx = e.clientX - dragState.startX;
      const dy = e.clientY - dragState.startY;
      const primary = dragState.startRects[dragState.key];

      // Bounding box across all linked panels
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const k of dragState.linkedKeys) {
        const sr = dragState.startRects[k];
        minX = Math.min(minX, sr.left);
        minY = Math.min(minY, sr.top);
        maxX = Math.max(maxX, sr.left + sr.w);
        maxY = Math.max(maxY, sr.top + sr.h);
      }
      const offLeft = primary.left - minX;
      const offTop = primary.top - minY;
      const offRight = maxX - primary.left;
      const offBottom = maxY - primary.top;

      let nextLeft = Math.round((primary.left + dx) / 8) * 8;
      let nextTop = Math.round((primary.top + dy) / 8) * 8;

      // Magnetic 10px sibling edge/center snap + viewport center snap
      const guidesX = [];
      const guidesY = [];
      const targetsX = [W / 2];
      const targetsY = [H / 2];
      for (const k of Object.keys(layout.panels)) {
        if (dragState.linkedKeys.includes(k)) continue;
        const o = resolvePanelXY(k);
        targetsX.push(o.left, o.left + o.w / 2, o.left + o.w);
        targetsY.push(o.top, o.top + o.h / 2, o.top + o.h);
      }

      let bestDx = 11, snapX = nextLeft, guideX = null;
      for (const tx of targetsX) {
        for (const cand of [nextLeft, nextLeft + primary.w / 2, nextLeft + primary.w]) {
          const diff = tx - cand;
          if (Math.abs(diff) < bestDx) { bestDx = Math.abs(diff); snapX = nextLeft + diff; guideX = tx; }
        }
      }
      if (guideX !== null) { nextLeft = snapX; guidesX.push(guideX); }

      let bestDy = 11, snapY = nextTop, guideY = null;
      for (const ty of targetsY) {
        for (const cand of [nextTop, nextTop + primary.h / 2, nextTop + primary.h]) {
          const diff = ty - cand;
          if (Math.abs(diff) < bestDy) { bestDy = Math.abs(diff); snapY = nextTop + diff; guideY = ty; }
        }
      }
      if (guideY !== null) { nextTop = snapY; guidesY.push(guideY); }

      // Clamp entire group within viewport bounds
      nextLeft = Math.max(6 + offLeft, Math.min(W - 6 - offRight, nextLeft));
      nextTop = Math.max(6 + offTop, Math.min(H - 6 - offBottom, nextTop));

      const appliedDx = nextLeft - primary.left;
      const appliedDy = nextTop - primary.top;
      for (const k of dragState.linkedKeys) {
        layout.panels[k].leftPx = Math.round(dragState.startRects[k].left + appliedDx);
        layout.panels[k].topPx = Math.round(dragState.startRects[k].top + appliedDy);
      }

      edGuides.innerHTML =
        guidesX.map((gx) => `<div class="ui-guide-x" style="left:${Math.round(gx)}px"></div>`).join("") +
        guidesY.map((gy) => `<div class="ui-guide-y" style="top:${Math.round(gy)}px"></div>`).join("");

      applyPanelStyles();
    });

    window.addEventListener("pointerup", () => {
      if (!dragState) return;
      dragState = null;
      edGuides.innerHTML = "";
      saveLayout();
    });

    window.addEventListener("keydown", (e) => {
      if (!editorOpen) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeLayoutEditor();
      }
    }, true);
  }

  function renderEditorMeta() {
    if (!edBar) return;
    const p = layout.panels[editorSelectedKey];
    edSelect.value = editorSelectedKey;
    edEnable.checked = !!p.enabled;
    edScale.value = p.scale;
    edBar.querySelector("#ui-ed-sc-v").textContent = p.scale + "%";
    edOpacity.value = p.opacity;
    edBar.querySelector("#ui-ed-op-v").textContent = p.opacity + "%";
    edGroup.checked = !!layout.groupStatusHotbar;
    for (const k of Object.keys(dom)) {
      if (dom[k] && dom[k].classList) dom[k].classList.toggle("is-selected", k === editorSelectedKey);
    }
  }

  function openLayoutEditor() {
    ensureDOM();
    editorOpen = true;
    closeChatInput();
    rootEl.classList.add("editing");
    editorEl.classList.add("open");
    edBar.classList.add("open");
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    try { document.body.style.cursor = "auto"; } catch (e) {}
    renderEditorMeta();
    renderAll();
    applyPanelStyles();
  }

  function closeLayoutEditor() {
    if (!editorOpen) return;
    editorOpen = false;
    rootEl.classList.remove("editing");
    editorEl.classList.remove("open");
    edBar.classList.remove("open");
    edGuides.innerHTML = "";
    for (const k of Object.keys(dom)) {
      if (dom[k] && dom[k].classList) dom[k].classList.remove("is-selected");
    }
    saveLayout();
    pushToModCfg();
    syncBodyClass();
    renderAll();
  }

  /* --------------------------------------------------------------- Renderers */
  function getMpState() {
    const mp = root.ngonMP;
    const S = mp && mp.S;
    const peers = mp && typeof mp.getPeers === "function" ? mp.getPeers() : [];
    const hasPeers = !!(S && S.inGame && !S.solo && peers.length > 0);
    return { mp, S, peers, hasPeers };
  }

  function syncLevelCleared(nowMs) {
    const lvlCleared = typeof level !== "undefined" ? (level.levelsCleared | 0) : 0;
    if (lvlCleared !== lastLevelCleared) {
      if (lastLevelCleared !== -1) {
        for (let i = alertsQueue.length - 1; i >= 0; i--) {
          if (alertsQueue[i] && alertsQueue[i].kind === "boss") alertsQueue.splice(i, 1);
        }
        for (let i = chatLogItems.length - 1; i >= 0; i--) {
          if (chatLogItems[i] && chatLogItems[i].type === "system" && chatLogItems[i].kind === "boss") {
            chatLogItems.splice(i, 1);
          }
        }
        lastChatHtml = null;
      }
      if (lvlCleared === 0 && lastLevelCleared !== 0) matchStartMs = nowMs;
      lastLevelCleared = lvlCleared;
    }
    return lvlCleared;
  }

  let lastTeammateHpSig = "";
  function renderTeammates(mpInfo, nowMs) {
    const pCfg = layout.panels.teammates;
    const el = dom.teammates;
    const { S, peers, hasPeers } = mpInfo;
    const visible = (pCfg.enabled && hasPeers) || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible) return;

    const list = hasPeers ? peers : (editorOpen ? [
      { name: "Ally Alpha", alive: true, hp: 82, maxHp: 100, modState: { modmenu: { cs: "medic" } }, color: "#0891b2" },
      { name: "Ally Beta", alive: false, downed: true, downLeftMs: 21400, revProgress: 0.45, hp: 0, maxHp: 100, modState: { modmenu: { cs: "tank" } }, color: "#d97706" },
    ] : []);

    let html = "";
    let hpSig = "";
    for (const peer of list) {
      const hp = Math.max(0, Number(peer.hp ?? peer.health ?? 0));
      const maxHp = Math.max(1, Number(peer.maxHp ?? peer.maxHealth ?? 100));
      const ratio = Math.max(0, Math.min(1, hp / maxHp));
      const cs = peer.modState && peer.modState.modmenu && peer.modState.modmenu.cs;
      let badge = CLASS_LABELS[cs] || "";
      if (S && S.room && S.room.mode === "tdm" && peer.team) badge = peer.team === "red" ? "Red" : "Blue";
      const swColor = peer.team === "red" ? "#ef4444" : peer.team === "blue" ? "#3b82f6" : (peer.color || "#0891b2");
      const downed = !!peer.downed || (peer.alive === false && (peer.downLeftMs || 0) > 0);
      const revProg = Math.max(0, Math.min(1, Number(peer.revProgress || 0)));
      const downSec = Math.ceil((peer.downLeftMs || 0) / 1000);
      if (downed || revProg > 0) wakeHud("teammates", nowMs);
      hpSig += `${Math.round(ratio * 100)}|`;

      html += `<div class="ui-tm-row">
        <div class="ui-tm-top">
          <span class="ui-tm-swatch" style="background:${esc(swColor)}"></span>
          <span class="ui-tm-name">${esc(peer.name || "Ally")}</span>
          <span class="ui-tm-meta">${badge ? esc(badge) + " · " : ""}${Math.round(ratio * 100)}%</span>
        </div>
        <div class="ui-bar-track"><div class="ui-bar-fill" style="width:${(ratio * 100).toFixed(1)}%;background:${hpColor(ratio)}"></div></div>
        ${downed ? `<div class="ui-tm-down"><span>Downed · ${downSec}s</span><span>${revProg > 0 ? "Reviving " + Math.round(revProg * 100) + "%" : "Hold F near ally"}</span></div>
          ${revProg > 0 ? `<div class="ui-tm-rev-track"><div class="ui-tm-rev-fill" style="width:${(revProg * 100).toFixed(1)}%"></div></div>` : ""}` : ""}
      </div>`;
    }
    if (lastTeammateHpSig && hpSig !== lastTeammateHpSig && hasPeers) wakeHud("teammates", nowMs);
    lastTeammateHpSig = hpSig;
    if (html !== lastTeammatesHtml) {
      lastTeammatesHtml = html;
      el.innerHTML = html;
    }
  }

  const SYS_TAG_LABELS = { boss: "BOSS", pvp: "PVP", down: "DOWN", revive: "REVIVE", death: "KO" };
  function renderMatchChat(mpInfo, nowMs, chatIdleDim) {
    const pCfg = layout.panels.matchChat;
    const el = dom.matchChat;
    const visible = pCfg.enabled || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible) return;

    const lvlCleared = syncLevelCleared(nowMs);
    const lvlName = root.ngonMods && typeof root.ngonMods.levelName === "function" ? root.ngonMods.levelName() : `Level ${lvlCleared + 1}`;
    const { S, hasPeers } = mpInfo;
    let modeText = fmtTime((nowMs - matchStartMs) / 1000);
    if (hasPeers && root.ngonMPModes && typeof root.ngonMPModes.getModeLabel === "function") {
      modeText = `${root.ngonMPModes.getModeLabel()} · ${modeText}`;
    } else if (S && S.room && S.room.mode && hasPeers) {
      modeText = `${S.room.mode.toUpperCase()} · ${modeText}`;
    }
    const titleStr = `${lvlName} · Stage ${lvlCleared + 1}`;
    if (dom.mcTitle.textContent !== titleStr) dom.mcTitle.textContent = titleStr;
    if (dom.mcSub.textContent !== modeText) dom.mcSub.textContent = modeText;

    const items = editorOpen && !chatLogItems.length
      ? [
          { type: "system", kind: "boss", text: "Chrono-Warden defeated!", at: nowMs },
          { type: "chat", sender: "Player", text: "Ready for next sector.", at: nowMs },
        ]
      : chatLogItems.slice(-5);

    const streamOp = chatOpen || editorOpen ? 1 : Math.round(chatIdleDim * 1000) / 1000;
    dom.chatStream.style.opacity = String(streamOp);
    dom.chatStream.style.display = items.length ? "flex" : "none";
    const cHtml = items.map((it) => {
      if (it.type === "system") {
        const tag = SYS_TAG_LABELS[it.kind] || "EVENT";
        return `<div class="ui-chat-msg sys-${esc(it.kind)}"><span class="ui-chat-tag">${tag}</span>${esc(it.text)}</div>`;
      }
      return `<div class="ui-chat-msg"><span class="ui-chat-sender">${esc(it.sender)}:</span>${esc(it.text)}</div>`;
    }).join("");
    if (cHtml !== lastChatHtml) {
      lastChatHtml = cHtml;
      dom.chatStream.innerHTML = cHtml;
    }
  }

  function renderAlerts(nowMs) {
    const pCfg = layout.panels.alerts;
    const el = dom.alerts;
    while (alertsQueue.length && alertsQueue[0].until < nowMs) alertsQueue.shift();
    const activeAlert = alertsQueue[0] || (editorOpen ? { kind: "boss", title: "Boss Slain", detail: "Sample high-priority alert" } : null);
    const visible = (pCfg.enabled && !!activeAlert) || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible || !activeAlert) {
      if (dom.alTitle.textContent) dom.alTitle.textContent = "";
      if (dom.alBody.textContent) dom.alBody.textContent = "";
      return;
    }
    const nextCls = `ui-panel kind-${activeAlert.kind || "info"}${editorOpen && editorSelectedKey === "alerts" ? " is-selected" : ""}${editorOpen && !pCfg.enabled ? " is-disabled-preview" : ""}`;
    if (el.className !== nextCls) el.className = nextCls;
    if (dom.alTitle.textContent !== activeAlert.title) dom.alTitle.textContent = activeAlert.title;
    if (dom.alBody.textContent !== activeAlert.detail) dom.alBody.textContent = activeAlert.detail;
  }

  function renderStatus(nowMs) {
    const pCfg = layout.panels.status;
    const el = dom.status;
    const visible = pCfg.enabled || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible) return;

    const hp = typeof m !== "undefined" ? Math.max(0, Number(m.health || 0)) : 1;
    const maxHp = typeof m !== "undefined" ? Math.max(0.01, Number(m.maxHealth || 1)) : 1;
    const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
    const en = typeof m !== "undefined" ? Math.max(0, Number(m.energy || 0)) : 1;
    const maxEn = typeof m !== "undefined" ? Math.max(0.01, Number(m.maxEnergy || 1)) : 1;
    const enRatio = Math.max(0, Math.min(1, en / maxEn));

    if (lastPlayerHp !== null && (hp < lastPlayerHp - 0.002 || hp > lastPlayerHp + 0.05)) wakeHud("status", nowMs);
    if (lastPlayerEn !== null && en < lastPlayerEn - 0.004) wakeHud("status", nowMs);
    lastPlayerHp = hp;
    lastPlayerEn = en;

    const hpTxt = `${Math.round(hp * 100)} / ${Math.round(maxHp * 100)}`;
    if (dom.hpTxt.textContent !== hpTxt) dom.hpTxt.textContent = hpTxt;
    dom.hpFill.style.width = `${(hpRatio * 100).toFixed(1)}%`;
    dom.hpFill.style.background = hpColor(hpRatio);
    dom.enFill.style.width = `${(enRatio * 100).toFixed(1)}%`;

    let defPct = 0;
    try {
      if (typeof m !== "undefined" && typeof m.defense === "function") {
        defPct = Math.max(0, Math.min(99, Math.round((1 - m.defense()) * 100)));
      }
    } catch (e) {}
    const tcCls = root.ngonTechClasses;
    let shieldSuffix = "";
    if (tcCls && typeof tcCls.getActiveClassId === "function" && tcCls.getActiveClassId() === "tank" && typeof tcCls.getTankShieldState === "function") {
      const ts = tcCls.getTankShieldState();
      if (ts && ts.max > 0) shieldSuffix = ` · ${Math.round((ts.shield / ts.max) * 100)}% SHD`;
    }
    const defStr = `${defPct}% DEF${shieldSuffix}`;
    if (dom.defTxt.textContent !== defStr) dom.defTxt.textContent = defStr;

    const fu = typeof m !== "undefined" && Array.isArray(m.fieldUpgrades) ? m.fieldUpgrades[m.fieldMode || 0] : null;
    const fName = (fu && fu.name) || "field emitter";
    if (dom.fieldName.textContent !== fName) dom.fieldName.textContent = fName;
    if (fName !== lastFieldIconName) {
      lastFieldIconName = fName;
      dom.fieldIco.innerHTML = root.ngonIcons ? root.ngonIcons.fieldSvg(fName) : "";
    }
  }

  function renderHotbar(nowMs) {
    const pCfg = layout.panels.hotbar;
    const el = dom.hotbar;
    const visible = pCfg.enabled || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible || !slotDom.length) return;

    const inv = typeof b !== "undefined" && Array.isArray(b.inventory) ? b.inventory.slice(0, 6) : [];
    const guns = typeof b !== "undefined" && Array.isArray(b.guns) ? b.guns : [];
    const activeGun = typeof b !== "undefined" ? b.activeGun : null;
    const invSig = inv.join(",");
    const activeGunObj = activeGun !== null && activeGun !== undefined ? guns[activeGun] : null;
    const activeAmmo = activeGunObj ? (activeGunObj.ammo === Infinity ? Infinity : Math.max(0, Math.floor(activeGunObj.ammo || 0))) : null;
    if (lastHbActiveGun !== null && (activeGun !== lastHbActiveGun || invSig !== lastHbInvSig || (activeAmmo !== lastHbActiveAmmo && activeAmmo !== null))) {
      wakeHud("hotbar", nowMs);
    }
    lastHbActiveGun = activeGun;
    lastHbInvSig = invSig;
    lastHbActiveAmmo = activeAmmo;

    for (let i = 0; i < 6; i++) {
      const gunIdx = inv[i];
      const gun = gunIdx !== undefined ? guns[gunIdx] : null;
      const slot = slotDom[i];
      if (!gun) {
        const key = "empty";
        if (lastSlotKey[i] === key) continue;
        lastSlotKey[i] = key;
        slot.root.className = "ui-hb-slot is-empty";
        slot.root.title = "";
        slot.ammo.textContent = "—";
        slot.ico.innerHTML = "";
        slot.name.textContent = "Empty";
      } else {
        const isAct = activeGun === gunIdx;
        const ammoStr = gun.ammo === Infinity ? "∞" : String(Math.max(0, Math.floor(gun.ammo || 0)));
        const key = `${gunIdx}|${isAct ? 1 : 0}|${gun.name}|${ammoStr}`;
        if (lastSlotKey[i] === key) continue;
        const prevGunName = lastSlotKey[i].split("|")[2] || "";
        lastSlotKey[i] = key;
        slot.root.className = `ui-hb-slot${isAct ? " is-active" : ""}`;
        slot.root.title = gun.name || "";
        if (slot.ammo.textContent !== ammoStr) slot.ammo.textContent = ammoStr;
        if (prevGunName !== gun.name) {
          slot.ico.innerHTML = root.ngonIcons ? root.ngonIcons.gunSvg(gun.name) : "";
          slot.name.textContent = gun.name || "";
        }
      }
    }
  }

  function renderMinimap(mpInfo, dt, nowMs) {
    const pCfg = layout.panels.minimap;
    const el = dom.minimap;
    const visible = pCfg.enabled || editorOpen;
    el.classList.toggle("is-hidden", !visible);
    if (!visible || !dom.mmCtx || !dom.mmCanvas) return;

    const S = 142;
    const dpr = typeof window !== "undefined" ? Math.min(2.5, window.devicePixelRatio || 1) : 1;
    if (dpr !== lastMmDpr) {
      lastMmDpr = dpr;
      dom.mmCanvas.width = Math.round(S * dpr);
      dom.mmCanvas.height = Math.round(S * dpr);
    }

    const g = dom.mmCtx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = S / 2;
    const cy = S / 2;
    const sc = 1 / 18;
    const half = cx / sc;
    g.clearRect(0, 0, S, S);

    // Smoked-dark circular radar backdrop + crisp inner range ring
    const grad = g.createRadialGradient(cx, cy, 8, cx, cy, S * 0.5);
    grad.addColorStop(0, "rgba(15, 23, 42, 0.72)");
    grad.addColorStop(0.78, "rgba(15, 23, 42, 0.48)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, S * 0.5, 0, TAU);
    g.fill();

    g.strokeStyle = "rgba(255, 255, 255, 0.16)";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, S * 0.34, 0, TAU);
    g.stroke();

    if (typeof m === "undefined" || !m.pos || typeof map === "undefined" || simulation.onTitlePage) {
      g.beginPath();
      g.arc(cx, cy, 4.4, 0, TAU);
      g.fillStyle = "#38bdf8";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = "#ffffff";
      g.stroke();
      return;
    }

    // Frame-rate-independent smooth camera tracking (non-directional)
    const targetX = m.pos.x;
    const targetY = m.pos.y;
    if (mmCam.x === null || Math.hypot(targetX - mmCam.x, targetY - mmCam.y) > 900) {
      mmCam.x = targetX;
      mmCam.y = targetY;
    } else {
      const k = 1 - Math.exp(-24 * dt);
      mmCam.x += (targetX - mmCam.x) * k;
      mmCam.y += (targetY - mmCam.y) * k;
    }

    const px = mmCam.x;
    const py = mmCam.y;
    const tx = (x) => cx + (x - px) * sc;
    const ty = (y) => cy + (y - py) * sc;
    const vis = (bd) => bd.bounds && !(bd.bounds.max.x < px - half || bd.bounds.min.x > px + half || bd.bounds.max.y < py - half || bd.bounds.min.y > py + half);
    const drawPoly = (arr, fill, stroke) => {
      g.beginPath();
      for (const bd of arr) {
        if (!vis(bd) || !bd.vertices || !bd.vertices.length) continue;
        g.moveTo(tx(bd.vertices[0].x), ty(bd.vertices[0].y));
        for (let i = 1; i < bd.vertices.length; i++) g.lineTo(tx(bd.vertices[i].x), ty(bd.vertices[i].y));
        g.closePath();
      }
      if (stroke) {
        g.lineWidth = 1.25;
        g.strokeStyle = stroke;
        g.stroke();
      }
      g.fillStyle = fill;
      g.fill();
    };
    drawPoly(map, "rgba(226, 232, 240, 0.88)", "rgba(15, 23, 42, 0.45)");
    if (typeof body !== "undefined") drawPoly(body, "rgba(148, 163, 184, 0.62)", null);

    const drawInRangeDot = (wx, wy, color, radius) => {
      const mx = tx(wx), my = ty(wy);
      if (Math.hypot(mx - cx, my - cy) > S * 0.42) return;
      g.beginPath();
      g.arc(mx, my, radius, 0, TAU);
      g.fillStyle = color;
      g.fill();
      g.lineWidth = 1.4;
      g.strokeStyle = "rgba(255, 255, 255, 0.94)";
      g.stroke();
    };

    if (typeof powerUp !== "undefined") {
      for (const p of powerUp) {
        if (!p.position) continue;
        const mx = tx(p.position.x), my = ty(p.position.y);
        if (Math.hypot(mx - cx, my - cy) > S * 0.45) continue;
        g.beginPath(); g.arc(mx, my, 2.3, 0, TAU);
        g.fillStyle = p.color || "#38bdf8"; g.fill();
      }
    }
    if (typeof mob !== "undefined") {
      const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.008);
      for (const mb of mob) {
        if (!mb.alive || mb.isMobBullet || mb.isGhost) continue;
        const mx = tx(mb.position.x), my = ty(mb.position.y);
        if (Math.hypot(mx - cx, my - cy) > S * 0.45) continue;
        if (mb.isBoss) {
          g.beginPath(); g.arc(mx, my, 5.2 + pulse * 2.2, 0, TAU);
          g.strokeStyle = "rgba(248, 113, 113, 0.5)"; g.lineWidth = 1.2; g.stroke();
        }
        g.beginPath(); g.arc(mx, my, mb.isBoss ? 4.0 : 2.4, 0, TAU);
        g.fillStyle = mb.isBoss ? "#ef4444" : "#f87171"; g.fill();
        g.lineWidth = 0.9; g.strokeStyle = "rgba(15, 23, 42, 0.85)"; g.stroke();
      }
    }
    // Exit dot shown only when in range (no off-screen directional arrow)
    if (typeof level !== "undefined" && level.exit && Number.isFinite(level.exit.x) && Number.isFinite(level.exit.y)) {
      drawInRangeDot(level.exit.x + 50, level.exit.y, "#38bdf8", 4.2);
    }
    if (mpInfo.hasPeers) {
      for (const p of mpInfo.peers) {
        const pos = p.cur || p.position;
        if (!pos) continue;
        const col = p.team === "red" ? "#ef4444" : p.team === "blue" ? "#3b82f6" : "#34d399";
        drawInRangeDot(pos.x, pos.y, col, 3.6);
      }
    }

    // Clean non-directional circular player dot (no facing pointer)
    const playerX = tx(targetX);
    const playerY = ty(targetY);
    g.beginPath();
    g.arc(playerX, playerY, 4.4, 0, TAU);
    g.fillStyle = "#38bdf8";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "#ffffff";
    g.stroke();
  }

  function syncBodyClass() {
    if (typeof document === "undefined" || !document.body) return;
    const on = isActive();
    document.body.classList.toggle("ngon-ui-overhaul-active", on);
    if (rootEl) {
      rootEl.classList.toggle("active", on);
      if (!on && chatOpen) closeChatInput();
    }
  }

  let lastFrameMs = 0;
  let lastDomRenderMs = 0;
  let lastQuickSig = "";
  function renderAll(nowMs, dt, forceDom) {
    ensureDOM();
    syncBodyClass();
    if (!isActive() && !editorOpen) return;

    const t = Number.isFinite(nowMs) ? nowMs : performance.now();
    const frameDt = Number.isFinite(dt) ? dt : 0.016;
    const mpInfo = getMpState();

    // Always render radar at native display refresh rate
    renderMinimap(mpInfo, frameDt, t);

    // Quick state signature triggers immediate DOM updates on gun switch, HP/EN tick, or level exit
    const actAmmo = typeof b !== "undefined" && Array.isArray(b.guns) && b.guns[b.activeGun] ? Math.floor(b.guns[b.activeGun].ammo || 0) : "";
    const lvlNow = typeof level !== "undefined" ? (level.levelsCleared | 0) : 0;
    const quickSig = `${typeof b !== "undefined" ? b.activeGun : ""}|${actAmmo}|${typeof m !== "undefined" ? Math.round((m.health || 0) * 100) : ""}|${typeof m !== "undefined" ? Math.round((m.energy || 0) * 100) : ""}|${lvlNow}|${alertsQueue.length}`;
    if (!forceDom && !editorOpen && quickSig === lastQuickSig && (t - lastDomRenderMs) < 48) return;
    lastQuickSig = quickSig;
    lastDomRenderMs = t;

    const dimFactor = (sinceMs, delaySec = 4.5, floor = 0.65) => {
      if (!layout.idleFade || editorOpen || chatOpen) return 1;
      const sec = sinceMs / 1000;
      if (sec <= delaySec) return 1;
      return Math.max(floor, 1 - ((sec - delaySec) / 0.9) * (1 - floor));
    };

    syncLevelCleared(t);
    renderTeammates(mpInfo, t);
    renderAlerts(t);
    renderStatus(t);
    renderHotbar(t);

    const dimMap = {
      status: dimFactor(t - lastStatusWakeMs, 4.5, 0.65),
      hotbar: dimFactor(t - lastHotbarWakeMs, 4.5, 0.65),
      teammates: dimFactor(t - lastTeamWakeMs, 4.5, 0.65),
      minimap: 1,
      matchChat: 1,
      alerts: 1,
    };
    const chatIdleDim = dimFactor(t - lastChatActivityMs, 4.5, 0.52);

    renderMatchChat(mpInfo, t, chatIdleDim);
    applyPanelStyles(dimMap);
  }

  /* --------------------------------------------------------------- Loop + Hooks */
  function tickLoop(t) {
    requestAnimationFrame(tickLoop);
    const dt = lastFrameMs ? Math.min(0.05, Math.max(0.001, (t - lastFrameMs) / 1000)) : 0.016;
    lastFrameMs = t;
    renderAll(t, dt, editorOpen);
  }

  function installEngineHooks() {
    // 1. Solo Boss Kill & Mob Damage Wake Hook
    if (typeof mobs !== "undefined" && typeof mobs.spawn === "function" && !mobs.spawn.__uiOvr) {
      // Damage dealt & boss deaths via simulation.ephemera / mob death wrapper
    }
    if (typeof m !== "undefined" && typeof m.death === "function" && !m.death.__uiOvr) {
      const origDeath = m.death;
      const wDeath = function () {
        const res = origDeath.apply(this, arguments);
        if (!m.alive && typeof simulation !== "undefined" && !simulation.onTitlePage && !getMpState().hasPeers) {
          pushSystemEvent("death", `${(root.ngonMP && root.ngonMP.S && root.ngonMP.S.name) || "Player"} was eliminated.`, { alert: true });
        }
        return res;
      };
      wDeath.__uiOvr = true;
      m.death = wDeath;
    }

    // Wrap mob[i].damage and mob[i].death on spawn/update safely via world frame hook
    if (typeof window !== "undefined" && typeof simulation !== "undefined") {
      setInterval(() => {
        if (typeof mob === "undefined" || !Array.isArray(mob)) return;
        for (let i = 0; i < mob.length; i++) {
          const mb = mob[i];
          if (!mb || mb._uiHooked) continue;
          mb._uiHooked = true;
          if (typeof mb.damage === "function") {
            const oDmg = mb.damage;
            mb.damage = function () {
              wakeHud("hotbar");
              return oDmg.apply(this, arguments);
            };
          }
          if (mb.isBoss && typeof mb.death === "function") {
            const oDie = mb.death;
            mb.death = function () {
              const wasAlive = this.alive;
              const r = oDie.apply(this, arguments);
              if (wasAlive && !this.alive && !getMpState().hasPeers) {
                const bName = this.name || "Boss";
                pushSystemEvent("boss", `${bName} defeated!`, { title: "Boss Slain", alert: true });
              }
              return r;
            };
          }
        }
      }, 250);
    }
  }

  function boot() {
    if (typeof document === "undefined" || !document.body) { setTimeout(boot, 100); return; }
    ensureDOM();
    syncFromMod();
    installEngineHooks();
    window.addEventListener("resize", () => applyPanelStyles());
    requestAnimationFrame(tickLoop);
  }

  root.ngonUI = {
    isActive,
    isChatOpen: () => chatOpen,
    isEditorOpen: () => editorOpen,
    openLayoutEditor,
    closeLayoutEditor,
    resetLayout,
    syncFromMod,
    pushChatMessage,
    pushSystemEvent,
    pushAlert,
    wake: wakeHud,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(typeof globalThis !== "undefined" ? globalThis : window);
