import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import modBalance from './mod-balance.js';
const {
  pickChainTargets,
  computeGlaiveBounceDmg,
  computeCryoSplinters,
  evalWhipGeometry,
  calcTetherForce,
  calcResonanceStandingWave,
  calcVortexSuction,
  calcQuantumCollapse,
  calcFlailKinematics,
  WEAPON_TECH_MAP,
  ALL_WEAPON_KEYS,
  ALL_FIELD_KEYS,
  verifyWeaponUpgradesCoverage,
} = modBalance;

test('all 30 mod weapons have at least 3 dedicated upgrades', () => {
  assert.equal(ALL_WEAPON_KEYS.length, 30);
  const res = verifyWeaponUpgradesCoverage(ALL_WEAPON_KEYS);
  assert.equal(res.ok, true, `Missing upgrades for: ${res.missing.join(', ')}`);
  for (const w of ALL_WEAPON_KEYS) {
    assert.ok(WEAPON_TECH_MAP[w].length >= 3, `Expected at least 3 upgrades for ${w}`);
  }
});

test('all 7 mod fields are registered in canonical field list', () => {
  assert.equal(ALL_FIELD_KEYS.length, 7);
  assert.ok(ALL_FIELD_KEYS.includes('phase-shift field'));
  assert.ok(ALL_FIELD_KEYS.includes('polarity field'));
  assert.ok(ALL_FIELD_KEYS.includes('entropy field'));
  assert.ok(ALL_FIELD_KEYS.includes('resonance field'));
  assert.ok(ALL_FIELD_KEYS.includes('stasis field'));
});

test('pickChainTargets selects closest ray hit and chains nearby unblocked mobs with falloff', () => {
  const mobs = [
    { alive: true, radius: 22, position: { x: 200, y: 0 } },
    { alive: true, radius: 20, position: { x: 340, y: 20 } },
    { alive: true, radius: 20, position: { x: 480, y: 40 } },
    { alive: true, radius: 20, position: { x: 1200, y: 40 } },
  ];
  const hits = pickChainTargets({ x: 0, y: 0 }, { x: 600, y: 0 }, mobs, {
    maxJumps: 3,
    jumpRange: 200,
    falloff: 0.78,
  });
  assert.equal(hits.length, 3);
  assert.equal(hits[0].mob, mobs[0]);
  assert.equal(hits[0].mult, 1);
  assert.equal(hits[1].mob, mobs[1]);
  assert.ok(Math.abs(hits[1].mult - 0.78) < 1e-6);
  assert.equal(hits[2].mob, mobs[2]);
  assert.ok(Math.abs(hits[2].mult - 0.78 * 0.78) < 1e-6);
});

test('computeGlaiveBounceDmg caps bonus at +60% when Elastic Edge is active', () => {
  assert.equal(computeGlaiveBounceDmg(5, 3, false), 5);
  assert.ok(Math.abs(computeGlaiveBounceDmg(5, 2, true) - 6.2) < 1e-6);
  assert.ok(Math.abs(computeGlaiveBounceDmg(5, 10, true) - 8) < 1e-6);
});

test('computeCryoSplinters creates centered 3-splinter cone', () => {
  const splinters = computeCryoSplinters({ x: 100, y: 50 }, 0, 3, 0.5);
  assert.equal(splinters.length, 3);
  assert.ok(Math.abs(splinters[0].angle - (-0.25)) < 1e-6);
  assert.ok(Math.abs(splinters[1].angle - 0) < 1e-6);
  assert.ok(Math.abs(splinters[2].angle - 0.25) < 1e-6);
});

test('evalWhipGeometry peaks reach and opens crack window at midpoint', () => {
  const mid = evalWhipGeometry({ x: 0, y: 0 }, 0, 0.5, 290, 1);
  const start = evalWhipGeometry({ x: 0, y: 0 }, 0, 0.05, 290, 1);
  assert.equal(mid.isCrackWindow, true);
  assert.equal(start.isCrackWindow, false);
  assert.ok(mid.len > start.len);
  assert.equal(mid.pts.length, 7);
});

test('calcTetherForce scales with distance exceeding rest length up to maxForce', () => {
  const p1 = { x: 0, y: 0 };
  const p2 = { x: 200, y: 0 };
  const slack = calcTetherForce(p1, p2, 250, 0.1, 20);
  assert.equal(slack.fx, 0);
  assert.equal(slack.tension, 0);

  const taut = calcTetherForce(p1, p2, 100, 0.1, 20);
  assert.ok(taut.fx > 5);
  assert.ok(taut.tension <= 1.0);
});

test('calcResonanceStandingWave generates evenly spaced harmonic nodes', () => {
  const nodes = calcResonanceStandingWave({ x: 0, y: 0 }, 0, 400, 4);
  assert.equal(nodes.length, 4);
  assert.equal(nodes[0].x, 100);
  assert.equal(nodes[3].x, 400);
  assert.ok(nodes[0].amplitude > nodes[3].amplitude);
});

test('calcVortexSuction pulls toward center with quadratic falloff', () => {
  const v = { x: 300, y: 0 };
  const close = calcVortexSuction(v, { x: 280, y: 0 }, 150, 10);
  const far = calcVortexSuction(v, { x: 170, y: 0 }, 150, 10);
  const outOfRange = calcVortexSuction(v, { x: 100, y: 0 }, 150, 10);

  assert.equal(outOfRange.inRange, false);
  assert.equal(outOfRange.fx, 0);
  assert.equal(close.inRange, true);
  assert.equal(far.inRange, true);
  assert.ok(close.fx > far.fx);
});

test('calcQuantumCollapse returns valid states and respects probability bias', () => {
  const biased = calcQuantumCollapse(42, true);
  assert.ok(['shock', 'frost', 'hyperslug'].includes(biased.type));
  assert.ok(biased.dmgMult >= 1.25);

  const normal = calcQuantumCollapse(1, false);
  assert.ok(['standard', 'shock', 'frost', 'hyperslug'].includes(normal.type));
});

test('calcFlailKinematics constructs smooth continuous chain segments', () => {
  const flail = calcFlailKinematics({ x: 0, y: 0 }, 0, Math.PI * 0.5, 120, 4);
  assert.equal(flail.segs.length, 4);
  assert.ok(flail.head.x > 0);
});




function createGameSandbox() {
  const emitted = [];
  const elements = new Map();
  const makeEl = (tag = 'div') => {
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      textContent: '',
      value: '',
      checked: false,
      style: {},
      dataset: {},
      children: [],
      attributes: new Map(),
      classList: {
        _set: new Set(),
        add(...cls) { for (const c of cls) this._set.add(c); },
        remove(...cls) { for (const c of cls) this._set.delete(c); },
        toggle(c, force) {
          if (force === undefined) {
            if (this._set.has(c)) { this._set.delete(c); return false; }
            this._set.add(c); return true;
          }
          if (force) { this._set.add(c); return true; }
          this._set.delete(c); return false;
        },
        contains(c) { return this._set.has(c); },
      },
      appendChild(child) { this.children.push(child); child.parentElement = this; return child; },
      remove() {},
      querySelector() { return makeEl('div'); },
      querySelectorAll() { return []; },
      closest() { return null; },
      after() {},
      focus() {},
      setAttribute(k, v) { this.attributes.set(k, v); },
      hasAttribute(k) { return this.attributes.has(k); },
      addEventListener() {},
      dispatchEvent() {},
      getContext() {
        return {
          save() {}, restore() {}, setTransform() {}, clearRect() {},
          beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {},
          quadraticCurveTo() {}, rect() {}, fillRect() {}, strokeRect() {}, fillText() {}, strokeText() {},
          fill() {}, stroke() {}, translate() {}, rotate() {}, scale() {}, setLineDash() {},
          createRadialGradient() { return { addColorStop() {} }; },
          createLinearGradient() { return { addColorStop() {} }; },
          measureText() { return { width: 20 }; },
          getTransform() { return {}; },
        };
      },
      get firstChild() { return this.children[0] || null; },
    };
    return el;
  };
  const bodyEl = makeEl('body');
  const headEl = makeEl('head');
  const doc = {
    body: bodyEl,
    head: headEl,
    fullscreenElement: null,
    createElement(tag) { return makeEl(tag); },
    getElementById(id) {
      if (!elements.has(id)) {
        const el = makeEl('div');
        el.id = id;
        elements.set(id, el);
      }
      return elements.get(id);
    },
  };

  const ctx = makeEl('canvas').getContext('2d');
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  const store = new Map();
  const storage = {
    getItem(k) { return store.has(k) ? store.get(k) : null; },
    setItem(k, v) { store.set(k, String(v)); },
  };

  const simulation = {
    cycle: 100,
    delta: 16.666,
    paused: false,
    isPaused: false,
    isChoosing: false,
    onTitlePage: false,
    difficulty: 2,
    difficultyMode: 2,
    difficultyOptions: {
      isHalfDamage: true,
      isMobTier23: true,
      isMobTier4: false,
      isSecondBoss: false,
      isNextTierMobs: false,
      isDoubleMobs: false,
      isStrongerConstraints: false,
      isDoubleDamageTaken: false,
      isExtraDoubleDamageTaken: false,
    },
    g: 0.0024,
    zoom: 1,
    accelScale: 1,
    healScale: 1,
    isTimeSkipping: false,
    drawTime: 8,
    drawList: [],
    ephemera: [],
    playerDmgColor: 'rgba(255,0,0,0.4)',
    removeEphemera(item) {
      const idx = this.ephemera.indexOf(item);
      if (idx !== -1) this.ephemera.splice(idx, 1);
    },
    runEphemera() {
      for (let i = this.ephemera.length - 1; i >= 0; i--) {
        if (this.ephemera[i] && typeof this.ephemera[i].do === 'function') this.ephemera[i].do();
      }
    },
    mouseInGame: { x: 250, y: 0 },
    levelsCleared: 0,
    startGame() {},
    drawCircle() {},
    inGameConsole() {},
    makeTextLog() {},
    makeGunHUD() {},
    updateGunHUD() {},
    switchGun() {
      if (typeof sandbox.b !== 'undefined' && sandbox.b.inventory.length > 0) {
        sandbox.b.activeGun = sandbox.b.inventory[sandbox.b.inventoryGun] ?? sandbox.b.inventory[0];
      }
    },
    updateTechHUD() {},
    updateHealthBar() {},
    energyGenGraphic() {},
    dmgNumbers() {},
  };

  const peers = [];
  const ngonMP = {
    S: { id: 'p1', inGame: true, solo: false, isHost: true },
    ghosts: new Map(),
    getPeers() { return peers; },
    emit(ch, ev, data) { emitted.push({ ch, ev, data }); },
    registerSync() {},
    setState() {},
  };

  const input = {
    fire: false,
    altFire: false,
    field: false,
    up: false,
    down: false,
    left: false,
    right: false,
    key: { fire: 'KeyF', altFire: 'KeyR', field: 'Space', pause: 'KeyP' },
  };

  const sandbox = {
    window: null,
    globalThis: null,
    document: doc,
    localStorage: storage,
    navigator: { userAgent: 'node' },
    performance: { now: () => 1000 },
    requestAnimationFrame() { return 1; },
    setTimeout,
    clearTimeout,
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    console,
    Math,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    JSON,
    Infinity,
    NaN,
    addEventListener() {},
    removeEventListener() {},
    KeyboardEvent: class KeyboardEvent { constructor(t, o) { this.type = t; Object.assign(this, o); } },
    simulation,
    body: [],
    cons: [],
    consBB: [],
    powerUp: [],
    map: [],
    cat: { map: 1, player: 2, bullet: 4, mobBullet: 8, mob: 16, body: 32, mobShield: 64 },
    color: { bullet: '#000', mobBullet: '#000', block: '#444' },
    level: { onLevel: 0, levelsCleared: 0, levels: ['test'], isSlowBots: false, isReducedRegen: 1, exit: { x: 0, y: 0 }, isLineOfSight: true },
    levelEditor: { isActive: false, isInvincible: false },
    localSettings: { isTrainingNotAttempted: true, isHideHUD: false, showDmgNumbers: true, loreCount: 0 },
    lore: { techCount: 0 },
    build: { unPauseGrid() {}, populateGrid() {} },
    saveGame: { clearAutosave() {} },
    mouseMove: { lock() {}, unlock() {} },
    canvas: { width: 1280, height: 720 },
    input,
    ctx,
    ngonMP,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  vm.runInContext(fs.readFileSync('lib/matter.min.js', 'utf8'), sandbox, { filename: 'lib/matter.min.js' });
  vm.runInContext(`
    var { Engine, World, Bodies, Body, Composite, Constraint, Query, Vector, Vertices, Bounds, Collision } = Matter;
    var engine = Engine.create();
    Math.seed = 12345;
    Math.seededRandom = function (min = 0, max = 1) {
      Math.seed = (Math.seed * 9301 + 49297) % 233280;
      return min + (Math.seed / 233280) * (max - min);
    };
    function seededShuffle(array) {
      var currentIndex = array.length, temporaryValue, randomIndex;
      while (0 !== currentIndex) {
        randomIndex = Math.floor(Math.seededRandom(0, currentIndex));
        currentIndex -= 1;
        temporaryValue = array[currentIndex];
        array[currentIndex] = array[randomIndex];
        array[randomIndex] = temporaryValue;
      }
      return array;
    }
    function vertexCollision(v1, v1End, domains, minHitDistance2 = 0) {
      let best = { x: null, y: null, dist2: Infinity, who: null, v1: null, v2: null };
      const rayX = v1End.x - v1.x;
      const rayY = v1End.y - v1.y;
      const rayMinX = v1.x < v1End.x ? v1.x : v1End.x;
      const rayMaxX = v1.x > v1End.x ? v1.x : v1End.x;
      const rayMinY = v1.y < v1End.y ? v1.y : v1End.y;
      const rayMaxY = v1.y > v1End.y ? v1.y : v1End.y;
      for (let j = 0; j < domains.length; j++) {
        let domain = domains[j];
        for (let i = 0; i < domain.length; ++i) {
          const bounds = domain[i].bounds;
          if (!bounds || rayMaxX < bounds.min.x || bounds.max.x < rayMinX || rayMaxY < bounds.min.y || bounds.max.y < rayMinY) continue;
          if (domain[i].mob && !domain[i].alive) continue;
          let vertices = domain[i].vertices;
          if (!vertices || !vertices.length) continue;
          const len = vertices.length - 1;
          for (let k = 0; k <= len; k++) {
            const pA = vertices[k];
            const pB = vertices[k === len ? 0 : k + 1];
            const edgeX = pB.x - pA.x;
            const edgeY = pB.y - pA.y;
            const denominator = edgeY * rayX - edgeX * rayY;
            if (denominator !== 0) {
              const offsetY = v1.y - pA.y;
              const offsetX = v1.x - pA.x;
              const a = (edgeX * offsetY - edgeY * offsetX) / denominator;
              const b = (rayX * offsetY - rayY * offsetX) / denominator;
              if (!(a > 0 && a < 1 && b > 0 && b < 1)) continue;
              const x = v1.x + a * rayX;
              const y = v1.y + a * rayY;
              const dx = v1.x - x;
              const dy = v1.y - y;
              const dist2 = dx * dx + dy * dy;
              if (dist2 >= minHitDistance2 && dist2 < best.dist2) {
                best = { x, y, dist2, who: domain[i], v1: pA, v2: pB };
              }
            }
          }
        }
      }
      return best;
    }
  `, sandbox);

  for (const file of [
    'js/query-ray-any.js',
    'js/mod-balance.js',
    'js/mods.js',
    'js/player.js',
    'js/powerup.js',
    'js/tech.js',
    'js/bullet.js',
    'js/mob.js',
    'js/spawn.js',
    'js/modmenu.js',
  ]) {
    vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
  }
  vm.runInContext('Object.assign(globalThis, { m, powerUp, powerUps, tech, b, bullet, mob, mobs, spawn });', sandbox);

  sandbox.map.push(sandbox.Bodies.rectangle(800, 0, 80, 600, { isStatic: true }));
  sandbox.m.setFillColors();
  sandbox.m.spawn();
  vm.runInContext('Object.assign(globalThis, { player, playerBody, playerHead });', sandbox);
  sandbox.Body.setPosition(sandbox.player, { x: 0, y: 0 });
  sandbox.m.pos = sandbox.player.position;
  sandbox.m.alive = true;
  sandbox.tech.resetAllTech();
  sandbox.b.zeroBotCount();
  sandbox.m.setField(0);
  sandbox.m.setMaxHealth();
  sandbox.b.setFireMethod();
  sandbox.spawn.setMobTypeSpawnOrder();

  const makeMockMob = (x = 0, y = 0, radius = 22, fill = '#999') => ({
    alive: true,
    isBoss: false,
    isMobBullet: false,
    isStatic: false,
    radius,
    mass: 4,
    health: 1,
    damageReduction: 1,
    fill,
    position: { x, y },
    positionPrev: { x, y },
    velocity: { x: 0, y: 0 },
    speed: 0,
    force: { x: 0, y: 0 },
    status: [],
    vertices: [
      { x: x - radius, y: y - radius },
      { x: x + radius, y: y - radius },
      { x: x + radius, y: y + radius },
      { x: x - radius, y: y + radius },
    ],
    seePlayer: { yes: false, recall: 0, position: { x: 0, y: 0 } },
    damageCalls: 0,
    dmgTotal: 0,
    damage(d) {
      this.damageCalls += 1;
      this.lastDmg = d;
      this.dmgTotal += d;
      this.health = Math.max(0, this.health - d);
      if (this.health <= 0.01) this.alive = false;
    },
    foundPlayer() {},
    locatePlayer() {},
    checkStatus() {},
    seePlayerCheck() {},
    attraction() {},
    do() {},
    replace() {},
  });

  const stepFrame = (steps = 1) => {
    for (let s = 0; s < steps; s++) {
      sandbox.simulation.cycle++;
      sandbox.m.cycle++;
      sandbox.b.altFire();
      sandbox.b.doPersistentGuns();
      sandbox.mobs.loop();
      sandbox.mobs.drawModOverlays();
      sandbox.tech.loopModTechs();
      sandbox.tech.drawModTechWorld();
      sandbox.m.classSystem.tick();
      sandbox.m.classSystem.draw();
      sandbox.simulation.runEphemera();
      sandbox.tech.drawModTechHUD();
      sandbox.m.classSystem.drawHUD();
      sandbox.window.NMM.world();
    }
  };

  return {
    sandbox,
    NM: sandbox.window.NMM,
    m: sandbox.m,
    b: sandbox.b,
    tech: sandbox.tech,
    mobs: sandbox.mobs,
    spawn: sandbox.spawn,
    simulation,
    player: sandbox.player,
    input,
    mobsList: sandbox.mob,
    bodiesList: sandbox.body,
    powerUpList: sandbox.powerUp,
    bulletsList: sandbox.bullet,
    peers,
    emitted,
    makeMockMob,
    stepFrame,
  };
}

test('control configuration maps right-click to altFire and removes right-click from field', () => {
  const indexJs = fs.readFileSync('js/index.js', 'utf8');
  const html = fs.readFileSync('index.html', 'utf8');
  const titleJs = fs.readFileSync('js/title.js', 'utf8');

  assert.match(indexJs, /altFire:\s*false/);
  assert.match(indexJs, /altFire:\s*"KeyR"/);
  assert.match(indexJs, /if\s*\(e\.button === 2\)\s*\{\s*input\.altFire = false;/);
  assert.match(indexJs, /if\s*\(e\.button === 2\)\s*\{\s*input\.altFire = true;/);
  assert.doesNotMatch(indexJs, /if\s*\(e\.button === 2\)\s*\{\s*input\.field/);

  assert.match(titleJs, /"altFire"/);
  assert.match(titleJs, /event\.button === 2[\s\S]*titlePage\.press\("altFire"/);

  assert.match(html, /<th>ALT FIRE<\/th>/);
  assert.match(html, /id='key-alt-fire'/);
  assert.match(html, /data-key="altFire"/);
  assert.doesNotMatch(html, /<th>FIELD<\/th>[\s\S]*?MouseRight/);
});

test('Mod Menu removes left sidebar, uses 2-column grid, and enables 31 Weapons Plus mods in one click', () => {
  const modmenuJs = fs.readFileSync('js/modmenu.js', 'utf8');
  assert.doesNotMatch(modmenuJs, /\.nmm-rail/);
  assert.match(modmenuJs, /\.nmm-list\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(modmenuJs, /\.nmm-row\.is-open\{grid-column:1\/-1\}/);

  const env = createGameSandbox();
  const { NM } = env;
  const wp = NM.packById.weapons_plus;
  assert.ok(wp, 'weapons_plus pack should exist');
  const weaponMods = NM.mods.filter((x) => x.cat === 'weapons');
  assert.equal(weaponMods.length, 31, 'expected 30 custom weapons + base_altfire');
  assert.ok(NM.byId.base_altfire, 'base_altfire mod should be registered in weapons');

  NM.selectPack('weapons_plus', true, true);
  assert.equal(wp.sel, true);
  assert.equal(weaponMods.every((x) => x.sel), true);
});

test('all 30 modded weapons execute fire, right-click altFire, tick, and draw safely', () => {
  const env = createGameSandbox();
  const { NM, b, input, mobsList, makeMockMob, stepFrame } = env;
  NM.selectPack('weapons_plus', true, true);
  NM.applySelection();

  for (const key of ALL_WEAPON_KEYS) {
    assert.equal(NM.isWeaponEnabled(key), true, `weapon mod for ${key} should be active`);
    mobsList.length = 0;
    mobsList.push(makeMockMob(160, 0), makeMockMob(340, 20));
    NM.giveGun(key);
    const gun = b.guns.find((g) => g.name === key);
    assert.ok(gun, `gun ${key} should be registered`);
    assert.equal(gun.isNativeModGun, true, `gun ${key} should be native in bullet.js`);

    gun.fire();
    input.altFire = false;
    stepFrame(1);

    input.altFire = true;
    stepFrame(1);
    input.altFire = false;
    stepFrame(4);
  }
});

test('Frost Lance performs close-range melee thrust/lunge while Crossbow shoots long-range bolts', () => {
  const env = createGameSandbox();
  const { NM, b, bulletsList, input, mobsList, makeMockMob, stepFrame } = env;
  NM.select('cryo_lance', true, true);
  NM.select('chrono_crossbow', true, true);
  NM.applySelection();

  const closeMob = makeMockMob(200, 0, 22);
  closeMob.health = 25;
  const farMob = makeMockMob(700, 0, 22);
  farMob.health = 25;
  mobsList.push(closeMob, farMob);

  NM.giveGun('frost lance');
  const cryoGun = b.guns.find((g) => g.name === 'frost lance');
  cryoGun.fire();
  assert.ok(cryoGun._s.t > 0, 'frost lance should start a melee thrust timer');
  assert.equal(bulletsList.length, 0, 'frost lance must not launch projectile javelins on primary fire');
  stepFrame(16);
  assert.ok(closeMob.dmgTotal > 0, 'frost lance thrust should hit close-range mob');
  assert.equal(closeMob.isSlowed, true, 'frost lance thrust should chill close-range mob');
  assert.equal(farMob.dmgTotal, 0, 'frost lance melee thrust must not reach far 700px mob');

  // Right-click Glacial Lunge
  input.altFire = true; stepFrame(1); input.altFire = false;
  assert.equal(cryoGun._s.lunge, true, 'frost lance right-click should activate Glacial Lunge');

  // Crossbow fires long-range traveling bolts and collapses domes on right-click
  NM.giveGun('crossbow');
  const chronoIdx = b.guns.findIndex((g) => g.name === 'crossbow');
  const chronoGun = b.guns[chronoIdx];
  b.inventoryGun = b.inventory.indexOf(chronoIdx);
  env.simulation.switchGun();
  chronoGun.fire();
  assert.equal(chronoGun._s.bolts.length, 1);
  assert.ok(chronoGun._s.bolts[0].vx >= 35, 'crossbow should launch high-velocity long-range bolt');
  stepFrame(15);
  assert.ok(chronoGun._s.zones.length >= 1, 'crossbow bolt impact should deploy slow-time zone');

  input.altFire = true; stepFrame(1); input.altFire = false;
  stepFrame(1);
  assert.equal(chronoGun._s.zones.length, 0, 'crossbow right-click should immediately collapse active domes');
});

test('Tether uses Left=Side A / Right=Side B, slams mobs/blocks, and safely pulls multiplayer peers', () => {
  const env = createGameSandbox();
  const { NM, sandbox, b, input, mobsList, bodiesList, peers, emitted, makeMockMob, stepFrame } = env;
  NM.select('bio_tether', true, true);
  NM.applySelection();
  NM.giveGun('tether');
  const btGun = b.guns.find((g) => g.name === 'tether');

  // Mob at x=120, dynamic block at x=220
  const mobTarget = makeMockMob(120, 0, 24);
  mobTarget.health = 50;
  mobTarget.mass = 5;
  const blockTarget = sandbox.Bodies.rectangle(220, 0, 50, 50, { isStatic: false, mass: 6 });
  mobsList.push(mobTarget);
  bodiesList.push(blockTarget);

  // Left-click fires Side A
  btGun.fire();
  assert.equal(btGun._s.darts[0].side, 'A');
  stepFrame(4);
  assert.equal(btGun._s.targetA, mobTarget);

  // Clear mob out of ray path or place block closer to test Side B attaching to block
  mobTarget.position.y = 200;
  stepFrame(20);
  input.altFire = true;
  stepFrame(1);
  input.altFire = false;
  const dartB = btGun._s.darts.find((d) => d.side === 'B');
  assert.ok(dartB, 'right-click should shoot Side B dart');

  stepFrame(8);
  assert.ok(btGun._s.targetB && btGun._s.targetB._body === blockTarget, 'Side B dart should latch onto physics block');
  assert.ok(btGun._s.tetherT > 0, 'active tether should engage between mob and block');

  // Step tether ticks until slam collision occurs
  mobTarget.position = { x: 205, y: 0 };
  const dmgBeforeSlam = mobTarget.dmgTotal;
  stepFrame(1);
  assert.ok(mobTarget.dmgTotal > dmgBeforeSlam + 8, 'mob-to-block tether slam should inflict mass-weighted crush damage');

  // Test peer-safe pull: Side A on peer, Side B on wall/mob => emits tetherPull and deals 0 damage to peer
  mobsList.length = 0;
  bodiesList.length = 0;
  emitted.length = 0;
  let peerDamaged = false;
  peers.push({
    id: 'p2', name: 'Ally', alive: true, dead: false, paused: false,
    cur: { x: 160, y: 0, vx: 0, vy: 0 },
    damage() { peerDamaged = true; },
  });

  btGun.fire(); // Side A hits peer at x=160
  stepFrame(6);
  assert.ok(btGun._s.targetA && btGun._s.targetA.isPeerAnchor && btGun._s.targetA.id === 'p2');

  // Right-click Side B toward wall at x=800 (move peer aside temporarily so ray passes)
  peers[0].cur.y = -120;
  stepFrame(20);
  input.altFire = true; stepFrame(1); input.altFire = false;
  stepFrame(25);
  assert.ok(btGun._s.targetB && btGun._s.targetB.isWallAnchor, 'Side B should anchor to wall');
  const pullEvs = emitted.filter((e) => e.ev === 'tetherPull');
  assert.ok(pullEvs.length > 0 && pullEvs[0].data.to === 'p2', 'tether should emit safe tetherPull impulse for peer');
  assert.equal(peerDamaged, false, 'tether must never inflict damage on multiplayer allies');
});

test('Base Weapons Alt Fire handles all 12 core n-gon guns safely on right-click', () => {
  const env = createGameSandbox();
  const { NM, b, sandbox, input, mobsList, bulletsList, makeMockMob, stepFrame } = env;
  NM.select('base_altfire', true, true);
  NM.applySelection();

  mobsList.push(makeMockMob(180, 0, 22));
  const droneBody = sandbox.Bodies.circle(40, 0, 8, { isDrone: true });
  const expBody = sandbox.Bodies.circle(60, 0, 8, { explodeRad: 80, endCycle: 500 });
  expBody.do = () => {};
  const mineBody = sandbox.Bodies.circle(80, 0, 8, { bulletType: 'mine', isArmed: false, endCycle: 500 });
  const lamBody = sandbox.Bodies.circle(90, 0, 8, { isLaminar: true, target: mobsList[0], endCycle: 500 });
  bulletsList.push(droneBody, expBody, mineBody, lamBody);

  const coreGuns = ['nail gun', 'shotgun', 'super balls', 'wave', 'missiles', 'spores', 'drones', 'foam', 'harpoon', 'laser', 'mine', 'grenades'];
  for (let i = 0; i < coreGuns.length; i++) {
    const idx = b.guns.findIndex((g) => g.name === coreGuns[i]);
    assert.ok(idx >= 0, `core gun ${coreGuns[i]} missing`);
    b.guns[idx].have = true;
    b.guns[idx].ammo = 50;
    b.activeGun = idx;
    stepFrame(60);
    env.m.fireCDcycle = 0;
    env.m.energy = 1;
    input.altFire = true;
    stepFrame(1);
    input.altFire = false;
    stepFrame(1);
  }
});

test('Co-op Boss evaluateWeakPointSync requires 2 different players when >=2 alive and falls back cleanly for 1 survivor', () => {
  const env = createGameSandbox();
  const { mobs } = env;
  const now = 10000;
  assert.equal(mobs.evaluateWeakPointSync({ t: 9800, by: 'p1' }, { t: 9850, by: 'p2' }, now, 900, 2).synced, true);
  assert.equal(mobs.evaluateWeakPointSync({ t: 9800, by: 'p1' }, { t: 9850, by: 'p1' }, now, 900, 2).synced, false);
  assert.equal(mobs.evaluateWeakPointSync({ t: 8000, by: 'p1' }, { t: 9850, by: 'p2' }, now, 900, 2).synced, false);
  // Single survivor grace fallback prevents softlocks
  assert.equal(mobs.evaluateWeakPointSync({ t: 9500, by: 'p1' }, { t: 9850, by: 'p1' }, now, 900, 1).synced, true);
});

test('Class Skins enforce max 1 class, Chaos Tech swaps guns + techs, and Overclock cycles heat stalls cleanly', () => {
  const env = createGameSandbox();
  const { m, tech } = env;
  assert.equal(m.classSystem.CLASS_DEFS.length, 8);
  let cls = m.classSystem.selectClassExclusive(null, 'glass_cannon');
  assert.equal(cls, 'glass_cannon');
  cls = m.classSystem.selectClassExclusive(cls, 'tank');
  assert.equal(cls, 'tank');

  const swap = tech.rollChaosSwap('shotgun', ['shotgun'], ['shotgun', 'laser', 'prism'], [
    { name: 'choke', isGunTech: true, requires: 'shotgun, not prism', count: 1 },
    { name: 'pulse', isGunTech: true, requires: 'laser', count: 0 },
    { name: 'beamfocus', isGunTech: true, requires: 'laser', count: 0 },
    { name: 'refract', isGunTech: true, requires: 'prism', count: 0 },
  ], () => 0.1);
  assert.notEqual(swap.nextGun, 'shotgun');
  assert.deepEqual(Array.from(swap.techsToRemove), ['choke']);
  assert.equal(swap.techsToAdd.length, 1);

  // Zero owned gun techs => zero free gun techs added on swap
  const zeroSwap = tech.rollChaosSwap('shotgun', ['shotgun'], ['shotgun', 'laser'], [
    { name: 'choke', isGunTech: true, requires: 'shotgun', count: 0 },
    { name: 'pulse', isGunTech: true, requires: 'laser', count: 0 },
  ], () => 0.2);
  assert.equal(zeroSwap.nextGun, 'laser');
  assert.equal(zeroSwap.techsToRemove.length, 0);
  assert.equal(zeroSwap.techsToAdd.length, 0);

  let oc = { heat: 95, overheated: false, stallLeft: 0 };
  oc = tech.stepOverclockHeat(oc, true, 0.25, {});
  assert.equal(oc.overheated, true);
  assert.ok(oc.stallLeft > 0);
  for (let i = 0; i < 40; i++) oc = tech.stepOverclockHeat(oc, false, 0.1, {});
  assert.equal(oc.overheated, false);
  assert.equal(oc.heat, 0);
});

test('New Mobs, Co-op Bosses, Tech Packs, and Class Skins register and execute cleanly in sandbox', () => {
  const env = createGameSandbox();
  const { NM, stepFrame } = env;
  for (const id of ['new_mobs', 'coop_bosses', 'mp_tech', 'synergy_tech', 'chaos_tech', 'overclock_tech', 'class_skins']) {
    assert.ok(NM.byId[id], `mod ${id} should be registered`);
    NM.select(id, true, true);
  }
  NM.applySelection();
  stepFrame(6);
  for (const id of ['new_mobs', 'coop_bosses', 'mp_tech', 'synergy_tech', 'chaos_tech', 'overclock_tech', 'class_skins']) {
    assert.equal(NM.byId[id].err, 0, `mod ${id} had ${NM.byId[id].err} runtime error(s)`);
  }
});

test('Level 0 Class Selection Orb integration, #choose-grid picker, and preset override behavior', () => {
  const levelJs = fs.readFileSync('js/level.js', 'utf8');
  const powerupJs = fs.readFileSync('js/powerup.js', 'utf8');
  assert.match(levelJs, /shouldSpawnClassOrb[\s\S]*directSpawn\([^)]*"classOrb"/);
  assert.match(powerupJs, /drawClassOrb\s*\(/);
  assert.match(powerupJs, /classOrb:\s*\{[\s\S]*onClassOrbPickup/);
  assert.match(powerupJs, /if\s*\(type === "classOrb"\)\s*isCanceled\s*=\s*false/);

  const env = createGameSandbox();
  const { NM, sandbox } = env;
  NM.select('class_skins', true, true);
  NM.applySelection();

  const api = sandbox.m.classSystem;
  assert.equal(api.shouldSpawnClassOrb(), true, 'should spawn Class Orb on Level 0 when preset is none');

  // After pickup, shouldSpawnClassOrb flips false and selecting a class applies cleanly
  api.onClassOrbPickup();
  assert.equal(api.shouldSpawnClassOrb(), false, 'should not respawn Class Orb after pickup in same run');
  const grid = sandbox.document.getElementById('choose-grid');
  assert.match(grid.innerHTML, /class-picker-card/, 'pickup opens card picker inside #choose-grid');

  api.selectClass('tank');
  assert.equal(api.getActiveClassId(), 'tank');
  assert.equal(api.getMaxHealthMult(), 1.55);
  assert.ok(Math.abs(sandbox.m.maxHealth - 1.55) < 1e-6);

  // Level 1+ should not spawn orb
  api.resetRunState();
  sandbox.level.levelsCleared = 1;
  assert.equal(api.shouldSpawnClassOrb(), false, 'Level 1+ never spawns Class Orb');
});

test('All 8 Playstyle Classes execute distinct combat, movement, defense, and utility mechanics', () => {
  const playerJs = fs.readFileSync('js/player.js', 'utf8');
  const bulletJs = fs.readFileSync('js/bullet.js', 'utf8');
  const mobJs = fs.readFileSync('js/mob.js', 'utf8');
  assert.match(playerJs, /onBeforeTakeDamage/);
  assert.match(playerJs, /getMaxHealthMult/);
  assert.match(playerJs, /getSpeedMult/);
  assert.match(playerJs, /getPlayerAlphaMult/);
  assert.match(bulletJs, /isWeaponsLocked/);
  assert.match(bulletJs, /getBulletSpeedMult/);
  assert.match(mobJs, /modifyOutgoingHit/);
  assert.match(mobJs, /onDamageDealt/);
  assert.match(mobJs, /__isRealMobDamage/);

  const env = createGameSandbox();
  const { NM, sandbox, m, b, simulation, input, emitted, makeMockMob, stepFrame } = env;
  NM.select('class_skins', true, true);
  NM.applySelection();
  const api = sandbox.m.classSystem;

  // 1. Glass Cannon: 0.35x HP, 2.65x dmg, 1.08x speed
  api.selectClass('glass_cannon');
  assert.ok(Math.abs(m.maxHealth - 0.35) < 1e-6);
  assert.ok(Math.abs(api.getSpeedMult() - 1.08) < 1e-6);
  const gcMob = makeMockMob(120, 0);
  gcMob.health = 10;
  b.hitMob(gcMob, 2);
  assert.ok(Math.abs(gcMob.lastDmg - 5.3) < 1e-6, 'Glass Cannon multiplies outgoing hit by 2.65x');

  // 2. Swarm of Drones: hard-locks weapons + alt-fire and deploys 7 real vanilla bots with +45% stat boost
  api.selectClass('drone_swarm');
  assert.equal(api.isWeaponsLocked(), true);
  assert.equal(NM.isWeaponsLocked(), true);
  b.giveGuns('nail gun');
  b.fireCDcycle = 0;
  input.fire = true;
  const bulletsBeforeLock = sandbox.bullet.length;
  b.fire();
  assert.equal(sandbox.bullet.length, bulletsBeforeLock, 'b.fire blocks firing while Drone Swarm is active');
  input.fire = false;
  input.altFire = true;
  stepFrame(1);
  assert.equal(b.altDown(), false, 'b.altDown returns false when weapons are locked');
  assert.equal(b.altJustPressed(), false, 'b.altJustPressed returns false when weapons are locked');
  assert.equal(NM.altDown(), false, 'NM.altDown returns false when weapons are locked');
  assert.equal(NM.altJustPressed(), false, 'NM.altJustPressed returns false when weapons are locked');
  input.altFire = false;

  assert.equal(sandbox.tech.nailBotCount, 2, 'Swarm grants 2 vanilla nail bots');
  assert.equal(sandbox.tech.laserBotCount, 1, 'Swarm grants 1 vanilla laser bot');
  assert.equal(sandbox.tech.soundBotCount, 1, 'Swarm grants 1 vanilla sound bot');
  assert.equal(sandbox.tech.boomBotCount, 1, 'Swarm grants 1 vanilla boom bot');
  assert.equal(sandbox.tech.orbitBotCount, 1, 'Swarm grants 1 vanilla orbit bot');
  assert.equal(sandbox.tech.dynamoBotCount, 1, 'Swarm grants 1 vanilla dynamo bot');
  assert.equal(sandbox.b.totalBots(), 7, 'Swarm physically spawns 7 vanilla permanent bots');
  const swarmBoost = api.getSwarmBoost();
  assert.ok(swarmBoost && swarmBoost.active);
  assert.ok(Math.abs(swarmBoost.damageMult - 1.45) < 1e-6);
  assert.ok(Math.abs(swarmBoost.fireRateMult - 1.45) < 1e-6);
  assert.ok(Math.abs(swarmBoost.rangeMult - 1.25) < 1e-6);
  assert.ok(Math.abs(swarmBoost.speedMult - 1.25) < 1e-6);

  // 3. Tank: cleanly revokes Swarm bots on class switch, 1.55x HP, 1.15x DMG, 0.85x DR, and balanced kinetic shield (0.25)
  api.selectClass('tank');
  assert.equal(sandbox.b.totalBots(), 0, 'Switching away from Swarm revokes granted vanilla bots');
  assert.equal(sandbox.tech.nailBotCount, 0);
  assert.equal(api.getSwarmBoost(), null);
  assert.ok(Math.abs(m.maxHealth - 1.55) < 1e-6);
  assert.ok(Math.abs(api.getDamageTakenMult() - 0.85) < 1e-6);
  const tankMob = makeMockMob(120, 0);
  tankMob.health = 10;
  b.hitMob(tankMob, 2);
  assert.ok(Math.abs(tankMob.lastDmg - 2.3) < 1e-6, 'Tank deals +15% viable offense damage');
  const hpBeforeTank = m.health;
  m.takeDamage(0.18, false);
  assert.equal(m.health, hpBeforeTank, 'Tank shield absorbs 0.18 hit without HP loss');
  assert.ok(api.getTankShieldState().shield < 0.25, 'Tank shield pool drains when absorbing hits');
  assert.ok(simulation.ephemera.some((e) => e.text === 'BLOCKED'), 'Tank block pushes BLOCKED ephemera');

  // 4. Vampire: 0.8x HP and 3.5% lifesteal on damage dealt
  api.selectClass('vampire');
  assert.ok(Math.abs(m.maxHealth - 0.8) < 1e-6);
  m.health = 0.40;
  const vMob = makeMockMob(100, 0);
  vMob.health = 5;
  b.hitMob(vMob, 2);
  assert.ok(m.health > 0.45, `Vampire should siphon HP on hit (got ${m.health})`);

  // 5. Ghost: 0.55 alpha and pre-damage PHASE dodge when roll < 0.28
  api.selectClass('ghost');
  assert.equal(api.getPlayerAlphaMult(), 0.55);
  const origRandom = Math.random;
  Math.random = () => 0.1;
  try {
    const hpGhost = m.health;
    m.takeDamage(0.5, false);
    assert.equal(m.health, hpGhost, 'Ghost phase dodge prevents HP loss');
    assert.ok(simulation.ephemera.some((e) => e.text === 'PHASE'), 'Ghost phase dodge spawns PHASE label');
  } finally {
    Math.random = origRandom;
  }

  // 6. Gambler: 0.5x-2.8x per-hit variance with JACKPOT floating label
  api.selectClass('gambler');
  Math.random = () => 0.99;
  try {
    const gMob = makeMockMob(120, 0);
    gMob.health = 10;
    b.hitMob(gMob, 2);
    assert.ok(Math.abs(gMob.lastDmg - 5.6) < 1e-6, 'Gambler top roll inflicts 2.8x jackpot damage');
    assert.ok(simulation.ephemera.some((e) => typeof e.text === 'string' && e.text.includes('JACKPOT')), 'Gambler jackpot pushes JACKPOT ephemera');
  } finally {
    Math.random = origRandom;
  }

  // 7. Sniper: 1.75x bullet speed & distance-scaled damage up to +90%
  api.selectClass('sniper');
  assert.equal(api.getBulletSpeedMult(), 1.75);
  NM.proj.length = 0;
  NM.shoot({ x: 0, y: 0, vx: 10, vy: 0, dmg: 1 });
  assert.ok(Math.abs(NM.proj[0].vx - 17.5) < 1e-6, 'Sniper boosts projectile velocity by 1.75x');
  const nearMob = makeMockMob(100, 0);
  nearMob.health = 10;
  const farMob = makeMockMob(1000, 0);
  farMob.health = 10;
  b.hitMob(nearMob, 2);
  b.hitMob(farMob, 2);
  assert.ok(farMob.lastDmg >= 3.7 && farMob.lastDmg > nearMob.lastDmg * 1.7, 'Sniper deals up to +90% bonus damage at long range');

  // 8. Medic: 1.1x HP, 1.1s revive timing, and self/ally pulse healing
  api.selectClass('medic');
  assert.equal(api.isMedic(), true);
  assert.equal(api.getReviveTimeSec(), 1.1);
  env.peers.push({ id: 'p2', alive: true, dead: false, cur: { x: 80, y: 0 } });
  m.health = 0.5;
  simulation.cycle = 89; m.cycle = 89;
  stepFrame(1); // advances to 90 (90 % 45 === 0)
  assert.ok(m.health > 0.5, 'Medic aura pulse heals injured player');
  assert.ok(emitted.some((e) => e.ev === 'medicPulse'), 'Medic pulse broadcasts MP aura event');
  env.peers.pop();
});

test('Pre-spawn 1-for-1 replacement keeps wave & boss totals exact (~25% swap) and preserves Level 0 boss gates', () => {
  const env = createGameSandbox();
  const { NM, sandbox, mobsList, powerUpList } = env;
  NM.select('new_mobs', true, true);
  NM.select('coop_bosses', true, true);
  NM.applySelection();

  // 100 regular wave spawns => exactly 100 non-shield wave mobs total (zero wave count inflation)
  mobsList.length = 0;
  for (let i = 0; i < 100; i++) {
    sandbox.spawn.randomMob(i * 10, 0, Infinity);
  }
  assert.equal(mobsList.filter((mb) => !mb.shield).length, 100, 'randomMob pre-spawn replacement preserves exact 1-for-1 mob count');
  const variants = mobsList.filter((mb) => mb._mt === 'nmVariant').length;
  assert.ok(variants >= 10 && variants <= 45, `Expected ~25% custom variants across 100 spawns, got ${variants}`);

  // Disabled new_mobs spawns 0 variants
  NM.select('new_mobs', false, true);
  mobsList.length = 0;
  for (let i = 0; i < 20; i++) sandbox.spawn.randomMob(i * 10, 0, Infinity);
  assert.equal(mobsList.filter((mb) => !mb.shield).length, 20);
  assert.equal(mobsList.filter((mb) => mb._mt === 'nmVariant').length, 0);

  // Level 0 / Difficulty 1 boss gate drops powerUp, never nmCoopBoss
  mobsList.length = 0;
  sandbox.simulation.difficultyMode = 1;
  sandbox.level.levelsCleared = 0;
  powerUpList.length = 0;
  for (let i = 0; i < 20; i++) sandbox.spawn.randomLevelBoss(0, 0);
  assert.equal(mobsList.length, 0, 'Difficulty 1 Level 0 randomLevelBoss spawns no boss');
  assert.ok(powerUpList.length >= 20);

  // Boss-eligible level mixes ~35% 1-for-1 Mobs Plus pool bosses without mutating vanilla bosses
  sandbox.simulation.difficultyMode = 2;
  sandbox.level.levelsCleared = 3;
  mobsList.length = 0;
  for (let i = 0; i < 100; i++) sandbox.spawn.randomLevelBoss(i * 20, 0, ['blockBoss']);
  assert.equal(mobsList.filter((mb) => !mb.shield).length, 100, 'randomLevelBoss pre-spawn replacement preserves exact 1-for-1 boss count');
  const customBosses = mobsList.filter((mb) => mb.isCustomBoss).length;
  assert.ok(customBosses >= 15 && customBosses <= 60, `Expected ~35% Mobs Plus pool bosses across 100 boss spawns, got ${customBosses}`);
});

test('All 5 redesigned Mobs Plus variants (Splitter, Healer, Cloaker, Mimic, Reflector) use custom visuals and unique projectiles', () => {
  const env = createGameSandbox();
  const { NM, sandbox, mobsList, bulletsList, simulation, makeMockMob, stepFrame } = env;
  NM.select('new_mobs', true, true);
  NM.applySelection();

  const splitter = sandbox.spawn.nmVariant('splitter', 100, 0);
  const healer = sandbox.spawn.nmVariant('healer', 200, 0);
  const cloaker = sandbox.spawn.nmVariant('cloaker', 500, 0);
  const mimic = sandbox.spawn.nmVariant('mimic', 260, 0);
  const reflector = sandbox.spawn.nmVariant('reflector', 180, 0);

  for (const mb of [splitter, healer, cloaker, mimic, reflector]) {
    assert.equal(mb._nmCustomVisual, true, 'Redesigned variants suppress plain polygon fill via _nmCustomVisual');
    assert.equal(mb.fill, 'transparent');
  }

  // 1. Splitter divides at <=0.52 HP
  splitter.health = 0.45;
  // 2. Healer heals lowest-HP injured nearby ally at cycle % 54 === 0
  const injured = makeMockMob(240, 0);
  injured.health = 0.3;
  mobsList.push(injured);
  // 3. Reflector bounces front bullet
  const frontBullet = sandbox.Bodies.circle(145, 0, 5);
  frontBullet.isMobBullet = false;
  sandbox.Body.setVelocity(frontBullet, { x: 12, y: 0 });
  bulletsList.push(frontBullet);

  simulation.cycle = 53;
  env.m.cycle = 53;
  env.m.immuneCycle = 10000;
  stepFrame(1); // cycle 54: cloaker beyond 205px is cloaked before firing
  const cloakerRole = sandbox.mobs.getRoleForMob(cloaker);
  assert.equal(cloakerRole.cloaked, true, 'Cloaker cloaks when beyond 205px');

  stepFrame(75); // allow all variants to fire unique projectiles
  assert.equal(cloakerRole.cloaked, false, 'Cloaker uncloaks briefly when firing ricochetNeedle');
  assert.ok(mobsList.length > 6, 'Splitter spawns splitling children when damaged below 52% HP');
  assert.ok(injured.health > 0.3, 'Healer repairs nearby lowest-HP injured mob');
  assert.ok(frontBullet.velocity.x < 0, 'Reflector reverses incoming player bullet velocity');
  assert.ok(sandbox.mobs._mimicShots.some((ms) => ['wedge', 'siphonRing', 'ricochetNeedle', 'beamBolt', 'glaiveShard', 'emberDiamond', 'arcBomb', 'chevronDart', 'crescentArc'].includes(ms.kind)), 'Redesigned variants fire unique custom projectiles');
  assert.equal(mimic._mt, 'nmVariant');
  assert.equal(reflector._mt, 'nmVariant');
});

test('Unified Mobs Plus pack merges new_mobs & coop_bosses and adds 4 distinct geometric bosses to pool', () => {
  const env = createGameSandbox();
  const { NM, sandbox, mobsList, simulation, m, stepFrame } = env;
  const pack = NM.packs.find((p) => p.id === 'mobs_plus');
  assert.ok(pack, 'Mobs Plus pack should exist');
  assert.equal(NM.packs.some((p) => p.id === 'bosses_plus'), false, 'Legacy separate bosses_plus pack must be removed');
  assert.equal(NM.byId.new_mobs.cat, 'mobs_plus');
  assert.equal(NM.byId.coop_bosses.cat, 'mobs_plus');

  const modmenuJs = fs.readFileSync('js/modmenu.js', 'utf8');
  assert.match(modmenuJs, /id:\s*"mobs_plus"[\s\S]*name:\s*"Mobs Plus"/);
  assert.doesNotMatch(modmenuJs, /id:\s*"bosses",\s*name:/);

  NM.select('coop_bosses', true, true);
  NM.applySelection();

  assert.deepEqual(Array.from(sandbox.spawn.mobsPlusBossList), [
    'chronoWardenBoss',
    'prismArchitectBoss',
    'magnetSovereignBoss',
    'swarmNexusBoss',
  ]);

  const spawnedBosses = sandbox.spawn.mobsPlusBossList.map((name, idx) => sandbox.spawn[name](280 + idx * 80, 0));
  for (const boss of spawnedBosses) {
    assert.ok(boss && boss.isBoss && boss.isCustomBoss && boss._nmCustomVisual);
    assert.equal(boss.fill, 'transparent');
  }

  // Advance enough cycles to observe each boss's signature ability
  simulation.cycle = 0;
  m.cycle = 0;
  m.immuneCycle = 10000;
  let sawChrono = false, sawPrismTelegraph = false, sawPrismFire = false, sawMagnetPulse = false;
  for (let f = 0; f < 170; f++) {
    stepFrame(1);
    if (sandbox.mobs._chronoZones.length > 0) sawChrono = true;
    if (sandbox.mobs._prismBeams.some((b) => !b.fire)) sawPrismTelegraph = true;
    if (sandbox.mobs._prismBeams.some((b) => b.fire)) sawPrismFire = true;
    if (sandbox.mobs._magnetPulses.length > 0) sawMagnetPulse = true;
  }
  assert.ok(sawChrono, 'Chrono Warden deploys dilation chronospheres');
  assert.ok(sawPrismTelegraph && sawPrismFire, 'Prism Architect telegraphs and fires prism lasers');
  assert.ok(sawMagnetPulse, 'Magnet Sovereign emits magnetic polarity pulses');
  assert.ok(mobsList.some((mb) => mb._isSwarmBomber), 'Swarm Nexus deploys swarmBomber delta-wing drones');

  // Existing vanilla boss must remain unmodified when custom boss pack is enabled
  const beforeVanilla = mobsList.length;
  sandbox.spawn.shooterBoss(400, 0);
  const vanillaBoss = mobsList.slice(beforeVanilla).find((mb) => mb && mb.isBoss) || mobsList.slice(beforeVanilla)[0];
  assert.ok(vanillaBoss && vanillaBoss.isBoss);
  stepFrame(4);
  assert.ok(!vanillaBoss.isCustomBoss && !vanillaBoss.isCoopSentinel, 'Vanilla bosses are never converted into shield-wrapped variants');
});

test('Extra 7 Weapons and Tech Packs (Chaos, Overclock, Synergy, MP Tech) run cleanly in sandbox', () => {
  const env = createGameSandbox();
  const { NM, b, input, mobsList, m, makeMockMob, stepFrame } = env;
  const extraWeapons = [
    'chain_lightning', 'black_hole_launcher', 'turret_deployer',
    'blueprint_gun', 'flamethrower', 'summon_gun', 'magnet_gun',
  ];
  for (const id of [...extraWeapons, 'chaos_tech', 'overclock_tech', 'synergy_tech', 'mp_tech']) {
    NM.select(id, true, true);
  }
  NM.applySelection();
  const target = makeMockMob(160, 0, 26);
  target.health = 40;
  mobsList.push(target);

  for (const id of extraWeapons) {
    const def = NM.byId[id];
    const gName = def.equip && def.equip.gun;
    NM.giveGun(gName);
    const gun = b.guns.find((g) => g.name === gName);
    assert.ok(gun, `Extra weapon gun ${gName} should exist`);
    input.fire = true;
    m.fireCDcycle = 0;
    gun.fire && gun.fire();
    stepFrame(4);
    input.altFire = true; stepFrame(1); input.altFire = false;
    input.fire = false;
  }
  assert.equal(NM.byId.chaos_tech.err, 0);
  assert.equal(NM.byId.overclock_tech.err, 0);
  assert.equal(NM.byId.synergy_tech.err, 0);
  assert.equal(NM.byId.mp_tech.err, 0);
});

test('Real js/bullet.js permanent bots receive Drone Swarm stat boosts', () => {
  const noop = () => {};
  const makePolygon = (x, y, sides, r, opts) => ({
    position: { x, y },
    velocity: { x: 0, y: 0 },
    force: { x: 0, y: 0 },
    mass: 1,
    inertia: 1,
    vertices: [{ x, y }],
    ...opts,
  });
  let boostRef = null;
  const botSandbox = {
    window: null,
    console,
    Math,
    Infinity,
    Number,
    Bodies: {
      polygon: makePolygon,
      rectangle: (x, y, w, h, opts) => makePolygon(x, y, 4, w, opts),
    },
    Composite: { add() {}, remove() {} },
    Matter: { Body: { setAngle: noop, setAngularVelocity: noop, setPosition: noop, setVelocity: noop }, Query: { region: () => [], rayAny: () => false } },
    Vector: { add: (a, b2) => ({ x: a.x + b2.x, y: a.y + b2.y }), sub: (a, b2) => ({ x: a.x - b2.x, y: a.y - b2.y }), mult: (a, s) => ({ x: a.x * s, y: a.y * s }), normalise: (a) => a, magnitude: () => 10, magnitudeSquared: () => 100, angle: () => 0, perp: (a) => a, rotate: (a) => a },
    cat: { bullet: 4, map: 1, body: 2, mob: 8, mobBullet: 16, mobShield: 32 },
    engine: { world: {} },
    player: { position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 } },
    m: { angle: 0, pos: { x: 0, y: 0 }, cycle: 10, immuneCycle: 0, energy: 1, isCloak: false, fieldCDcycle: 0, addEnergy: noop, history: [] },
    mob: [],
    map: [],
    body: [],
    simulation: { cycle: 10, drawTime: 8, drawList: [], ephemera: [], difficultyOptions: { isStrongerConstraints: false } },
    level: { isSlowBots: false, isReducedRegen: 1 },
    tech: {
      dynamoBotCount: 0, nailBotCount: 0, laserBotCount: 0, foamBotCount: 0, soundBotCount: 0, boomBotCount: 0, orbitBotCount: 0, plasmaBotCount: 0, missileBotCount: 0,
      isDynamoBotUpgrade: false, isNailBotUpgrade: false, isLaserBotUpgrade: false, isFoamBotUpgrade: false, isSoundBotUpgrade: false, isBoomBotUpgrade: false, isOrbitBotUpgrade: false,
      bulletsLastLonger: 1, isPlasmaRange: 1, laserDrain: 1, laserDamage: 1, wavePacketDamage: 1, explosiveRadius: 1,
      isEnergyHealth: false, isElectronvolt: false, isSoliton: false, isCrit: false, isBulletTeleport: false,
    },
    ctx: {},
    color: { bullet: '#000' },
  };
  botSandbox.window = {
    ngonTechClasses: {
      getSwarmBoost: () => boostRef,
    },
  };
  vm.createContext(botSandbox);
  const bulletSrc = fs.readFileSync('js/bullet.js', 'utf8');
  vm.runInContext(bulletSrc + '\n;this.b = b; this.bullet = bullet;', botSandbox, { filename: 'js/bullet.js' });

  const bReal = botSandbox.b;
  const origRand = Math.random;
  Math.random = () => 0.5;
  try {
    // Baseline bots (no Swarm boost)
    boostRef = null;
    bReal.nailBot({ x: 0, y: 0 }, true);
    bReal.laserBot({ x: 0, y: 0 }, true);
    bReal.dynamoBot({ x: 0, y: 0 }, true);
    bReal.orbitBot({ x: 0, y: 0 }, true);
    const [baseNail, baseLaser, baseDynamo, baseOrbit] = botSandbox.bullet.slice();

    // Boosted Swarm bots
    botSandbox.bullet.length = 0;
    boostRef = { active: true, damageMult: 1.45, fireRateMult: 1.45, rangeMult: 1.25, speedMult: 1.25, energyScaleMult: 1.4, drainMult: 0.55 };
    bReal.nailBot({ x: 0, y: 0 }, true);
    bReal.laserBot({ x: 0, y: 0 }, true);
    bReal.dynamoBot({ x: 0, y: 0 }, true);
    bReal.orbitBot({ x: 0, y: 0 }, true);
    const [swNail, swLaser, swDynamo, swOrbit] = botSandbox.bullet.slice();

    assert.ok(swNail.delay < baseNail.delay, 'Swarm boosts nailBot fire rate (lower delay)');
    assert.ok(swNail.acceleration > baseNail.acceleration, 'Swarm boosts nailBot flight speed');
    assert.ok(Math.abs(swNail.swarmDmg - 1.45) < 1e-6, 'Swarm boosts nailBot projectile damage');
    assert.ok(swLaser.laserDamage > baseLaser.laserDamage * 1.4, 'Swarm boosts laserBot laserDamage');
    assert.ok(swLaser.drain < baseLaser.drain * 0.6, 'Swarm lowers laserBot energy drain');
    assert.ok(swLaser.range > baseLaser.range * 1.2, 'Swarm increases laserBot range');
    assert.ok(Math.abs(swDynamo.energyScale - 1.4) < 1e-6, 'Swarm boosts dynamoBot energy generation');
    assert.ok(swOrbit.dmgScale > baseOrbit.dmgScale * 1.4, 'Swarm boosts orbitBot damage');
    assert.ok(swOrbit.orbitalSpeed > baseOrbit.orbitalSpeed * 1.2, 'Swarm boosts orbitBot orbital speed');
  } finally {
    Math.random = origRand;
  }
});

test('Modded Mobs & Co-op Bosses use valid chassis, tier-scaled damage, and active splitling AI', () => {
  const env = createGameSandbox();
  const { NM, sandbox, mobsList, stepFrame } = env;
  const mobsApi = sandbox.mobs;
  NM.select('new_mobs', true, true);
  NM.select('coop_bosses', true, true);
  NM.applySelection();

  const spawnedKinds = [];
  for (const kind of ['shooter', 'striker', 'beamer', 'hopper', 'grower', 'focuser', 'laser', 'stabber', 'pulsar']) {
    const orig = sandbox.spawn[kind];
    sandbox.spawn[kind] = function (...args) {
      spawnedKinds.push(kind);
      return orig.apply(this, args);
    };
  }
  const origMobsSpawn = mobsApi.spawn;
  const spawnedExtras = [];
  mobsApi.spawn = function (...args) {
    spawnedExtras.push(args);
    return origMobsSpawn.apply(this, args);
  };

  let sp = null;
  for (const role of ['splitter', 'healer', 'cloaker', 'mimic', 'reflector']) {
    const mb = sandbox.spawn.nmVariant(role, 200, 0);
    assert.ok(mb, `${role} should spawn cleanly`);
    assert.equal(mb._mt, 'nmVariant');
    if (role === 'splitter') sp = mb;
  }
  assert.equal(spawnedKinds.length, 5, 'All 5 roles should dispatch to existing vanilla spawn constructors (never non-existent cell/blocker)');

  // Splitlings created from splitter must have mobile AI (do) and zero extra powerup drops
  const beforeSplitCount = mobsList.length;
  sp.health = 0.4;
  env.simulation.cycle = 19;
  env.m.cycle = 19;
  stepFrame(1);
  const children = mobsList.slice(beforeSplitCount);
  assert.ok(children.length >= 2, 'Splitter should spawn splitling children');
  for (const child of children) {
    assert.equal(typeof child.do, 'function', 'Splitling child must have an active .do() AI loop');
    assert.equal(child.isDropPowerUp, false, 'Splitlings should not drop extra powerups');
  }

  // Mobs Plus Bosses render tier health bars and use tier-appropriate DR
  sandbox.level.levelsCleared = 3;
  sandbox.simulation.difficultyOptions.isMobTier23 = false;
  const boss = sandbox.spawn.nmCoopBoss(300, 0);
  assert.ok(boss && boss.isBoss && boss.isCustomBoss);
  assert.ok(boss.damageReduction <= 0.25 && boss.damageReduction >= 0.16);
  let drewHealthBar = false;
  boss.seePlayer = { yes: true, recall: 60, position: { x: 0, y: 0 } };
  boss.healthBar1 = () => { drewHealthBar = true; };
  boss.do();
  assert.equal(drewHealthBar, true, 'Mobs Plus Boss should render healthBar1 in its do() loop');
});

test('#choose-grid Cancel button stays visible and clickable across Level 0 and all draft widths', () => {
  const cssText = fs.readFileSync('style.css', 'utf8');
  assert.match(cssText, /\.research-cancel\s*\{[^}]*display:\s*flex;/);
  assert.match(cssText, /\.cancel-card\s*\{[^}]*flex:\s*0 0 auto;/);
  assert.match(cssText, /\.research-card\s*\{[^}]*flex:\s*1 1 0;[^}]*min-width:\s*0;/);

  const gridEl = {
    style: {},
    classList: {
      _set: new Set(['choose-grid-no-images']),
      add(...cls) { cls.forEach((c) => this._set.add(c)); },
      remove(...cls) { cls.forEach((c) => this._set.delete(c)); },
      contains(c) { return this._set.has(c); },
    },
  };
  const pSandbox = {
    console,
    Math,
    localSettings: { isTrainingNotAttempted: true, isHideHUD: false },
    canvas: { width: 1280, height: 720 },
    document: {
      body: { style: {} },
      fullscreenElement: null,
      getElementById(id) { return id === 'choose-grid' ? gridEl : { style: {} }; },
    },
    m: { alive: true, fieldMode: 0, fieldUpgrades: [{ name: 'emitter' }], pos: { x: 0, y: 0 }, cycle: 10, immuneCycle: 0 },
    b: { inventory: [], guns: [] },
    tech: {
      isSuperDeterminism: false,
      isCancelTech: false,
      cancelTechCount: 0,
      isJunkResearch: false,
      isResearchReality: false,
      extraChoices: 0,
      isInPilot: false,
      isDeterminism: false,
      isExtraBotOption: false,
      tech: [],
    },
    level: { levelsCleared: 0, fewerChoices: 0, blurryChoices: false },
    simulation: { paused: false, isChoosing: false, difficultyOptions: { isStrongerConstraints: false } },
    build: { unPauseGrid() {} },
    mouseMove: { lock() {}, unlock() {} },
    requestAnimationFrame() {},
    setTimeout() {},
  };
  vm.createContext(pSandbox);
  vm.runInContext(fs.readFileSync('js/powerup.js', 'utf8') + '\n;this.powerUps = powerUps;', pSandbox, { filename: 'js/powerup.js' });

  pSandbox.powerUps.research.count = 12;
  for (const width of [1280, 1800, 2000]) {
    pSandbox.canvas.width = width;
    for (const type of ['gun', 'field', 'tech']) {
      const html = pSandbox.powerUps.buildColumns(3, type);
      assert.match(html, /class='cancel-card' onclick='powerUps\.endDraft\(/, `Cancel button missing or unclickable for ${type} at width ${width}`);
      assert.doesNotMatch(html, /visibility:\s*hidden/, 'Cancel button must never be hidden on Level 0');
      assert.doesNotMatch(html, /width:\s*275px|width:\s*95px/, 'Hardcoded pixel widths that overflow narrow columns must not be emitted');
    }
  }
  assert.equal(pSandbox.powerUps.researchAndCancelText('constraint'), '', 'Constraint header should return empty string cleanly');
  assert.doesNotMatch(pSandbox.powerUps.cancelText('tech'), /visibility:\s*hidden/);
  pSandbox.powerUps.endDraft('classOrb', false);
  assert.equal(gridEl.classList.contains('choose-grid-no-images'), true, 'Closing classOrb preserves choose-grid-no-images styling for later drafts');
});

test('Mod HUD anchors below #guns, Class status moves read-only to pause menu, host mods sync without clobbering guest storage, and weapon alt-fires behave distinctly', () => {
  const env = createGameSandbox();
  const { NM, sandbox, tech, m } = env;
  const fillCalls = [];
  const origFillRect = sandbox.ctx.fillRect.bind(sandbox.ctx);
  sandbox.ctx.fillRect = (x, y, w, h) => {
    fillCalls.push({ x, y, w, h });
    return origFillRect(x, y, w, h);
  };
  const gunsEl = sandbox.document.getElementById('guns');
  gunsEl.getBoundingClientRect = () => ({ top: 20, bottom: 150, height: 130, left: 16, width: 120 });

  NM.select('overclock_tech', true, true);
  NM.select('chaos_tech', true, true);
  NM.select('class_skins', true, true);
  NM.applySelection();
  tech.giveTech('overclocked chamber');
  tech.giveTech('chaos protocol');

  // Before selecting a class, status summary shows enabled + None selected
  let clsSummary = m.classSystem.getStatusSummary();
  assert.equal(clsSummary.enabled, true);
  assert.equal(clsSummary.id, null);
  assert.equal(clsSummary.name, 'None selected');

  m.classSystem.selectClass('tank');
  tech.modTechState.chaosBanner = 'CHAOS: LASER';
  tech.modTechState.chaosBannerT = 60;
  tech.drawModTechHUD();
  const afterTechY = sandbox.window.__ngonHudStackY;
  assert.ok(afterTechY > 160, 'Overclock + Chaos HUDs stack strictly below #guns bottom (150)');
  const fillsAfterTech = fillCalls.length;

  // Class status is no longer rendered onto gameplay canvas
  m.classSystem.drawHUD();
  assert.equal(fillCalls.length, fillsAfterTech, 'm.classSystem.drawHUD must not draw onto the live gameplay canvas');
  assert.equal(sandbox.window.__ngonHudStackY, afterTechY, 'm.classSystem.drawHUD must not advance HUD stack cursor');

  const yPositions = fillCalls.filter((c) => c.h >= 24).map((c) => c.y);
  assert.equal(yPositions[0], 160);
  for (let i = 1; i < yPositions.length; i++) {
    assert.ok(yPositions[i] >= yPositions[i - 1] + 28, `HUD panels overlap at y=${yPositions[i - 1]} -> ${yPositions[i]}`);
  }

  // Class status summary reflects active Tank and Drone Swarm details cleanly
  clsSummary = m.classSystem.getStatusSummary();
  assert.equal(clsSummary.id, 'tank');
  assert.match(clsSummary.name, /Tank/);
  assert.match(clsSummary.statusLine, /Shield/i);

  m.classSystem.selectClass('drone_swarm');
  clsSummary = m.classSystem.getStatusSummary();
  assert.equal(clsSummary.id, 'drone_swarm');
  assert.match(clsSummary.statusLine, /Active Bots:\s*7/i);

  // Verify pause menu renders read-only #pause-class card using getStatusSummary()
  const indexJs = fs.readFileSync('js/index.js', 'utf8');
  const simulationJs = fs.readFileSync('js/simulation.js', 'utf8');
  assert.doesNotMatch(simulationJs, /classSystem\.drawHUD\s*\(/, 'simulation.js must not invoke classSystem.drawHUD');
  assert.match(indexJs, /getStatusSummary\(\)[\s\S]*?id="pause-class"[\s\S]*?clsInfo\.statusLine/, 'js/index.js must render read-only #pause-class from getStatusSummary()');
  assert.doesNotMatch(indexJs, /id="pause-class"[\s\S]{0,400}(<button|<select|selectClass\()/i, '#pause-class must remain read-only with no switching controls');

  // Verify applying host mods during an active run activates them without overwriting guest localStorage
  NM.save();
  const savedGuestRaw = sandbox.localStorage.getItem('nmm.state.v2');
  assert.ok(savedGuestRaw, 'NM.save writes nmm.state.v2');
  NM.applyHostConfig({
    mods: ['overclock_tech', 'chaos_tech', 'new_mobs'],
    modCfg: { overclock_tech: { heatRate: 1.5 } },
    techFlags: { shieldBoost: true },
  });
  assert.equal(NM.byId.new_mobs.sel, true);
  assert.equal(NM.byId.new_mobs.on, true, 'active-run applyHostConfig turns host mods on immediately');
  assert.equal(sandbox.localStorage.getItem('nmm.state.v2'), savedGuestRaw, 'applyHostConfig must not clobber guest localStorage');

  // Verify rail arc piercing lance, enlarged black holes, and harpoon refund in source
  const bulletJs = fs.readFileSync('js/bullet.js', 'utf8');
  assert.match(bulletJs, /piercing Tesla rail-lance/);
  assert.match(bulletJs, /b\.harpoon\(muzzle,\s*null,\s*angle,\s*1\.15,\s*true,\s*24,\s*true,\s*0\.2\)/);
  assert.match(bulletJs, /r:\s*ev\s*\?\s*42\s*:\s*34/);
  assert.match(bulletJs, /pullR\s*=\s*\(ev\s*\?\s*430\s*:\s*340\)/);
});

test('Reworked weapons (nanite, vortex, scattergun, chain lightning, turret deployer, summon gun) have distinct mechanics & MP fixes are wired', () => {
  const bulletJs = fs.readFileSync('js/bullet.js', 'utf8');
  const mpJs = fs.readFileSync('js/multiplayer.js', 'utf8');
  const playerJs = fs.readFileSync('js/player.js', 'utf8');
  const levelJs = fs.readFileSync('js/level.js', 'utf8');

  // Reworked weapon mechanics in bullet.js
  assert.match(bulletJs, /hex-cutter swarms[\s\S]*lattice implosion/);
  assert.match(bulletJs, /cyclonic wind-blade discs[\s\S]*updraft shear/);
  assert.match(bulletJs, /double-helix quantum waves[\s\S]*phase-slug/);
  assert.match(bulletJs, /forked Tesla arcs[\s\S]*storm pylons/);
  assert.match(bulletJs, /magnetic turrets[\s\S]*intercept pulse/);
  assert.match(bulletJs, /Void-Glyph Archons[\s\S]*converging slash/);

  // Multiplayer fixes: unticked Exit Match save checkbox, held block mask phasing, exit door ripple/charge sync, shared Experiment Mode
  assert.match(mpJs, /okLabel:\s*host\s*\?\s*'End match'\s*:\s*'Leave',\s*checked:\s*false/);
  assert.match(mpJs, /renderExpHeader\s*\(\)/);
  assert.match(mpJs, /launchSharedExperiment\s*\(/);
  assert.match(mpJs, /getExitVisualState/);
  assert.match(mpJs, /getExitActors/);
  assert.match(playerJs, /holdingTarget[\s\S]*collisionFilter\.mask/);
  assert.match(levelJs, /getExitVisualState/);
  assert.match(levelJs, /getExitActors/);
});


