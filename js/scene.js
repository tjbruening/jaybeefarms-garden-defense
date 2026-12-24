/* JayBeeFarms: Garden Defense — the room: wall, window, hydroponic deck, water tank, nursery, pumps and the grow lights. */
(function () {
  'use strict';
  const { INK, CREAM, TAU, ell, smooth, rrect, cel, gloss, line, part, put, glow, clamp, lerp, svg, mottle, inner, tint } = Art;
  const LANES = Sim.LANES, COLS = Sim.COLS, sin = Math.sin, cos = Math.cos;
  const L = {};
  let bg = null, mask = null;
  const mix = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`; };

  function layout(W, H, dpr) {
    const port = H > W * 1.05, short = !port && H < 560;
    Object.assign(L, { W, H, dpr, port, short, wide: !port && !short });
    if (port) {
      const hud = 58 + (L.safeT || 0), tray = clamp(H * .135, 84, 112) + (L.safeB || 0), lamp = clamp(H * .085, 44, 84), side = Math.max(7, (W - Math.min(W, H * .72)) / 2 + 7);
      L.hud = hud; L.tray = tray; L.cw = (W - side * 2) / LANES; L.x0 = side; L.top = hud + lamp;
      L.ch = (H - tray - L.top) / (COLS + .98); L.bottom = L.top + L.ch * (COLS + .15);
      L.nursery = { x: 0, y: L.bottom, w: W, h: H - tray - L.bottom + 30 };
      L.U = Math.min(L.cw / 98, L.ch / 80); L.lampY = hud + lamp * .24; L.lampN = W > 600 ? 4 : 3;
    } else {
      const trayL = short ? 104 : 0, trayB = short ? 0 : 124, hud = short ? 46 : 66, lamp = short ? 26 : clamp(H * .085, 44, 92), lip = short ? 20 : clamp(H * .05, 30, 50);
      L.hud = hud; L.tray = trayB; L.trayL = trayL; L.top = hud + lamp; L.ch = (H - trayB - lip - L.top) / LANES;
      L.cw = Math.min((W - trayL) / (COLS + 1.55), L.ch * 1.42); const used = L.cw * (COLS + 1.55), pad = (W - trayL - used) / 2;
      L.x0 = trayL + pad + L.cw * .98; L.bottom = L.top + L.ch * LANES;
      L.nursery = { x: 0, y: L.top, w: L.x0 - L.cw * .12, h: L.bottom - L.top };
      L.U = Math.min(L.cw / 98, L.ch / 86); L.lampY = hud * (short ? .5 : .62) + lamp * .18; L.lampN = 4;
    }
    L.off = L.port ? .27 : .26;
    Art.setScale(L.U * dpr);
    paint();
    return L;
  }
  /** Ground point of a board position. Lane may be fractional. */
  const pos = (lane, x) => L.port ? [L.x0 + (lane + .5) * L.cw, L.top + (COLS - x + L.off) * L.ch] : [L.x0 + x * L.cw, L.top + (lane + .5 + L.off) * L.ch];
  function cellAt(px, py) {
    const a = L.port ? Math.floor((px - L.x0) / L.cw) : Math.floor((py - L.top) / L.ch), b = L.port ? Math.floor(COLS - (py - L.top) / L.ch) : Math.floor((px - L.x0) / L.cw);
    return a >= 0 && a < LANES && b >= 0 && b < COLS ? { lane: a, col: b } : null;
  }
  const cellRect = (lane, col) => L.port ? [L.x0 + lane * L.cw, L.top + (COLS - 1 - col) * L.ch, L.cw, L.ch] : [L.x0 + col * L.cw, L.top + lane * L.ch, L.cw, L.ch];
  const deckRect = () => L.port ? [L.x0 - 3, -40, L.cw * LANES + 6, L.bottom + 40] : [L.x0 - L.cw * .16, L.top - 6, L.W - L.x0 + 80, L.bottom - L.top + 10];

  function halftone(g, x, y, w, h, st, col, f) {
    g.fillStyle = col; g.beginPath();
    for (let j = 0; j * st * .86 < h; j++) for (let i = 0; i * st < w + st; i++) {
      const px = x + (i + (j & 1) * .5) * st, py = y + j * st * .86, r = f((px - x) / w, (py - y) / h) * st * .62;
      if (r > .4) { g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); }
    }
    g.fill();
  }

  // ---------------------------------------------------------------- materials
  const DECK = { lit: '#a4a8ad', base: '#8f9499', low: '#7b8086', groove: '#5a5f66', edge: '#cfd3d6' };
  /** Moulded gray plastic across a rectangle, lit from the far edge. */
  function plastic(g, x, y, w, h, a = DECK.lit, b = DECK.base, c = DECK.low) { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(.45, b); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(x, y, w, h); mottle(g, [x, y, x + w, y + h], .035, 2.6); mottle(g, [x, y, x + w, y + h], .07, .3); }
  /** One planting hole at the origin (100 units = one cell): raised collar, net-cup throat, water below. */
  function hole(g) {
    const T = g.getTransform(), S = Math.hypot(T.a, T.b);
    g.save(); g.shadowColor = 'rgba(20,18,34,.6)'; g.shadowBlur = 9 * S; g.shadowOffsetY = 5 * S; g.fillStyle = '#70757b'; g.fill(ell(0, 3, 39, 17.5)); g.restore();
    let q = g.createLinearGradient(0, -16, 0, 22); q.addColorStop(0, '#c4c8cb'); q.addColorStop(.5, '#a5aaae'); q.addColorStop(1, '#6a6f76'); g.fillStyle = q; g.fill(ell(0, 3, 39.5, 17.5));
    q = g.createLinearGradient(-38, 0, 38, 0); q.addColorStop(0, '#d9dcde'); q.addColorStop(.5, '#eef0f1'); q.addColorStop(1, '#c3c7ca'); g.fillStyle = q; g.fill(ell(0, 0, 38, 16));
    q = g.createLinearGradient(0, -14, 0, 15); q.addColorStop(0, '#8d9298'); q.addColorStop(1, '#c9cdd0'); g.fillStyle = q; g.fill(ell(0, .6, 33.5, 13.4));
    const h = ell(0, 1, 28.5, 10.8); g.save(); g.clip(h); q = g.createLinearGradient(0, -10, 0, 12); q.addColorStop(0, '#0f1622'); q.addColorStop(.5, '#14303c'); q.addColorStop(1, '#1f7f88'); g.fillStyle = q; g.fillRect(-30, -12, 60, 26);
    g.strokeStyle = 'rgba(150,170,182,.34)'; g.lineWidth = 1.7; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 9, -11); g.lineTo(i * 6.6, 3); g.stroke(); } g.beginPath(); g.ellipse(0, -2.5, 24, 6.4, 0, 0, TAU); g.stroke();
    g.fillStyle = '#2fa7ab'; g.fill(ell(0, 12, 25, 7.4)); g.fillStyle = 'rgba(190,250,244,.85)'; g.fill(ell(-8, 8.2, 8, 1.4)); g.fillStyle = 'rgba(190,250,244,.5)'; g.fill(ell(8, 9.6, 4, .9));
    inner(g, h, '#05070e', .85, 0, 4, 5); g.restore();
    g.lineWidth = 1.8; g.strokeStyle = 'rgba(28,26,42,.85)'; g.stroke(h); g.lineWidth = 2.2; g.strokeStyle = 'rgba(43,38,58,.72)'; g.stroke(ell(0, 2, 39.8, 17.8));
    g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(0, 0, 36.6, 14.8, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
  }
  /** Reservoir: deep water, shafts of light from the holes, pale roots reaching down. */
  function water(g, x, y, w, h, stems, U) {
    const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#3fb3b0'); q.addColorStop(.3, '#23868c'); q.addColorStop(1, '#0d4149'); g.fillStyle = q; g.fillRect(x, y, w, h); mottle(g, [x, y, x + w, y + h], .14, 2.4);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalCompositeOperation = 'lighter';
    for (const s of stems) { const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(150,240,220,.16)'); l.addColorStop(1, 'rgba(60,160,150,0)'); g.fillStyle = l; for (const k of [1, .55]) { g.beginPath(); g.moveTo(s - 26 * U * k, y); g.lineTo(s + 26 * U * k, y); g.lineTo(s + 54 * U * k, y + h); g.lineTo(s - 38 * U * k, y + h); g.fill(); } }
    g.globalCompositeOperation = 'source-over';
    stems.forEach((s, j) => { for (let i = 0; i < 15; i++) { const a = (i - 7) * 3.1 * U, len = Math.min(h * .96, (30 + (i * 37 + j * 23) % 58) * U), z = n => sin(i * 1.7 + j * 2.3 + n * 1.9) * 5.5 * U, p = [[s + a * .5, y - 5], [s + a * .8 + z(1), y + len * .25], [s + a * 1.2 + z(2), y + len * .5], [s + a * 1.4 + z(3), y + len * .76], [s + a * 1.7 + z(4), y + len]], k = i % 4 ? 1.3 : 2.6; g.globalAlpha = .4; line(g, p.map(([a, b]) => [a + 2 * U, b + 2 * U]), k * U * 1.5, '#0a3038'); g.globalAlpha = i % 4 ? .7 : 1; line(g, p, k * U, i % 4 ? '#d8cba6' : '#f6ead0'); } }); g.globalAlpha = 1;
    const e = g.createLinearGradient(0, y, 0, y + Math.min(h, 22 * U)); e.addColorStop(0, 'rgba(6,26,34,.7)'); e.addColorStop(1, 'rgba(6,26,34,0)'); g.fillStyle = e; g.fillRect(x, y, w, 22 * U); g.restore();
  }

  // ---------------------------------------------------------------- static painting
  function paint() {
    const { W, H, dpr, U } = L; bg = bg || document.createElement('canvas'); bg.width = W * dpr; bg.height = H * dpr; mask = null;
    const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    // plaster wall with a window hole; the sky behind it is painted live
    const gr = g.createLinearGradient(0, 0, 0, L.top + 30); gr.addColorStop(0, '#1f1236'); gr.addColorStop(.55, '#4d2a5a'); gr.addColorStop(1, '#7c4672'); g.fillStyle = gr; g.fillRect(0, 0, W, H); mottle(g, [0, 0, W, L.top + 40], .16, 3.4); mottle(g, [0, 0, W, L.top + 40], .14, .5);
    L.win = null;
    if (L.wide) {
      const wx = W * .5 - L.cw * 1.15, ww = L.cw * 2.3, wy = L.hud * .35, wh = L.top - wy - 16; L.win = [wx, wy, ww, wh];
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fill(rrect(wx, wy, ww, wh, 12)); g.restore();
      const fr = rrect(wx, wy, ww, wh, 12); g.save(); g.shadowColor = 'rgba(14,6,30,.7)'; g.shadowBlur = 16 * dpr; g.shadowOffsetY = 6 * dpr; g.lineWidth = 13; g.strokeStyle = INK; g.stroke(fr); g.restore(); g.lineWidth = 8.5; g.strokeStyle = '#8f5648'; g.stroke(fr); g.save(); g.translate(-.6, -1.4); g.lineWidth = 5; g.strokeStyle = '#d99a74'; g.stroke(fr); g.restore();
      const gl = g.createLinearGradient(wx, wy, wx + ww, wy + wh); gl.addColorStop(0, 'rgba(255,255,255,.2)'); gl.addColorStop(.3, 'rgba(255,255,255,.03)'); gl.addColorStop(.5, 'rgba(255,255,255,.12)'); gl.addColorStop(.52, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fill(fr); inner(g, fr, '#1a0a30', 0, 0, 0, 1);
      g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke(); g.strokeStyle = '#c98a6a'; g.lineWidth = 4; g.stroke();
      // shelves with bottles and pots, either side
      const shelf = (sx, sw, items) => {
        const sy = L.top - 26; g.save(); g.shadowColor = 'rgba(14,6,30,.75)'; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 9 * dpr; g.fillStyle = INK; g.fill(rrect(sx - 3, sy - 3, sw + 6, 15, 6)); g.restore(); cel(g, rrect(sx, sy, sw, 10, 4), '#b8708a', '#7a4468', { dx: 0, dy: 4, lw: 0 });
        let x = sx + 22; const k = clamp((L.top - L.hud) / 78, .6, 1.15);
        for (const it of items) {
          g.save(); g.translate(x, sy - 3); g.scale(k, k); const o = { lw: 3.4, ink: '#2f1a40', dx: 4, dy: 3 };
          if (it === 'b') { cel(g, smooth([[-9, 0], [-10, -26], [-4, -34], [-4, -42], [4, -42], [4, -34], [10, -26], [9, 0]]), '#8a68a8', '#624a86', o); cel(g, rrect(-5, -48, 10, 7, 2), '#d98a72', '#a85d62', { ...o, lw: 3 }); g.fillStyle = '#d9b0c4'; g.fill(rrect(-6, -20, 12, 12, 2)); x += 30 * k; }
          if (it === 'j') { cel(g, rrect(-14, -28, 28, 28, 7), '#7d7fb0', '#57588c', o); cel(g, rrect(-12, -35, 24, 8, 3), '#d9a06e', '#a86d58', { ...o, lw: 3 }); x += 40 * k; }
          if (it === 'p') { for (const a of [-.7, -.2, .35, .8]) { g.save(); g.translate(0, -16); g.rotate(a); cel(g, smooth([[0, 0], [-6, -14], [0, -32], [6, -14]]), '#5c8f72', '#3e6b62', { ...o, lw: 3 }); g.restore(); } cel(g, smooth([[-13, -18], [13, -18], [10, 0], [-10, 0]]), '#c4746a', '#8f4c5c', o); x += 42 * k; }
          g.restore();
        }
      };
      const sw = Math.min(260, W * .19); shelf(W * .5 - L.cw * 1.4 - sw - 40, sw, ['p', 'b', 'j', 'b', 'p']); shelf(W * .5 + L.cw * 1.4 + 40, sw, ['j', 'p', 'b', 'b', 'j']);
    }
    // ---- reservoir
    const lip = L.port ? L.ch * .2 : L.short ? 12 : 22, wy = L.bottom + lip; L.water = wy;
    if (L.port) water(g, 0, wy, W, H - wy, Array.from({ length: LANES }, (_, i) => L.x0 + (i + .5) * L.cw), U); else water(g, 0, wy, W, H - wy, Array.from({ length: COLS }, (_, i) => L.x0 + (i + .5) * L.cw), U);
    // ---- deck: one gray moulding, ribbed into lanes
    const [dx, dy, dw, dh] = deckRect(), R = 20 * Math.min(1, U + .2), deck = rrect(dx, dy, dw, dh, L.port ? [0, 0, R, R] : [R, 0, 0, R]);
    const face = L.port ? rrect(-8, L.bottom - 14, W + 16, 14 + lip, 0) : rrect(dx - 5, L.bottom - 14, dw + 20, 14 + lip, [0, 0, 0, 12]);
    g.save(); g.shadowColor = 'rgba(4,20,28,.7)'; g.shadowBlur = 14 * dpr; g.shadowOffsetY = 6 * dpr; g.fillStyle = '#5b6067'; g.fill(face); g.restore();
    g.save(); g.clip(face); plastic(g, -8, L.bottom - 2, W + 16, lip + 4, '#8c9196', '#6a6f75', '#43484f'); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(-8, L.bottom + 3.4, W + 16, 1.6); g.fillStyle = 'rgba(120,226,220,.35)'; g.fillRect(-8, wy - 2.2, W + 16, 2.2); g.restore(); g.lineWidth = 3; g.strokeStyle = 'rgba(30,26,44,.9)'; g.stroke(face);
    if (L.port) { g.fillStyle = '#4a4f57'; g.fillRect(0, L.top - 60, W, L.bottom - L.top + 60); }
    g.save(); g.clip(deck); plastic(g, dx, dy, dw, dh);
    for (let i = 0; i < LANES; i++) { // each lane is a shallow tray: its walls catch light on one side and lose it on the other
      const [x, y, w, h] = L.port ? [L.x0 + i * L.cw, dy, L.cw, dh] : [dx, L.top + i * L.ch, dw, L.ch], v = L.port, q = v ? g.createLinearGradient(x, 0, x + w, 0) : g.createLinearGradient(0, y, 0, y + h);
      q.addColorStop(0, 'rgba(26,24,40,.3)'); q.addColorStop(.09, 'rgba(26,24,40,.07)'); q.addColorStop(.3, i % 2 ? 'rgba(20,22,40,.05)' : 'rgba(255,255,255,.1)'); q.addColorStop(.88, i % 2 ? 'rgba(20,22,40,.05)' : 'rgba(255,255,255,.1)'); q.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = q; g.fillRect(x, y, w, h);
      if (i) { const ln = (o, c, lw) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); if (v) { g.moveTo(x + o, 0); g.lineTo(x + o, L.bottom - 6); } else { g.moveTo(dx + 12, y + o); g.lineTo(W + 9, y + o); } g.stroke(); }; ln(0, 'rgba(38,36,54,.62)', 2.2); ln(2, 'rgba(255,255,255,.2)', 1.2); ln(-2, 'rgba(255,255,255,.42)', 1.4); }
    }
    // the far end falls into shade, where the pests come from
    const far = L.port ? g.createLinearGradient(0, L.top - 40, 0, L.top + L.ch * 1.9) : g.createLinearGradient(W, 0, W - L.cw * 1.8, 0); far.addColorStop(0, 'rgba(38,16,58,.62)'); far.addColorStop(1, 'rgba(38,16,58,0)'); g.fillStyle = far; g.fillRect(dx, dy, dw, dh);
    if (!L.port) { const q = g.createLinearGradient(0, dy, 0, dy + 30); q.addColorStop(0, 'rgba(26,14,44,.5)'); q.addColorStop(1, 'rgba(26,14,44,0)'); g.fillStyle = q; g.fillRect(dx, dy, dw, 30); }
    inner(g, deck, '#ffffff', .5, 0, -3, 5); g.restore(); g.lineWidth = 3.6; g.strokeStyle = 'rgba(30,26,44,.95)'; g.stroke(deck);
    for (let l = 0; l < LANES; l++) for (let c = 0; c < COLS; c++) { const [x, y] = pos(l, c + .5); g.save(); g.translate(x, y); g.scale(U, U); hole(g); g.restore(); }
    // ---- nursery: a seedling tray beside the deck (landscape); on phones the seedlings float on the reservoir
    if (!L.port) { const n = L.nursery, nr = rrect(-20, n.y - 6, n.w + 20 - L.cw * .1, n.h + 10, [0, 16, 16, 0]); g.save(); g.shadowColor = 'rgba(10,6,24,.6)'; g.shadowBlur = 14 * dpr; g.shadowOffsetX = 4 * dpr; g.fillStyle = '#3c3a4c'; g.fill(nr); g.restore(); cel(g, nr, '#5d6070', '#3a3a4c', { dx: 8, dy: 6, lw: 4.4, lit: .2 }); for (let i = 1; i < LANES; i++) { const y = L.top + i * L.ch; g.fillStyle = 'rgba(16,12,30,.5)'; g.fillRect(-9, y - 1.5, n.w - L.cw * .14, 2.4); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-9, y + 1, n.w - L.cw * .14, 1.4); } }
  }

  // ---------------------------------------------------------------- live painting
  const SKY = [['#ffb469', '#ffe2a0'], ['#7cc8ec', '#d9f3e6'], ['#5fb4e8', '#c9ecf0'], ['#ff9a6b', '#ffd98e'], ['#c0578f', '#ffa370'], ['#5a3a86', '#c25a8c'], ['#2b2a63', '#57408a'], ['#1b1d4a', '#39347a'], ['#151539', '#2c2a66'], ['#3a1034', '#7a1f42'], ['#ff9f6e', '#fff0b0']];
  function drawBack(g, v) {
    if (L.win) {
      const [x, y, w, h] = L.win, d = clamp(v.day, 0, 10), i = Math.min(9, Math.floor(d)), f = d - i, gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, mix(SKY[i][0], SKY[i + 1][0], f)); gr.addColorStop(1, mix(SKY[i][1], SKY[i + 1][1], f)); g.fillStyle = gr; g.fillRect(x, y, w, h);
      const night = clamp((d - 4.6) / 1.6) * (d > 9.4 ? clamp((10 - d) * 1.6) : 1);
      if (night > 0) { g.globalAlpha = night; g.fillStyle = CREAM; for (let k = 0; k < 16; k++) { const s = 1 + (k * 7 % 3) * .5 + sin(v.t * 2 + k) * .4; g.fill(ell(x + (k * 61 % 97) / 97 * w, y + (k * 37 % 71) / 71 * h * .8, s)); } g.fill(ell(x + w * .76, y + h * .48, h * .17)); g.fillStyle = mix(SKY[i][0], SKY[i + 1][0], f); g.fill(ell(x + w * .76 - h * .08, y + h * .44, h * .15)); g.globalAlpha = 1; }
      else { const sy = y + h * (d > 9 ? .7 : .35 + Math.abs(d - 1.6) * .16); g.fillStyle = '#fff3c4'; g.fill(ell(x + w * .27, sy, h * .17)); g.globalAlpha = .3; g.fill(ell(x + w * .27, sy, h * .27)); g.globalAlpha = 1; }
      g.fillStyle = 'rgba(43,21,60,.55)'; g.beginPath(); g.moveTo(x, y + h); for (let k = 0; k <= 12; k++) g.lineTo(x + k / 12 * w, y + h * (.86 - (k * 5 % 4) * .055)); g.lineTo(x + w, y + h); g.fill();
    }
    g.drawImage(bg, 0, 0, L.W, L.H);
    if (!L.port) { // bubbles in the tank + waterline
      const y0 = L.water - 2; g.strokeStyle = 'rgba(196,250,240,.8)'; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= L.W; x += 16) { const y = y0 + 6 + sin(x * .02 + v.t * 1.6) * 2; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      const n = L.short ? 0 : 26; for (let i = 0; i < n; i++) { const q = (v.t * (.12 + i % 5 * .03) + i * .39) % 1, x = (i * 137.5 % 100) / 100 * L.W + sin(v.t * 2 + i) * 5; g.globalAlpha = Math.min(1, (1 - q) * 3) * .75; Art.bubble(g, x, lerp(L.H + 8, y0 + 10, q), 2.5 + i % 4 * 1.5); } g.globalAlpha = 1;
    }
    if (v.pulse) for (let i = 0; i < LANES; i++) if (v.pulse[i] > 0) { g.globalAlpha = v.pulse[i] * .35; g.fillStyle = '#ff6f91'; const [x, y] = [L.x0, L.top]; L.port ? g.fillRect(x + i * L.cw, y, L.cw, L.ch * 1.6 + 0 * y) : g.fillRect(x + L.cw * (COLS - 1.6), y + i * L.ch, L.W, L.ch); g.globalAlpha = 1; }
  }

  function sprout(g, x, y, k, t, i, sad) {
    g.save(); g.translate(x, y); g.scale(k, k); g.rotate(sin(t * 1.5 + i * 1.3) * .08 + (sad ? .5 : 0));
    const C = [['#8fd14a', '#4f9634', '#d2f08b'], ['#6cc873', '#2f8357', '#b9f2a4'], ['#b4d94e', '#6d9a35', '#e9f7a0']][i % 3], A = Art.leaf('np' + i % 3, 27, 9, sad ? '#a08a5a' : C[0], sad ? '#6e5a48' : C[1], sad ? '#c4b080' : C[2]);
    put(g, part('cupN', -20, -8, 20, 16, g => { if (L.port) { g.fillStyle = 'rgba(200,255,246,.35)'; g.fill(ell(0, 6, 19, 6.5)); } cel(g, ell(0, 3, 14, 6), '#c9cdd1', '#82878e', { dx: 0, dy: 3, lw: 2.6 }); cel(g, ell(0, 2, 8.6, 3.4), '#7a5a44', '#4a3230', { dx: 0, dy: 1, lw: 0 }); }), 0, 0); line(g, [[0, 3], [0, -13]], 6, INK); line(g, [[0, 3], [0, -13]], 3.6, C[0]); put(g, A, 0, -10, -.85); put(g, A, 0, -10, .85); if (i % 2) put(g, A, 0, -11, 0, .8); g.restore();
  }
  function drawNursery(g, v) {
    const { U } = L, n = L.nursery, sad = v.lost;
    for (let i = 0; i < LANES; i++) {
      if (L.port) { const y = L.bottom + L.ch * .62; for (const [a, b] of [[-.3, .1], [.3, .1], [0, .3]]) sprout(g, L.x0 + (i + .5 + a) * L.cw, y + b * L.ch, U * .92, v.t, i * 3 + (a > 0 ? 1 : a < 0 ? 0 : 2), sad); }
      else { const y = L.top + (i + .5) * L.ch, w = n.w - (L.trayL || 0), m = Math.max(1, Math.min(9, Math.floor(w / (46 * U)))); for (let r = 0; r < 2; r++) for (let q = 0; q < m; q++) { const x = n.w - L.cw * .52 - (q + (r ? .5 : 0)) * 44 * U; if (x > (L.trayL || 0) - 10) sprout(g, x, y + (r ? .36 : .02) * L.ch, U * .95, v.t, i + q * 2 + r, sad); } }
    }
  }
  function drawPump(g, lane, ready, t, fired) {
    const { U } = L, [x, y] = L.port ? [L.x0 + (lane + .5) * L.cw, L.bottom + L.ch * .3] : [L.x0 - L.cw * .3, L.top + (lane + .5 + L.off) * L.ch];
    g.save(); g.translate(x, y); g.scale(U * .92, U * .92);
    put(g, Art.soft(), 0, 5, 0, .62, .22);
    const k = ready ? 1 : 0, sh = fired < .8 ? sin(fired * 70) * 3 * (1 - fired / .8) : 0; g.translate(sh, 0); if (!ready && fired > .8) g.rotate(L.port ? .12 : -.14);
    const sq = ready ? 1 + sin(t * 3 + lane) * .02 : .95;
    put(g, part('pump' + k + (L.port ? 'u' : 'r'), -36, -62, 46, 14, g => {
      const c = k ? ['#ff9d5c', '#d15c42'] : ['#9a8296', '#665066'];
      if (L.port) { line(g, [[0, -34], [0, -48]], 21, INK); line(g, [[0, -34], [0, -48]], 12, c[0]); cel(g, rrect(-13, -58, 26, 11, 4), c[0], c[1], { dx: 2, dy: 3, lw: 4 }); }
      else { line(g, [[4, -22], [28, -22]], 22, INK); line(g, [[4, -22], [28, -22]], 13, c[0]); cel(g, rrect(24, -36, 12, 28, 4), c[0], c[1], { dx: 2, dy: 3, lw: 4 }); }
      cel(g, smooth([[-22, -34], [-12, -43], [12, -43], [22, -34], [23, -12], [20, 4], [-20, 4], [-23, -12]]), c[0], c[1], { dots: [0, -20, 26], inside: g => gloss(g, -13, -34, 5, 3, -.5) });
      cel(g, ell(0, -20, 12.5, 12.5), k ? '#d5f7f2' : '#8d8090', k ? '#6fd0d6' : '#6a5c70', { dx: 0, dy: k ? -8 : 3, lw: 3.4 });
    }), 0, 0, 0, sq, 2 - sq);
    if (ready) { const s = sin(t * 2 + lane); g.fillStyle = INK; g.fill(ell(-4, -21, 2, 2.9)); g.fill(ell(4, -21, 2, 2.9)); g.lineWidth = 2.2; g.strokeStyle = INK; g.beginPath(); g.arc(0, -17 + s * .3, 3, .3, Math.PI - .3); g.stroke(); }
    else { g.lineWidth = 2.4; g.strokeStyle = INK; g.beginPath(); for (const q of [-4, 4]) { g.moveTo(q - 2, -23); g.lineTo(q + 2, -19); g.moveTo(q + 2, -23); g.lineTo(q - 2, -19); } g.stroke(); }
    g.restore();
  }

  // ---------------------------------------------------------------- grow lights
  const lamps = [];
  function lampX(i) { return L.port ? L.W * (i + .5) / L.lampN : (L.trayL || 0) + (L.W - (L.trayL || 0)) * (i + .5) / L.lampN; }
  function updateLamps(dt, v) {
    while (lamps.length < 4) lamps.push({ p: 0, pulse: 0, a: 0, va: 0, on: 0 });
    lamps.forEach((l, i) => {
      l.on = lerp(l.on, v.lost && v.lostT > .5 + i * .45 ? 0 : 1, 1 - Math.pow(.004, dt));
      l.pulse = Math.max(0, l.pulse - dt * 1.3); l.va += (-l.a * 9 - l.va * .9) * dt + sin(v.t * .7 + i * 2) * .0025; l.a = clamp(l.a + l.va * dt, -.22, .22);
      let p = 1 + (v.bloom || 0) * (.35 + .15 * sin(v.t * 14 + i)) + sin(v.t * 1.3 + i * 1.7) * .05;
      if (v.flicker > 0) p *= .45 + .55 * (sin(v.t * 47 + i * 9) > -.25 ? 1 : .1);
      if (v.lost && l.on > .05 && l.on < .95) p *= sin(v.t * 60 + i) > 0 ? 1 : .2;
      l.p = (p + l.pulse * .75) * l.on;
    });
  }
  const nudge = f => lamps.forEach((l, i) => l.va += f * (i % 2 ? 1 : -1) * (.7 + i * .12));
  const pulseLamp = i => { if (lamps[i]) lamps[i].pulse = 1; };
  const nearestLamp = x => { let b = 0; for (let i = 0; i < L.lampN; i++) if (Math.abs(lampX(i) - x) < Math.abs(lampX(b) - x)) b = i; return b; };
  function beamCol(v) { // warm morning -> pink bloom -> violet night -> red alarm
    const c = ['#ffd27a', '#ffd27a', '#ffcf8a', '#ffc08f', '#ffa3a8', '#ff92c4', '#e88fe6', '#d58df5', '#cf86f0', '#ff6f7d', '#ffe08a'], d = clamp(v.day, 0, 10), i = Math.min(9, Math.floor(d)); return v.party ? `hsl(${v.t * 90 % 360} 95% 74%)` : mix(c[i], c[i + 1], d - i);
  }
  /** Evening falls on the deck, so the lamps take over. */
  function drawDusk(g, v) {
    const d = clamp(v.day, 0, 10), a = (d > 9.2 ? clamp((10 - d) / .8) : clamp((d - 2.4) / 4)) * .26; if (a < .01) return;
    const [x, y, w, h] = deckRect(); g.save(); g.globalAlpha = a; g.fillStyle = '#26263a'; g.fillRect(0, y - 200, L.W, h + 400); g.restore();
  }
  /** One soft cone and the pool it throws on the deck, painted once in white and tinted when the lamp colour moves. */
  let tinted = null, tintCol = '';
  function beamSprite(col) {
    const y0 = L.lampY + 22 * (L.short ? .6 : 1), y1 = L.bottom, lw = Math.min(L.W / L.lampN * .34, 105), w1 = L.W / L.lampN * .66, bw = w1 * 2.3, bh = y1 - y0 + 30, k = .5;
    if (!mask) {
      mask = document.createElement('canvas'); mask.width = Math.ceil(bw * k); mask.height = Math.ceil(bh * k); const g = mask.getContext('2d'); g.scale(k, k); g.translate(bw / 2, 0);
      g.shadowColor = '#fff'; g.shadowBlur = lw * .5 * k; g.shadowOffsetX = 9000 * k; // draw far off to the side; only the blurred copy lands here
      for (let i = 0; i < 9; i++) { const q = 1.02 - i * .1, l = g.createLinearGradient(0, 0, 0, bh); l.addColorStop(0, 'rgba(255,255,255,.17)'); l.addColorStop(.35, 'rgba(255,255,255,.075)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(-9000 - lw * .92 * q, -20); g.lineTo(-9000 + lw * .92 * q, -20); g.lineTo(-9000 + w1 * q, bh); g.lineTo(-9000 - w1 * q, bh); g.fill(); } g.shadowColor = 'transparent';
      const py = L.port ? bh * .4 : L.top - y0 + (L.bottom - L.top) * .42, ry = (L.bottom - L.top) * (L.port ? .4 : .5); g.translate(0, py); g.scale(w1 * .95, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(255,255,255,.2)'); r.addColorStop(.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-1.2, -1, 2.4, 2);
      tinted = document.createElement('canvas'); tinted.width = mask.width; tinted.height = mask.height; tintCol = '';
    }
    if (col !== tintCol) { tintCol = col; const g = tinted.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, mask.width, mask.height); }
    return [tinted, bw, bh, y0];
  }
  const lean = x => { const i = nearestLamp(x); return clamp((x - lampX(i)) / (L.W / L.lampN / 2), -1, 1); };
  function drawBeams(g, v) {
    const y1 = L.bottom, col = beamCol(v), [sp, bw, bh, y0] = beamSprite(tint(col, '#f2f3f2', .74));
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < L.lampN; i++) { const l = lamps[i], x = lampX(i) + l.a * 60, sk = l.a * .8; g.save(); g.globalAlpha = clamp(l.p * (L.short ? .28 : .37) * (1 + clamp((v.day - 2.4) / 4) * .1) * (1 + (v.bloom || 0) * .5)); g.transform(1, 0, sk, 1, x, y0); g.drawImage(sp, -bw / 2, 0, bw, bh); g.restore(); }
    g.fillStyle = col; const n = L.port ? 16 : 34;
    for (let i = 0; i < n; i++) { const q = (v.t * (.018 + i % 4 * .006) + i * .618) % 1, x = ((i * 97.3) % 100) / 100 * L.W + sin(v.t * .5 + i) * 18, y = lerp(y1, y0 + 20, q); g.globalAlpha = (.34 + .3 * sin(v.t * 2 + i * 3)) * sin(q * Math.PI) * lamps[0].on; g.beginPath(); g.arc(x, y, 1 + i % 3 * .7, 0, TAU); g.fill(); }
    g.restore();
  }
  function drawLamps(g, v) {
    const s = L.short ? .52 : L.port ? .62 : clamp(L.W / 1440, .72, 1.15), hw = Math.min(L.W / L.lampN * .34, 105) / s, col = beamCol(v);
    for (let i = 0; i < L.lampN; i++) {
      const l = lamps[i], x = lampX(i), y = L.lampY; g.save(); g.translate(x, -30); g.rotate(-l.a * .5); g.translate(0, y + 30); g.scale(s, s);
      g.strokeStyle = INK; g.lineWidth = 4.6; g.beginPath(); g.moveTo(-hw * .55, -4); g.lineTo(-hw * .3, -260); g.moveTo(hw * .55, -4); g.lineTo(hw * .3, -260); g.stroke(); g.strokeStyle = '#a89ab8'; g.lineWidth = 1.4; g.stroke();
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(l.p * .62); const gl = glow('#ffc970'); g.drawImage(gl.c, -hw * 1.7, -46, hw * 3.4, 150); g.drawImage(gl.c, -hw * 1.15, 8, hw * 2.3, 34); g.restore();
      const key = 'lamp' + Math.round(hw); const old = Art.scale;
      put(g, part(key, -hw - 8, -26, hw + 8, 34, g => {
        cel(g, svg(`M${-hw * .78} -18 L${hw * .78} -18 Q${hw * .86} -18 ${hw * .9} -10 L${hw} 14 L${-hw} 14 L${-hw * .9} -10 Q${-hw * .86} -18 ${-hw * .78} -18Z`), '#ff8f5a', '#c74f4a', { dx: 0, dy: 11, lw: 5, inside: g => { g.fillStyle = 'rgba(255,225,170,.85)'; g.fill(rrect(-hw * .74, -13, hw * .62, 5, 3)); g.fill(rrect(-hw * .06, -13, 8, 5, 3)); } });
        for (let k = -3; k <= 3; k++) line(g, [[k * hw * .2 + hw * .2, -4], [k * hw * .2 + hw * .2, 4]], 4, '#8f3344');
        cel(g, rrect(-hw, 12, hw * 2, 14, 6), '#fbe0ac', '#d99a62', { dx: 0, dy: 4, lw: 5 });
      }), 0, 0);
      // diodes: they chase when the lamp feeds the garden
      const n = Math.max(5, Math.round(hw / 13)); for (let k = 0; k < n; k++) { const q = (k + .5) / n * 2 - 1, ch = l.pulse > 0 ? .5 + .5 * sin(k * 1.1 - v.t * 22) : .72 + .28 * sin(v.t * 2.4 + k * .9 + i); const p = clamp(l.p) * ch; g.fillStyle = INK; g.fill(ell(q * hw * .9, 21, 7, 5.4)); g.fillStyle = p < .08 ? '#5c4660' : k % 3 === 1 ? mix('#7a3a62', '#ff9ad0', p) : mix('#7a5a3a', '#fff0b0', p); g.fill(ell(q * hw * .9, 21, 4.8, 3.6)); if (p > .3) { g.globalAlpha = p; g.fillStyle = '#fff'; g.fill(ell(q * hw * .9 - .8, 20.4, 2, 1.4)); g.globalAlpha = 1; } }
      g.restore();
    }
  }
  /** Where light leaves a lamp, for orbs. */
  const lampMouth = x => { const i = nearestLamp(x); return [lampX(i), L.lampY + 18, i]; };
  // ---- the pull-cord: spend light, flood the garden
  function cordPos() { const p = L.port ? [L.W * (L.lampN - 1) / L.lampN, L.lampY + 13] : L.short ? [pos(0, 0)[0] - 44, L.top - 4] : [lampX(3) - (lampX(3) - lampX(2)) * .42, L.top - 44]; return p; }
  function drawCord(g, v, s, pull) {
    const [x, y0] = cordPos(), k = L.short ? .7 : L.port ? .74 : 1, on = s.bloom > 0, ready = Sim.canBloom(s), y = y0 + pull * 22, sw = sin(v.t * 1.4) * 2.5;
    g.save(); g.strokeStyle = INK; g.lineWidth = 5 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, -10); g.quadraticCurveTo(x + sw * .3, y * .5, x + sw, y - 16 * k); g.stroke(); g.strokeStyle = '#fbe0ac'; g.lineWidth = 1.8 * k; g.stroke();
    g.translate(x + sw, y); g.scale(k, k);
    if (ready) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 + .3 * sin(v.t * 5); put(g, glow('#ffc83d'), 0, 0, 0, .8); g.restore(); const b = 1 + sin(v.t * 5) * .06; g.scale(b, b); }
    g.beginPath(); g.arc(0, 0, 19, 0, TAU); { const a = ready || on ? '#ffd257' : '#b79a8c', q = g.createRadialGradient(-6, -8, 1, 0, 0, 21); q.addColorStop(0, tint(a, '#fffbe8', .7)); q.addColorStop(.5, a); q.addColorStop(1, tint(a, '#7a2a3c', .5)); g.fillStyle = q; } g.fill(); g.lineWidth = 4.4; g.strokeStyle = INK; g.stroke();
    if (!ready && !on && s.bloomCd > 0) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 16.6, -Math.PI / 2, -Math.PI / 2 + TAU * (s.bloomCd / (Sim.BLOOM.time + Sim.BLOOM.cd))); g.closePath(); g.fillStyle = '#7f6672'; g.fill(); }
    // a flower stamped on the knob
    g.fillStyle = ready || on ? '#ff6f91' : '#e9d3c0'; g.strokeStyle = INK; g.lineWidth = 2.4; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + (on ? v.t * 6 : 0); const p = ell(Math.cos(a) * 6.6, sin(a) * 6.6, 4.8); g.fill(p); g.stroke(p); } g.fillStyle = CREAM; const c = ell(0, 0, 4); g.fill(c); g.stroke(c);
    if (!on) { g.font = '900 19px Podling'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = INK; g.strokeText(Sim.BLOOM.cost, 0, 37); g.fillStyle = ready ? '#ffe566' : '#f3dcc4'; g.fillText(Sim.BLOOM.cost, 0, 37); }
    g.restore();
  }
  window.Scene = { lean, hole, plastic, water, DECK, cordPos, drawCord, drawDusk, L, layout, pos, cellAt, cellRect, drawBack, drawNursery, drawPump, updateLamps, drawBeams, drawLamps, nudge, pulseLamp, lampMouth, lamps, halftone, mix, beamCol };
})();
