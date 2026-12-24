/* JayBeeFarms: Garden Defense — menus, HUD, seed tray, messages. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), { DEFENDERS: DEF, PESTS, ORDER, UNLOCK, WAVES } = Sim;
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const cards = {}; let shownLight = -1, last = {};
  /** Measure what a character really covers, so every portrait is centred and none is cropped. */
  const box = {};
  function bounds(paint) {
    const c = document.createElement('canvas'); c.width = 560; c.height = 480; const q = c.getContext('2d', { willReadFrequently: true }); q.translate(280, 400); Art.setScale(1); paint(q);
    const d = q.getImageData(0, 0, 560, 480).data; let x0 = 560, y0 = 480, x1 = 0, y1 = 0; for (let y = 0; y < 480; y++) for (let x = 0; x < 560; x++) if (d[(y * 560 + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return [x0 - 280, y0 - 400, x1 - 279, y1 - 399];
  }
  /** Paint one character centred in a canvas. */
  function portrait(cv, k, fit = 1) {
    const w = cv.width, h = cv.height, g = cv.getContext('2d'), pest = !!PESTS[k]; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
    const paint = q => pest ? Art.pest(q, k, { t: k === 'gnat' ? 1.02 : 1.3, seed: 2, aim: 'l', armor: 1, smash: 0 }) : Art.defender(q, k, { t: 1.4, seed: 2, aim: 'r' });
    const b = box[k] ||= bounds(paint), bw = b[2] - b[0], bh = b[3] - b[1], s = Math.min(h * .9 / bh, w * .92 / bw, h / 92) * fit;
    Art.setScale(s); g.translate(w / 2 - (b[0] + b[2]) / 2 * s, h / 2 - (b[1] + b[3]) / 2 * s); g.scale(s, s); paint(g);
  }
  function buildTray() {
    const tray = $('#tray'); tray.innerHTML = '';
    ORDER.forEach((k, i) => {
      const b = el('button', 'card'); b.dataset.k = k; b.setAttribute('aria-label', `${DEF[k].name}, ${DEF[k].cost} light. ${DEF[k].blurb}`);
      b.append(el('span', 'in', '<canvas></canvas><span class="cd"></span><span class="cost"></span>'), el('span', 'key', i + 1)); tray.append(b);
      cards[k] = { b, cv: b.querySelector('canvas'), cd: b.querySelector('.cd'), cost: b.querySelector('.cost') };
    });
  }
  function paintIcons(dpr) {
    for (const k of ORDER) { const c = cards[k], r = c.cv.getBoundingClientRect(), w = c.b.offsetWidth || 90, short = document.body.classList.contains('short'); c.cv.width = Math.max(20, (short ? w * .55 : w) * dpr); c.cv.height = Math.max(20, (short ? c.b.offsetHeight : c.b.offsetHeight * .76) * dpr); portrait(c.cv, k, 1); }
    let cv = $('#lightIcon'), g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 96, 96); g.translate(48, 48); Art.setScale(1.55); g.scale(1.55, 1.55); Art.orb(g, .4, 1, true);
    cv = $('#trackHead'); g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 80, 80); g.translate(41, 70); Art.setScale(1.02); g.scale(1.02, 1.02); Art.pest(g, 'aphid', { t: 1.3, seed: 2, aim: 'l' });
  }
  function buildPips() { $('#pips').innerHTML = ''; WAVES.forEach((w, i) => { const b = el('b', w.swarm ? 'sw' : ''); b.style.left = (i + 1) / WAVES.length * 100 + '%'; $('#pips').append(b); }); }
  function setText(id, v) { if (last[id] !== v) { last[id] = v; $(id).textContent = v; } }
  function hud(s, sel, inFlight) {
    const n = s.light - inFlight; if (n !== shownLight) { const d = n - shownLight; shownLight = shownLight < 0 || Math.abs(d) < 3 ? n : shownLight + Math.sign(d) * Math.ceil(Math.abs(d) * .3); setText('#lightNum', shownLight); }
    const N = WAVES.length; setText('#waveLabel', s.wave ? s.wave === N ? 'Final wave' : `Wave ${s.wave}` : 'Get ready');
    const king = s.pests.find(e => e.k === 'king'); $('#meter').classList.toggle('boss', !!king); if (king) setText('#waveLabel', 'The Rot King');
    const p = king ? Math.max(1, Math.round(king.hp / king.max * 200) / 2) : Math.round(Sim.progress(s) * 500) / 5; if (last.p !== p) { last.p = p; $('#trackFill').style.clipPath = `inset(0 ${100 - p}% 0 0 round 5px)`; $('#trackHead').style.left = p + '%'; }
    for (const k of ORDER) {
      const c = cards[k], D = DEF[k], un = Sim.unlocked(s, k), cd = (s.cooldown[k] || 0) / D.cd, poor = s.light < D.cost, st = (un ? 1 : 0) + (poor ? 2 : 0) + (sel === k ? 4 : 0) + (cd > 0 ? 8 : 0);
      if (c.st !== st) { if (un && c.st != null && (c.st & 1) && ((c.st & 10) && !(st & 10))) { c.b.classList.remove('ready'); void c.b.offsetWidth; c.b.classList.add('ready'); } c.st = st; c.b.classList.toggle('locked', !un); c.b.classList.toggle('poor', un && poor); c.b.classList.toggle('sel', sel === k); c.cost.textContent = un ? D.cost : 'Wave ' + UNLOCK[k]; }
      const q = cd > 0 ? Math.round(cd * 100) / 100 : 0; if (c.q !== q) { c.q = q; c.cd.style.transform = `scaleY(${q})`; }
    }
  }
  const re = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
  let toastT = 0, tq = [];
  function toast(k, small) { tq.push([k, small]); if (!toastT) next(); }
  function next() {
    const it = tq.shift(); if (!it) { toastT = 0; return; } const [k, small] = it, d = DEF[k] || PESTS[k] || { name: 'Full bloom', blurb: 'Pull the lamp cord for 400 light. Everyone works double time.' }, t = $('#toast'), old = Art.scale; t.innerHTML = `<canvas width="148" height="148"></canvas><div><small>${small}</small><strong>${d.name}</strong><span>${d.blurb || d.note}</span></div>`; portrait(t.firstChild, k === 'bloom' ? 'cherry' : k, .96); Art.setScale(old);
    t.classList.add('show'); toastT = setTimeout(() => { t.classList.remove('show'); toastT = setTimeout(next, 420); }, 3900);
  }
  function banner(small, big, red) { const r = $('.ribbon'); r.classList.toggle('red', !!red); r.children[0].textContent = small; r.children[1].textContent = big; re(r, 'go'); }
  function tip(k, text) { const t = $('#tip'); if (!k && !text) { t.classList.remove('show'); return; } t.innerHTML = k ? `<b>${DEF[k].name}</b>${DEF[k].blurb}` : text; t.classList.add('show'); }
  function hint(x, y, text, side) { const h = $('#hint'); if (x == null) { h.classList.remove('show'); return; } h.classList.toggle('side', !!side); if (side) { h.classList.remove('up'); h.firstElementChild.textContent = last.h = text; h.firstElementChild.style.marginLeft = 0; h.style.transform = `translate(${x}px,${y - 22}px)`; h.classList.add('show'); return; } if (last.h !== text) { last.h = text; h.firstElementChild.textContent = text; } const w = h.firstElementChild.offsetWidth / 2 + 8, cx = Math.max(w, Math.min(innerWidth - w, x)); const up = y < 150; h.classList.toggle('up', up); h.style.transform = `translate(${x}px,${up ? y + 64 : y - h.offsetHeight - 3}px)`; h.firstElementChild.style.marginLeft = 2 * (cx - x) + 'px'; h.classList.add('show'); }
  const show = (id, v = true) => { if (id === '#guide') document.body.classList.toggle('guiding', v); $(id).classList.toggle('show', v); };
  function guide() {
    const old = Art.scale; const fill = (box, ks) => { box.innerHTML = ''; ks.forEach(k => { const d = DEF[k] || PESTS[k], e = el('div', 'entry', `<canvas width="176" height="176"></canvas><div><b>${d.name}</b><p>${d.blurb || d.note}</p></div>`); box.append(e); portrait(e.firstChild, k, .95); }); };
    if (!$('#gDef').children.length) { fill($('#gDef'), ORDER); fill($('#gPest'), Object.keys(PESTS).filter(k => k !== 'slimelet')); Art.setScale(old); }
    show('#guide');
  }
  function end(o) {
    $('#endTitle').textContent = o.title; $('#endText').textContent = o.text; $('#againBtn').textContent = o.again; $('#otherBtn').textContent = o.other;
    const lv = $('#leaves'); lv.style.display = o.leaves ? '' : 'none'; lv.innerHTML = ''; for (let i = 0; i < 3; i++) { lv.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 48 48"><path d="M24 44C4 36 4 16 24 4c20 12 20 32 0 40Z"/><path class="sh" d="M25 42C41 34 41 17 25 6z"/><path d="M24 42V16M24 32l8-7M24 26l-7-6" fill="none"/></svg>'); const v = lv.lastChild; if (i < o.leaves) v.classList.add('full'); setTimeout(() => { v.classList.add('pop'); if (i < o.leaves) Sound.play('collect'); }, 500 + i * 260); }
    const S = $('#stats'); S.innerHTML = ''; o.stats.forEach(([k, n, fmt]) => { const d = el('div', '', `<dt>${k}</dt><dd>0</dd>`); S.append(d); const t0 = performance.now(); (function f() { const q = Math.min(1, (performance.now() - t0) / 900), v = Math.round(n * (1 - Math.pow(1 - q, 3))); d.lastChild.textContent = fmt ? fmt(v) : v; if (q < 1) requestAnimationFrame(f); })(); });
    const cv = $('#endArt'), g = cv.getContext('2d'), old = Art.scale; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 720, 350); Art.setScale(2.1); g.translate(0, 48);
    const put = (k, x, y, s, st) => { g.save(); g.translate(x, y); g.scale(s, s); PESTS[k] ? Art.pest(g, k, st) : Art.defender(g, k, Object.assign({ bare: 0, aim: 'r' }, st)); g.restore(); };
    if (o.win) { g.translate(32, 30); g.scale(.91, .91); put('mint', 120, 246, 1.75, { t: 1, act: .1 }); put('dot', 600, 246, 1.85, { t: 2.2, act: .14, aim: 'u', lx: 0, ly: 0 }); put('butter', 245, 252, 1.9, { t: 1, act: .3 }); put('rocky', 478, 252, 1.8, { t: 1, lx: 0 }); put('cherry', 362, 254, 2.3, { t: 1.6, aim: 'u', lx: 0, ly: .1 }); }
    else { put('aphid', 130, 272, 1.7, { t: 1.2, aim: 'l', lx: .7 }); put('gnat', 585, 262, 1.8, { t: 1.02, aim: 'l' }); put('algae', 245, 274, 1.75, { t: 1.4, aim: 'l', lx: .6 }); put('capper', 480, 274, 1.75, { t: 2, aim: 'l', armor: 1 }); put('rot', 360, 278, 1.8, { t: 1, aim: 'd', smash: .6, lx: 0, ly: 0 }); }
    Art.setScale(old); show('#end');
  }
  const hush = () => { tq = []; clearTimeout(toastT); toastT = 0; $('#toast').classList.remove('show'); };
  window.UI = { $, hush, cards, buildTray, buildPips, paintIcons, hud, toast, banner, tip, hint, show, guide, end, re, reset() { shownLight = -1; last = {}; tq = []; clearTimeout(toastT); toastT = 0; $('#toast').classList.remove('show'); $('.ribbon').classList.remove('go'); for (const k in cards) { cards[k].st = null; cards[k].b.classList.remove('ready', 'new'); } } };
})();
