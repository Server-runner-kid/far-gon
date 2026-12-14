(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ngonMPCore = factory();
  }
}(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  'use strict';

  const TAU = Math.PI * 2;

  function lerpAngle(a, b, t) {
    let d = b - a;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    return a + d * t;
  }

  function createClockSync(opts) {
    const o = opts || {};
    const decayUp = Number.isFinite(o.decayUp) ? o.decayUp : 0.45;
    const smoothMin = Number.isFinite(o.smoothMin) ? o.smoothMin : 0.08;
    let offMin = null;
    let lastMapped = 0;
    let jit = 0;
    let jmax = 0;

    return {
      reset() {
        offMin = null;
        lastMapped = 0;
        jit = 0;
        jmax = 0;
      },
      push(senderTs, recvMs) {
        if (!Number.isFinite(senderTs) || !Number.isFinite(recvMs)) {
          const fallback = Math.max(recvMs || 0, lastMapped ? lastMapped + 0.1 : 0);
          lastMapped = fallback;
          return { t: fallback, dev: 0, jit, jmax };
        }
        const diff = recvMs - senderTs;
        if (offMin == null) {
          offMin = diff;
        } else if (diff < offMin) {
          offMin = offMin + (diff - offMin) * smoothMin * 4;
        } else {
          offMin = Math.min(offMin + decayUp, diff);
        }
        const dev = Math.max(0, diff - offMin);
        jit = jit * 0.88 + dev * 0.12;
        jmax = Math.max(dev, jmax * 0.99);
        let mapped = senderTs + offMin;
        if (mapped > recvMs) mapped = recvMs;
        if (lastMapped && mapped <= lastMapped) mapped = lastMapped + 0.1;
        lastMapped = mapped;
        return { t: mapped, dev, jit, jmax };
      },
      getStats() {
        return { offMin, jit, jmax, lastMapped };
      },
    };
  }

  function sampleHermite(buf, targetT, frameStepMs) {
    const n = buf ? buf.length : 0;
    if (!n) return null;
    const step = Number.isFinite(frameStepMs) && frameStepMs > 0 ? frameStepMs : 1000 / 72;
    if (targetT <= buf[0].t) {
      const f = buf[0];
      const out = { x: f.x, y: f.y, vx: f.vx || 0, vy: f.vy || 0, a: f.a || 0 };
      if (Number.isFinite(f.ax) && Number.isFinite(f.ay)) { out.ax = f.ax; out.ay = f.ay; }
      return out;
    }
    for (let i = 0; i < n - 1; i++) {
      const A = buf[i];
      const B = buf[i + 1];
      if (targetT >= A.t && targetT <= B.t) {
        const dt = Math.max(1, B.t - A.t);
        const k = (targetT - A.t) / dt;
        const k2 = k * k;
        const k3 = k2 * k;
        const h00 = 2 * k3 - 3 * k2 + 1;
        const h10 = k3 - 2 * k2 + k;
        const h01 = -2 * k3 + 3 * k2;
        const h11 = k3 - k2;
        const spanFrames = Math.min(12, dt / step);
        const avx = (A.vx || 0) * spanFrames;
        const avy = (A.vy || 0) * spanFrames;
        const bvx = (B.vx || 0) * spanFrames;
        const bvy = (B.vy || 0) * spanFrames;
        const dx = B.x - A.x;
        const dy = B.y - A.y;
        let out;
        // Teleport / large discontinuity guard: linear blend over > 480px jumps
        if (dx * dx + dy * dy > 480 * 480) {
          out = {
            x: A.x + dx * k,
            y: A.y + dy * k,
            vx: A.vx + ((B.vx || 0) - (A.vx || 0)) * k,
            vy: A.vy + ((B.vy || 0) - (A.vy || 0)) * k,
            a: lerpAngle(A.a || 0, B.a || 0, k),
          };
        } else {
          out = {
            x: h00 * A.x + h10 * avx + h01 * B.x + h11 * bvx,
            y: h00 * A.y + h10 * avy + h01 * B.y + h11 * bvy,
            vx: (A.vx || 0) + ((B.vx || 0) - (A.vx || 0)) * k,
            vy: (A.vy || 0) + ((B.vy || 0) - (A.vy || 0)) * k,
            a: lerpAngle(A.a || 0, B.a || 0, k),
          };
        }
        if (Number.isFinite(A.ax) && Number.isFinite(A.ay) && Number.isFinite(B.ax) && Number.isFinite(B.ay)) {
          out.ax = A.ax + (B.ax - A.ax) * k;
          out.ay = A.ay + (B.ay - A.ay) * k;
        }
        return out;
      }
    }
    const L = buf[n - 1];
    const fr = Math.max(0, Math.min(6, (targetT - L.t) / step));
    const damp = 1 - Math.min(0.45, fr * 0.06);
    const out = {
      x: L.x + (L.vx || 0) * fr * damp,
      y: L.y + (L.vy || 0) * fr * damp,
      vx: L.vx || 0,
      vy: L.vy || 0,
      a: L.a || 0,
    };
    if (Number.isFinite(L.ax) && Number.isFinite(L.ay)) { out.ax = L.ax; out.ay = L.ay; }
    return out;
  }

  function smoothBlockTransform(cur, next, snapDistSq) {
    const limitSq = Number.isFinite(snapDistSq) ? snapDistSq : 6400;
    const n = next || {};
    const nx = Number.isFinite(n.x) ? n.x : null;
    const ny = Number.isFinite(n.y) ? n.y : null;
    const na = Number.isFinite(n.a) ? n.a : 0;
    const nvx = Number.isFinite(n.vx) ? n.vx : 0;
    const nvy = Number.isFinite(n.vy) ? n.vy : 0;
    const rawVa = n.va !== undefined ? n.va : n.av;
    const nva = Number.isFinite(rawVa) ? rawVa : 0;

    const cx = Number.isFinite(cur && cur.x)
      ? cur.x
      : (cur && cur.position && Number.isFinite(cur.position.x) ? cur.position.x : null);
    const cy = Number.isFinite(cur && cur.y)
      ? cur.y
      : (cur && cur.position && Number.isFinite(cur.position.y) ? cur.position.y : null);
    const ca = Number.isFinite(cur && cur.a)
      ? cur.a
      : (cur && Number.isFinite(cur.angle) ? cur.angle : 0);

    if (nx === null || ny === null) {
      return {
        x: cx !== null ? cx : 0,
        y: cy !== null ? cy : 0,
        a: ca,
        vx: 0,
        vy: 0,
        va: 0,
        av: 0,
      };
    }
    if (cx === null || cy === null) {
      return {
        x: nx,
        y: ny,
        a: na,
        vx: nvx,
        vy: nvy,
        va: nva,
        av: nva,
      };
    }
    const dx = nx - cx;
    const dy = ny - cy;
    if (dx * dx + dy * dy > limitSq) {
      return {
        x: nx,
        y: ny,
        a: na,
        vx: nvx,
        vy: nvy,
        va: nva,
        av: nva,
      };
    }
    return {
      x: cx + dx * 0.65,
      y: cy + dy * 0.65,
      a: lerpAngle(ca, na, 0.7),
      vx: nvx,
      vy: nvy,
      va: nva,
      av: nva,
    };
  }

  function isValidFxColor(col) {
    if (typeof col !== 'string') return false;
    const s = col.trim();
    if (!s || s.length > 64) return false;
    return /^(rgba?\([0-9., %\-\/]+\)|hsla?\([0-9., %\-\/deg]+\)|#[0-9a-fA-F]{3,8}|[a-zA-Z]{3,24})$/.test(s);
  }

  function enqueueExplosionFx(queue, entry, maxCap) {
    if (!Array.isArray(queue) || !Array.isArray(entry)) return queue;
    const x = Number(entry[0]);
    const y = Number(entry[1]);
    const r = Number(entry[2]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || r <= 0) return queue;
    const col = entry[3];
    if (!isValidFxColor(col)) return queue;
    const cap = Number.isInteger(maxCap) && maxCap > 8 ? maxCap : 72;

    // Coalesce near-identical small sparks/particles within 28px of same color to keep burst traffic bounded
    if (r < 28) {
      for (let i = queue.length - 1; i >= Math.max(0, queue.length - 18); i--) {
        const prev = queue[i];
        if (!prev || prev[3] !== col || Number(prev[2]) >= 28) continue;
        const dx = Number(prev[0]) - x;
        const dy = Number(prev[1]) - y;
        if (dx * dx + dy * dy <= 28 * 28) {
          if (r > Number(prev[2])) prev[2] = r;
          if (entry[4] != null && (prev[4] == null || entry[4] > prev[4])) prev[4] = entry[4];
          return queue;
        }
      }
    }

    queue.push(entry);
    if (queue.length > cap) {
      // Drop smallest non-primary burst entries first before dropping large explosions
      while (queue.length > cap) {
        let dropIdx = -1;
        let minR = Infinity;
        const scanEnd = Math.max(1, queue.length - 4);
        for (let i = 0; i < scanEnd; i++) {
          const er = Number(queue[i] && queue[i][2]) || 0;
          if (er < minR) {
            minR = er;
            dropIdx = i;
          }
        }
        queue.splice(dropIdx >= 0 ? dropIdx : 0, 1);
      }
    }
    return queue;
  }

  function resolveByName(list, nameOrIndex) {
    if (!Array.isArray(list) || !list.length) return { index: -1, item: null, name: null };
    if (typeof nameOrIndex === 'string') {
      const idx = list.findIndex((item) => item && item.name === nameOrIndex);
      if (idx >= 0) return { index: idx, item: list[idx], name: list[idx].name };
      const lower = nameOrIndex.toLowerCase();
      const ci = list.findIndex((item) => item && typeof item.name === 'string' && item.name.toLowerCase() === lower);
      if (ci >= 0) return { index: ci, item: list[ci], name: list[ci].name };
      return { index: -1, item: null, name: null };
    }
    if (Number.isInteger(nameOrIndex) && nameOrIndex >= 0 && nameOrIndex < list.length && list[nameOrIndex]) {
      return { index: nameOrIndex, item: list[nameOrIndex], name: list[nameOrIndex].name || null };
    }
    return { index: -1, item: null, name: null };
  }

  function classifyUpgrade(kind, item, shareMode) {
    const k = kind === 't' ? 'tech' : kind === 'f' ? 'field' : kind === 'g' ? 'gun' : kind === 'l' ? 'level' : kind;
    const name = item && typeof item.name === 'string' ? item.name : (typeof item === 'string' ? item : '');
    const lower = name.toLowerCase();
    if (k === 'tech') {
      const isLore = !!(item && item.isLore) || lower === 'undefined' || lower === 'null';
      const isJunk = !!(item && (item.isJunk || item.isBadRandomOption));
      if (isLore) return { share: true, alwaysShared: true, reason: 'lore', name };
      if (isJunk) return { share: false, alwaysShared: false, reason: 'junk', name };
      return { share: !!shareMode, alwaysShared: false, reason: shareMode ? 'shared-mode' : 'individual', name };
    }
    if (k === 'field') {
      const isLoreField = !!(item && item.isLoreField) || lower === 'portal';
      if (isLoreField) return { share: true, alwaysShared: true, reason: 'lore-field', name };
      return { share: !!shareMode, alwaysShared: false, reason: shareMode ? 'shared-mode' : 'individual', name };
    }
    if (k === 'gun') {
      return { share: !!shareMode, alwaysShared: false, reason: shareMode ? 'shared-mode' : 'individual', name };
    }
    if (k === 'level') {
      const isNull = lower === 'null';
      return { share: true, alwaysShared: isNull, reason: isNull ? 'null-level' : 'level', name };
    }
    return { share: !!shareMode, alwaysShared: false, reason: 'custom', name };
  }

  function cloneVal(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(cloneVal);
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = cloneVal(v[k]);
    return out;
  }

  function eqVal(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!eqVal(a[i], b[i])) return false;
      return true;
    }
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (let i = 0; i < ka.length; i++) {
      const k = ka[i];
      if (!Object.prototype.hasOwnProperty.call(b, k) || !eqVal(a[k], b[k])) return false;
    }
    return true;
  }

  function encodeLoadout(snap) {
    const s = snap || {};
    return {
      gun: typeof s.gun === 'string' ? s.gun : null,
      field: typeof s.field === 'string' ? s.field : null,
      guns: Array.isArray(s.guns) ? s.guns.map(String).slice(0, 64) : [],
      skin: s.skin && typeof s.skin === 'object'
        ? {
            h: Math.round(Number(s.skin.h) || 0),
            s: Math.round(Number(s.skin.s) || 0),
            l: Math.round(Number(s.skin.l) || 100),
            alt: s.skin.alt ? String(s.skin.alt).slice(0, 32) : null,
          }
        : null,
      flags: s.flags && typeof s.flags === 'object' ? cloneVal(s.flags) : {},
      mods: s.mods && typeof s.mods === 'object' ? cloneVal(s.mods) : {},
    };
  }

  function diffLoadout(prev, next) {
    const n = encodeLoadout(next);
    if (!prev) return { full: true, patch: n };
    const p = encodeLoadout(prev);
    const patch = {};
    let changed = false;
    for (const k of ['gun', 'field', 'guns', 'skin', 'flags', 'mods']) {
      if (!eqVal(p[k], n[k])) {
        patch[k] = cloneVal(n[k]);
        changed = true;
      }
    }
    return { full: false, changed, patch };
  }

  function trimPacketBudget(pkt, capBytes, onDrop) {
    const cap = Number.isFinite(capBytes) && capBytes > 256 ? capBytes : 30000;
    const jlen = (v) => {
      try { return JSON.stringify(v).length; } catch (e) { return 0; }
    };
    let total = jlen(pkt);
    if (total <= cap) return false;
    if (Array.isArray(pkt.vm)) {
      const kept = pkt.vm.filter((g) => !Array.isArray(g) || (g[0] | 0) < 10);
      if (kept.length !== pkt.vm.length) {
        if (kept.length) pkt.vm = kept;
        else delete pkt.vm;
        total = jlen(pkt);
        if (total <= cap) return true;
      }
    }
    const shrink = (key, minKeep, stride, hook) => {
      const a = pkt[key];
      if (!Array.isArray(a)) return;
      const st = stride || 1;
      while (total > cap && a.length > minKeep) {
        const keep = Math.max(minKeep, Math.floor(a.length / 2 / st) * st);
        const dropped = a.splice(keep);
        if (hook) for (let i = 0; i < dropped.length; i++) hook(dropped[i]);
        total = jlen(pkt);
      }
      if (!a.length) delete pkt[key];
    };
    if (total > cap && pkt.bp) { delete pkt.bp; total = jlen(pkt); }
    shrink('vm', 0, 1);
    shrink('bl', 16, 8);
    shrink('bk', 4, 1, onDrop && onDrop.bk);
    shrink('mo', 8, 1, onDrop && onDrop.mo);
    shrink('mm', 0, 1);
    return true;
  }

  function packInviteToken(obj) {
    const json = JSON.stringify(obj);
    let b64;
    if (typeof Buffer !== 'undefined') {
      b64 = Buffer.from(json, 'utf8').toString('base64');
    } else {
      const bytes = new TextEncoder().encode(json);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = btoa(bin);
    }
    return 'NGON1:' + b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function unpackInviteToken(token) {
    if (typeof token !== 'string') return null;
    const trimmed = token.trim();
    if (!trimmed.startsWith('NGON1:')) return null;
    const raw = trimmed.slice(6).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw + '==='.slice((raw.length + 3) % 4);
    try {
      let json;
      if (typeof Buffer !== 'undefined') {
        json = Buffer.from(pad, 'base64').toString('utf8');
      } else {
        const bin = atob(pad);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        json = new TextDecoder().decode(bytes);
      }
      const parsed = JSON.parse(json);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  const MP_MODES = [
    { id: 'coop', label: 'Co-op', desc: 'Standard cooperative run with 30s prone revive.' },
    { id: 'pvp_arena', label: 'PvP Arena', desc: 'Free-for-all arena combat. First to 10 kills wins.' },
    { id: 'tdm', label: 'Team Deathmatch', desc: 'Red vs Blue squads. First team to 15 kills wins.' },
    { id: 'boss_rush', label: 'Boss Rush', desc: 'Back-to-back boss encounters with supply drops.' },
    { id: 'race', label: 'Level Race', desc: 'Independent exits on the same seed. First to finish wins.' },
    { id: 'los', label: 'Last One Standing', desc: 'Elimination PvP. No revives; last survivor wins.' },
  ];

  function getModeConfig(modeId) {
    const id = String(modeId || 'coop');
    const found = MP_MODES.find((m) => m.id === id) || MP_MODES[0];
    if (found.id === 'pvp_arena') {
      return { ...found, pvp: true, teams: false, knockdown: false, fastRespawnMs: 3000, scoreLimit: 10, independentExits: false };
    }
    if (found.id === 'tdm') {
      return { ...found, pvp: true, teams: true, knockdown: false, fastRespawnMs: 3000, scoreLimit: 15, independentExits: false };
    }
    if (found.id === 'boss_rush') {
      return { ...found, pvp: false, teams: false, knockdown: true, fastRespawnMs: 0, scoreLimit: 0, independentExits: false };
    }
    if (found.id === 'race') {
      return { ...found, pvp: false, teams: false, knockdown: false, fastRespawnMs: 2500, scoreLimit: 0, independentExits: true };
    }
    if (found.id === 'los') {
      return { ...found, pvp: true, teams: false, knockdown: false, fastRespawnMs: 0, scoreLimit: 0, independentExits: false };
    }
    return { ...found, pvp: false, teams: false, knockdown: true, fastRespawnMs: 0, scoreLimit: 0, independentExits: false };
  }

  function computeDifficultyScaling(playerCount, enabled) {
    const n = Math.max(1, Math.min(12, playerCount | 0 || 1));
    if (!enabled || n <= 1) {
      return { players: n, hpScale: 1, bossHpScale: 1, countScale: 1, extraPerSpawn: 0 };
    }
    return {
      players: n,
      hpScale: +(1 + (n - 1) * 0.5).toFixed(2),
      bossHpScale: +(1 + (n - 1) * 0.65).toFixed(2),
      countScale: +(1 + (n - 1) * 0.5).toFixed(2),
      extraPerSpawn: +((n - 1) * 0.5).toFixed(2),
    };
  }

  function parseChatCommand(raw) {
    const text = String(raw || '').trim();
    if (!text.startsWith('/')) return null;
    const parts = text.slice(1).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return { cmd: '', args: [] };
    return { cmd: parts[0].toLowerCase(), args: parts.slice(1), raw: text };
  }

  function computeMatchPlacements(statsList, modeId) {
    const list = Array.isArray(statsList) ? statsList.slice() : [];
    const m = String(modeId || 'coop');
    list.sort((a, b) => {
      if (m === 'race') {
        const fa = a.finishedAt > 0 ? a.finishedAt : Infinity;
        const fb = b.finishedAt > 0 ? b.finishedAt : Infinity;
        if (fa !== fb) return fa - fb;
        if ((b.lc | 0) !== (a.lc | 0)) return (b.lc | 0) - (a.lc | 0);
      }
      if (m === 'los') {
        const sa = a.survived ? 1 : 0;
        const sb = b.survived ? 1 : 0;
        if (sb !== sa) return sb - sa;
      }
      if (m === 'pvp_arena' || m === 'tdm' || m === 'los') {
        if ((b.kills | 0) !== (a.kills | 0)) return (b.kills | 0) - (a.kills | 0);
        if ((a.deaths | 0) !== (b.deaths | 0)) return (a.deaths | 0) - (b.deaths | 0);
      }
      if ((b.kills | 0) !== (a.kills | 0)) return (b.kills | 0) - (a.kills | 0);
      return (Number(b.dmg) || 0) - (Number(a.dmg) || 0);
    });
    return list;
  }

  return {
    lerpAngle,
    createClockSync,
    sampleHermite,
    smoothBlockTransform,
    isValidFxColor,
    enqueueExplosionFx,
    resolveByName,
    classifyUpgrade,
    encodeLoadout,
    diffLoadout,
    trimPacketBudget,
    packInviteToken,
    unpackInviteToken,
    MP_MODES,
    getModeConfig,
    computeDifficultyScaling,
    parseChatCommand,
    computeMatchPlacements,
  };
}));
