/* ==========================================================================
   n-gon Geometric Vector Icons & Core 6-Weapon Swap Modal
   Loaded before bullet.js / powerup.js / index.js so both the always-active
   6-weapon replacement modal and the optional UI Overhaul HUD share icons.
   ========================================================================== */
(function (root) {
  "use strict";

  const GUN_SHAPES = {
    // Base 12
    "nail gun": `<rect x="4" y="13" width="19" height="6" rx="1.5"/><path d="M9 19l-1.5 8h4l1.2-8M23 15h6v2h-6z"/><line x1="25" y1="16" x2="31" y2="16" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "shotgun": `<path d="M3 16h25v4H13l-5 6H4l3-6H3z"/><rect x="11" y="20" width="9" height="3" rx="1"/><line x1="29" y1="14" x2="31" y2="14" stroke="var(--ui-accent,#0891b2)" stroke-width="1.8"/><line x1="29" y1="18" x2="31" y2="18" stroke="var(--ui-accent,#0891b2)" stroke-width="1.8"/><line x1="29" y1="22" x2="31" y2="22" stroke="var(--ui-accent,#0891b2)" stroke-width="1.8"/>`,
    "super balls": `<circle cx="11" cy="18" r="5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="22" cy="12" r="4" fill="var(--ui-accent,#0891b2)"/><circle cx="23" cy="23" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/>`,
    "wave": `<path d="M4 17c3-7 5-7 8 0s5 7 8 0 5-7 8 0" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4" stroke-linecap="round"/><rect x="3" y="14" width="5" height="6" rx="1"/>`,
    "missiles": `<path d="M6 14h16l6 3-6 3H6l2-3z"/><path d="M6 12l4 2-4 2M6 18l4 2-4 2"/><path d="M25 17h4" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/>`,
    "grenades": `<circle cx="16" cy="18" r="8" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M13 7h6v3h-6zM19 8l4-2"/><circle cx="16" cy="18" r="3" fill="var(--ui-accent,#0891b2)"/>`,
    "spores": `<circle cx="16" cy="16" r="5"/><circle cx="8" cy="11" r="2.6" fill="var(--ui-accent,#0891b2)"/><circle cx="24" cy="11" r="2.6" fill="var(--ui-accent,#0891b2)"/><circle cx="10" cy="24" r="2.4"/><circle cx="23" cy="23" r="2.4"/><path d="M12 13l-3-2M20 13l3-2M13 20l-2 3M19 20l3 2" stroke="currentColor" stroke-width="1.4"/>`,
    "drones": `<polygon points="16,7 25,16 16,25 7,16" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="3.5" fill="var(--ui-accent,#0891b2)"/><circle cx="8" cy="8" r="2"/><circle cx="24" cy="24" r="2"/>`,
    "foam": `<circle cx="11" cy="19" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="14" r="5.5" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><circle cx="23" cy="21" r="4" fill="none" stroke="currentColor" stroke-width="2"/>`,
    "harpoon": `<line x1="4" y1="24" x2="26" y2="8" stroke="currentColor" stroke-width="2.4"/><polygon points="28,6 20,8 25,14" fill="var(--ui-accent,#0891b2)"/><path d="M10 20l3-6" stroke="currentColor" stroke-width="1.8"/>`,
    "mine": `<polygon points="16,6 25,11 25,21 16,26 7,21 7,11" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="3.5" fill="var(--ui-accent,#0891b2)"/><path d="M16 3v3M16 26v3M4 16h3M25 16h3" stroke="currentColor" stroke-width="2"/>`,
    "laser": `<rect x="4" y="13" width="9" height="6" rx="1"/><line x1="13" y1="16" x2="30" y2="16" stroke="var(--ui-accent,#0891b2)" stroke-width="3"/><line x1="13" y1="16" x2="30" y2="16" stroke="currentColor" stroke-width="1"/>`,

    // Modded / Native 30
    "sword": `<path d="M7 25l16-16 4-2-2 4L9 27z"/><path d="M8 19l5 5" stroke="var(--ui-accent,#0891b2)" stroke-width="2.5" stroke-linecap="round"/>`,
    "scythe": `<line x1="7" y1="27" x2="21" y2="9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M19 8c6 0 10 4 9 11-2-5-5-7-10-7z" fill="var(--ui-accent,#0891b2)"/>`,
    "spear": `<line x1="5" y1="26" x2="23" y2="10" stroke="currentColor" stroke-width="2.2"/><polygon points="28,5 19,9 24,14" fill="var(--ui-accent,#0891b2)"/>`,
    "rebar": `<rect x="4" y="14" width="24" height="4" rx="1"/><path d="M9 13v6M14 13v6M19 13v6M24 13v6" stroke="var(--ui-accent,#0891b2)" stroke-width="1.8"/>`,
    "blast": `<path d="M6 16l7-4v8z"/><path d="M17 10a8 8 0 010 12M22 7a12 12 0 010 18" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2" stroke-linecap="round"/>`,
    "flank": `<rect x="13" y="11" width="6" height="10" rx="1"/><path d="M11 16H4l3-3m-3 3l3 3M21 16h7l-3-3m3 3l-3 3" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    "sniper": `<rect x="3" y="15" width="26" height="3.5" rx="1"/><rect x="10" y="10" width="9" height="3" rx="1"/><circle cx="24" cy="16.5" r="4" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="1.8"/><path d="M9 18l-2 7h4l1-7"/>`,
    "portal gun": `<rect x="5" y="13" width="14" height="6" rx="2"/><ellipse cx="25" cy="16" rx="3.5" ry="8" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><circle cx="15" cy="16" r="2" fill="var(--ui-accent,#0891b2)"/>`,
    "ferrofluid": `<circle cx="14" cy="17" r="6"/><circle cx="23" cy="11" r="3" fill="var(--ui-accent,#0891b2)"/><circle cx="24" cy="21" r="2.5"/><path d="M14 8v3M14 23v3M6 17h3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    "rail arc": `<path d="M4 13h8v6H4z"/><path d="M12 16l5-6 4 10 6-7" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`,
    "glaive": `<circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/><path d="M16 5c4 2 4 6 0 8M26 21c-4 2-7 0-7-4M6 21c0-4 3-6 7-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
    "frost lance": `<line x1="6" y1="25" x2="21" y2="11" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4"/><polygon points="27,5 17,9 21,11 23,15" fill="var(--ui-accent,#0891b2)" stroke="currentColor" stroke-width="1.4"/><path d="M12 16l4 4M15 13l4 4" stroke="currentColor" stroke-width="1.6"/>`,
    "plasma whip": `<rect x="4" y="21" width="6" height="5" rx="1"/><path d="M9 22C13 10 18 24 23 11c2-4 5-4 6-2" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4" stroke-linecap="round"/>`,
    "crossbow": `<line x1="5" y1="16" x2="26" y2="16" stroke="currentColor" stroke-width="2.2"/><path d="M19 6c5 6 5 14 0 20" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M19 6L9 16l10 10" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="1.4"/><polygon points="28,16 23,13 23,19" fill="var(--ui-accent,#0891b2)"/>`,
    "nanite": `<polygon points="16,6 23,10 23,18 16,22 9,18 9,10" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="14" r="2.2" fill="var(--ui-accent,#0891b2)"/><circle cx="8" cy="24" r="2" fill="var(--ui-accent,#0891b2)"/><circle cx="24" cy="24" r="2"/>`,
    "resonator": `<circle cx="11" cy="16" r="4"/><path d="M17 11a7 7 0 010 10M21 8a11 11 0 010 16M25 5a15 15 0 010 22" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2" stroke-linecap="round"/>`,
    "vortex": `<circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/><path d="M16 7a9 9 0 019 9M16 25a9 9 0 01-9-9M11 11a7 7 0 0110 0M21 21a7 7 0 01-10 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
    "prism": `<polygon points="16,5 26,24 6,24" fill="none" stroke="currentColor" stroke-width="2.2"/><line x1="3" y1="16" x2="11" y2="16" stroke="currentColor" stroke-width="2"/><path d="M21 15l8-3M21 17l8 0M21 19l8 3" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "magma": `<path d="M16 5c4 5 7 9 7 14a7 7 0 11-14 0c0-5 3-9 7-14z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="19" r="3" fill="var(--ui-accent,#0891b2)"/>`,
    "needler": `<path d="M4 17l11-4v8z"/><line x1="17" y1="12" x2="28" y2="10" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><line x1="17" y1="16" x2="29" y2="16" stroke="currentColor" stroke-width="2"/><line x1="17" y1="20" x2="28" y2="22" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "tether": `<circle cx="8" cy="16" r="3.5" fill="var(--ui-accent,#0891b2)"/><circle cx="24" cy="16" r="3.5" fill="var(--ui-accent,#0891b2)"/><path d="M11.5 16c2.5-4 6.5 4 9 0" fill="none" stroke="currentColor" stroke-width="2.2"/>`,
    "scattergun": `<rect x="4" y="13" width="13" height="6" rx="1"/><circle cx="22" cy="11" r="2" fill="var(--ui-accent,#0891b2)"/><circle cx="27" cy="16" r="2.2"/><circle cx="22" cy="21" r="2" fill="var(--ui-accent,#0891b2)"/><circle cx="26" cy="9" r="1.5"/>`,
    "flail": `<rect x="4" y="21" width="5" height="6" rx="1"/><path d="M8 21l8-6" stroke="currentColor" stroke-width="2" stroke-dasharray="2.5 2.5"/><circle cx="22" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M22 5v2M22 17v2M15 12h2M27 12h2" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "chain lightning": `<polygon points="15,5 8,17 15,17 13,27 24,14 17,14" fill="var(--ui-accent,#0891b2)" stroke="currentColor" stroke-width="1.2"/>`,
    "black hole launcher": `<circle cx="16" cy="16" r="5.5"/><ellipse cx="16" cy="16" rx="12" ry="4.5" transform="rotate(-25 16 16)" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "turret deployer": `<rect x="7" y="21" width="18" height="4" rx="1"/><rect x="11" y="12" width="10" height="8" rx="1.5"/><line x1="21" y1="15" x2="29" y2="15" stroke="var(--ui-accent,#0891b2)" stroke-width="2.5"/><circle cx="16" cy="15" r="2" fill="var(--ui-accent,#0891b2)"/>`,
    "blueprint gun": `<rect x="6" y="7" width="20" height="18" rx="2" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><path d="M10 13h12M10 19h8M16 10v12" stroke="currentColor" stroke-width="1.6"/>`,
    "flamethrower": `<rect x="4" y="14" width="11" height="5" rx="1"/><path d="M16 16c2-5 7-6 11-2-2 2-2 4 1 5-4 4-9 3-12-3z" fill="var(--ui-accent,#0891b2)"/>`,
    "summon gun": `<polygon points="16,5 26,23 6,23" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><circle cx="16" cy="17" r="3"/>`,
    "magnet gun": `<path d="M9 8v9a7 7 0 0014 0V8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M7 8h4M21 8h4" stroke="var(--ui-accent,#0891b2)" stroke-width="3"/>`,
  };

  const FIELD_SHAPES = {
    "field emitter": `<circle cx="16" cy="16" r="10" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><circle cx="16" cy="16" r="4"/>`,
    "standing wave": `<path d="M5 16c3-7 5-7 8 0s5 7 8 0 4-6 6 0" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><path d="M5 16c3 7 5 7 8 0s5-7 8 0 4 6 6 0" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
    "perfect diamagnetism": `<rect x="8" y="14" width="16" height="5" rx="1"/><path d="M7 10c4-4 14-4 18 0M7 23c4 4 14 4 18 0" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "negative mass": `<circle cx="16" cy="18" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 4l-4 5h8z" fill="var(--ui-accent,#0891b2)"/>`,
    "molecular assembler": `<polygon points="16,6 24,11 24,21 16,26 8,21 8,11" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/>`,
    "plasma torch": `<rect x="7" y="14" width="8" height="4" rx="1"/><path d="M15 16l12-4-3 4 3 4z" fill="var(--ui-accent,#0891b2)"/>`,
    "time dilation": `<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 10v6l4 3" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4" stroke-linecap="round"/>`,
    "metamaterial cloaking": `<polygon points="16,5 26,16 16,27 6,16" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2" stroke-dasharray="3 2.5"/><circle cx="16" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
    "pilot wave": `<circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/><circle cx="16" cy="16" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="16" cy="16" r="11" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="1.4" stroke-dasharray="4 3"/>`,
    "wormhole": `<ellipse cx="16" cy="16" rx="10" ry="5" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><ellipse cx="16" cy="16" rx="5" ry="10" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
    "grappling hook": `<line x1="6" y1="26" x2="22" y2="10" stroke="currentColor" stroke-width="2.2"/><path d="M16 9h7v7" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    "portal": `<ellipse cx="11" cy="16" rx="4" ry="9" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><ellipse cx="21" cy="16" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="2.2"/>`,
    "tachyonic field": `<path d="M6 16h12M14 10l7 6-7 6M22 10l5 6-5 6" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    "singularity field": `<circle cx="16" cy="16" r="4.5"/><circle cx="16" cy="16" r="10" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2" stroke-dasharray="5 3"/>`,
    "phase-shift field": `<polygon points="12,7 22,16 12,25" fill="none" stroke="currentColor" stroke-width="2"/><polygon points="17,7 27,16 17,25" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "polarity field": `<circle cx="11" cy="16" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="21" cy="16" r="5" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><path d="M9 16h4M21 14v4M19 16h4" stroke="currentColor" stroke-width="1.8"/>`,
    "entropy field": `<polygon points="16,5 25,11 22,24 10,24 7,11" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 2"/><circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/>`,
    "resonance field": `<path d="M16 5a11 11 0 110 22 11 11 0 110-22z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 9c4 2 4 12 0 14-4-2-4-12 0-14z" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/>`,
    "stasis field": `<rect x="7" y="7" width="18" height="18" rx="3" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2.2"/><path d="M13 12v8M19 12v8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  };

  function hashFallbackSvg(name, isField) {
    let h = 0;
    const s = String(name || "");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    const sides = 4 + (Math.abs(h) % 4);
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / sides;
      pts.push(`${(16 + 10 * Math.cos(a)).toFixed(1)},${(16 + 10 * Math.sin(a)).toFixed(1)}`);
    }
    if (isField) return `<circle cx="16" cy="16" r="10" fill="none" stroke="var(--ui-accent,#0891b2)" stroke-width="2"/><polygon points="${pts.join(" ")}" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
    return `<polygon points="${pts.join(" ")}" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="16" cy="16" r="3" fill="var(--ui-accent,#0891b2)"/>`;
  }

  function wrapSvg(inner, cls) {
    return `<svg class="${cls || "ngon-vec-icon"}" viewBox="0 0 32 32" fill="currentColor" stroke="none" aria-hidden="true">${inner}</svg>`;
  }

  const icons = {
    gunSvg(name, cls) {
      const key = String(name || "").toLowerCase();
      return wrapSvg(GUN_SHAPES[key] || hashFallbackSvg(key, false), cls);
    },
    fieldSvg(name, cls) {
      const key = String(name || "").toLowerCase();
      return wrapSvg(FIELD_SHAPES[key] || hashFallbackSvg(key, true), cls);
    },
  };
  root.ngonIcons = icons;

  /* ==========================================================================
     Universal 6-Weapon Replace Modal (always active, mod-independent)
     ========================================================================== */
  let swapStyleInjected = false;
  let swapRoot = null;
  let swapCleanup = null;

  function ensureSwapCss() {
    if (swapStyleInjected || typeof document === "undefined") return;
    swapStyleInjected = true;
    const st = document.createElement("style");
    st.id = "ngon-swap-modal-style";
    st.textContent = `
#ngon-swap-overlay{position:fixed;inset:0;z-index:2147482500;display:none;align-items:center;justify-content:center;padding:20px;background:rgba(15,23,42,.38);backdrop-filter:blur(8px);font-family:"Helvetica","Arial",sans-serif;color:#0f172a}
#ngon-swap-overlay.open{display:flex}
#ngon-swap-overlay *{box-sizing:border-box}
.ngon-swap-card{width:min(680px,96vw);background:rgba(250,252,253,.94);backdrop-filter:blur(10px);border:1px solid rgba(15,23,42,.18);border-radius:10px;padding:18px 20px;box-shadow:0 20px 50px rgba(15,23,42,.22)}
.ngon-swap-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding-bottom:12px;border-bottom:1px solid rgba(15,23,42,.12)}
.ngon-swap-title{margin:0;font-size:18px;font-weight:700;letter-spacing:-.01em;color:#0f172a}
.ngon-swap-sub{margin:3px 0 0;font-size:13px;color:#475569}
.ngon-swap-incoming{margin:14px 0;padding:10px 14px;background:rgba(8,145,178,.08);border:1px solid rgba(8,145,178,.35);border-radius:8px;display:flex;align-items:center;gap:12px}
.ngon-swap-incoming .ngon-vec-icon{width:34px;height:34px;flex:none;color:#0f172a}
.ngon-swap-inc-meta{min-width:0;flex:1}
.ngon-swap-inc-kicker{font-size:11px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#0891b2}
.ngon-swap-inc-name{font-size:16px;font-weight:700;color:#0f172a;text-transform:capitalize}
.ngon-swap-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:10px}
.ngon-swap-slot{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:11px 12px;background:rgba(255,255,255,.86);border:1px solid rgba(15,23,42,.16);border-radius:8px;cursor:pointer;text-align:left;color:#0f172a;transition:border-color .14s,background-color .14s,transform .12s}
.ngon-swap-slot:hover{border-color:#0891b2;background:#fff;transform:translateY(-1px)}
.ngon-swap-slot.is-active{border-color:#0891b2;box-shadow:inset 0 0 0 1px rgba(8,145,178,.35)}
.ngon-swap-slot-top{width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px}
.ngon-swap-slot-key{font-size:11px;font-weight:700;color:#0891b2;font-variant-numeric:tabular-nums}
.ngon-swap-slot-ammo{font-size:12px;color:#475569;font-variant-numeric:tabular-nums}
.ngon-swap-slot-mid{display:flex;align-items:center;gap:9px;width:100%}
.ngon-swap-slot-mid .ngon-vec-icon{width:28px;height:28px;flex:none;color:#0f172a}
.ngon-swap-slot-name{font-size:13.5px;font-weight:700;text-transform:capitalize;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ngon-swap-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;padding-top:12px;border-top:1px solid rgba(15,23,42,.1)}
.ngon-swap-hint{font-size:12px;color:#64748b}
.ngon-swap-cancel{padding:8px 14px;border:1px solid rgba(15,23,42,.22);border-radius:7px;background:#fff;color:#0f172a;font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap}
.ngon-swap-cancel:hover{background:#e2e9ec}
@media (max-width:600px){.ngon-swap-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
    document.head.appendChild(st);
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function fmtAmmo(gun) {
    if (!gun) return "0";
    return gun.ammo === Infinity ? "∞" : String(Math.max(0, Math.floor(gun.ammo || 0)));
  }

  function closeSwapModal() {
    if (swapCleanup) {
      const fn = swapCleanup;
      swapCleanup = null;
      fn();
    }
    if (swapRoot) swapRoot.classList.remove("open");
  }

  function openWeaponSwap(opts = {}) {
    if (typeof document === "undefined" || typeof b === "undefined") return;
    ensureSwapCss();
    closeSwapModal();

    const incIdx = opts.incomingGunIndex;
    const incGun = b.guns && b.guns[incIdx];
    if (!incGun) return;
    const optional = opts.optional !== false;

    if (!swapRoot) {
      swapRoot = document.createElement("div");
      swapRoot.id = "ngon-swap-overlay";
      swapRoot.setAttribute("role", "dialog");
      swapRoot.setAttribute("aria-modal", "true");
      document.body.appendChild(swapRoot);
    }

    const inv = Array.isArray(b.inventory) ? b.inventory.slice(0, b.MAX_WEAPONS || 6) : [];
    const slotButtons = inv.map((gunIdx, slotIdx) => {
      const g = b.guns[gunIdx];
      const name = g ? g.name : `slot ${slotIdx + 1}`;
      const isCur = b.activeGun === gunIdx;
      return `<button type="button" class="ngon-swap-slot${isCur ? " is-active" : ""}" data-swap-slot="${slotIdx}">
        <div class="ngon-swap-slot-top">
          <span class="ngon-swap-slot-key">[${slotIdx + 1}]${isCur ? " · Active" : ""}</span>
          <span class="ngon-swap-slot-ammo">${escHtml(fmtAmmo(g))}</span>
        </div>
        <div class="ngon-swap-slot-mid">
          ${icons.gunSvg(name)}
          <span class="ngon-swap-slot-name">${escHtml(name)}</span>
        </div>
      </button>`;
    }).join("");

    swapRoot.innerHTML = `<div class="ngon-swap-card">
      <div class="ngon-swap-head">
        <div>
          <h3 class="ngon-swap-title">Inventory Full (6 / 6 Weapons)</h3>
          <p class="ngon-swap-sub">Choose a slot to replace with the incoming weapon, or press 1–6.</p>
        </div>
      </div>
      <div class="ngon-swap-incoming">
        ${icons.gunSvg(incGun.name)}
        <div class="ngon-swap-inc-meta">
          <div class="ngon-swap-inc-kicker">Incoming Weapon</div>
          <div class="ngon-swap-inc-name">${escHtml(incGun.name)}</div>
        </div>
      </div>
      <div class="ngon-swap-grid">${slotButtons}</div>
      <div class="ngon-swap-foot">
        <span class="ngon-swap-hint">Press 1–6 to swap${optional ? " · Esc to keep current" : ""}</span>
        ${optional ? `<button type="button" class="ngon-swap-cancel" data-swap-cancel="1">Keep Current</button>` : ""}
      </div>
    </div>`;

    swapRoot.classList.add("open");
    try { document.exitPointerLock && document.exitPointerLock(); } catch (e) {}
    try { document.body.style.cursor = "auto"; } catch (e) {}

    const pickSlot = (slotIdx) => {
      closeSwapModal();
      if (typeof opts.onConfirm === "function") opts.onConfirm(slotIdx);
    };
    const cancel = () => {
      if (!optional) return;
      closeSwapModal();
      if (typeof opts.onCancel === "function") opts.onCancel();
    };

    const onClick = (e) => {
      e.stopPropagation();
      const btn = e.target.closest("[data-swap-slot]");
      if (btn) {
        pickSlot(parseInt(btn.dataset.swapSlot, 10));
        return;
      }
      if (e.target.closest("[data-swap-cancel]") || (optional && e.target === swapRoot)) {
        cancel();
      }
    };
    const onKeyDown = (e) => {
      if (!swapRoot || !swapRoot.classList.contains("open")) return;
      e.stopImmediatePropagation();
      if (e.code >= "Digit1" && e.code <= "Digit6") {
        const idx = parseInt(e.code.replace("Digit", ""), 10) - 1;
        if (idx >= 0 && idx < inv.length) {
          e.preventDefault();
          pickSlot(idx);
        }
        return;
      }
      if (optional && e.key === "Escape") {
        e.preventDefault();
        cancel();
      }
    };
    const stopAll = (e) => e.stopPropagation();

    swapRoot.addEventListener("click", onClick);
    swapRoot.addEventListener("mousedown", stopAll);
    swapRoot.addEventListener("wheel", stopAll, { passive: true });
    window.addEventListener("keydown", onKeyDown, true);

    swapCleanup = () => {
      if (swapRoot) {
        swapRoot.removeEventListener("click", onClick);
        swapRoot.removeEventListener("mousedown", stopAll);
        swapRoot.removeEventListener("wheel", stopAll);
      }
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }

  root.ngonSwapModal = {
    open: openWeaponSwap,
    close: closeSwapModal,
    isOpen: () => !!(swapRoot && swapRoot.classList.contains("open")),
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
