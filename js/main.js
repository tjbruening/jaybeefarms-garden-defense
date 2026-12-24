/* JayBeeFarms: Garden Defense — ties rules, picture, sound and input together. */
(function () {
  'use strict';
  const { $, show } = UI, { L, pos } = Scene, { DEFENDERS: DEF, PESTS, ORDER, LANES, COLS, STEP } = Sim, { clamp, lerp, ease, INK } = Art, sin = Math.sin, R = Math.random;
  const cv = $('#stage'), g = cv.getContext('2d', { alpha: false });
  let mode = 'title', s = null, saves = [], paused = false, acc = 0, prev = 0, sel = null, snip = false, hover = null, ghost = null, drag = null, keyCur = null;
  let corpses = [], flyers = [], pull = 0, bloomAsk = 0, freeze = 0, overT = 0, speed = 1, dprCap = 2, slowFrames = 0, titleT = 0, tut = 0, tutT = 0, fired = [9, 9, 9, 9, 9], mouse = { x: -1, y: -1, touch: false };
  const v = { t: 0, day: 0, flicker: 0, lost: false, lostT: 0, party: false };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, x) { try { localStorage.setItem(k, JSON.stringify(x)); } catch (e) {} } };
  const aimD = () => L.port ? 'u' : 'r', aimE = () => L.port ? 'd' : 'l';

  const vig = document.createElement('canvas'); vig.width = vig.height = 128; { const q = vig.getContext('2d'), r = q.createRadialGradient(64, 64, 34, 64, 64, 90); r.addColorStop(0, 'rgba(200,30,70,0)'); r.addColorStop(1, 'rgb(200,30,70)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); }

  // ------------------------------------------------------------ sizing
  function resize() {
    const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, dprCap); cv.width = W * dpr; cv.height = H * dpr;
    const cs = getComputedStyle($('#safe')); L.safeT = parseFloat(cs.paddingTop) || 0; L.safeB = parseFloat(cs.paddingBottom) || 0;
    const port = H > W * 1.05, short = !port && H < 560; document.body.classList.toggle('port', port); document.body.classList.toggle('short', short);
    document.body.style.setProperty('--tray', clamp(H * .135, 84, 112) + 'px');
    UI.paintIcons(Math.min(devicePixelRatio || 1, 2)); Scene.layout(W, H, dpr); if (mode === 'title') Title.layout(L); else warm();
  }

  /** Paint every character part once while the screen changes, so nothing is built mid-fight. */
  function warm() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); Art.soft();
    for (const k of ORDER) for (const hp of k === 'rocky' ? [1, .5, .2] : [1, .3]) Art.defender(q, k, { t: 1, aim: aimD(), hp });
    for (const k in PESTS) for (const armor of [1, .4]) Art.pest(q, k, { t: 1, aim: aimE(), armor });
    Art.orb(q, 1); Art.shot(q, 'cherry', 1, L.port); Art.shot(q, 'mint', 1, L.port); for (const r of [true, false]) Scene.drawPump(q, 0, r, 0, 9);
  }

  // ------------------------------------------------------------ flow
  function go(m) { mode = m; document.body.classList.toggle('playing', m === 'play'); document.body.classList.toggle('on-title', m === 'title'); show('#title', m === 'title'); }
  function begin(from) {
    Sound.init(); Fx.clear(); Art.poses.clear(); corpses = []; flyers = []; fired = [9, 9, 9, 9, 9]; UI.reset(); select(null); UI.hint();
    Object.assign(v, { lost: false, lostT: 0, party: false, flicker: .5 }); overT = 0; acc = 0; paused = false; bloomAsk = store.get('gd-bloom') ? -1 : 0; show('#end', false); show('#pause', false);
    if (from) { s = structuredClone(from); s.pumps = s.pumps.map(() => true); s.light += 150; s.phaseT = 5; s.phase = s.wave ? 'rest' : 'ready'; tut = 0; }
    else { s = Sim.create({ seed: (Math.random() * 1e9) | 0 }); saves = []; tut = store.get('gd-tut') ? 0 : 1; tutT = 0; }
    v.day = Math.max(0, s.wave - 1); v.bloom = 0;
    go('play'); Board.start(!from); resize(); Sound.duck(1); Sound.mood(0); Sound.music(true); Sound.play('wave');
  }
  function toTitle() { show('#end', false); show('#pause', false); paused = false; titleT = 0; Object.assign(v, { lost: false, party: false, day: 1, flicker: .4 }); Fx.clear(); UI.hint(); select(null); go('title'); Board.title(); resize(); best(); Sound.mood(0); Sound.music(true); }
  function best() { const b = store.get('gd-best'); $('#best').textContent = b ? b.won ? `Best run: ${b.leaves} of 3 leaves` : `Best run: wave ${b.wave} of ${Sim.WAVES.length}` : ''; }
  function pause(p) { if (mode !== 'play' || overT) return; paused = p; show('#pause', p); Sound.duck(p ? .35 : 1); if (p) syncAudio(); }
  function syncAudio() { $('#sfxBtn').setAttribute('aria-pressed', Sound.on.sfx); $('#musBtn').setAttribute('aria-pressed', Sound.on.music); }
  const clock = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function finish(win) {
    const st = s.stats, used = st.pumps, leaves = used === 0 ? 3 : used < 3 ? 2 : 1, b = store.get('gd-best') || { wave: 0 };
    if (win ? !b.won || leaves > b.leaves : !b.won && s.wave > b.wave) store.set('gd-best', win ? { won: true, leaves, wave: 10 } : { wave: s.wave });
    if (win) store.set('gd-tut', 1);
    const stats = [['Pests popped', st.popped], ['Pods planted', st.planted], ['Light caught', st.light], ['Time', Math.round(s.t), clock]];
    UI.end(win ? { win, title: 'Garden saved!', text: leaves === 3 ? 'Not one pump fired. The nursery slept right through it.' : leaves === 2 ? 'A close call or two, but every seedling made it to morning.' : 'The pumps ran dry, the seedlings are safe. That counts.', leaves, stats, again: 'Play again', other: 'Main menu' }
      : { title: 'They got the garden', text: `You held the deck to wave ${s.wave} of ${Sim.WAVES.length}. Try that wave again with fresh pumps and 150 extra light.`, stats, again: `Retry wave ${Math.max(1, s.wave)}`, other: 'Start over' });
    Board.over(s, win);
    Sound.duck(.5);
  }

  // ------------------------------------------------------------ rules -> picture and sound
  const LEAF = ['#8fd14a', '#5cb548', '#b9e05e'], GOO = { aphid: ['#ff7fb0', '#ffb3cf'], capper: ['#ff7fb0', '#7f78b0'], gnat: ['#8a63cf', '#ffd84f'], algae: ['#35b26b', '#c8f58a'], slimelet: ['#58c96d', '#c8f58a'], rot: ['#a4624a', '#d99a6c'], king: ['#8b4a86', '#d8f06a'] };
  const headY = { king: 105, rot: 48, slimelet: 18, gnat: 44 };
  const at = (lane, x, up = 0) => { const p = pos(lane, x); return [p[0], p[1] - up * L.U]; };
  function react(e) {
    const U = L.U, u = L.port ? -Math.PI / 2 : 0;
    { const q = e.d || e.e || e.b || e.o; Sound.pan(q && q.lane != null ? clamp(pos(q.lane, q.x == null ? (q.col || 0) + .5 : q.x)[0] / L.W * 1.3 - .65, -.65, .65) : 0); }
    switch (e.t) {
      case 'plant': { const [x, y] = at(e.d.lane, e.d.col + .5); Fx.spray(x, y, 9, { k: 'dot', col: ['#6b574b', '#3a2c2e', '#8ff0ff'], v: 190 * U, dir: -Math.PI / 2, arc: 2.2, g: 620 * U, r: 5, life: .55 }); Fx.ring(x, y, 62 * U, '#fff3d6', .45); Sound.play('plant'); if (tut && tut < 3 && e.d.k === 'butter') tut = 3; if (e.d.k === 'cherry' && tut) { tut = 6; tutT = 0; store.set('gd-tut', 1); } break; }
      case 'snip': { const [x, y] = at(e.d.lane, e.d.col + .5, 24); Fx.spray(x, y, 12, { k: 'leaf', col: LEAF, v: 210 * U, g: 330 * U, r: 9, life: .8 }); if (e.back) Fx.float(x, y - 30 * U, '+' + e.back, '#ffe566'); Sound.play('snip'); break; }
      case 'orb': { if (e.o.from === 'lamp') { const m = Scene.lampMouth(pos(e.o.lane, e.o.x)[0]); e.o.lx = m[0]; e.o.ly = m[1]; Scene.pulseLamp(m[2]); Sound.play('orb'); } else { const [x, y] = at(e.d.lane, e.d.col + .5, 34); Fx.spray(x, y, 6, { k: 'spark', col: '#ffe566', v: 130 * U, r: 8, life: .5 }); Sound.play('orb'); } if (tut === 3) tut = 4; break; }
      case 'shoot': { const [x, y] = at(e.d.lane, e.d.col + .5, L.port ? 88 : 70), k = e.d.k === 'mint'; if (k) Fx.spray(...at(e.d.lane, e.d.col + .72, 34), 4, { k: 'puff', col: '#d8fbff', line: 0, v: 90 * U, dir: u, arc: .7, r: 7, life: .35 }); else Fx.spray(x + (L.port ? 0 : 36 * U), y + (L.port ? 14 * U : 0), 3, { k: 'spark', col: '#ffe9a8', v: 90 * U, dir: u, arc: 1.6, r: 6, life: .2 }); Sound.play(k ? 'ice' : 'shoot'); break; }
      case 'hit': { const [x, y] = at(e.b.lane, Math.max(e.b.x, e.e.x - (e.e.k === 'king' ? .8 : .25)), 38); if (e.armored) { Fx.spray(x, y, 4, { k: 'spark', col: '#fff3d6', v: 150 * U, r: 7, life: .3 }); Sound.play('clonk'); } else Sound.play('hit'); Fx.spray(x, y, 5, { col: e.b.k === 'mint' ? ['#d8fbff', '#6cc9ea'] : ['#ff5a3c', '#ffb35a'], v: 150 * U, g: 420 * U, r: 4.6, life: .4 }); break; }
      case 'helmet': { const [x, y] = at(e.e.lane, e.e.x, 58); Fx.word(x, y - 38 * U, 'CLONK!', { s: .56, col: '#b9b2ea' }); Fx.spray(x, y, 7, { k: 'conf', col: ['#7f78b0', '#4a4478'], v: 230 * U, g: 600 * U, r: 7, life: .7 }); Sound.play('helmet'); break; }
      case 'punch': { const [x, y] = at(e.d.lane, e.d.col + 1.12, L.port ? 34 : 44); Fx.spray(x, y, 4, { k: 'spark', col: ['#fff3d6', '#ffd84f'], v: 170 * U, r: 8, life: .28 }); if (e.d.swing % 4 === 1) Fx.word(x + (L.port ? 26 : 16) * U, y - (L.port ? 44 : 52) * U, e.d.swing % 8 === 1 ? 'POW!' : 'BIFF!', { s: .66, col: '#ffd84f', life: .42, wait: .09 }); Sound.play('punch'); break; }
      case 'fizz': { const [x, y] = at(e.d.lane, e.d.col + .5); Fx.ring(x, y, 1.6 * Math.max(L.cw, L.ch), 'rgba(160,240,240,.6)', .5, 5, L.ch / L.cw); for (let i = 0; i < 13; i++) { const a = R() * 6.28, d = R() * 1.4; Fx.add({ k: 'bub', x: x + Math.cos(a) * d * L.cw, y: y + sin(a) * d * L.ch, vy: -70 * U, r: 4 + R() * 6, life: .5 + R() * .4 }); } Sound.play('fizz'); break; }
      case 'boom': { const [x, y] = at(e.d.lane, e.d.col + .5, 20), rad = 1.7 * Math.max(L.cw, L.ch); Fx.flash('#ffd27a', .3); Fx.ring(x, y, rad, '#fff3d6', .5, 22, .8); Fx.spray(x, y, 26, { k: 'puff', col: ['#ffb02e', '#ff5a3c', '#ffe566', '#ff8f5a'], v: 420 * U, r: 24, life: .6, jit: 60 * U, drag: .05 }); Fx.spray(x, y, 14, { col: ['#ffe566', '#ff5a3c'], v: 520 * U, r: 6, g: 500 * U, life: .8 }); Fx.word(x, y - 74 * U, 'KABOOM!', { s: 1.25, col: '#ff6a3c', life: .5 }); Fx.shake(17); Scene.nudge(1.1); freeze = .07; Sound.play('boom'); break; }
      case 'die': die(e); break;
      case 'bite': { const [x, y] = at(e.d.lane, e.d.col + .72, 24); Fx.spray(x, y, 3, { k: e.d.k === 'rocky' ? 'dot' : 'leaf', col: e.d.k === 'rocky' ? '#f2c35b' : LEAF, v: 110 * U, g: 420 * U, r: 6, life: .45 }); Sound.play('bite'); break; }
      case 'smash': { const [x, y] = at(e.prey[0].lane, e.prey[0].col + .6); Fx.shake(e.e.k === 'king' ? 13 : 6); Fx.word(x, y - 60 * U, 'CRUNCH!', { s: e.e.k === 'king' ? 1.3 : .85, col: '#e39a6a' }); Fx.ring(x, y, 80 * U, '#fff3d6', .35); Sound.play('smash'); break; }
      case 'eaten': { const [x, y] = at(e.d.lane, e.d.col + .5, 24); Fx.spray(x, y, 14, { k: e.d.k === 'rocky' ? 'dot' : 'leaf', col: e.d.k === 'rocky' ? ['#f2c35b', '#c98a35'] : LEAF, v: 230 * U, g: 460 * U, r: 9, life: .8 }); Sound.play('eaten'); break; }
      case 'gush': { fired[e.lane] = 0; const [x, y] = at(e.lane, 0, 24); Fx.word(x + (L.port ? 0 : 50 * U), y - 64 * U, 'WHOOSH!', { s: .74, col: '#7fe0e6' }); Fx.shake(8); Scene.nudge(.5); Sound.play('gush'); break; }
      case 'collect': { const p = orbPos(e.o); flyers.push({ x: p[0], y: p[1], t: 0, val: e.o.val }); Fx.spray(p[0], p[1], 7, { k: 'spark', col: ['#ffe566', '#fff3d6'], v: 170 * U, r: 8, life: .4 }); Fx.float(p[0], p[1] - 14, '+' + e.o.val, '#ffe566', .8); Sound.play('collect'); if (tut === 3 || tut === 4) { tut = 5; tutT = 0; } break; }
      case 'spawn': if (e.first) { const run = s; setTimeout(() => s === run && mode === 'play' && !overT && UI.toast(e.e.k, e.e.k === 'king' ? 'Final boss' : 'New pest'), s.waveT < 2 ? 2300 : 0); } if (e.e.k === 'king') { Sound.play('roar'); Fx.shake(10); v.flicker = 1.6; Scene.nudge(.8); } break;
      case 'roar': { const [x, y] = at(e.e.lane, e.e.x, 130); Fx.word(x + (L.port ? -96 : -190) * U, y - (L.port ? 118 : 60) * U, 'RAAAGH!', { s: 1.15, col: '#c98ae0', life: 1.1 }); Fx.shake(9); v.flicker = .7; Sound.play('roar'); break; }
      case 'wave': { UI.banner(e.final ? 'This is it' : e.swarm ? `Wave ${e.n}` : 'Here they come', e.final ? 'Final wave' : e.swarm ? 'Swarm!' : `Wave ${e.n}`, e.swarm); Sound.play(e.swarm ? 'swarm' : 'wave'); Sound.mood(e.final ? 3 : e.swarm ? 2 : e.n > 2 ? 1 : 0); v.flicker = e.swarm ? 1.2 : .35; if (e.swarm) Scene.nudge(.7); break; }
      case 'bloom': { pull = 1; Fx.flash('#ffe08a', .55); Scene.nudge(.9); for (let i = 0; i < 4; i++) Scene.pulseLamp(i); UI.banner('Lamps to maximum', 'Full bloom!'); Sound.play('bloom'); for (const d of s.cells) if (d) { const [x, y] = at(d.lane, d.col + .5, 40); Fx.spray(x, y, 4, { k: 'spark', col: ['#ffe566', '#ff9ad0'], v: 150 * U, r: 9, life: .7 }); } bloomAsk = -1; store.set('gd-bloom', 1); break; }
      case 'rest': if (e.unlock === 'bloom') { UI.toast('bloom', 'New trick'); Sound.play('unlock'); } else if (e.unlock) { const c = UI.cards[e.unlock].b; setTimeout(() => { UI.re(c, 'new'); Sound.play('unlock'); }, 300); UI.toast(e.unlock, 'New defender'); } break;
      case 'win': overT = .001; v.party = true; UI.hush(); select(null); s.orbs.slice().forEach(o => flyers.push({ x: orbPos(o)[0], y: orbPos(o)[1], t: 0, val: 0 })); s.orbs = []; Sound.mood(0); setTimeout(() => Sound.play('win'), 900); break;
      case 'lose': overT = .001; v.lost = true; v.lostT = 0; UI.hush(); select(null); UI.hint(); Fx.shake(14); Sound.music(false); Sound.play('lose'); for (let i = 0; i < 4; i++) setTimeout(() => Sound.play('lampoff'), 500 + i * 450); break;
    }
  }
  function die({ e, kind }) {
    const U = L.U, c = GOO[e.k], [x, y] = at(e.lane, e.x, headY[e.k] || 30); corpses.push({ e, kind, t: 0, life: e.k === 'king' ? 2.6 : kind === 'gush' ? .8 : .42 });
    if (e.k === 'king') { Fx.shake(20); freeze = .12; Fx.flash('#fff3d6', .7); Sound.play('roar'); return; }
    if (kind === 'gush') { Fx.spray(x, y, 8, { k: 'bub', v: 200 * U, r: 9, life: .7 }); Sound.play('pop'); return; }
    Fx.spray(x, y, e.k === 'rot' ? 22 : 11, { col: c, v: 260 * U, g: 520 * U, r: e.k === 'rot' ? 9 : 6.5, life: .6 }); Fx.spray(x, y, 4, { k: 'puff', col: '#fff3d6', v: 80 * U, r: 14, life: .4, line: 0 });
    if (e.k === 'algae' && kind !== 'blast') { Fx.word(x, y - 22 * U, 'SPLIT!', { s: .9, col: '#a7ea6a' }); Sound.play('split'); } else { if (kind === 'blast') { if (e.k === 'rot') Fx.shake(7); } else if (e.k === 'rot') { Fx.word(x, y - 30 * U, 'SPLAT!', { s: 1.1, col: '#e0a06a' }); Fx.shake(7); } else if (e.id % 3 === 0 && !s.pests.some(q => q.k === 'king')) Fx.word(x, y - 20 * U, 'POP!', { s: .7 }); Sound.play('pop'); }
  }

  // ------------------------------------------------------------ positions
  function orbPos(o) {
    const [tx, ty0] = pos(o.lane, o.x), ty = ty0 - 24 * L.U, q = clamp(o.age / o.land), bob = q >= 1 ? sin(v.t * 3 + o.id) * 3 : 0;
    if (o.from === 'butter') { const [ax, ay] = at(o.ol, o.ox, 40); return [lerp(ax, tx, q), lerp(ay, ty, q) - sin(q * Math.PI) * 46 * L.U + bob]; }
    const e = q * q * (3 - 2 * q); return [lerp(o.lx, tx, ease.out(q)) + sin(q * 9) * 9 * (1 - q), lerp(o.ly, ty, e) + bob];
  }
  function grab(x, y, r) { if (!s || s.state !== 'play' || paused) return false; let b = null, bd = r * r; for (const o of s.orbs) { if (o.age < .25) continue; const p = orbPos(o), d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; b = o; } } if (b) { Sim.collect(s, b.id); return true; } return false; }

  // ------------------------------------------------------------ input
  function select(k) { sel = k; snip = false; $('#snipBtn').classList.remove('on'); hover = null; keyCur = null; UI.tip(k || null); if (k && tut === 1 && k === 'butter') tut = 2; else if (!k && tut === 2) tut = 1; }
  function refuse(k, why) { const c = UI.cards[k].b; UI.re(c, 'no'); Sound.play('nope'); if (why === 'light') { UI.re($('#lightPill'), 'short'); UI.tip(null, `${DEF[k].name} needs ${DEF[k].cost} light`); clearTimeout(refuse.t); refuse.t = setTimeout(() => !sel && UI.tip(), 1500); } }
  function pickCard(k) { if (!s || overT || paused) return false; const why = Sim.unlocked(s, k) ? (s.cooldown[k] || 0) > 0 ? 'cooldown' : s.light < DEF[k].cost ? 'light' : '' : 'locked'; if (why) { if (why !== 'locked') refuse(k, why); return false; } if (sel === k) { select(null); return false; } select(k); Sound.play('pick'); return true; }
  function tryPlace(c) { if (!c || !sel) return false; if (Sim.at(s, c.lane, c.col)) { Sound.play('nope'); return false; } if (Sim.place(s, sel, c.lane, c.col)) { select(null); return true; } refuse(sel, Sim.canPlace(s, sel, c.lane, c.col)); return false; }
  const cell = e => Scene.cellAt(e.clientX, e.clientY - (drag && drag.moved && e.pointerType === 'touch' ? 26 : 0));
  addEventListener('pointerdown', e => {
    const c = e.target.closest && e.target.closest('.card'); if (!c || mode !== 'play') return; e.preventDefault(); Sound.init(); const k = c.dataset.k, was = sel === k; if (was) { drag = { k, x: e.clientX, y: e.clientY, was: true }; return; } if (pickCard(k)) drag = { k, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    mouse = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; if (mode !== 'play' || paused || overT) return;
    if (drag && !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 14) drag.moved = true;
    if (sel || snip) { hover = cell(e); ghost = drag && drag.moved ? { x: e.clientX, y: e.clientY - (mouse.touch ? 26 : 0) } : null; }
    cv.style.cursor = nearCord(e.clientX, e.clientY) ? 'pointer' : ''; if (e.pointerType === 'mouse' && !drag) grab(e.clientX, e.clientY, 34 * Math.max(.8, L.U)); else if (e.buttons && !drag && e.target === cv) grab(e.clientX, e.clientY, 40);
  });
  addEventListener('pointerup', e => { if (!drag) return; const d = drag; const c = cell(e); drag = null; ghost = null; if (d.moved) { if (!tryPlace(c)) select(null); } else if (d.was) select(null); });
  addEventListener('pointercancel', () => { drag = null; ghost = null; });
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'play' || paused || overT) return; Sound.init(); if (e.button === 2) { select(null); return; } const c = Scene.cellAt(e.clientX, e.clientY);
    if (nearCord(e.clientX, e.clientY)) { tryBloom(); return; }
    if (grab(e.clientX, e.clientY, sel ? 24 : 44)) return;
    if (snip) { if (c && Sim.remove(s, c.lane, c.col)) setSnip(false); else setSnip(false); return; }
    if (sel) { if (!c) select(null); else tryPlace(c); }
  });
  addEventListener('contextmenu', e => { e.preventDefault(); if (sel) select(null); });
  const cordOn = () => s && (s.wave >= Sim.BLOOM.unlock || (s.wave === Sim.BLOOM.unlock - 1 && s.phase === 'rest'));
  function nearCord(x, y) { if (!cordOn()) return false; const [a, b] = Scene.cordPos(); return Math.hypot(x - a, y - b - 8) < 32; }
  function tryBloom() { if (Sim.bloom(s)) return; pull = .5; Sound.play('nope'); if (s.light < Sim.BLOOM.cost) UI.re($('#lightPill'), 'short'); }
  function setSnip(b) { select(null); snip = b; $('#snipBtn').classList.toggle('on', b); UI.tip(null, b ? 'Pick a plant to remove. Half its light comes back.' : ''); if (b) Sound.play('pick'); }
  const click = (id, f) => $(id).addEventListener('click', () => { Sound.init(); Sound.play('tap'); f(); });
  click('#playBtn', () => begin()); click('#guideBtn', UI.guide); click('#guideBtn2', UI.guide); click('#guideClose', () => show('#guide', false)); click('#pauseBtn', () => pause(true)); click('#resumeBtn', () => pause(false)); click('#quitBtn', toTitle);
  click('#sfxBtn', () => { Sound.set('sfx', !Sound.on.sfx); syncAudio(); }); click('#musBtn', () => { Sound.set('music', !Sound.on.music); syncAudio(); }); click('#snipBtn', () => !paused && !overT && setSnip(!snip));
  click('#againBtn', () => s.state === 'lost' ? begin(saves[s.wave] || saves[1]) : begin()); click('#otherBtn', () => s.state === 'lost' ? begin() : toTitle());
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('#guide').classList.contains('show')) { show('#guide', false); return; }
    if (mode !== 'play' || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase();
    if (k === 'escape' && (sel || snip)) return setSnip(false); if (k === 'p' || k === 'escape') return pause(!paused); if (paused || overT) return;
    if (+k >= 1 && +k <= ORDER.length) pickCard(ORDER[k - 1]); else if (k === 's') setSnip(!snip); else if (k === 'b' && cordOn()) tryBloom();
    else if (k.startsWith('arrow') && (sel || snip)) { const c = hover || { lane: 2, col: 2 }, d = { arrowleft: [0, -1], arrowright: [0, 1], arrowup: [-1, 0], arrowdown: [1, 0] }[k], q = L.port ? [d[1], -d[0]] : d; hover = hover ? { lane: clamp(c.lane + q[0], 0, LANES - 1), col: clamp(c.col + q[1], 0, COLS - 1) } : c; e.preventDefault(); }
    else if ((k === 'enter' || k === ' ') && hover && document.activeElement === document.body) { if (snip) { Sim.remove(s, hover.lane, hover.col); setSnip(false); } else tryPlace(hover); e.preventDefault(); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play' && !overT) pause(true); Sound.suspend(true); } else Sound.suspend(false); });
  addEventListener('resize', resize);

  // ------------------------------------------------------------ first-minute pointers
  let hinting = 0;
  function tutorial(dt) {
    if (!tut && hinting) { hinting = 0; document.querySelectorAll('.hinted').forEach(q => q.classList.remove('hinted')); } if (tut) hinting = 1;
    if (!tut || paused || overT) { if (tut) UI.hint(); return; } tutT += dt;
    if (s.phase === 'ready' && tut < 6 && s.phaseT < 8 && s.t < 80) s.phaseT = 8; // pests wait until the first shooter is in
    const card = k => { const r = UI.cards[k].b.getBoundingClientRect(); document.querySelectorAll('.hinted').forEach(q => q.dataset.k !== k && q.classList.remove('hinted')); UI.cards[k].b.classList.add('hinted'); return L.short ? [r.right + 4, r.top + r.height / 2] : [r.left + r.width / 2, r.top - 4]; };
    const wants = tut === 1 || (tut === 5 && s.light >= 100 && sel !== 'cherry'); if (!wants) document.querySelectorAll('.hinted').forEach(q => q.classList.remove('hinted'));
    if (tut === 3 && s.orbs.length) tut = 4;
    if (tut === 1) UI.hint(...card('butter'), 'Pick Butterhead', L.short); else if (tut === 2) { const [x, y] = at(2, .5, 14); UI.hint(x, y, 'Pop it in a pod'); }
    else if (tut === 4) { const o = s.orbs.find(o => o.age > o.land * .5); if (o) { const p = orbPos(o); UI.hint(p[0], p[1] - 26, 'Catch the light'); } else UI.hint(); }
    else if (tut === 5) { if (s.light >= 100) { if (sel === 'cherry') { const [x, y] = at(2, 2.5, 14); UI.hint(x, y, 'Guard a lane'); } else UI.hint(...card('cherry'), 'Now a Cherry Tom', L.short); } else UI.hint(); }
    else if (tut === 6) { const [x, y] = at(2, L.port ? 6.6 : 7.2, 0); UI.hint(x, y, L.port ? 'Pests come from up here' : 'Pests come from this side'); if (tutT > 3.6) { tut = 0; UI.hint(); } } else UI.hint();
  }

  // ------------------------------------------------------------ frame
  function stepGame(dt) {
    if (freeze > 0) { freeze -= dt; return; }
    acc += dt; let n = 0;
    while (acc >= STEP && n++ < 240) { acc -= STEP; const w = s.wave; Sim.step(s); if (s.wave !== w) { const c = structuredClone(Object.assign({}, s, { events: [] })); c.wave = s.wave - 1; c.queue = []; saves[s.wave] = c; } const ev = s.events; s.events = []; ev.forEach(react), Sound.pan(0); if (s.state !== 'play') { acc = 0; break; } }
    const ev = s.events; if (ev.length) { s.events = []; ev.forEach(react), Sound.pan(0); }
  }
  function kingEnd(c, dt) {
    if (R() < dt * 11) { const [x, y] = at(c.e.lane + (R() - .5) * 1.5, c.e.x + (R() - .5) * 1.2, 80); Fx.spray(x, y, 9, { k: 'puff', col: ['#c98ae0', '#d8f06a', '#ffcf4a'], v: 170, r: 18, life: .5 }); Sound.play('pop'); Fx.shake(6); }
    if (c.t > 2.4 && !c.done) { c.done = 1; const [x, y] = at(c.e.lane, c.e.x, 100); Fx.flash('#fff3d6', .8); Fx.ring(x, y, L.W * .5, '#fff3d6', .8, 30, .8); Fx.spray(x, y, 46, { col: GOO.king, v: 700 * L.U, g: 600 * L.U, r: 12, life: 1.1 }); Fx.word(x, y, 'KERSPLAT!', { s: 2.2, col: '#d8f06a', life: 1.6 }); Fx.shake(24); Scene.nudge(1.6); Sound.play('boom'); }
  }
  function frame(now) {
    requestAnimationFrame(frame); const raw = Math.min(.1, (now - prev) / 1000 || 0); prev = now; const dt = raw * speed;
    if (raw > .024 && !document.hidden) { if (++slowFrames > 90 && dprCap > 1) { dprCap = dprCap > 1.5 ? 1.5 : 1; slowFrames = 0; resize(); } } else slowFrames = Math.max(0, slowFrames - .5);
    if (!paused) v.t += raw; v.flicker = Math.max(0, v.flicker - raw); if (v.lost) v.lostT += raw;
    const dpr = L.dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === 'title') { titleT += raw; v.day = 1; Scene.updateLamps(raw, v); Title.draw(g, titleT, v, L); return; }
    if (!paused) {
      if (!overT) stepGame(dt); else { s.t += 0; overT += raw; for (const d of s.cells) if (d) d.t += raw; if (s.state === 'lost') { for (const e of s.pests) { e.px = e.x; e.t += raw; e.x -= raw * .1; } } else if (R() < raw * 26 && overT > 2.6) Fx.add({ k: 'conf', x: R() * L.W, y: -10, vy: 90, vx: (R() - .5) * 80, g: 90, r: 7, life: 3.2, col: ['#ffe566', '#ff7fb0', '#8fd14a', '#6fd6df', '#ff8f5a'][R() * 5 | 0], va: 6, drag: .8 }); if (overT > (s.state === 'won' ? 5.4 : 3.1) && !finish.done) { finish.done = 1; finish(s.state === 'won'); } }
      if (!overT) finish.done = 0;
      const want = s.state === 'won' ? 10 : Math.max(0, s.wave - 1); v.day += clamp(want - v.day, -raw * .5, raw * (s.state === 'won' ? .4 : .12) * speed);
      Fx.update(raw); for (let i = 0; i < LANES; i++) fired[i] += raw;
      for (let i = corpses.length - 1; i >= 0; i--) { const c = corpses[i]; c.t += raw; if (c.e.k === 'king') kingEnd(c, raw); if (c.t > c.life) corpses.splice(i, 1); }
      for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += raw / .5; if (f.t >= 1) { flyers.splice(i, 1); UI.re($('#lightPill'), 'bump'); } }
    }
    pull = Math.max(0, pull - raw * 2.4); v.bloom = lerp(v.bloom || 0, s.bloom > 0 ? 1 : 0, 1 - Math.pow(.01, raw));
    if (!tut && !overT && !paused && bloomAsk >= 0 && Sim.canBloom(s) && s.pests.length > 2) { bloomAsk += raw; const [x, y] = Scene.cordPos(); if (bloomAsk < 9) { UI.hint(x, y - 22, 'Pull for full bloom'); } else { bloomAsk = -1; UI.hint(); } } else if (!tut) UI.hint();
    Scene.updateLamps(raw, v); tutorial(raw); draw(); UI.hud(s, sel, flyers.reduce((a, f) => a + f.val, 0));
  }

  /** Soft shadow, thrown away from the nearest lamp. */
  /** How much lamp reaches a spot: most right under a fixture, less between two of them and further down the deck. */
  const lit = (x, y) => (1 - Math.abs(Scene.lean(x)) * .6) * (1 - clamp((y - L.top) / (L.bottom - L.top)) * .5);
  function shadow(x, y, w, a = .3) { const U = L.U, k = Scene.lean(x), s = Art.soft(); g.globalAlpha = clamp(a * 2.6); g.drawImage(s.c, x - w * 1.28 * U + k * w * .3 * U, y + (3 - w * .4) * U, w * 2.56 * U, w * .92 * U); g.globalAlpha = 1; }
  function tile(c, col, a) { const r = Scene.cellRect(c.lane, c.col); g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.roundRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6, 12 * L.U); g.fill(); g.globalAlpha = 1; }
  function drawPest(e, k = acc / STEP) {
    const x = lerp(e.px, e.x, clamp(k)), [bx, by] = pos(e.lane, x), U = L.U, P = PESTS[e.k], jit = e.k === 'king' ? 0 : (e.id * 5 % 7 - 3) * 4.6 * U, px = bx + (L.port ? jit * 1.3 : 0), lift = L.port && !P.fly && e.k !== 'king' && e.k !== 'rot' ? (e.lift = lerp(e.lift || 0, e.eating ? 1 : 0, .16)) * 42 * U : 0, py = by + (L.port ? -lift : jit);
    Art.lamp.at = lit(px, py); shadow(px, py, e.k === 'king' ? 100 : P.fly ? 20 : e.k === 'slimelet' ? 22 : 36);
    g.save(); g.translate(px, py); g.scale(U, U);
    // chilled: the whole body freezes over, then thaws in the last half second
    e.ice = lerp(e.ice || 0, clamp(e.slow / .5), .14); if (e.ice < .02 && !e.slow) e.ice = 0; const ice = e.ice; if (ice > .5) g.translate(sin(v.t * 46 + e.id) * .8, 0);
    if (e.hurt < .16 && e.k !== 'king') { const q = 1 - e.hurt / .16; g.translate(L.port ? 0 : q * 7, L.port ? -q * 6 : 0); }
    const pose = q => Art.pest(q, e.k, { t: e.t * (e.slow > 0 ? .5 : 1), seed: e.id, aim: aimE(), eating: e.eating, armor: P.armor ? e.armor / P.armor : 0, over: e.over, smash: P.smash ? clamp(e.smashT / P.smashEvery) : 0, hurt: e.hurt });
    g.scale(1 / U, 1 / U); posed(e, pose, ice); g.scale(U, U);
    if (ice > .3) frostAir(e, ice);
    if (e.k === 'rot' && e.hp < e.max && e.hurt < 1.6) { g.fillStyle = INK; g.beginPath(); g.roundRect(-27, -110, 54, 11, 5.5); g.fill(); g.fillStyle = '#ffb35a'; g.beginPath(); g.roundRect(-24, -107, Math.max(5, 48 * e.hp / e.max), 5, 2.5); g.fill(); }
    g.restore();
  }
  const pestBox = k => k === 'king' ? [212, 292, 34] : k === 'rot' ? [98, 134, 26] : [76, PESTS[k].fly ? 168 : 132, 26];
  function posed(e, pose, ice) { Art.posed(g, e.id, L.U, L.dpr, pestBox(e.k), ice > .9 ? 4 : e.k === 'king' ? 2 : e.eating || e.hurt < .2 ? 2 : 3, tick, pose, ice); }
  /** Glints and cold breath around a frozen pest. */
  function frostAir(e, ice) {
    const K = e.k === 'king' ? 2.5 : e.k === 'rot' ? 1.25 : e.k === 'slimelet' ? .62 : 1, up = PESTS[e.k].fly ? 44 : 34;
    for (let i = 0; i < 3; i++) { const q = (v.t * .9 + i * .37 + e.id * .13) % 1, n = Math.floor(v.t * .9 + i * .37 + e.id * .13), a = (n * 2.4 + i * 2.1) % 6.28, x = Math.cos(a) * 27 * K, y = (-up + sin(a) * 24) * K, z = sin(q * Math.PI) * 8 * Math.sqrt(K); g.globalAlpha = ice; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - z); g.quadraticCurveTo(x, y, x + z, y); g.quadraticCurveTo(x, y, x, y + z); g.quadraticCurveTo(x, y, x - z, y); g.quadraticCurveTo(x, y, x, y - z); g.fill(); }
    g.globalAlpha = 1; if (R() < .05 && !paused) { const [x, y] = pos(e.lane, e.x); Fx.add({ k: 'mist', x: x + (R() - .5) * 40 * K * L.U, y: y - 8 * L.U, vx: (R() - .5) * 16, vy: -12 * L.U, r: 16 * K, life: 1.1, col: '#e6f8ff', drag: .7 }); }
  }
  function drawCorpse(c) {
    const e = c.e, q = c.t / c.life, [x, y] = pos(e.lane, e.x), U = L.U; g.save();
    const lay = () => { g.scale(1 / U, 1 / U); posed(e, q => Art.pest(q, e.k, P), e.ice || 0); }, P = { t: e.t, seed: e.id, aim: aimE(), armor: 0, lx: 0, ly: -1, smash: e.k === 'king' ? .6 : 0 };
    if (e.k === 'king') { g.translate(x + sin(c.t * 80) * 5, y); g.scale(U * (1 + q * .12), U * (1 - q * .1)); if (c.t < 2.4) { g.scale(1 / U, 1 / U); posed(e, q => Art.pest(q, e.k, P), e.ice || 0); } }
    else if (c.kind === 'gush') { const d = ease.out(q) * 2.6; const p = pos(e.lane, e.x + d); g.translate(p[0], p[1] - 40 * U - sin(q * Math.PI) * 50 * U); g.rotate(q * 9); g.globalAlpha = 1 - q * q; g.scale(U, U); g.translate(0, 30); lay(); }
    else if (c.kind === 'blast') { g.translate(x, y - ease.out(q) * 90 * U); g.rotate(q * 3 * (e.id & 1 ? 1 : -1)); g.globalAlpha = 1 - q; g.scale(U, U); lay(); }
    else { g.translate(x, y); g.globalAlpha = 1 - q * q; g.scale(U * (1 + ease.out(q) * .5), U * Math.max(.06, 1 - ease.out(q) * .92)); lay(); }
    g.restore();
  }
  let tick = 0;
  function drawDefender(d) {
    const [x, y] = pos(d.lane, d.col + .5), D = DEF[d.k], foe = s.pests.some(e => Sim.covers(e, d.lane) && e.x > d.col), near = s.pests.some(e => Sim.covers(e, d.lane) && Math.abs(e.x - d.col - .5) < 1.6);
    const st = { t: d.t + d.id * .7, seed: d.id, aim: aimD(), hp: d.hp / d.max, act: d.act, hurt: d.hurt, born: d.t, swing: d.swing, near };
    if (d.k === 'chili') st.fuse = clamp(d.t / DEF.chili.fuse); if (v.bloom > .3) st.lift = 1; if (d.k === 'butter') st.charge = clamp(1 - d.cd / 2.4);
    if (!foe) { st.lx = clamp(sin(v.t * .55 + d.id) * 1.4, -1, 1); st.ly = sin(v.t * .4 + d.id * 2) * .5; } if (v.lost) { st.ly = .9; st.lx = -.4; }
    let hop = 0; if (s.state === 'won' && overT > 2.4) { hop = Math.abs(sin(overT * 6 + d.col * .6 + d.lane)) * 20; st.act = .3; }
    g.save(); shadow(x, y + 5 * L.U, 47, .34); Art.lamp.at = lit(x, y); const ds = L.U * (L.port ? .9 : 1) * (1 + (d.id * 7 % 5 - 2) * .014); g.translate(x, y - hop * L.U);
    const calm = d.act > .38 && d.hurt > .3 && s.state === 'play' && !(d.k === 'butter' && st.charge > 0);
    const live = d.t < .7 || d.k === 'chili' || hop || (d.k === 'dot' && d.act < .6);
    Art.posed(g, d.id, ds, L.dpr, d.k === 'chili' ? [92, 176, 34] : d.k === 'dot' ? [112, 112, 30] : d.t < .7 ? [92, 150, 34] : [67, 108, 30], live ? 1 : calm ? 3 : 2, tick, q => Art.defender(q, d.k, st));
    g.restore();
  }
  const back = document.createElement('canvas'), bk = back.getContext('2d', { alpha: false }); let backAt = -9;
  function draw() {
    tick++; Art.lamp.col = Scene.beamCol(v); Art.lamp.p = Scene.lamps.length ? Scene.lamps[0].p : 1;
    const U = L.U, [ox, oy] = Fx.offset(); g.save(); g.translate(ox, oy);
    // wall, tank, dusk and light beams change slowly: compose them every third frame, then lay them down in one go
    if (back.width !== cv.width || back.height !== cv.height) { back.width = cv.width; back.height = cv.height; backAt = -9; }
    if (tick - backAt >= 3) { backAt = tick; bk.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); Scene.drawBack(bk, v); Scene.drawDusk(bk, v); Scene.drawBeams(bk, v); Scene.drawNursery(bk, v); }
    if (ox || oy) g.drawImage(back, -8, -8, L.W + 16, L.H + 16); else g.drawImage(back, 0, 0, L.W, L.H);
    // placement help
    if ((sel || snip) && !paused) {
      const pul = .5 + .5 * sin(v.t * 5); for (let l = 0; l < LANES; l++) for (let c = 0; c < COLS; c++) { const d = Sim.at(s, l, c); if (sel && !d) { const [x, y] = pos(l, c + .5); g.globalAlpha = .45 + pul * .4; g.strokeStyle = '#3fb06a'; g.lineWidth = 4.5 * U; g.beginPath(); g.ellipse(x, y + U, (39 + pul * 3) * U, (17.5 + pul * 1.5) * U, 0, 0, 6.3); g.stroke(); g.globalAlpha = 1; } else if (snip && d) tile({ lane: l, col: c }, '#ff6f7d', .2 + pul * .15); }
      if (hover) {
        if (sel) { const range = { dot: 'f', chili: 'a', bubbles: 'a', cherry: 'l', mint: 'l' }[sel]; for (let l = 0; l < LANES; l++) for (let c = 0; c < COLS; c++) if (range === 'a' ? Math.abs(l - hover.lane) < 2 && Math.abs(c - hover.col) < 2 : range === 'l' ? l === hover.lane && c >= hover.col : range === 'f' ? l === hover.lane && (c === hover.col || c === hover.col + 1) : l === hover.lane && c === hover.col) tile({ lane: l, col: c }, Sim.at(s, hover.lane, hover.col) ? '#ff6f7d' : '#fff2a0', .3); }
        else tile(hover, '#ff5a6a', .5);
      }
    }
    if (!L.port) Scene.drawLamps(g, v);
    // everything standing on the deck, back to front
    const Q = []; for (const d of s.cells) if (d) Q.push([pos(d.lane, 0)[1] * (L.port ? 0 : 1) + (L.port ? pos(0, d.col + .5)[1] : 0) + (d.k === 'dot' && d.act < .32 ? 14 * U : 0), 0, d]); for (const e of s.pests) Q.push([pos(e.lane, e.x)[1] + 1, 1, e]); for (const c of corpses) Q.push([pos(c.e.lane, c.e.x)[1] + 2, 2, c]);
    for (let i = 0; i < LANES; i++) Q.push([L.port ? L.bottom + L.ch * .3 : pos(i, 0)[1] - 1, 3, i]);
    for (const w of s.gushes) Q.push([pos(w.lane, w.x)[1] + 3, 4, w]);
    if (sel && hover && !Sim.at(s, hover.lane, hover.col)) Q.push([pos(hover.lane, hover.col + .5)[1], 5, 0]);
    for (const b of s.shots) Q.push([pos(b.lane, b.x)[1] - (L.port ? L.ch * 1.25 : 9), 6, b]);
    Q.sort((a, b) => a[0] - b[0]);
    for (const [, t, o] of Q) if (t === 0) drawDefender(o); else if (t === 1) drawPest(o); else if (t === 2) drawCorpse(o); else if (t === 3) Scene.drawPump(g, o, s.pumps[o], v.t, fired[o]); else if (t === 4) drawGush(o); else if (t === 6) drawShot(o);
      else { const [x, y] = pos(hover.lane, hover.col + .5); g.save(); g.globalAlpha = .62; g.translate(x, y); g.scale(U, U); Art.defender(g, sel, { t: v.t, seed: 1, aim: aimD() }); g.restore(); }
    if (L.port) Scene.drawLamps(g, v); // seen from above the deck, pests come in underneath the lamps
    if (cordOn()) Scene.drawCord(g, v, s, sin(pull * Math.PI));
    Fx.draw(g, U, L.W, L.H);
    for (const o of s.orbs) { const [x, y] = orbPos(o), left = o.land + 11 - o.age; g.save(); g.translate(x, y); const k = Math.max(.74, U) * (o.from === 'butter' ? .92 : 1); g.scale(k, k); g.globalAlpha = left < 3 ? .55 + .45 * sin(left * 11) : 1; Art.orb(g, v.t + o.id, ease.back(clamp(o.age / .3))); g.restore(); }
    Fx.drawWords(g, U);
    if (v.day > 8.2 && s.state === 'play') { g.globalAlpha = clamp(v.day - 8.2) * (.24 + .08 * sin(v.t * 2.4)); g.drawImage(vig, 0, 0, L.W, L.H); g.globalAlpha = 1; }
    if (v.lost) { g.fillStyle = `rgba(28,14,44,${clamp(v.lostT / 2.6) * .66})`; g.fillRect(-20, -20, L.W + 40, L.H + 40); }
    g.restore();
    // light on its way to the counter
    if (flyers.length) { const r = $('#lightIcon').getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2; for (const f of flyers) { const e = f.t * f.t * (3 - 2 * f.t); g.save(); g.translate(lerp(f.x, tx, e), lerp(f.y, ty, e) - sin(e * Math.PI) * 50); const k = lerp(Math.max(.74, U), .5, e); g.scale(k, k); Art.orb(g, v.t * 3); g.restore(); } }
    if (ghost && sel && !hover) { g.save(); g.translate(ghost.x, ghost.y + 30 * U); g.scale(U, U); g.globalAlpha = .85; Art.defender(g, sel, { t: v.t, seed: 1, aim: aimD() }); g.restore(); }
  }
  function drawShot(b) { const U = L.U, x = lerp(b.px, b.x, clamp(acc / STEP)), [px, py] = pos(b.lane, x), q = clamp((x - b.from - .3) / .7), h = b.k === 'mint' ? 46 - 10 * q : lerp(L.port ? 76 : 81, 38, ease.inOut(q)); shadow(px, py, 9, .2); g.save(); g.translate(px, py - h * U); g.scale(U, U); Art.shot(g, b.k, v.t + b.spin, L.port); g.restore(); }
  function drawGush(w) {
    const U = L.U, [x, y] = pos(w.lane, w.x), t = v.t; g.save(); const fade = clamp((COLS + 1.2 - w.x) * 1.5);
    const [x0, y0] = pos(w.lane, Math.max(-.2, w.x - 3)); g.globalAlpha = fade * .8;
    if (L.port) { const gr = g.createLinearGradient(0, y0, 0, y); gr.addColorStop(0, 'rgba(111,214,223,0)'); gr.addColorStop(1, '#6fd6df'); g.fillStyle = gr; g.fillRect(x - L.cw * .42, y, L.cw * .84, y0 - y); }
    else { const gr = g.createLinearGradient(x0, 0, x, 0); gr.addColorStop(0, 'rgba(111,214,223,0)'); gr.addColorStop(1, '#6fd6df'); g.fillStyle = gr; g.fillRect(x0, y - L.ch * .5, x - x0, L.ch * .62); }
    g.globalAlpha = fade; g.translate(x, y); g.scale(U, U); if (L.port) { g.translate(0, 0); g.scale(L.cw / U / 100, .8); }
    const p = L.port ? Art.smooth([[-46, 22], [-44, -26 + sin(t * 20) * 5], [-22, -46 + sin(t * 23) * 6], [0, -36 + sin(t * 19) * 6], [22, -50 + sin(t * 21) * 6], [44, -26 + sin(t * 18) * 5], [46, 22], [0, 30]]) : Art.smooth([[-42, 14], [-34, -34], [-8, -66 + sin(t * 20) * 5], [22, -62 + sin(t * 23) * 4], [34, -42], [18, -40], [16, -22], [34, 2], [30, 14]]);
    Art.cel(g, p, '#8fe6e6', '#3f9fc0', { dx: 6, dy: 8, lw: 5, inside: g => { Art.gloss(g, -8, -44, 9, 4, -.6, .9); } }); g.restore();
    if (R() < .7) Fx.spray(x, y - 40 * U, 2, { col: ['#d8fbff', '#6fd6df'], v: 240 * U, g: 600 * U, r: 7, life: .5 });
  }

  // ------------------------------------------------------------ go
  window.GD = { get s() { return s; }, set s(x) { s = x; }, get mode() { return mode; }, set speed(x) { speed = x; }, get sel() { return sel; }, v, begin, orbPos, pause, get over() { return overT; }, get dprCap() { return dprCap; } };
  UI.buildTray(); UI.buildPips(); syncAudio(); best();
  Promise.all([document.fonts.load('900 40px Podling'), document.fonts.load('500 16px Podling')]).catch(() => {}).then(() => { v.day = 1; go('title'); Board.title(); resize(); requestAnimationFrame(frame); document.documentElement.classList.add('ready'); });
})();
