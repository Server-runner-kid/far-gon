import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('./mp-core.js');

test('lerpAngle takes shortest arc across +/- PI boundary', () => {
  const a = Math.PI - 0.1;
  const b = -Math.PI + 0.1;
  const mid = core.lerpAngle(a, b, 0.5);
  assert.ok(Math.abs(Math.abs(mid) - Math.PI) < 0.05, `expected near PI, got ${mid}`);
});

test('ClockSync keeps mapped timestamps monotonic and measures jitter without burst fast-forward', () => {
  const cs = core.createClockSync();
  const s1 = cs.push(1000, 1100);
  const s2 = cs.push(1025, 1126);
  const s3 = cs.push(1050, 1210); // network hiccup (+60ms late)
  const s4 = cs.push(1075, 1176); // caught up burst
  assert.ok(s2.t > s1.t);
  assert.ok(s3.t > s2.t);
  assert.ok(s4.t > s3.t);
  // Burst packet s4 at sender 1075 should still reflect ~25ms after s3's sender 1050, not compress backward
  assert.ok(s3.dev >= 50, `expected jitter spike measurement >= 50, got ${s3.dev}`);
  assert.ok(Math.abs((s4.t - s1.t) - 75) < 5, `expected ~75ms sender span, got ${s4.t - s1.t}`);
});

test('sampleHermite produces smooth velocity-informed midpoint between packets', () => {
  const buf = [
    { t: 100, x: 0, y: 0, vx: 10, vy: 0, a: 0 },
    { t: 128, x: 20, y: 0, vx: 10, vy: 0, a: Math.PI / 2 },
  ];
  const mid = core.sampleHermite(buf, 114, 14);
  assert.ok(Math.abs(mid.x - 10) < 0.5);
  assert.ok(Math.abs(mid.a - Math.PI / 4) < 0.01);
});

test('resolveByName prefers canonical names even when registry order shifts', () => {
  const guns = [{ name: 'shotgun' }, { name: 'minigun' }, { name: 'sword' }];
  const found = core.resolveByName(guns, 'sword');
  assert.equal(found.index, 2);
  assert.equal(found.name, 'sword');
  const caseInsensitive = core.resolveByName(guns, 'Minigun');
  assert.equal(caseInsensitive.index, 1);
  assert.equal(caseInsensitive.name, 'minigun');
  const byIndex = core.resolveByName(guns, 0);
  assert.equal(byIndex.name, 'shotgun');
});

test('classifyUpgrade enforces always-shared undefined/null/portal rules across both modes', () => {
  assert.deepEqual(core.classifyUpgrade('tech', { name: 'undefined', isLore: true }, false), {
    share: true,
    alwaysShared: true,
    reason: 'lore',
    name: 'undefined',
  });
  assert.deepEqual(core.classifyUpgrade('tech', { name: 'null', isLore: true }, false).alwaysShared, true);
  assert.equal(core.classifyUpgrade('field', { name: 'portal', isLoreField: true }, false).share, true);
  assert.equal(core.classifyUpgrade('level', { name: 'null' }, false).alwaysShared, true);

  // Junk tech never shares automatically
  assert.equal(core.classifyUpgrade('tech', { name: 'junk mod', isJunk: true }, true).share, false);

  // Normal guns/fields/tech respect shareMode toggle (both full kind and short codes)
  assert.equal(core.classifyUpgrade('gun', { name: 'sword' }, false).share, false);
  assert.equal(core.classifyUpgrade('gun', { name: 'sword' }, true).share, true);
  assert.equal(core.classifyUpgrade('g', { name: 'sword' }, false).share, false);
  assert.equal(core.classifyUpgrade('field', { name: 'plasma torch' }, false).share, false);
  assert.equal(core.classifyUpgrade('field', { name: 'plasma torch' }, true).share, true);
  assert.equal(core.classifyUpgrade('f', { name: 'portal' }, false).alwaysShared, true);
  assert.equal(core.classifyUpgrade('t', { name: 'undefined', isLore: true }, false).alwaysShared, true);
});

test('encodeLoadout and diffLoadout track weapon/field/flag/mod changes accurately', () => {
  const base = core.encodeLoadout({
    gun: 'shotgun',
    field: 'field emitter',
    guns: ['shotgun'],
    skin: { h: 180, s: 50, l: 70, alt: null },
    flags: { isHighPower: false },
    mods: { sword: { cfg: { dmg: 1 } } },
  });
  const same = core.diffLoadout(base, base);
  assert.equal(same.changed, false);

  const next = {
    ...base,
    gun: 'sword',
    field: 'plasma torch',
    flags: { isHighPower: true },
  };
  const diff = core.diffLoadout(base, next);
  assert.equal(diff.changed, true);
  assert.equal(diff.patch.gun, 'sword');
  assert.equal(diff.patch.field, 'plasma torch');
  assert.deepEqual(diff.patch.flags, { isHighPower: true });
  assert.equal(diff.patch.mods, undefined);
});

test('trimPacketBudget trims visuals first and keeps core player state intact', () => {
  const pkt = {
    t: 's',
    lc: 1,
    sq: 10,
    p: [100, 200, 0, 0, 0, 1],
    vm: new Array(20).fill([0, 'hold', 0, 0, 0, 0, 'X1,2;'.repeat(40)]),
    bp: new Array(200).fill(5),
    bl: new Array(80).fill(1),
    bk: [['b1', 1, 2, 0, 0, 0, 0], ['b2', 3, 4, 0, 0, 0, 0], ['b3', 5, 6, 0, 0, 0, 0], ['b4', 7, 8, 0, 0, 0, 0], ['b5', 9, 10, 0, 0, 0, 0]],
    mo: [['m1', 1, 2, 0, 0, 0, 1], ['m2', 1, 2, 0, 0, 0, 1]],
  };
  const droppedBk = [];
  const trimmed = core.trimPacketBudget(pkt, 450, { bk: (e) => droppedBk.push(e[0]) });
  assert.equal(trimmed, true);
  assert.ok(Array.isArray(pkt.p) && pkt.p.length === 6);
  assert.equal(pkt.bp, undefined);
  assert.ok(JSON.stringify(pkt).length <= 450);
});

test('packInviteToken and unpackInviteToken roundtrip WebRTC SDP tokens cleanly', () => {
  const sample = { k: 'offer', id: 'ngonmp-alex-123', name: 'alex', sdp: 'v=0\r\no=- 123 2 IN IP4 127.0.0.1\r\n' };
  const token = core.packInviteToken(sample);
  assert.ok(token.startsWith('NGON1:'));
  assert.deepEqual(core.unpackInviteToken(token), sample);
  assert.equal(core.unpackInviteToken('bad-token'), null);
});

test('getModeConfig resolves all 6 multiplayer modes and defaults to coop', () => {
  assert.equal(core.MP_MODES.length, 6);
  assert.equal(core.getModeConfig('coop').knockdown, true);
  assert.equal(core.getModeConfig('pvp_arena').pvp, true);
  assert.equal(core.getModeConfig('tdm').teams, true);
  assert.equal(core.getModeConfig('boss_rush').knockdown, true);
  assert.equal(core.getModeConfig('race').independentExits, true);
  assert.equal(core.getModeConfig('los').knockdown, false);
  assert.equal(core.getModeConfig('unknown').id, 'coop');
});

test('computeDifficultyScaling scales mob health and count with player count only when enabled', () => {
  assert.deepEqual(core.computeDifficultyScaling(1, true), { players: 1, hpScale: 1, bossHpScale: 1, countScale: 1, extraPerSpawn: 0 });
  assert.deepEqual(core.computeDifficultyScaling(4, false), { players: 4, hpScale: 1, bossHpScale: 1, countScale: 1, extraPerSpawn: 0 });
  const scaled = core.computeDifficultyScaling(4, true);
  assert.equal(scaled.players, 4);
  assert.ok(scaled.countScale > 1.5);
  assert.ok(scaled.hpScale > 1.5);
  assert.ok(scaled.bossHpScale > 1.5);
  assert.ok(scaled.extraPerSpawn > 0);
});

test('parseChatCommand parses host commands and rejects plain chat messages', () => {
  assert.equal(core.parseChatCommand('hello squad'), null);
  assert.deepEqual(core.parseChatCommand('/tp Alex'), { cmd: 'tp', args: ['Alex'], raw: '/tp Alex' });
  assert.deepEqual(core.parseChatCommand('/seed 99123'), { cmd: 'seed', args: ['99123'], raw: '/seed 99123' });
  assert.deepEqual(core.parseChatCommand('/mode tdm'), { cmd: 'mode', args: ['tdm'], raw: '/mode tdm' });
  assert.deepEqual(core.parseChatCommand('/kick Griefer'), { cmd: 'kick', args: ['Griefer'], raw: '/kick Griefer' });
});

test('computeMatchPlacements ranks players accurately by mode rules', () => {
  const rows = [
    { id: 'a', name: 'Alpha', kills: 4, dmg: 1200, survived: true, lc: 3 },
    { id: 'b', name: 'Bravo', kills: 9, dmg: 900, survived: false, lc: 2 },
    { id: 'c', name: 'Charlie', kills: 9, dmg: 1600, survived: true, lc: 3 },
  ];
  const arena = core.computeMatchPlacements(rows, 'pvp_arena');
  assert.deepEqual(arena.map((r) => r.id), ['c', 'b', 'a']);
  const coop = core.computeMatchPlacements(rows, 'coop');
  assert.equal(coop[0].id, 'c');
});

test('trimPacketBudget strips kind>=10 flash VM frames first before trimming persistent visuals', () => {
  const baseOp = 'B;' + 'M0,0;'.repeat(55) + 'S';
  const flashOp = 'B;' + 'L1,1;'.repeat(60);
  const pkt = {
    t: 's',
    lc: 1,
    sq: 5,
    p: [0, 0],
    vm: [
      [0, 'hold', 0, 0, 0, 0, baseOp],
      [10, 'hold*', 0, 0, 0, 0, flashOp],
    ],
  };
  const cap = JSON.stringify({ t: 's', lc: 1, sq: 5, p: [0, 0], vm: [[0, 'hold', 0, 0, 0, 0, baseOp]] }).length + 10;
  const trimmed = core.trimPacketBudget(pkt, cap);
  assert.equal(trimmed, true);
  assert.equal(pkt.vm.length, 1);
  assert.equal(pkt.vm[0][0], 0);
});

test('smoothBlockTransform handles Matter bodies safely without NaN and normalizes av/va', () => {
  const matterBody = { position: { x: 100, y: 200 }, angle: 0.5, angularVelocity: 0.1 };
  const smoothed = core.smoothBlockTransform(matterBody, { x: 120, y: 210, a: 0.7, vx: 4, vy: -2, av: 0.2 }, 900);
  assert.equal(Number.isFinite(smoothed.x), true);
  assert.equal(Number.isFinite(smoothed.y), true);
  assert.equal(Number.isFinite(smoothed.a), true);
  assert.ok(smoothed.x > 100 && smoothed.x < 120);
  assert.ok(smoothed.y > 200 && smoothed.y < 210);
  assert.equal(smoothed.av, 0.2);
  assert.equal(smoothed.va, 0.2);

  // Supports legacy cur.va/va and snaps cleanly when current body position is NaN
  const fromNaN = core.smoothBlockTransform(
    { position: { x: Number.NaN, y: 50 }, angle: Number.NaN },
    { x: 400, y: 500, a: 1.2, vx: 0, vy: 0, va: 0.05 },
    900,
  );
  assert.equal(fromNaN.x, 400);
  assert.equal(fromNaN.y, 500);
  assert.equal(fromNaN.a, 1.2);
  assert.equal(fromNaN.av, 0.05);

  // Guards non-finite next target back to finite current coords without NaN propagation
  const badNext = core.smoothBlockTransform(matterBody, { x: Number.NaN, y: 220, a: Number.NaN }, 900);
  assert.equal(badNext.x, 100);
  assert.equal(badNext.y, 200);
  assert.equal(badNext.a, 0.5);
});

test('isValidFxColor accepts hsl/hsla/rgb/rgba/hex/named colors and rejects unsafe values', () => {
  assert.equal(core.isValidFxColor('hsla(120, 100%, 50%, 0.4)'), true);
  assert.equal(core.isValidFxColor('hsl(240, 80%, 60%)'), true);
  assert.equal(core.isValidFxColor('rgba(255, 110, 0, 0.5)'), true);
  assert.equal(core.isValidFxColor('#ff6b6b'), true);
  assert.equal(core.isValidFxColor('cyan'), true);
  assert.equal(core.isValidFxColor(''), false);
  assert.equal(core.isValidFxColor('url(javascript:alert(1))'), false);
});

test('enqueueExplosionFx coalesces dense sparks and preserves large blasts under throttling cap', () => {
  const q = [];
  // Two nearby small sparks coalesce instead of multiplying packets
  assert.equal(core.enqueueExplosionFx(q, [100, 100, 14, 'rgba(255,0,0,0.4)', 8], 10), q);
  assert.equal(core.enqueueExplosionFx(q, [110, 108, 18, 'rgba(255,0,0,0.4)', 10], 10), q);
  assert.equal(q.length, 1);
  assert.equal(q[0][2], 18);
  assert.equal(q[0][4], 10);

  // Fill remaining slots with small sparks, then push a big blast -> smallest spark evicted
  for (let i = 0; i < 9; i++) {
    core.enqueueExplosionFx(q, [200 + i * 60, 200, 12 + i, '#f00', 8], 10);
  }
  assert.equal(q.length, 10);

  core.enqueueExplosionFx(q, [900, 500, 140, 'hsla(30,100%,55%,0.7)', 18], 10);
  assert.equal(q.length, 10);
  assert.ok(q.some((item) => item[2] === 140), 'Large explosion should replace smallest micro-spark');
  assert.equal(q.some((item) => item[2] === 12), false, 'Smallest spark should be evicted first');
});

