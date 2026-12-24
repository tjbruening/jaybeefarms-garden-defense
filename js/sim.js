/* JayBeeFarms: Garden Defense — game rules. No DOM, no drawing: the same file runs in the browser and in Node tests.
   Space is measured in cells: lane 0..4, x 0..8 where 0 is the nursery end and 8 is where pests climb on. */
(function (root) {
  'use strict';
  const LANES = 5, COLS = 8, STEP = 1 / 60;

  const DEFENDERS = {
    butter: { name: 'Butterhead', cost: 50, cd: 4, hp: 300, blurb: 'Soaks up lamp light and makes more.', first: 5, every: 20 },
    cherry: { name: 'Cherry Tom', cost: 100, cd: 3, hp: 300, blurb: 'Fires cherry tomatoes down the lane.', every: 1.4, dmg: 20 },
    rocky:  { name: 'Rocky Wool', cost: 50, cd: 18, hp: 3400, blurb: 'A stubborn grow cube. Blocks the lane.' },
    mint:   { name: 'Frostmint', cost: 175, cd: 7, hp: 300, blurb: 'Icy breath slows pests to a crawl.', every: 1.5, dmg: 20 },
    dot:    { name: 'Lady Dot', cost: 125, cd: 9, hp: 650, blurb: 'Punches anything that gets close.', every: .62, dmg: 48, reach: 1.45 },
    chili:  { name: 'Hot Chili', cost: 125, cd: 26, hp: 9999, blurb: 'One big bang. Clears a 3 by 3 patch.', fuse: .95, dmg: 1600 },
    bubbles:{ name: 'Bubbles', cost: 200, cd: 9, hp: 350, blurb: 'Fizzes all around. Root rot hates air.', every: 1.7, dmg: 26 }
  };
  const ORDER = ['butter', 'cherry', 'rocky', 'mint', 'dot', 'chili', 'bubbles'];
  const UNLOCK = { butter: 1, cherry: 1, rocky: 2, mint: 3, dot: 4, chili: 5, bubbles: 7 };

  const PESTS = {
    aphid: { name: 'Aphid', hp: 170, v: .22, dps: 90, note: 'Sips sap. Never alone.' },
    capper:{ name: 'Net-Cup Aphid', hp: 200, armor: 380, v: .225, dps: 90, note: 'That helmet takes a beating.' },
    gnat:  { name: 'Fungus Gnat', hp: 130, v: .46, dps: 75, fly: true, note: 'Fast. Flies right over Rocky Wool.' },
    algae: { name: 'Algae', hp: 460, v: .175, dps: 110, note: 'Pop it and it splits in two.' },
    slimelet: { name: 'Algaelet', hp: 100, v: .3, dps: 60, note: '' },
    rot:   { name: 'Root Rot', hp: 1800, v: .14, smash: 420, smashEvery: 1.25, note: 'Big and slow. Bubbles hurt it most.' },
    king:  { name: 'The Rot King', hp: 17000, v: .062, smash: 1200, smashEvery: 1.6, note: 'Three lanes wide. Hold the line!' }
  };

  // Each wave: [seconds after the wave starts, pest, how many, gap between them]
  const WAVES = [
    { s: [[0, 'aphid', 1, 0], [14, 'aphid', 1, 0], [28, 'aphid', 2, 6]] },
    { s: [[0, 'aphid', 1, 0], [9, 'aphid', 2, 5], [25, 'aphid', 3, 4]] },
    { s: [[0, 'aphid', 2, 4], [10, 'gnat', 1, 0], [20, 'aphid', 3, 3], [31, 'gnat', 2, 3]] },
    { s: [[0, 'capper', 1, 0], [10, 'aphid', 3, 3], [23, 'gnat', 2, 2], [31, 'capper', 2, 4], [40, 'aphid', 3, 2]] },
    { swarm: 1, s: [[0, 'algae', 1, 0], [8, 'aphid', 4, 2.4], [20, 'gnat', 3, 1.5], [27, 'aphid', 6, 1], [33, 'capper', 3, 2], [42, 'algae', 2, 2]] },
    { s: [[0, 'capper', 3, 3], [11, 'algae', 3, 4], [24, 'aphid', 6, 1.4], [34, 'gnat', 5, 1.4], [42, 'capper', 4, 1.6]] },
    { s: [[0, 'rot', 1, 0], [9, 'aphid', 7, 1.6], [21, 'algae', 3, 2.5], [31, 'gnat', 6, 1.2], [40, 'capper', 4, 2], [47, 'rot', 1, 0]] },
    { s: [[0, 'capper', 5, 2], [11, 'gnat', 7, 1.1], [20, 'algae', 5, 1.8], [30, 'rot', 2, 4], [38, 'aphid', 10, .8], [47, 'capper', 4, 1]] },
    { s: [[0, 'rot', 3, 3.5], [11, 'capper', 6, 1.6], [21, 'gnat', 8, 1], [29, 'algae', 5, 1.6], [38, 'aphid', 10, .8], [46, 'rot', 2, 3], [50, 'capper', 5, .8]] },
    { swarm: 1, final: 1, s: [[0, 'aphid', 7, 1], [8, 'king', 1, 0], [15, 'capper', 5, 2], [27, 'gnat', 7, 1.2], [37, 'algae', 4, 2], [47, 'rot', 2, 3], [55, 'aphid', 10, .9], [66, 'capper', 5, 1.5], [76, 'gnat', 8, 1], [86, 'rot', 2, 3]] }
  ];
  const BLOOM = { cost: 400, time: 7, cd: 24, unlock: 6 };
  const START_DELAY = 22, BREATHER = 6, LAMP_EVERY = 5.6, ORB = 25;

  function create(opts) {
    opts = opts || {};
    return {
      seed: (opts.seed || 7) >>> 0, t: 0, light: 150, nextId: 1,
      wave: 0, phase: 'ready', phaseT: START_DELAY, waveT: 0, queue: [], waveSize: 0,
      cells: Array(LANES * COLS).fill(null), pests: [], shots: [], orbs: [], gushes: [],
      pumps: Array(LANES).fill(true), bloom: 0, bloomCd: 0, cooldown: {}, seen: {}, laneBag: [],
      lampT: 3, state: 'play', events: [], loseLane: -1,
      stats: { popped: 0, planted: 0, light: 0, pumps: 0 }
    };
  }
  function rnd(s) {
    s.seed = (s.seed + 0x6D2B79F5) | 0;
    let t = Math.imul(s.seed ^ s.seed >>> 15, 1 | s.seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  const emit = (s, t, d) => s.events.push(Object.assign({ t }, d));
  const at = (s, lane, col) => s.cells[lane * COLS + col];
  const unlocked = (s, k) => Math.max(1, s.wave + (s.phase === 'rest' ? 1 : 0)) >= UNLOCK[k];

  function canPlace(s, k, lane, col) {
    if (s.state !== 'play') return 'over';
    if (lane < 0 || lane >= LANES || col < 0 || col >= COLS) return 'off';
    if (!unlocked(s, k)) return 'locked';
    if ((s.cooldown[k] || 0) > 0) return 'cooldown';
    if (s.light < DEFENDERS[k].cost) return 'light';
    if (at(s, lane, col)) return 'taken';
    return '';
  }
  function place(s, k, lane, col) {
    if (canPlace(s, k, lane, col)) return null;
    const D = DEFENDERS[k];
    s.light -= D.cost; s.cooldown[k] = D.cd; s.stats.planted++;
    const d = { id: s.nextId++, k, lane, col, hp: D.hp, max: D.hp, t: 0,
      cd: k === 'butter' ? D.first : k === 'chili' ? D.fuse : .5, act: 9, hurt: 9 };
    s.cells[lane * COLS + col] = d;
    emit(s, 'plant', { d });
    return d;
  }
  function remove(s, lane, col) {
    const d = at(s, lane, col);
    if (!d || s.state !== 'play') return false;
    const back = Math.round(DEFENDERS[d.k].cost * .5 * (d.hp / d.max) / 5) * 5;
    s.cells[lane * COLS + col] = null; s.light += back;
    emit(s, 'snip', { d, back });
    return true;
  }
  const canBloom = s => s.state === 'play' && s.wave >= BLOOM.unlock && s.bloom <= 0 && s.bloomCd <= 0 && s.light >= BLOOM.cost;
  /** Pull the lamp cord: every defender works double time for a few seconds and recovers a little. */
  function bloom(s) {
    if (!canBloom(s)) return false;
    s.light -= BLOOM.cost; s.bloom = BLOOM.time; s.bloomCd = BLOOM.time + BLOOM.cd;
    for (const d of s.cells) if (d) d.hp = Math.min(d.max, d.hp + d.max * .35);
    emit(s, 'bloom', {}); return true;
  }
  function collect(s, id) {
    const i = s.orbs.findIndex(o => o.id === id);
    if (i < 0) return false;
    const o = s.orbs[i]; s.orbs.splice(i, 1);
    s.light += o.val; s.stats.light += o.val;
    emit(s, 'collect', { o });
    return true;
  }
  function pickLane(s, k) {
    if (k === 'king') return 2;
    if (!s.laneBag.length) {
      s.laneBag = s.wave === 1 ? [1, 2, 3] : [0, 1, 2, 3, 4];
      for (let i = s.laneBag.length - 1; i > 0; i--) { const j = rnd(s) * (i + 1) | 0; [s.laneBag[i], s.laneBag[j]] = [s.laneBag[j], s.laneBag[i]]; }
    }
    return s.laneBag.pop();
  }
  function spawn(s, k, lane, x) {
    const P = PESTS[k];
    const e = { id: s.nextId++, k, lane, x: x == null ? COLS + .55 : x, px: 0, hp: P.hp, max: P.hp, armor: P.armor || 0,
      v: P.v * (.94 + rnd(s) * .12), slow: 0, bite: 0, eating: false, smashT: 0, t: rnd(s) * 9, hurt: 9, over: 0, summon: 9 };
    e.px = e.x; s.pests.push(e);
    emit(s, 'spawn', { e, first: !s.seen[k] && k !== 'slimelet' });
    s.seen[k] = 1;
    return e;
  }
  const covers = (e, lane) => e.k === 'king' ? Math.abs(e.lane - lane) <= 1 : e.lane === lane;

  function hurt(s, e, dmg, kind) {
    if (e.hp <= 0) return;
    if (e.k === 'rot' && kind === 'bubble') dmg *= 3.4;
    if (e.k === 'king') { if (kind === 'bubble') dmg *= 2; if (kind === 'blast') dmg = 700; if (kind === 'gush') dmg = 1500; }
    e.hurt = 0;
    if (e.armor > 0 && kind !== 'gush') {
      e.armor -= dmg;
      if (e.armor <= 0) { dmg = -e.armor; e.armor = 0; emit(s, 'helmet', { e }); } else return;
    }
    e.hp -= dmg;
    if (e.hp <= 0) {
      s.stats.popped++;
      emit(s, 'die', { e, kind });
      if (e.k === 'algae' && kind !== 'gush' && kind !== 'blast') {
        spawn(s, 'slimelet', e.lane, Math.max(.1, e.x - .22)); spawn(s, 'slimelet', e.lane, e.x + .3);
      }
      if (e.k === 'king') s.pests.forEach(o => { if (o !== e && o.hp > 0) { o.hp = 0; s.stats.popped++; emit(s, 'die', { e: o, kind: 'gush' }); } });
    }
  }
  function hurtDef(s, d, dmg) {
    d.hp -= dmg; d.hurt = 0;
    if (d.hp <= 0) { s.cells[d.lane * COLS + d.col] = null; emit(s, 'eaten', { d }); }
  }
  function startWave(s) {
    s.wave++; s.phase = 'wave'; s.waveT = 0;
    const W = WAVES[s.wave - 1]; s.queue = [];
    for (const [t0, k, n, gap] of W.s) for (let i = 0; i < n; i++) s.queue.push({ t: t0 + i * gap, k });
    s.queue.sort((a, b) => a.t - b.t); s.waveSize = s.queue.length;
    emit(s, 'wave', { n: s.wave, swarm: !!W.swarm, final: !!W.final });
  }

  function step(s) {
    const dt = STEP;
    if (s.state !== 'play') { s.t += dt; return; }
    s.t += dt;
    for (const k in s.cooldown) if (s.cooldown[k] > 0) s.cooldown[k] = Math.max(0, s.cooldown[k] - dt);

    s.bloom = Math.max(0, s.bloom - dt); s.bloomCd = Math.max(0, s.bloomCd - dt);
    // ---- waves
    if (s.phase === 'ready' || s.phase === 'rest') {
      s.phaseT -= dt;
      if (s.phaseT <= 0) startWave(s);
    } else {
      s.waveT += dt;
      while (s.queue.length && s.queue[0].t <= s.waveT) { const q = s.queue.shift(); spawn(s, q.k, pickLane(s, q.k)); }
      if (!s.queue.length) {
        const clear = !s.pests.length;
        if (s.wave === WAVES.length) {
          if (clear) { s.state = 'won'; emit(s, 'win', {}); return; }
        } else if (clear || s.waveT > 68) {
          s.phase = 'rest'; s.phaseT = BREATHER;
          emit(s, 'rest', { next: s.wave + 1, unlock: ORDER.find(k => UNLOCK[k] === s.wave + 1) || (s.wave + 1 === BLOOM.unlock ? 'bloom' : null) });
        }
      }
    }
    // ---- lamp light
    s.lampT -= dt;
    if (s.lampT <= 0) {
      s.lampT = LAMP_EVERY * (.85 + rnd(s) * .3);
      const o = { id: s.nextId++, from: 'lamp', lane: Math.floor(rnd(s) * LANES), x: .7 + rnd(s) * (COLS - 1.6), age: 0, land: 2.6, val: ORB };
      s.orbs.push(o); emit(s, 'orb', { o });
    }
    for (let i = s.orbs.length - 1; i >= 0; i--) {
      const o = s.orbs[i]; o.age += dt;
      if (o.age > o.land + 11) { s.orbs.splice(i, 1); emit(s, 'orbgone', { o }); }
    }
    // ---- defenders
    for (const d of s.cells) {
      if (!d) continue;
      const D = DEFENDERS[d.k]; d.t += dt; d.act += dt; d.hurt += dt;
      if (d.k === 'rocky') continue;
      d.cd -= s.bloom > 0 && d.k !== 'butter' && d.k !== 'chili' ? dt * 2.2 : dt;
      if (d.cd > 0) continue;
      if (d.k === 'butter') {
        d.cd = D.every; d.act = 0;
        const o = { id: s.nextId++, from: 'butter', lane: d.lane + (rnd(s) - .5) * .3, x: d.col + .5 + (rnd(s) - .5) * .5, ox: d.col + .5, ol: d.lane, age: 0, land: .7, val: ORB };
        s.orbs.push(o); emit(s, 'orb', { o, d });
      } else if (d.k === 'cherry' || d.k === 'mint') {
        const px = d.col + .5;
        if (s.pests.some(e => covers(e, d.lane) && e.x > px - .3 && e.x < COLS + .4)) {
          d.cd = D.every; d.act = 0;
          s.shots.push({ id: s.nextId++, k: d.k, lane: d.lane, x: px + .3, px: px + .3, from: px, v: 5.2, dmg: D.dmg, spin: rnd(s) * 6 });
          emit(s, 'shoot', { d });
        } else d.cd = .08;
      } else if (d.k === 'dot') {
        const px = d.col + .5; let best = null;
        for (const e of s.pests) { const r = e.k === 'king' ? .7 : 0; if (e.hp > 0 && covers(e, d.lane) && e.x - r - px < D.reach && e.x - px > -.6 && (!best || e.x < best.x)) best = e; }
        if (best) { d.cd = D.every; d.act = 0; d.swing = (d.swing || 0) + 1; emit(s, 'punch', { d, e: best }); hurt(s, best, D.dmg, 'punch'); }
        else d.cd = .06;
      } else if (d.k === 'bubbles') {
        const hit = s.pests.filter(e => near(e, d, 1.65));
        if (hit.length) { d.cd = D.every; d.act = 0; emit(s, 'fizz', { d }); hit.forEach(e => hurt(s, e, D.dmg, 'bubble')); }
        else d.cd = .1;
      } else if (d.k === 'chili') {
        s.cells[d.lane * COLS + d.col] = null;
        emit(s, 'boom', { d });
        s.pests.filter(e => near(e, d, 1.75)).forEach(e => hurt(s, e, D.dmg, 'blast'));
      }
    }
    // ---- shots
    for (let i = s.shots.length - 1; i >= 0; i--) {
      const b = s.shots[i]; b.px = b.x; b.x += b.v * dt;
      let hit = null;
      for (const e of s.pests) {
        if (e.hp <= 0 || !covers(e, b.lane)) continue;
        const r = e.k === 'king' ? .85 : .3;
        if (b.x >= e.x - r && b.from <= e.x + .35 && (!hit || e.x < hit.x)) hit = e;
      }
      if (hit) {
        s.shots.splice(i, 1);
        if (b.k === 'mint') hit.slow = hit.k === 'king' ? 1.2 : 3.2;
        emit(s, 'hit', { b, e: hit, armored: hit.armor > 0 });
        hurt(s, hit, b.dmg, b.k);
      } else if (b.x > COLS + .8) s.shots.splice(i, 1);
    }
    // ---- pumps already gushing
    for (let i = s.gushes.length - 1; i >= 0; i--) {
      const g = s.gushes[i]; g.x += 5.5 * dt;
      for (const e of s.pests) if (e.hp > 0 && covers(e, g.lane) && e.x < g.x + .3 && !(g.hit[e.id])) {
        g.hit[e.id] = 1; hurt(s, e, 99999, 'gush');
        if (e.k === 'king' && e.hp > 0) e.x = Math.min(COLS, e.x + 1.1);
      }
      if (g.x > COLS + 1.2) s.gushes.splice(i, 1);
    }
    // ---- pests
    for (const e of s.pests.slice()) {
      if (e.hp <= 0) continue;
      const P = PESTS[e.k];
      e.px = e.x; e.t += dt; e.hurt += dt; e.slow = Math.max(0, e.slow - dt);
      const pace = e.slow > 0 ? .48 : 1, boss = e.k === 'king';
      let prey = [], queued = false; // walkers line up behind whoever is already chewing, so a crowd stays countable
      if (!boss) for (const o of s.pests) if (o !== e && o.lane === e.lane && o.eating && o.hp > 0 && !PESTS[o.k].fly === !P.fly && (o.x < e.x || (o.x === e.x && o.id < e.id)) && e.x - o.x < .5) queued = true;
      for (let L = boss ? e.lane - 1 : e.lane; L <= (boss ? e.lane + 1 : e.lane); L++) for (let c = 0; c < COLS; c++) {
        const d = at(s, L, c); if (!d || d.k === 'chili') continue;
        const gap = e.x - (c + .5), front = boss ? 1.35 : queued ? 1.15 : .52;
        if (P.fly && d.k === 'rocky') { if (Math.abs(gap) < .7) e.over = Math.min(1, e.over + dt * 5); continue; }
        if (gap < front && gap > -.35) prey.push(d);
      }
      if (P.fly) e.over = Math.max(0, e.over - dt * 1.6);
      e.eating = prey.length > 0;
      if (e.eating) {
        if (P.smash) {
          e.smashT += dt * pace;
          if (e.smashT >= P.smashEvery) { e.smashT = 0; emit(s, 'smash', { e, prey: prey.slice() }); prey.forEach(d => hurtDef(s, d, P.smash)); }
        } else {
          hurtDef(s, prey[0], P.dps * pace * dt); e.bite += dt * pace;
          if (e.bite > .5) { e.bite = 0; emit(s, 'bite', { e, d: prey[0] }); }
        }
      } else if (!queued) { e.smashT = Math.max(0, e.smashT - dt); e.x -= e.v * pace * dt; }
      if (boss && e.x < COLS - .4) {
        e.summon -= dt;
        if (e.summon <= 0) { e.summon = 13; emit(s, 'roar', { e }); spawn(s, 'aphid', 0); spawn(s, 'aphid', 4); }
      }
      if (e.x < (boss ? .75 : -.05)) {
        const lanes = boss ? [1, 2, 3] : [e.lane];
        const ready = lanes.filter(L => s.pumps[L]);
        if (ready.length) ready.forEach(L => { s.pumps[L] = false; s.stats.pumps++; s.gushes.push({ lane: L, x: -.5, hit: {} }); emit(s, 'gush', { lane: L }); });
        else if (e.x < (boss ? .2 : -.62) && !s.gushes.some(g => covers(e, g.lane))) { s.state = 'lost'; s.loseLane = e.lane; emit(s, 'lose', { e }); return; }
      }
    }
    s.pests = s.pests.filter(e => e.hp > 0);
  }
  function near(e, d, r) {
    if (e.hp <= 0) return false;
    if (e.k === 'king') return Math.abs(e.lane - d.lane) <= 2 && Math.abs(e.x - (d.col + .5)) < r + .7;
    return Math.abs(e.lane - d.lane) <= 1 && Math.abs(e.x - (d.col + .5)) < r;
  }
  /** Run progress 0..1 for the wave meter. */
  function progress(s) {
    if (!s.wave) return 0;
    const n = WAVES.length;
    let f = s.phase === 'rest' ? 1 : s.waveSize ? 1 - s.queue.length / s.waveSize : 0;
    if (s.wave === n && s.pests.length && f === 1) f = .97;
    return Math.min(1, (s.wave - 1 + f) / n);
  }
  root.Sim = { LANES, COLS, STEP, DEFENDERS, ORDER, UNLOCK, PESTS, WAVES, BLOOM, canBloom, bloom, create, step, place, canPlace, remove, collect, spawn, at, unlocked, progress, covers };
  if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
