/* JayBeeFarms: Garden Defense — title picture: the cast on stage under the lamps, and the lettered logo. */
(function () {
  'use strict';
  const { INK, CREAM, TAU, ell, rrect, line, cel, ease, clamp } = Art, sin = Math.sin;
  let bg = document.createElement('canvas'), letters = [], tick = 0, T = {};
  const SUB = .46; // the farm's name is set in the same lettering, at this share of the big words
  const BLUE = '#18435d', bee = new Image(); bee.src = 'assets/jaybee-bee.png'; // the farm's own mark: a straight crop of the supplied logo, never redrawn
  function layout(L) {
    const { W, H, dpr, port, short } = L; T = { W, H, port, short };
    const ts = port ? Math.min(W / 335, H / 560) : short ? H / 385 : Math.min(W / 800, H / 470);
    T.ts = ts; T.floor = port ? H * .75 : short ? H * .71 : H * .775; Art.setScale(ts * dpr);
    bg.width = W * dpr; bg.height = H * dpr; const g = bg.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const gr = g.createLinearGradient(0, 0, 0, T.floor); gr.addColorStop(0, '#1f1236'); gr.addColorStop(.5, '#57305f'); gr.addColorStop(1, '#95527c'); g.fillStyle = gr; g.fillRect(0, 0, W, H); Art.mottle(g, [0, 0, W, T.floor], .16, 3.4); Art.mottle(g, [0, 0, W, T.floor], .14, .5);
    // comic rays behind the logo
    const cx = W / 2, cy = H * .3, R = Math.hypot(W, H); g.save(); { const q = g.createRadialGradient(cx, cy, 0, cx, cy, R * .62); q.addColorStop(0, 'rgba(255,205,150,.26)'); q.addColorStop(.5, 'rgba(255,190,140,.1)'); q.addColorStop(1, 'rgba(255,190,140,0)'); g.fillStyle = q; } for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + sin(a) * R); g.lineTo(cx + Math.cos(a + .17) * R, cy + sin(a + .17) * R); g.fill(); } g.restore();
    // deck: the same gray moulding as the playfield
    const f = T.floor, back = f - 78 * ts, front = f + 34 * ts, ty = front + 21 * ts; T.water = ty;
    { const q = g.createLinearGradient(0, back - 60 * ts, 0, back); q.addColorStop(0, 'rgba(20,8,36,0)'); q.addColorStop(1, 'rgba(20,8,36,.55)'); g.fillStyle = q; g.fillRect(0, back - 60 * ts, W, 60 * ts); }
    Scene.plastic(g, 0, back, W, front - back, '#8b9095', '#a2a7ab', '#b4b8bc');
    for (const [q, a] of [[.02, .5], [.52, .34]]) { const y = back + (front - back) * q; g.fillStyle = `rgba(30,26,44,${a})`; g.fillRect(0, y, W, 2.4); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, y + 2.4, W, 1.4); }
    Scene.plastic(g, 0, front, W, ty - front, '#8a8f94', '#6a6f75', '#43484f'); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(0, front, W, 1.8); g.fillStyle = 'rgba(30,26,44,.9)'; g.fillRect(0, front - 2.4, W, 2.4);
    // the water is the brand blue itself, flat and unmixed, with only a thin lit surface above it
    g.fillStyle = BLUE; g.fillRect(0, ty, W, H - ty);
    { const e = 9 * ts, q = g.createLinearGradient(0, ty, 0, ty + e); q.addColorStop(0, 'rgba(120,186,216,.6)'); q.addColorStop(1, 'rgba(24,67,93,0)'); g.fillStyle = q; g.fillRect(0, ty, W, e); }
    T.cast = port ? [
      ['d', 'butter', .13, -72, .8], ['d', 'mint', .385, -70, .82], ['e', 'gnat', .63, -118, .74], ['e', 'rot', .83, -66, .86],
      ['d', 'rocky', .15, 15, .84], ['d', 'cherry', .43, 8, 1.06], ['e', 'algae', .83, 10, .96]
    ] : [
      ['d', 'butter', .065, -46, .88], ['d', 'mint', .19, -50, .86], ['d', 'chili', .325, -50, .8], ['d', 'bubbles', .45, -46, .82], ['e', 'rot', .775, -46, .98], ['e', 'aphid', .915, -48, .82],
      ['d', 'dot', .125, 10, .98], ['d', 'cherry', .26, 10, 1.1], ['d', 'rocky', .395, 10, 1.02], ['e', 'gnat', .565, -2, .92], ['e', 'aphid', .69, 10, .98], ['e', 'capper', .825, 12, 1], ['e', 'algae', .945, 10, 1]
    ];
    if (short) T.cast = T.cast.filter(c => c[1] !== 'chili' && c[1] !== 'bubbles');
    const span = port ? 1 : Math.min(1, ts * 900 / W); T.fx = x => W / 2 + (x - .5) * W * span;
    for (const c of T.cast) { const x = T.fx(c[2]), y = f + c[3] * ts; if (c[0] === 'd' || c[3] > -200) { g.save(); g.translate(x, y); g.scale(ts * c[4], ts * c[4]); if (c[0] === 'd') Scene.hole(g); else Art.put(g, Art.soft(), 4, 3, 0, c[1] === 'gnat' ? .4 : .82, c[1] === 'gnat' ? .14 : .26); g.restore(); } }
    // logo letters
    const size = port ? Math.min(W * .218, H * .14) : short ? H * .148 : Math.min(W * .108, H * .158); T.size = size; letters = []; L.lampY = port ? 30 : short ? 16 : L.lampY;
    const m = g, big = size;
    [['GARDEN', big], ['DEFENSE', big], ['JayBeeFarms:', big * SUB]].forEach(([word, size], r) => {
      m.font = `900 ${size}px Podling`;
      const sp = size * .045, ws = [...word].map(c => m.measureText(c).width + sp), tot = ws.reduce((a, b) => a + b, 0); let x = -tot / 2;
      [...word].forEach((c, i) => {
        const w = ws[i], pad = size * .3, cv = document.createElement('canvas'); cv.width = (w + pad * 2) * dpr; cv.height = size * 1.7 * dpr; const q = cv.getContext('2d'); q.scale(dpr, dpr); q.font = m.font; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.lineJoin = 'round'; const X = w / 2 + pad, Y = size * 1.12;
        const paint = k => { q.clearRect(0, 0, 9999, 9999); };
        const mk = fn => { const v = document.createElement('canvas'); v.width = cv.width; v.height = cv.height; const o = v.getContext('2d'); o.scale(dpr, dpr); o.font = m.font; o.textAlign = 'center'; o.lineJoin = 'round'; fn(o); return v; };
        const ink = mk(o => { o.strokeStyle = INK; o.lineWidth = size * .24; for (let d = 0; d <= size * .17; d += 1.5) o.strokeText(c, X, Y + d); });
        const ext = mk(o => { o.strokeStyle = BLUE; o.fillStyle = BLUE; o.lineWidth = size * .115; for (let d = size * .13; d >= 0; d -= 1) o.strokeText(c, X, Y + d); });
        const face = mk(o => { o.fillStyle = '#fff'; o.fillText(c, X, Y); o.globalCompositeOperation = 'source-atop'; Scene.halftone(o, 0, Y - size * .5, w + pad * 2, size * .55, Math.max(4, size * .062), '#a9cfe2', (x, y) => clamp(y * 1.1 - .12) * .85); });
        letters.push({ ink, ext, face, x: x + w / 2, r, w: w + pad * 2, h: size * 1.7, ax: X, ay: Y, i: letters.length, c, rot: ((i * 7 + r * 3) % 5 - 2) * .018 }); x += w;
      });
    });
    { // badge + farm name fill the space beside the sprout, above GARDEN
      const wide = r => { const q = letters.filter(l => l.r === r); return q[q.length - 1].x - q[0].x + size * (r === 2 ? SUB * .62 : .62); }, a = wide(0), b = wide(2), B = size * .82, gap = size * .09, tot = B + gap + b, left = -tot / 2;
      T.beeX = left + B / 2 - size * .07; T.subX = left + B + gap + b / 2; }
    T.cy = port ? H * .325 : short ? H * .335 : H * .365;
  }
  function draw(g, t, v, L) {
    const { W, H, ts } = T; g.drawImage(bg, 0, 0, W, H);
    for (let i = 0; i < 16; i++) { const q = (t * (.1 + i % 5 * .025) + i * .39) % 1; g.globalAlpha = Math.min(1, (1 - q) * 3) * .4; Art.bubble(g, (i * 137.5 % 100) / 100 * W, H + 8 - q * (H + 8 - T.water), 2.5 + i % 4 * 1.7); } g.globalAlpha = 1;
    g.save(); g.beginPath(); g.rect(0, 0, W, T.water); g.clip(); Scene.drawBeams(g, v); g.restore();
    tick++; Art.lamp.col = '#ffdca0'; Art.lamp.p = 1; Art.lamp.at = .75;
    T.cast.forEach((c, i) => {
      const e = ease.back(clamp((t - .35 - i * .055) / .5)); if (e <= 0) return; const [ty, k, x, y, s] = c; g.save(); g.translate(T.fx(x) + (ty === 'e' ? (1 - e) * W * .3 : 0), T.floor + y * ts); const on = (box, paint) => Art.posed(g, 'title' + i, ts * s, L.dpr, box, 2, tick + i, paint);
      const look = sin(t * .6 + i); if (ty === 'd') { g.scale(1, Math.max(.01, e)); const cyc = (t + i * .9) % 3.4; on([k === 'dot' ? 112 : 76, 124, 32], q => Art.defender(q, k, { t: t + i, seed: i, aim: 'r', act: k === 'cherry' || k === 'dot' ? cyc : 9, swing: Math.floor((t + i * .9) / 3.4), lx: .4 + look * .5 })); }
      else on([98, k === 'gnat' ? 168 : 136, 28], q => Art.pest(q, k, { t: (t + i) * (k === 'gnat' ? 1 : .55), seed: i, aim: 'l', armor: 1, lx: -.6 + look * .3 }));
      g.restore();
    });
    Scene.drawLamps(g, v);
    // logo
    const S = T.size; g.save(); g.translate(W / 2, T.cy);
    for (const pass of ['ink', 'ext', 'face']) for (const l of letters) {
      const e = ease.back(clamp((t - .05 - l.i * .04) / .45)); if (e <= .01) continue; const y = (l.r === 2 ? -S * 1.35 : l.r ? S * .62 : -S * .34) - Math.cos(l.x / (S * 4)) * (l.r ? 0 : S * .12) + S * .1 + sin(t * 1.7 + l.i * .55) * S * .014;
      g.save(); g.translate(l.x + (l.r === 2 ? T.subX : 0), y - S * .36); g.rotate(l.r === 2 ? l.rot * .5 : l.rot + l.x / (S * 60) * (l.r ? 0 : 1)); g.scale(e, e); g.translate(0, S * .36); g.drawImage(l[pass], -l.ax, -l.ay, l.w, l.h); g.restore();
    }
    // the bee chip leads the farm's name
    { const e = ease.back(clamp((t - .5) / .5)), B = S * .345; if (e > .01 && bee.complete && bee.naturalWidth) { g.save(); g.translate(T.beeX, -S * 1.53 + sin(t * 1.7) * S * .014); g.scale(e, e); const q = B * 1.04, sq = (o, dy) => rrect(-q - o, -q - o + dy, (q + o) * 2, (q + o) * 2, S * .1 + o); g.fillStyle = INK; g.fill(sq(S * .042, S * .035)); g.fill(sq(S * .042, 0)); g.save(); g.clip(sq(0, 0)); g.imageSmoothingQuality = 'high'; g.drawImage(bee, -q, -q, q * 2, q * 2); g.restore(); g.restore(); } }
    // a sprout on the farm's name and a freeloader on the last E
    const e = ease.elastic(clamp((t - .8) / .8)), G = letters[23], Z = letters[12]; if (e > 0 && G) {
      g.save(); g.translate(G.x + T.subX, -S * 1.61 + sin(t * 1.7 + G.i * .55) * S * .014); g.scale(S / 150 * e, S / 150 * e); const A = Art.leaf('lg', 40, 13, '#9ad94b', '#4f9634', '#d9f59a'); line(g, [[0, 10], [2, -8]], 11, INK); line(g, [[0, 10], [2, -8]], 5, '#7cc653'); Art.put(g, A, 2, -6, -.95 + sin(t * 2) * .06); Art.put(g, A, 2, -6, .8 + sin(t * 2 + 1) * .06, 1.1); g.restore();
      g.save(); g.translate(Z.x - S * .02, -S * .115 + sin(t * 1.7 + Z.i * .55) * S * .014); g.scale(S / 135 * e, S / 135 * e); Art.pest(g, 'aphid', { t: t * .4, seed: 3, aim: 'l', eating: 1, lx: sin(t * .8), ly: .2 }); g.restore();
    }
    g.restore();
  }
  window.Title = { layout, draw };
})();
