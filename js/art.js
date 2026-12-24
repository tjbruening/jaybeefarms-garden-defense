/* JayBeeFarms: Garden Defense — every character, drawn in code.
   Characters are puppets: shaded parts are painted once into small canvases, then posed each frame;
   faces and limbs are drawn live. Units: 100 = about one pod cell. (0,0) is the pod centre, up is negative. */
(function () {
  'use strict';
  const INK = '#2b1533', CREAM = '#fff3d6', TAU = Math.PI * 2;
  let SCALE = 2, RES = 1, cache = new Map();
  const sin = Math.sin, cos = Math.cos, abs = Math.abs, max = Math.max, min = Math.min;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = { out: t => 1 - Math.pow(1 - t, 3), inOut: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    back: t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    elastic: t => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * sin((t * 9 - .75) * TAU / 3) + 1 };

  function setScale(s) { s = Math.round(s * 50) / 50; if (abs(s - SCALE) > .001) { SCALE = s; cache.clear(); } }

  // ---------- path helpers
  const ell = (x, y, rx, ry, r = 0) => { const p = new Path2D(), y2 = ry == null ? rx : ry, m = r ? max(rx, y2) : 0; p.ellipse(x, y, rx, y2, r, 0, TAU); p.box = [x - (m || rx), y - (m || y2), x + (m || rx), y + (m || y2)]; return p; };
  function smooth(pts, closed = true) {
    const p = new Path2D(), n = pts.length, P = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      p.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    if (closed) p.closePath();
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } p.box = [x0, y0, x1, y1];
    return p;
  }
  function ruffle(x, y, rx, ry, n, amp, ph = 0) {
    const pts = [];
    for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, k = 1 + amp * cos(a * n + ph); pts.push([x + cos(a) * rx * k, y + sin(a) * ry * k]); }
    return smooth(pts);
  }
  const rrect = (x, y, w, h, r) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); p.box = [x, y, x + w, y + h]; return p; };
  /** SVG path (absolute M L Q only) that knows its own bounds. */
  const svg = d => { const p = new Path2D(d), n = d.match(/-?[\d.]+/g).map(Number), X = n.filter((_, i) => !(i & 1)), Y = n.filter((_, i) => i & 1); p.box = [min(...X), min(...Y), max(...X), max(...Y)]; return p; };

  // ---------- colour
  const hex = new Map();
  const rgb = c => { let v = hex.get(c); if (!v) { v = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number); hex.set(c, v); } return v; };
  const mixed = new Map();
  /** Blend two colours; the result is '#rrggbb'. */
  function tint(a, b, k) { const key = a + b + k; let v = mixed.get(key); if (!v) { const A = rgb(a), B = rgb(b); v = '#' + A.map((x, i) => Math.round(lerp(x, B[i], k)).toString(16).padStart(2, '0')).join(''); mixed.set(key, v); } return v; }

  // ---------- painted surfaces: two small tiles made once, used everywhere
  let S0 = 7; const rnd = () => (S0 = (S0 * 16807) % 2147483647) / 2147483647;
  function tile(n, draw) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); return c; }
  /** Soft mottled grain, seamless: brush texture for skin, plastic and plaster. */
  const grain = tile(160, (g, n) => {
    const im = g.createImageData(n, n), lat = [5, 10, 20, 80].map(m => ({ m, v: Array.from({ length: m * m }, rnd) }));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0; lat.forEach(({ m, v }, k) => { const fx = x / n * m, fy = y / n * m, ix = fx | 0, iy = fy | 0, u = fx - ix, w = fy - iy, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w), at = (i, j) => v[(j % m) * m + i % m]; s += lerp(lerp(at(ix, iy), at(ix + 1, iy), a), lerp(at(ix, iy + 1), at(ix + 1, iy + 1), a), b) * [.34, .3, .2, .16][k]; });
      const i = (y * n + x) * 4, q = clamp(.5 + (s - .5) * 2.3) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = q; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  /** Feathery ice crystals, white on clear. */
  const rime = tile(192, (g, n) => {
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = 0; i < 46; i++) { const x = rnd() * n, y = rnd() * n, L = 10 + rnd() * 22, a = rnd() * TAU; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -34 || x + ox > n + 34 || y + oy < -34 || y + oy > n + 34) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(a); g.globalAlpha = .85; g.lineWidth = 1.5; for (let k = 0; k < 3; k++) { g.rotate(TAU / 6); g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); for (const q of [-.7, -.42, .42, .7]) { const s = Math.sign(q); g.moveTo(L * q, 0); g.lineTo(L * (q + s * .2), L * .22); g.moveTo(L * q, 0); g.lineTo(L * (q + s * .2), -L * .22); } g.stroke(); } g.restore(); } }
  });
  let grainP = null, rimeP = null;
  function mottle(g, box, a, k = .5, mode = 'overlay') { grainP = grainP || g.createPattern(grain, 'repeat'); g.save(); g.globalCompositeOperation = mode; g.globalAlpha = a; g.scale(k, k); g.fillStyle = grainP; g.fillRect(box[0] / k - 4, box[1] / k - 4, (box[2] - box[0]) / k + 8, (box[3] - box[1]) / k + 8); g.restore(); }
  /** Shade the inside edge of a shape (the caller has clipped to it): a blurred rim, pushed by ox, oy. */
  function inner(g, path, col, a, ox, oy, blur) {
    const T = g.getTransform(), S = Math.hypot(T.a, T.b), inv = new Path2D(); inv.rect(-4000, -4000, 8000, 8000); inv.addPath(path);
    g.save(); g.globalAlpha = a; g.shadowColor = col; g.shadowBlur = blur * S; g.shadowOffsetX = ox * S; g.shadowOffsetY = oy * S; g.fillStyle = col; g.fill(inv, 'evenodd'); g.restore();
  }

  /** The house style: a rounded, painted form lit from above. Key light, turning shadow, occlusion at the far edge,
      a rim from the lamps, a cool bounce from the water, a little surface grain, and a coloured ink line. */
  function cel(g, path, base, shade, o = {}) {
    const dx = o.dx == null ? 5 : o.dx, dy = o.dy == null ? 7 : o.dy, n = Math.hypot(dx, dy) || 1, ux = dx / n, uy = dy / n;
    const b = path.box || (o.dots ? [o.dots[0] - o.dots[2], o.dots[1] - o.dots[2], o.dots[0] + o.dots[2], o.dots[1] + o.dots[2]] : [-30, -30, 30, 30]);
    const w = max(4, b[2] - b[0]), h = max(4, b[3] - b[1]), m = min(w, h), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    const light = tint(base, '#fff4cf', o.lit == null ? .56 : o.lit), deep = tint(shade, '#3a0f4a', .34);
    g.save(); g.clip(path);
    g.save(); g.translate(cx, cy); g.scale(w / 2, h / 2); const fx = -ux * .4, fy = -uy * .5, gr = g.createRadialGradient(fx, fy, 0, fx * .3, fy * .3, 1.42);
    gr.addColorStop(0, light); gr.addColorStop(.2, tint(light, base, .55)); gr.addColorStop(.52, base); gr.addColorStop(.84, shade); gr.addColorStop(1, deep); g.fillStyle = gr; g.fillRect(-1.6, -1.6, 3.2, 3.2); g.restore();
    if (o.live) { g.globalAlpha = .3; g.strokeStyle = deep; g.lineJoin = 'round'; for (const k of [.42, .24]) { g.save(); g.translate(-ux * m * .05, -uy * m * .07); g.lineWidth = m * k; g.stroke(path); g.restore(); } g.globalAlpha = 1; }
    else {
      mottle(g, b, o.grain == null ? .13 : o.grain);
      inner(g, path, deep, .5, -ux * m * .09, -uy * m * .13, m * .3);
    }
    if (o.inside) o.inside(g);
    if (!o.live && m > 9) { inner(g, path, '#8fe0ea', .42, -ux * m * .028, -uy * m * .04, m * .05); inner(g, path, '#fffbe6', .78, ux * m * .035, uy * m * .05 + .5, m * .055); }
    g.restore();
    if (o.lw !== 0) { const lw = (o.lw || 4.5) * .84; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = o.ink || tint(deep, INK, .62); g.lineWidth = lw; g.stroke(path); g.save(); g.translate(ux * lw * .1, uy * lw * .2); g.stroke(path); g.restore(); }
  }
  /** A wet highlight: hot in the middle, soft at the edge. */
  function gloss(g, x, y, rx, ry, r, a = .75, col = '#fffdf0') { const [R, G, B] = rgb(col); g.save(); g.translate(x, y); g.rotate(r || 0); g.scale(rx * 1.3, ry * 1.3); const q = g.createRadialGradient(-.1, -.1, 0, 0, 0, 1); q.addColorStop(0, `rgba(${R},${G},${B},${a})`); q.addColorStop(.5, `rgba(${R},${G},${B},${a * .85})`); q.addColorStop(1, `rgba(${R},${G},${B},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
  /** A stroke. Coloured strokes thick enough to have a body are rounded like tubes. */
  function line(g, pts, w, col, closed) {
    const p = smooth(pts, !!closed); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w;
    if (w < 3.5 || col[0] !== '#' || col === INK) { g.strokeStyle = col; g.stroke(p); return; }
    g.strokeStyle = tint(col, '#2a1042', .4); g.stroke(p); g.save(); g.translate(-w * .07, -w * .13); g.lineWidth = w * .68; g.strokeStyle = col; g.stroke(p); g.translate(-w * .07, -w * .13); g.lineWidth = w * .24; g.strokeStyle = tint(col, '#fff8dc', .62); g.stroke(p); g.restore();
  }
  /** Scatter small marks over a form: pores, freckles, moss. */
  function specks(g, [x0, y0, x1, y1], n, cols, r0, r1, seed = 1) { let q = seed * 7919 % 9973 + 1; const R = () => (q = q * 171 % 30269) / 30269; for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; const r = r0 + R() * (r1 - r0); g.fill(ell(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), r, r * .8)); } }
  /** Short strokes that follow a form: fuzz, fibre, bark. */
  function strokes(g, [x0, y0, x1, y1], n, cols, len, ang, w, seed = 1) { let q = seed * 6101 % 9973 + 1; const R = () => (q = q * 171 % 30269) / 30269; g.lineCap = 'round'; g.lineWidth = w; for (let i = 0; i < n; i++) { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), a = typeof ang === 'function' ? ang(x, y) : ang + (R() - .5) * .5, l = len * (.5 + R() * .8); g.strokeStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * l * .5 - sin(a) * l * .14, y + sin(a) * l * .5 + cos(a) * l * .14, x + cos(a) * l, y + sin(a) * l); g.stroke(); } }

  function part(key, x0, y0, x1, y1, draw) {
    let s = cache.get(key);
    if (!s) {
      const c = document.createElement('canvas');
      const S = SCALE * RES; c.width = Math.ceil((x1 - x0) * S); c.height = Math.ceil((y1 - y0) * S);
      const g = c.getContext('2d'); g.scale(S, S); g.translate(-x0, -y0); g.lineJoin = g.lineCap = 'round'; draw(g);
      s = { c, x: x0, y: y0, w: c.width / S, h: c.height / S }; cache.set(key, s);
    }
    return s;
  }
  /** Draw a part at x,y with rotation and scale. */
  function put(ctx, s, x = 0, y = 0, r = 0, sx = 1, sy = sx) {
    if (!r && sx === 1 && sy === 1) { ctx.drawImage(s.c, s.x + x, s.y + y, s.w, s.h); return; }
    ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r); ctx.scale(sx, sy); ctx.drawImage(s.c, s.x, s.y, s.w, s.h); ctx.restore();
  }

  // ---------- faces
  const blinkOf = (t, seed) => { const c = (t + seed * 1.7) % (2.9 + seed % 1.3); return c < .13 ? 1 - abs(c - .065) / .065 : 0; };
  /** One cartoon eye. lid 0..1 lowers the upper lid; tilt angles it (positive = angry on the left eye). */
  function eye(g, x, y, r, lx, ly, o = {}) {
    const ry = r * (o.tall || 1.14), bl = o.blink || 0, w = o.lw || 3.4;
    if (bl > .8) { g.strokeStyle = INK; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, y + 1); g.quadraticCurveTo(x, y + r * .5, x + r, y + 1); g.stroke(); return; }
    g.fillStyle = 'rgba(42,16,66,.2)'; g.beginPath(); g.ellipse(x, y + r * .06, r * 1.34, ry * 1.26, 0, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.ellipse(x, y, r, ry * (1 - bl * .7), 0, 0, TAU); g.fillStyle = o.white || CREAM; g.fill(); g.lineWidth = w * .9; g.strokeStyle = INK; g.stroke(); g.clip();
    g.fillStyle = 'rgba(92,44,110,.24)'; g.beginPath(); g.rect(x - r * 2, y - ry * 2, r * 4, ry * 4); g.ellipse(x + r * .06, y + r * .42, r * 1.04, ry * 1.06, 0, 0, TAU); g.fill('evenodd');
    const pr = r * (o.pupil || .56), px = x + lx * (r - pr) * .95, py = y + ly * (ry - pr) * .95;
    g.fillStyle = o.iris || INK; g.beginPath(); g.ellipse(px, py, pr, pr * 1.12, 0, 0, TAU); g.fill();
    if (o.iris) { g.fillStyle = 'rgba(255,190,90,.6)'; g.beginPath(); g.ellipse(px, py + pr * .5, pr * .74, pr * .46, 0, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(px, py, pr * .55, 0, TAU); g.fill(); }
    else { g.fillStyle = 'rgba(150,110,200,.5)'; g.beginPath(); g.ellipse(px + pr * .16, py + pr * .56, pr * .5, pr * .28, 0, 0, TAU); g.fill(); }
    g.fillStyle = CREAM; g.beginPath(); g.arc(px - pr * .32, py - pr * .42, pr * .34, 0, TAU); g.fill();
    if (o.lid) {
      g.translate(x, y - ry); g.rotate(o.tilt || 0); g.fillStyle = tint(o.skin, '#2a1042', .16); g.fillRect(-r * 2, -r * 2, r * 4, r * 2 + ry * 2 * o.lid); g.fillStyle = tint(o.skin, '#fff4cf', .34); g.fillRect(-r * 2, ry * o.lid * .5, r * 4, ry * o.lid * .62);
      g.lineWidth = w; g.beginPath(); g.moveTo(-r * 2, ry * 2 * o.lid); g.lineTo(r * 2, ry * 2 * o.lid); g.stroke();
    }
    g.restore();
  }
  function smile(g, x, y, w, h, o = {}) {
    g.lineWidth = o.lw || 3.4; g.strokeStyle = INK; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h * 2, x + w, y);
    if (o.open) { g.closePath(); g.fillStyle = o.open; g.fill(); }
    g.stroke();
  }
  const cheek = (g, x, y, r, col) => put(g, part('ck' + col, -12, -12, 12, 12, g => { gloss(g, 0, 0, 8.6, 8.6, 0, .95, col); }), x, y, 0, r / 8, r / 11);
  function brow(g, x, y, w, a, th = 4) { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = INK; g.lineWidth = th; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w, 0); g.lineTo(w, 0); g.stroke(); g.restore(); }

  // ---------- shared plant parts
  /** The seat every defender grows in: a pale slotted basket dropped into the pod hole, rim on the deck, a dark porous sponge filling it. */
  const RIM = -3, LIFT = { rocky: 12, chili: 13, bubbles: 12 }, liftOf = k => LIFT[k] || 10; // height of the basket rim; how far the short stem holds each character up
  const basket = () => part('basket', -46, -26, 46, 30, g => {
    const lip = new Path2D(); lip.ellipse(0, RIM + 5, 36.5, 15, 0, 0, Math.PI); lip.lineTo(-36.5, RIM); lip.ellipse(0, RIM, 36.5, 15, 0, Math.PI, TAU); lip.closePath(); lip.box = [-37, RIM - 15, 37, RIM + 20];
    cel(g, lip, '#e9edf0', '#9aa3ab', { dx: 2, dy: 5, lw: 3.4 });
    const top = ell(0, RIM, 35.5, 14.2); top.box = [-36, RIM - 15, 36, RIM + 15]; cel(g, top, '#fbfcfd', '#cfd6db', { dx: 1, dy: 3, lw: 0 });
    for (let i = -3; i <= 3; i++) { const a = Math.PI / 2 - i * .37; line(g, [-.1, 0, .1].map(d => [cos(a + d) * 36.3, RIM + 2.7 + sin(a + d) * 15]), 3.3, '#2b3540'); } // slots through the lip
    const mouth = ell(0, RIM + .6, 30, 11.2), q = g.createLinearGradient(0, RIM - 11, 0, RIM + 4); q.addColorStop(0, '#aeb7be'); q.addColorStop(1, '#7d8790');
    g.save(); g.clip(mouth); g.fillStyle = q; g.fillRect(-32, -30, 64, 60);
    for (let i = -6; i <= 6; i++) { const x = i * 4.6, y = RIM - 10.6 * Math.sqrt(max(0, 1 - (x / 30) ** 2)); line(g, [[x, y + 1.6], [x * .96, y + 9]], 2.3, '#1c4a55'); } g.restore(); // and down the inside wall
    g.lineWidth = 2.4; g.strokeStyle = 'rgba(34,28,48,.85)'; g.stroke(mouth);
    const sp = ell(0, RIM + 4.4, 28.6, 10.4); sp.box = [-29, RIM - 7, 29, RIM + 15]; g.save(); g.clip(mouth); cel(g, sp, '#54443c', '#33272a', { dx: 2, dy: 3, lw: 2.6, ink: '#1a1218' }); g.clip(sp);
    for (let j = 0; j < 8; j++) for (let i = -10; i <= 10; i++) { const x = i * 3 + (j % 2) * 1.5 + sin(i * 7 + j * 3) * .5, y = RIM - 5 + j * 2.6 + cos(i * 5 + j) * .35, z = .62 + .3 * abs(sin(i * 3.1 + j * 1.7)); g.fillStyle = 'rgba(176,146,124,.42)'; g.fill(ell(x, y + .45, z, z * .6)); g.fillStyle = '#1b1216'; g.fill(ell(x, y, z, z * .6)); }
    gloss(g, -11, RIM - 1, 11, 3, 0, .22); g.fillStyle = '#140d12'; g.fill(ell(0, RIM + 3, 8, 3)); g.restore();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(0, RIM, 33.4, 12.9, 0, Math.PI * .62, Math.PI * .96); g.stroke();
  });
  const STEM = { butter: ['#a9cf62', 9], cherry: ['#5cb548', 8], rocky: ['#7fbf45', 16], mint: ['#4fbfae', 8], dot: ['#7cc653', 8], chili: ['#6cc24a', 11], bubbles: ['#4fb9a4', 15] };
  function seat(g, k) {
    put(g, basket(), 0, 0); put(g, soft(), 0, RIM + 3, 0, .42, .12);
    const [c, w] = STEM[k], top = -liftOf(k) - 4;
    if (w > 10) { put(g, part('trunk' + k, -20, -24, 20, 10, g => { const h = w / 2, dx = k === 'chili' ? 3 : 0; cel(g, smooth([[-h * .8 + dx, top], [h * .8 + dx, top], [h * .82, RIM - 3], [h * 1.45, RIM + 4.6], [0, RIM + 6.4], [-h * 1.45, RIM + 4.6], [-h * .82, RIM - 3]]), c, tint(c, '#2c3a20', .5), { dx: 2, dy: 2, lw: 3 }); for (const x of [-.3, .3]) line(g, [[x * w, top + 6], [x * w * 1.2, RIM + 2]], 1.3, tint(c, '#2c3a20', .4)); }), 0, 0); return; } // heavy characters stand on a woody trunk
    const foot = [[-w * .5, RIM + 4], [0, RIM - 1], [w * .5, RIM + 4]], up = [[0, RIM + 3], [0, -liftOf(k) - 8]];
    line(g, foot, w * .7 + 4, INK); line(g, up, w + 5, INK); line(g, foot, w * .7, c); line(g, up, w, c);
  }
  function leafPath(len, w, serr = 0) {
    const L = [], R = [], n = 8;
    for (let i = 0; i <= n; i++) { const t = i / n, k = Math.pow(sin(Math.PI * Math.pow(t, .8)), .8) * w * (serr && i % 2 && i < n ? 1 + serr : 1); L.push([-k, -len * t]); R.unshift([k, -len * t]); }
    return smooth(L.concat(R.slice(1, -1)));
  }
  const leaf = (key, len, w, base, shade, vein, o = {}) => part('leaf' + key, -w * 1.5 - 5, -len - 6, w * 1.5 + 5, 8, g =>
    cel(g, leafPath(len, w, o.serr), base, shade, { dx: 3, dy: 4, dots: [0, -len * .5, w * 1.6], inside: g => {
      line(g, [[0, 0], [0, -len * .85]], 2.6, vein);
      for (let i = 1; i < 4; i++) { line(g, [[0, -len * .2 * i], [w * .55, -len * (.2 * i + .16)]], 2, vein); line(g, [[0, -len * .2 * i], [-w * .55, -len * (.2 * i + .16)]], 2, vein); }
      for (let i = 1; i < 7; i++) for (const q of [-1, 1]) line(g, [[0, -len * .13 * i], [q * w * .8, -len * (.13 * i + .13)]], .8, vein);
      g.fillStyle = 'rgba(255,255,220,.13)'; g.fillRect(-w * 2, -len - 6, w * 2, len + 10);
      if (o.tip) { g.globalAlpha = .85; g.fillStyle = o.tip; g.fill(ell(0, -len, w * .8, len * .22)); }
    } }));

  // ============================================================ defenders
  const D = {};
  D.butter = (g, s) => {
    const t = s.t, puff = s.act < .7 ? sin(s.act / .7 * Math.PI) : 0, charge = s.charge || 0;
    const lf = (k, a, c, sh, len, w) => part('btl' + k, -40, -70, 40, 10, g => cel(g, ruffle(0, -len * .52, w, len * .56, 9, .07, k), c, sh, { dots: [0, -len * .5, w * 1.1], inside: g => { line(g, [[0, 4], [0, -len * .8]], 4, 'rgba(240,255,190,.55)'); line(g, [[0, -len * .3], [w * .55, -len * .68]], 2.4, 'rgba(240,255,190,.45)'); line(g, [[0, -len * .3], [-w * .55, -len * .68]], 2.4, 'rgba(240,255,190,.45)'); for (let i = 0; i < 9; i++) for (const q of [-1, 1]) line(g, [[0, -len * (.08 + i * .1)], [q * w * .5, -len * (.16 + i * .1)], [q * w * .95, -len * (.14 + i * .11)]], 1, 'rgba(240,255,190,.34)'); } }));
    const A = lf(1, 0, '#6db33a', '#3f7f2c', 49, 22), B = lf(2, 0, '#93cf3f', '#5b9a2e', 48, 21);
    for (const [a, d] of [[-1.18, 0], [1.18, 1], [-.62, 2], [.62, 3]]) put(g, A, a * 6, -4, a + sin(t * 1.6 + d) * .035 + a * puff * .12, 1 + puff * .06);
    put(g, B, 0, -14, sin(t * 1.3) * .03, 1.02 + puff * .1);
    for (const [a, d] of [[-.86, 4], [.86, 5]]) put(g, B, a * 8, -2, a + sin(t * 1.6 + d) * .04 + a * puff * .1, .86 + puff * .06);
    if (charge > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = charge * .55; put(g, glow('#ffd95a'), 0, -30, 0, .85 + charge * .2); g.restore(); }
    const br = 1 + sin(t * 2) * .018 + puff * .12;
    put(g, part('bth', -36, -34, 36, 32, g => cel(g, ruffle(0, 0, 28, 25, 11, .035), '#ecf59a', '#b5d356', { dots: [0, 0, 28], inside: g => { line(g, [[-26, -8], [-10, -19], [4, -22]], 3, '#b5d356'); line(g, [[27, -6], [16, -16], [4, -22]], 3, '#b5d356'); for (const [a, b, c] of [[-24, 2, -14], [-16, 14, -8], [22, 4, 13], [15, 15, 7]]) line(g, [[a, b], [c, b - 6], [c * .5, b - 16]], 1.3, 'rgba(120,160,50,.55)'); gloss(g, -13, -13, 5, 3, -.5); } })), 0, -26, 0, br, 2 - br);
    const happy = s.act < 1.1;
    if (happy) { for (const x of [-10, 10]) { g.strokeStyle = INK; g.lineWidth = 3.6; g.lineCap = 'round'; g.beginPath(); g.arc(x, -24, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } }
    else { eye(g, -10, -27, 6, s.lx * .6, s.ly, { blink: s.blink, lid: .3, tilt: -.12, skin: '#cfe574' }); eye(g, 10, -27, 6, s.lx * .6, s.ly, { blink: s.blink, lid: .3, tilt: .12, skin: '#cfe574' }); }
    cheek(g, -19, -18, 5, '#ffa48c'); cheek(g, 19, -18, 5, '#ffa48c'); smile(g, 0, -17, happy ? 6 : 5, happy ? 4 : 2.2, happy ? { open: '#b8323f' } : {});
  };
  D.cherry = (g, s) => {
    const t = s.t, k = s.act < .3 ? 1 - s.act / .3 : 0, up = s.aim === 'u';
    const L = leaf('tom', 40, 13, '#5cb548', '#2f7a3d', '#a5dc6b');
    put(g, L, -14, 0, -1.12 + sin(t * 1.8) * .06 - k * .2); put(g, L, 14, 0, 1.12 - sin(t * 1.8 + 1) * .06 + k * .2);
    g.save(); g.translate(up ? 0 : -k * 5, up ? k * 4 : 0);
    const sq = 1 + sin(t * 2.4) * .02 + k * .09;
    put(g, part('tomh', -40, -36, 40, 36, g => cel(g, smooth([[0, -26], [18, -28], [32, -12], [31, 10], [17, 26], [0, 28], [-17, 26], [-31, 10], [-32, -12], [-18, -28]]), '#ff5a3c', '#c2263a', { dots: [0, 0, 32], inside: g => { for (const x of [-15, 0, 16]) { g.globalAlpha = .2; line(g, [[x * .3, -30], [x * 1.25, -6], [x * .9, 27]], 5, '#8e1038'); } g.globalAlpha = .5; specks(g, [-28, -4, 28, 24], 26, ['#ffb27a', '#ff8a5a'], .5, 1, 3); g.globalAlpha = 1; gloss(g, -17, -13, 7, 4.5, -.7, .9); gloss(g, -24, -3, 2.6, 2.6, 0, .8); } })), 0, -29, 0, sq, 2 - sq);
    // stem cannon
    const tip = up ? [0, -78 + k * 8] : [27 - k * 9, -72], mid = up ? [sin(t * 2) * 1.5, -65] : [3 - k * 3, -77];
    line(g, [[0, -52], mid, tip], 19, INK); line(g, [[0, -52], mid, tip], 11, '#5cb548'); line(g, up ? [[-2.5, -56], [-2.5, -72]] : [[-1, -62], [5, -75], [20, -75]], 3, '#b3e673');
    put(g, part('muz', -14, -16, 16, 16, g => { cel(g, smooth([[-7, -8], [6, -13], [11, 0], [6, 13], [-7, 8]]), '#7fcf52', '#3c8c40', { dx: 2, dy: 4, lw: 4 }); g.fillStyle = '#1d3a2b'; g.fill(ell(7, 0, 3.6, 8.5)); }), tip[0], tip[1], up ? -Math.PI / 2 : 0, 1 + k * .35, 1 + k * .25);
    put(g, part('tomc', -30, -16, 30, 20, g => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 8 : 26; p.push([cos(a) * r, sin(a) * r * .52]); } cel(g, smooth(p), '#6cc24a', '#2f7a3d', { dx: 2, dy: 3, lw: 4 }); }), 0, -53, sin(t * 1.4) * .04);
    eye(g, -11, -30, 8.2, s.lx, s.ly, { blink: s.blink }); eye(g, 11, -30, 8.2, s.lx, s.ly, { blink: s.blink });
    brow(g, -12, -42 + k * 3, 7, .32, 4.6); brow(g, 12, -42 + k * 3, 7, -.32, 4.6);
    if (k > .3) { g.fillStyle = INK; g.fill(ell(s.lx * 3, -14, 4.5, 5)); } else smile(g, 2, -15, 7, 2.6);
    g.restore();
  };
  D.rocky = (g, s) => {
    const t = s.t, hp = s.hp, stage = hp > .66 ? 0 : hp > .33 ? 1 : 2, h = s.hurt < .25 ? 1 - s.hurt / .25 : 0;
    g.save(); g.translate(sin(s.hurt * 60) * h * 2.4, 0);
    const br = 1 + sin(t * 1.4) * .012 + h * .03;
    put(g, part('rock' + stage, -46, -80, 46, 14, g => {
      const top = svg('M-34 -52 L-22 -70 L30 -70 L36 -52 Z'), front = stage < 2 ? smooth([[-35, -51], [0, -54], [35, -51], [37, -24], [34, 5], [0, 8], [-34, 5], [-37, -24]]) : smooth([[-35, -51], [-8, -53], [2, -42], [16, -53], [34, -46], [31, -26], [36, -12], [32, 6], [0, 8], [-33, 5], [-30, -14], [-37, -28]]);
      cel(g, top, '#ffe08a', '#e3b04c', { dx: 0, dy: 3 });
      const fib = (g, n, a) => { let r = 11; for (let i = 0; i < n; i++) { r = (r * 73 + 41) % 997; const x = r % 72 - 36, y = (r * 7) % 58 - 52, q = (r % 5 - 2) * 3; line(g, [[x, y], [x + 6, y + q * .5 + 2], [x + 13, y + q]], 1.7, a); } };
      cel(g, front, '#f2c35b', '#c98a35', { dots: [0, -22, 38], inside: g => { strokes(g, [-38, -54, 34, 8], 90, ['rgba(255,244,196,.6)', 'rgba(140,82,24,.34)', 'rgba(255,226,140,.6)'], 13, 0, 1.2, 4); fib(g, 34, 'rgba(255,240,180,.7)'); fib(g, 18, 'rgba(130,74,24,.4)'); specks(g, [-34, -48, 34, 4], 20, ['rgba(120,66,20,.5)'], .7, 1.7, 9); } });
      if (stage) { line(g, [[-35, -34], [-24, -30], [-28, -21], [-19, -14]], 3.6, INK); line(g, [[35, -10], [25, -8], [22, 1]], 3.6, INK); }
      if (stage > 1) { line(g, [[2, -42], [7, -34], [2, -28]], 3.6, INK); line(g, [[-30, -4], [-20, -4], [-15, 4]], 3.6, INK); }
      if (stage) { g.save(); g.translate(20, -44); g.rotate(.5); cel(g, rrect(-11, -4.5, 22, 9, 4), '#ffb59b', '#e2806f', { dx: 1, dy: 2, lw: 2.6 }); g.restore(); }
    }), 0, 0, 0, br, 2 - br);
    const S = leaf('rk', 22, 8, '#8fd14a', '#4f9634', '#d2f08b'); put(g, S, 2, -64, -.6 + sin(t * 2) * .08, stage > 1 ? .7 : 1); put(g, S, 3, -64, .55 + sin(t * 2 + 1) * .08, stage > 1 ? .5 : .85);
    const wor = s.near && stage > 1;
    eye(g, -12, -28, 7.6, s.lx, s.ly, { blink: s.blink, lid: wor ? 0 : .34, tilt: .16, skin: '#e0a945' }); eye(g, 12, -28, 7.6, s.lx, s.ly, { blink: s.blink, lid: wor ? 0 : .34, tilt: -.16, skin: '#e0a945' });
    if (!wor) line(g, [[-22, -39 - h * 2], [-8, -34.5], [0, -34], [8, -34.5], [22, -39 - h * 2]], 6.6, INK);
    if (stage === 0) line(g, [[-9, -11], [0, -13], [9, -11]], 3.6, INK); else { g.fillStyle = CREAM; const m = rrect(-10, -15, 20, 8, 3); g.fill(m); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(m); g.lineWidth = 2; g.beginPath(); for (const x of [-4, 3]) { g.moveTo(x, -15); g.lineTo(x, -7); } g.stroke(); }
    g.restore();
  };
  D.mint = (g, s) => {
    const t = s.t, k = s.act < .35 ? 1 - s.act / .35 : 0, up = s.aim === 'u';
    const L = leaf('mnA', 44, 15, '#3fc7a4', '#1f8b80', '#a8f3da', { serr: .16, tip: '#e2fff4' }), M = leaf('mnB', 34, 12, '#6fe0bf', '#2ba08f', '#d0fff0', { serr: .16, tip: '#e9fff8' });
    put(g, L, -8, 0, -1.2 + sin(t * 1.5) * .05); put(g, L, 8, 0, 1.2 - sin(t * 1.5) * .05); put(g, L, -8, -8, -.72 + sin(t * 1.7 + 1) * .05, .9); put(g, L, 8, -8, .72 - sin(t * 1.7 + 1) * .05, .9);
    g.save(); g.translate(up ? 0 : k * 4, up ? -k * 4 : 0);
    put(g, M, -9, -48, -.55 + sin(t * 2) * .05 - k * .2, .9); put(g, M, 9, -48, .55 + sin(t * 2) * .05 + k * .2, .9); put(g, M, 0, -48, sin(t * 2 + .6) * .06, 1);
    const br = 1 + sin(t * 2.1) * .02 + k * .1;
    put(g, part('mnh', -34, -32, 34, 32, g => cel(g, smooth([[0, -24], [19, -19], [27, 0], [20, 19], [0, 24], [-20, 19], [-27, 0], [-19, -19]]), '#a6f0d8', '#4fbfae', { dots: [0, 0, 27], inside: g => { strokes(g, [-26, -22, 26, 22], 60, ['rgba(255,255,255,.5)', 'rgba(30,130,130,.28)'], 5, (x, y) => Math.atan2(y, x), .9, 5); gloss(g, -13, -12, 6, 3.6, -.6, .95); } })), 0, -34, 0, br, 2 - br);
    put(g, part('scf', -32, -14, 40, 26, g => { cel(g, smooth([[14, 0], [28, 6], [32, 19], [22, 20], [12, 8]]), '#ff8f5a', '#d1553f', { dx: 2, dy: 3, lw: 4 }); cel(g, smooth([[-24, -7], [0, -1], [24, -7], [25, 3], [0, 10], [-25, 3]]), '#ffa463', '#d1553f', { dx: 1, dy: 4, lw: 4, inside: g => { for (const x of [-16, -3, 10]) line(g, [[x, -8], [x + 4, 10]], 4, '#ffd9a0'); } }); }), 0, -13, sin(t * 2) * .02);
    eye(g, -10, -37, 7, s.lx, s.ly, { blink: s.blink, lid: .26, tilt: .1, skin: '#7fdcc4' }); eye(g, 10, -37, 7, s.lx, s.ly, { blink: s.blink, lid: .26, tilt: -.1, skin: '#7fdcc4' });
    cheek(g, -18, -27, 4.6, '#7fd0ff'); cheek(g, 18, -27, 4.6, '#7fd0ff');
    g.fillStyle = '#1f5b63'; const m = ell(s.lx * 3, -24, 3 + k * 4, 3 + k * 4.5); g.fill(m); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(m);
    g.restore();
  };
  D.dot = (g, s) => {
    const t = s.t, p = s.act < .32 ? s.act / .32 : 1, jab = p < 1 ? sin(p * Math.PI) : 0, up = s.aim === 'u', which = s.aim === 'u' ? (s.swing || 0) & 1 : 0;
    const ax = up ? 0 : 1, ay = up ? -1 : 0, bob = sin(t * 5) * 1.6, L = leaf('dt', 34, 13, '#7cc653', '#3d8c45', '#c5ec86');
    put(g, L, -12, 2, -1.25); put(g, L, 12, 2, 1.25);
    line(g, [[-9, -12], [-11, 0]], 6, INK); line(g, [[9, -12], [11, 0]], 6, INK);
    g.save(); g.translate(ax * jab * 9, bob + ay * jab * 9);
    const glove = i => part('glv', -16, -15, 17, 15, g => { cel(g, smooth([[-9, -8], [2, -11], [12, -6], [12, 6], [2, 11], [-9, 8]]), '#ff6f91', '#c22f63', { dx: 2, dy: 4, lw: 4 }); line(g, [[0, 5], [6, 2], [7, -3]], 2.6, INK); cel(g, rrect(-13, -8, 7, 16, 3), CREAM, '#e2c79c', { dx: 0, dy: 3, lw: 3.2 }); gloss(g, 2, -6, 4, 2, .2); });
    const arm = (sx, i) => { const j = which === i ? jab : 0, bx = sx * 19, by = -22; const x = bx + (up ? sx * 6 * (1 - j) : (i ? -13 : 13)) + ax * j * 48, y = by - (up ? 4 : i ? 4 : 0) + ay * j * 50 + sin(t * 5 + i * 2) * 1.5; line(g, [[bx * .8, by], [x, y]], 6.5, INK); put(g, glove(), x, y, up ? -Math.PI / 2 : 0, 1 + j * .4); };
    arm(up ? 1 : -1, 1);
    put(g, part('dotb', -40, -38, 40, 38, g => cel(g, smooth([[0, -30], [22, -25], [33, -4], [27, 18], [0, 25], [-27, 18], [-33, -4], [-22, -25]]), '#ffb22e', '#dc6f1d', { dots: [0, 0, 33], inside: g => { g.fillStyle = INK; for (const [x, y, r] of [[-21, -10, 6.5], [21, -10, 6.5], [-22, 11, 5.5], [22, 11, 5.5], [-9, -23, 4.5], [10, -23, 4.5]]) { g.fillStyle = INK; g.fill(ell(x, y, r, r * 1.1)); gloss(g, x - r * .3, y - r * .4, r * .34, r * .22, -.5, .55); } line(g, [[0, -31], [1, 0], [0, 26]], 1.8, 'rgba(120,50,20,.6)'); gloss(g, -13, -20, 8, 4, -.5, .9); } })), 0, -31, 0, 1 + sin(t * 2.6) * .015);
    const hx = ax * 4, hy = -36 + ay * 4;
    for (const q of [-1, 1]) { line(g, [[hx + q * 7, hy - 14], [hx + q * 10, hy - 27 + bob * .5], [hx + q * 17, hy - 32]], 3.4, INK); g.fillStyle = '#ffb22e'; const b = ell(hx + q * 17, hy - 32, 3.6); g.fill(b); g.lineWidth = 2.6; g.stroke(b); }
    put(g, part('doth', -24, -22, 24, 22, g => cel(g, ell(0, 0, 19, 17), '#5a3a6e', '#3a2150', { dx: 2, dy: 5 })), hx, hy);
    line(g, [[hx - 18, hy - 7], [hx, hy - 10], [hx + 18, hy - 7]], 6.5, INK); line(g, [[hx - 17, hy - 7], [hx, hy - 10], [hx + 17, hy - 7]], 3.6, '#ff6f91');
    eye(g, hx - 7.5, hy + 1, 7, s.lx, s.ly, { blink: s.blink, lw: 2.6 }); eye(g, hx + 7.5, hy + 1, 7, s.lx, s.ly, { blink: s.blink, lw: 2.6 });
    g.strokeStyle = CREAM; g.lineWidth = 2.8; g.beginPath(); g.moveTo(hx - 4, hy + 11); g.quadraticCurveTo(hx + 1, hy + 14, hx + 6, hy + 10); g.stroke();
    arm(up ? -1 : 1, 0);
    g.restore();
  };
  D.chili = (g, s) => {
    const t = s.t, f = s.fuse || 0, sw = 1 + f * .32 + (f ? sin(t * 60) * .035 * f : sin(t * 2.6) * .02);
    g.save(); g.translate(f ? sin(t * 90) * 2 * f : 0, 0); g.scale(sw, sw * (f ? 1 : 2 - sw * 1));
    put(g, part('chb', -40, -84, 40, 12, g => cel(g, smooth([[-4, -72], [17, -70], [28, -54], [25, -32], [16, -14], [18, 0], [11, 6], [-6, 0], [-18, -20], [-27, -44], [-23, -65]]), '#ff4433', '#b3163c', { dots: [0, -34, 36], inside: g => { g.globalAlpha = .28; line(g, [[8, -70], [16, -46], [8, -16], [10, 2]], 6, '#7c0c34'); g.globalAlpha = 1; line(g, [[-14, -64], [-19, -46], [-12, -24]], 3, 'rgba(255,214,170,.45)'); gloss(g, -15, -56, 5, 9, .35, .9); gloss(g, -17, -38, 2.6, 3.6, .3, .8); } })), 0, 0);
    if (f) { g.save(); g.globalAlpha = f * .5 * (.6 + .4 * sin(t * 40)); g.fillStyle = '#fff2a8'; g.fill(smooth([[-4, -72], [17, -70], [28, -54], [25, -32], [16, -14], [18, 0], [11, 6], [-6, 0], [-18, -20], [-27, -44], [-23, -65]])); g.restore(); }
    line(g, [[0, -72], [-2, -84], [6, -92]], 10, INK); line(g, [[0, -72], [-2, -84], [6, -92]], 4.4, '#7cc653');
    put(g, part('chc', -28, -14, 28, 16, g => cel(g, smooth([[-20, 2], [-10, -9], [10, -9], [20, 2], [12, 10], [6, 4], [0, 11], [-6, 4], [-12, 10]]), '#6cc24a', '#2f7a3d', { dx: 1, dy: 3, lw: 4 })), 1, -70);
    const fl = 1 + sin(t * 23) * .16; put(g, part('spk', -14, -20, 14, 10, g => { cel(g, smooth([[0, -17], [8, -4], [6, 5], [0, 7], [-6, 5], [-8, -4]]), '#ffc53a', '#ff7a2b', { dx: 1, dy: -4, lw: 3.4 }); g.fillStyle = CREAM; g.fill(ell(0, 0, 3, 4)); }), 7, -97, sin(t * 11) * .14, fl * (1 + f * .8));
    eye(g, -10, -49, 8, s.lx, s.ly, { blink: f ? 0 : s.blink, pupil: f ? .32 : .5 }); eye(g, 10, -49, 8, s.lx, s.ly, { blink: f ? 0 : s.blink, pupil: f ? .32 : .5 });
    brow(g, -11, -60, 8, .4, 5); brow(g, 11, -60, 8, -.4, 5);
    const m = new Path2D('M-12 -36 Q0 -31 12 -36 Q9 -20 0 -20 Q-9 -20 -12 -36Z'); g.fillStyle = CREAM; g.fill(m); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke(m); g.lineWidth = 2; g.beginPath(); g.moveTo(-10, -29); g.quadraticCurveTo(0, -25, 10, -29); g.moveTo(-4, -34); g.lineTo(-4, -21); g.moveTo(4, -34); g.lineTo(4, -21); g.stroke();
    g.restore();
  };
  D.bubbles = (g, s) => {
    const t = s.t, k = s.act < .5 ? 1 - s.act / .5 : 0;
    line(g, [[14, -4], [34, -8], [36, -34], [24, -50], [10, -62]], 9.5, INK); line(g, [[14, -4], [34, -8], [36, -34], [24, -50], [10, -62]], 4.6, '#ffd277');
    const br = 1 + sin(t * 2.8) * .03 + k * .14;
    g.save(); g.scale(br, 2 - br);
    put(g, part('bub', -36, -72, 36, 14, g => { cel(g, smooth([[-26, -52], [-14, -63], [14, -63], [26, -52], [28, -24], [26, 0], [0, 8], [-26, 0], [-28, -24]]), '#6fd6df', '#2f93b5', { dots: [0, -26, 32], inside: g => { let r = 5; for (let i = 0; i < 34; i++) { r = (r * 57 + 23) % 991; const x = r % 56 - 28, y = (r * 5) % 66 - 62; const R = 1.4 + r % 3 * .8; g.fillStyle = 'rgba(16,70,110,.55)'; g.fill(ell(x, y, R)); g.fillStyle = 'rgba(225,255,250,.55)'; g.fill(ell(x + .5, y + R * .7, R * .7, R * .34)); } gloss(g, -17, -51, 5, 3, -.6); } }); }), 0, 0);
    // dive mask
    put(g, part('msk', -32, -18, 32, 18, g => { line(g, [[-29, 0], [29, 0]], 8, INK); line(g, [[-29, 0], [29, 0]], 3, '#ff8f5a'); cel(g, rrect(-23, -13, 46, 25, 12), '#ff8f5a', '#cf5140', { dx: 2, dy: 4, lw: 4 }); const p = rrect(-18, -9, 36, 17, 8), q = g.createLinearGradient(0, -9, 0, 9); q.addColorStop(0, '#8fcfdc'); q.addColorStop(.5, '#d8f8f4'); q.addColorStop(1, '#fff'); g.fillStyle = q; g.fill(p); g.lineWidth = 3; g.stroke(p); }), 0, -37);
    g.save(); g.clip(rrect(-17, -45, 34, 16, 7)); eye(g, -8, -36, 6.4, s.lx, s.ly, { blink: s.blink, lw: 2.4, white: '#fffbe8' }); eye(g, 8, -36, 6.4, s.lx, s.ly, { blink: s.blink, lw: 2.4, white: '#fffbe8' }); g.restore();
    gloss(g, -12, -42, 4, 1.8, -.3, .9);
    smile(g, 0, -17, 7, 4, { open: '#1c5a75' });
    g.restore();
    for (let i = 0; i < 5; i++) { const q = (t * (.45 + i * .06) + i * .37) % 1, x = -20 + i * 10 + sin(t * 3 + i * 2) * 4, y = -52 - q * 34, r = (2.4 + i % 3 * 1.4) * (1 - q * .3); g.globalAlpha = 1 - q; bubble(g, x, y, r); } g.globalAlpha = 1;
  };
  function bubble(g, x, y, r) { g.fillStyle = 'rgba(190,245,240,.55)'; g.strokeStyle = '#2f7f9a'; g.lineWidth = max(1.3, r * .24); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.stroke(); g.fillStyle = CREAM; g.beginPath(); g.arc(x - r * .35, y - r * .35, r * .24, 0, TAU); g.fill(); }

  // ============================================================ pests
  const E = {};
  function legs(g, t, xs, y0, foot, col, w, amp, front) {
    xs.forEach((x, i) => { const p = t * 9 + i * 2.1, st = sin(p) * amp, li = max(0, cos(p)) * 5; line(g, front ? [[x, y0], [x * 1.35, y0 + 8], [x * 1.4, foot - li]] : [[x, y0], [x + st * .4 - 2, y0 + 9], [x + st, foot - li]], w, col); });
  }
  function aphid(g, s, cup) {
    const t = s.t, dn = s.aim === 'd', walk = s.eating ? 0 : 1, bob = abs(sin(t * 9)) * 3 * walk, chew = s.eating ? sin(t * 16) * 2.4 : 0;
    legs(g, t * walk, dn ? [-19, -11, 11, 19] : [-14, -4, 8, 19], -14, 1, '#7d1f55', 5, 6, dn);
    g.save(); g.translate(0, -bob);
    const ab = part('aph', -34, -32, 36, 32, g => cel(g, smooth([[-20, -13], [0, -24], [22, -18], [29, 2], [18, 19], [-4, 22], [-23, 12], [-27, -2]]), '#ff7fb0', '#d13f82', { dots: [0, 0, 28], inside: g => { line(g, [[4, -26], [9, 0], [2, 25]], 3, '#d13f82'); line(g, [[16, -22], [20, 0], [13, 22]], 3, '#d13f82'); for (const [a, b] of [[6.5, 11.5], [18.5, 22.5]]) line(g, [[a, -24], [b, 0], [a - 2, 24]], 1.4, 'rgba(255,214,230,.7)'); gloss(g, 2, 9, 15, 8, .1, .3, '#ffd0a8'); specks(g, [-24, -18, 26, 20], 22, ['rgba(160,24,96,.4)', 'rgba(255,225,238,.6)'], .6, 1.3, 6); gloss(g, -5, -14, 8, 4, -.3, .85); } }));
    for (const q of dn ? [-13, 13] : [16, 27]) { line(g, [[q, dn ? -52 : -40], [q * (dn ? 1.35 : 1.1), dn ? -65 : -53]], 7, INK); line(g, [[q, dn ? -52 : -40], [q * (dn ? 1.35 : 1.1), dn ? -65 : -53]], 3, '#ffb3cf'); }
    if (dn) put(g, ab, 1, -39, -Math.PI / 2 + sin(t * 9) * .05, 1.02); else put(g, ab, 8, -28, -.12 + sin(t * 9) * .04);
    const hx = dn ? 0 : -17, hy = dn ? -22 : -31;
    for (const q of [-1, 1]) line(g, [[hx + q * 6, hy - 13], [hx + q * 12 - (dn ? 0 : 5), hy - 27 + sin(t * 7 + q) * 2], [hx + q * 20 - (dn ? 0 : 7), hy - 28 + sin(t * 7 + q) * 3]], 3.6, '#7d1f55');
    // the straw
    g.save(); g.translate(hx + (dn ? 0 : -6), hy + 11); g.rotate((dn ? 0 : .95) + chew * .03); put(g, part('straw', -16, -4, 32, 36, g => {
      const L = [[0, 0], [0, 16], [9, 25]]; g.lineJoin = 'round'; line(g, L, 11, INK); line(g, L, 6, CREAM);
      for (const y of [3, 9]) line(g, [[-3, y + 1.5], [3, y - 1.5]], 2.6, '#35b88a'); for (const y of [14, 17]) line(g, [[-3.4, y], [3.4, y]], 1.5, INK);
      line(g, [[3, 20.5], [6, 17.5]], 2.6, '#35b88a'); g.save(); g.translate(10, 26); g.rotate(.8); g.beginPath(); g.ellipse(0, 0, 2.6, 5, 0, 0, TAU); g.fillStyle = INK; g.fill(); g.restore();
    }), 0, chew); g.restore();
    put(g, part('aphh', -24, -22, 24, 22, g => cel(g, ell(0, 0, 18.5, 17), '#ff9ac2', '#dd5590', { dx: 3, dy: 5, dots: [0, 0, 18], inside: g => gloss(g, -7, -11, 5, 2.6, -.4, .7) })), hx, hy);
    const lid = { lid: .36, skin: '#e0609a', blink: s.blink, lw: 2.8 };
    eye(g, hx - 7.5, hy - 1, 7.6, s.lx, s.ly, { ...lid, tilt: .24 }); eye(g, hx + 7.5, hy - 1, 7.6, s.lx, s.ly, { ...lid, tilt: -.24 });
    if (cup > 0) put(g, part('cup' + (cup > .5 ? 0 : 1), -34, -38, 34, 16, g => {
      cel(g, smooth([[-15, -29], [0, -32], [15, -29], [22, -4], [0, 2], [-22, -4]]), '#7f78b0', '#4a4478', { dx: 4, dy: 3, dots: [0, -14, 22], inside: g => { for (const x of [-12, -4, 4, 12]) { line(g, [[x * .85, -23], [x * 1.25, -9]], 4.6, '#2a2150'); line(g, [[x * .85 + 2.6, -22], [x * 1.25 + 2.8, -9]], 1, 'rgba(214,208,255,.6)'); } gloss(g, -12, -25, 4, 6, .2, .6); } });
      cel(g, smooth([[-27, -5], [0, 1], [27, -5], [27, 3], [0, 10], [-27, 3]]), '#9b94cc', '#5b548c', { dx: 1, dy: 4, lw: 4 });
      if (cup <= .5) { line(g, [[6, -32], [2, -22], [9, -15], [5, -5]], 3.4, INK); line(g, [[9, -15], [17, -13]], 3, INK); }
    }), hx, hy - 9, (dn ? 0 : -.1) + sin(t * 9) * .05);
    g.restore();
  }
  E.aphid = (g, s) => aphid(g, s, 0);
  E.capper = (g, s) => aphid(g, s, s.armor);
  E.gnat = (g, s) => {
    const t = s.t, dn = s.aim === 'd', y = -44 + sin(t * 4.2) * 5 - (s.over || 0) * 34, f = sin(t * 55);
    g.save(); g.translate(0, y); g.rotate(dn ? sin(t * 3) * .08 : -.14 + sin(t * 3) * .06);
    const wing = part('wing', -14, -54, 26, 6, g => { const p = smooth([[0, 0], [-8, -26], [2, -46], [16, -42], [18, -20]]); g.fillStyle = 'rgba(214,230,255,.72)'; g.fill(p); g.save(); g.clip(p); g.fillStyle = 'rgba(150,140,220,.4)'; g.fill(ell(14, -14, 13, 26)); line(g, [[2, -2], [2, -24], [8, -42]], 2, '#6d62a8'); line(g, [[3, -10], [13, -30]], 2, '#6d62a8'); g.restore(); g.lineWidth = 3.4; g.strokeStyle = INK; g.stroke(p); });
    if (dn) { put(g, wing, 6, -10, .9 + f * .22, 1, 1); put(g, wing, -6, -10, -.9 - f * .22, -1, 1); } else { put(g, wing, 9, -10, .75 + f * .25, .95, .95); }
    for (let i = 0; i < 3; i++) { const x = dn ? -10 + i * 10 : -6 + i * 9; line(g, [[x, 8], [x + (dn ? (i - 1) * 8 : 5), 18], [x + (dn ? (i - 1) * 7 : 1), 29 + sin(t * 6 + i) * 3]], 3.6, INK); }
    if (dn) put(g, part('gnb', -16, -20, 40, 20, g => gnatBody(g)), 0, -20, -Math.PI / 2 - .1, .8); else put(g, part('gnb', -16, -20, 40, 20, g => gnatBody(g)), 6, 0, .32 + sin(t * 5) * .05);
    if (!dn) put(g, wing, 2, -9, .35 - f * .3, 1.05, 1.05);
    const hx = dn ? 0 : -12, hy = dn ? 4 : -4;
    for (const q of [-7, 0, 7]) line(g, [[hx + q * .6, hy - 13], [hx + q + (dn ? 0 : 5), hy - 25 + abs(q) * .5]], 4.6, INK);
    put(g, part('gnh', -20, -18, 20, 18, g => cel(g, ell(0, 0, 15, 14), '#8a63cf', '#54379a', { dx: 2, dy: 4, inside: g => strokes(g, [-14, -13, 14, 13], 34, ['rgba(214,190,255,.5)', 'rgba(30,14,70,.35)'], 4.5, (x, y) => Math.atan2(y, x), .9, 3) })), hx, hy);
    line(g, [[hx + (dn ? 0 : -9), hy + 9], [hx + (dn ? 0 : -16), hy + 19]], 4, INK);
    for (const q of [-1, 1]) eye(g, hx + q * 9 - (dn ? 0 : 2), hy - 2, 9.6, s.lx, s.ly, { blink: s.blink, white: '#ffd84f', iris: '#e0402f', pupil: .5, tall: 1.05, lw: 3 });
    g.restore();
  };
  function gnatBody(g) { cel(g, smooth([[-10, -9], [6, -11], [22, -8], [35, 0], [22, 9], [6, 11], [-10, 9], [-14, 0]]), '#7a55c2', '#48308a', { dx: 2, dy: 5, dots: [10, 0, 22], inside: g => { for (const x of [10, 18, 26]) line(g, [[x, -14], [x + 2, 0], [x, 14]], 3.6, '#ffd84f'); strokes(g, [-12, -9, 32, 9], 44, ['rgba(210,186,255,.5)', 'rgba(30,14,70,.4)'], 5, .2, .9, 8); gloss(g, 2, -6, 8, 2.4, 0, .5); } }); }
  function slime(g, s, R, cols, seed) {
    const t = s.t, w = s.eating ? 1.5 : 1, st = sin(t * 5) * .07 * w, pts = [], n = 14;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, lo = sin(a) > 0 ? .5 : 1, k = 1 + sin(a * 3 + t * 3.1 + seed) * .055 * w + sin(a * 5 - t * 2.3) * .03; pts.push([cos(a) * R * 1.08 * k * (1 - st) * (sin(a) > 0 ? 1.12 : 1), -R * .78 + sin(a) * R * k * (1 + st) * (lo === 1 ? 1 : .82)]); }
    const p = smooth(pts);
    cel(g, p, cols[0], cols[1], { live: 1, dx: R * .16, dy: R * .24, lw: R > 24 ? 4.8 : 4, inside: g => {
      gloss(g, R * .12, -R * .42, R * .8, R * .42, 0, .5, cols[2]); gloss(g, R * .3, -R * 1.2, R * .5, R * .5, 0, .16, '#0b3f38');
      for (let i = 0; i < 6; i++) { const q = (t * .22 + i * .17) % 1; g.globalAlpha = .75 * sin(q * Math.PI); g.fillStyle = cols[2]; g.fill(ell(sin(i * 2.4) * R * .75, -q * R * 1.7, R * (.07 + i % 3 * .035))); }
      g.globalAlpha = 1; gloss(g, -R * .42, -R * 1.42, R * .3, R * .13, -.5, .95); gloss(g, -R * .76, -R * 1.1, R * .09, R * .1, 0, .9); g.strokeStyle = 'rgba(214,255,190,.5)'; g.lineWidth = R * .07; g.beginPath(); g.ellipse(0, -R * .72, R * .96, R * .8, 0, .35, 1.5); g.stroke();
    } });
    return st;
  }
  const ALG = ['#35b26b', '#167254', '#c8f58a'];
  E.algae = (g, s) => {
    const t = s.t;
    for (const [x, h, k] of [[-14, 20, 0], [-2, 27, 1], [11, 21, 2]]) { const w = sin(t * 2.6 + k) * 5; line(g, [[x, -58], [x + w * .5, -58 - h * .6], [x + w + 4, -60 - h]], 8.5, INK); line(g, [[x, -56], [x + w * .5, -58 - h * .6], [x + w + 4, -60 - h]], 3.6, '#86d957'); }
    const st = slime(g, s, 35, ALG, 0), y = -34 - st * 30, lx = s.lx * 4;
    eye(g, lx - 13, y - 2, 9.5, s.lx, s.ly, { blink: s.blink, tall: 1.2, lid: .2, tilt: .2, skin: '#167254' }); eye(g, lx + 9, y - 5, 12, s.lx, s.ly, { blink: s.blink, tall: 1.1, lid: .2, tilt: -.2, skin: '#167254' });
    const o = s.eating ? 5 + sin(t * 14) * 4 : 3; const m = smooth([[lx - 14, y + 14], [lx, y + 12], [lx + 13, y + 13], [lx + 8, y + 16 + o], [lx - 8, y + 16 + o]]); g.fillStyle = '#0b3f38'; g.fill(m); g.lineWidth = 3.2; g.strokeStyle = INK; g.stroke(m); g.fillStyle = CREAM; g.fill(rrect(lx - 7, y + 12.5, 5, 4.6, 1)); g.fill(rrect(lx + 3, y + 12.5, 5, 4.6, 1));
  };
  E.slimelet = (g, s) => { const st = slime(g, s, 20, ['#58c96d', '#1f8a58', '#d9fb9c'], 2), y = -18 - st * 18; eye(g, s.lx * 3, y, 9, s.lx, s.ly, { blink: s.blink, lw: 3, lid: .16, tilt: 0, skin: '#1f8a58' }); smile(g, s.lx * 3, y + 12, 5, 1.6, { lw: 3 }); };

  function rot(g, s, king) {
    const t = s.t, sm = s.smash || 0, dn = s.aim === 'd', up = sm < .72 ? ease.out(sm / .72) : 1 - ease.out((sm - .72) / .28), dir = dn ? 0 : -1;
    const c = king ? ['#8b4a86', '#4a2359', '#c987b8'] : ['#a4624a', '#633043', '#d99a6c'];
    // root feet
    for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4, p = t * (king ? 2.4 : 4) + i * 1.9, st = sin(p) * 4, li = max(0, cos(p)) * 4; const pts = [[x * .7, -16], [x + st * .3, -6], [x * 1.25 + st, 2 - li]]; line(g, pts, 11, INK); line(g, pts, 5.6, i % 2 ? c[1] : c[0]); }
    g.save(); g.translate(dir * up * -4, -abs(sin(t * (king ? 2.4 : 4))) * 2 - up * 5); g.rotate(-dir * up * .1 + sin(t * 2) * .02);
    const arm = (q, back) => { const sx = q * 33, sy = -34, x = sx + q * (9 - up * 2) + dir * (sm ? (1 - up) * 8 : 0), y = lerp(-9, -84, up) + sin(t * 3 + q) * 2; const pts = [[sx, sy], [sx + q * 13, (sy + y) / 2], [x, y]]; line(g, pts, 14, INK); line(g, pts, 8, back ? c[1] : c[0]); for (const k of [-1, 0, 1]) { const f = [[x, y], [x + k * 7, y + (up > .5 ? -9 : 9)]]; line(g, f, 9, INK); line(g, f, 4, c[2]); } };
    arm(1, 1);
    put(g, part('rotb' + (king ? 1 : 0), -52, -104, 52, 10, g => {
      for (const [a, b, d] of [[-24, -66, -34], [-8, -72, -12], [10, -72, 18], [24, -64, 38]]) { line(g, [[a, b], [(a + d) / 2 + 2, b - 8], [d, b - 12]], 9, INK); line(g, [[a, b], [(a + d) / 2 + 2, b - 8], [d, b - 12]], 4, c[0]); }
      cel(g, smooth([[-22, -68], [-4, -74], [18, -70], [34, -54], [33, -34], [39, -18], [26, -4], [4, -1], [-20, -3], [-37, -14], [-33, -34], [-36, -52]]), c[0], c[1], { dots: [0, -38, 40], inside: g => {
        strokes(g, [-38, -74, 38, 0], 110, [king ? 'rgba(40,10,60,.42)' : 'rgba(60,20,40,.42)', king ? 'rgba(236,170,222,.34)' : 'rgba(255,206,150,.36)'], 14, 1.45, 1.3, 7);
        for (const p of [[[-34, -56], [-14, -62], [8, -58], [34, -62]], [[-38, -22], [-18, -14], [6, -16], [36, -10]], [[-30, -8], [-6, -5], [20, -8]], [[-36, -44], [-26, -30], [-32, -14]], [[34, -46], [27, -32], [33, -18]]]) { line(g, p, 5.4, c[1]); line(g, p.map(([x, y]) => [x, y - 2]), 2, c[2]); }
        g.globalAlpha = .8; g.fillStyle = king ? '#d8f06a' : '#c4c85a'; for (const [x, y, r] of [[25, -50, 4], [-28, -12, 5], [18, -9, 3], [-22, -62, 3]]) { g.fill(ell(x, y, r, r * .8)); specks(g, [x - r * 1.8, y - r * 1.4, x + r * 1.8, y + r * 1.4], 9, [king ? '#eaff9a' : '#dfe28a', king ? '#8fae3a' : '#8a8f3a'], .6, 1.4, r + 2); } g.globalAlpha = 1; gloss(g, -14, -66, 11, 4, -.2, .4, c[2]);
      } });
    }), 0, 0, 0, 1 + sin(t * 3) * .015, 1 - sin(t * 3) * .015);
    // hollow eyes
    const lx = s.lx * 3 + (dn ? 0 : -4);
    for (const q of [-1, 1]) { g.fillStyle = INK; g.fill(ell(lx + q * 13, -44, 11.5, 12.5, q * .16)); if (s.blink < .7) { g.fillStyle = king ? '#d8f06a' : '#ffc94a'; g.fill(ell(lx + q * 13 + s.lx * 2.5, -43 + s.ly * 3, 6.4, 7)); g.fillStyle = INK; g.fill(ell(lx + q * 13 + s.lx * 4, -43 + s.ly * 4, 2.6, 3.6)); } else line(g, [[lx + q * 13 - 6, -43], [lx + q * 13, -40], [lx + q * 13 + 6, -43]], 3.4, king ? '#d8f06a' : '#ffc94a'); line(g, [[lx + q * 24, -60 + up * -3], [lx + q * 4, -51 + up * -2]], 6.4, INK); }
    const o = 4 + up * 9 + sin(t * 2.2) * 1.2, m = new Path2D(); m.moveTo(lx - 19, -27); for (let i = 1; i <= 6; i++) m.lineTo(lx - 19 + i * 6.3, -27 + (i % 2 ? 5 : 0)); for (let i = 6; i >= 0; i--) m.lineTo(lx - 17 + i * 5.7, -22 + o + (i % 2 ? -4 : 2)); m.closePath(); g.fillStyle = INK; g.fill(m); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(m); g.fillStyle = king ? '#b03a7c' : '#b9443f'; g.fill(ell(lx, -20 + o * .8, 8, max(1, o * .35)));
    if (king) put(g, part('crown', -34, -34, 34, 16, g => { cel(g, svg('M-25 4 L-30 -22 L-15 -10 L-7 -28 L2 -11 L14 -29 L17 -10 L30 -20 L25 4 Q0 12 -25 4Z'), '#ffcf4a', '#d98a25', { dx: 3, dy: 5, dots: [0, -6, 26], lw: 4.4 }); for (const [x, q] of [[-14, '#ff5a8a'], [1, '#6fd6df'], [15, '#ff5a8a']]) { cel(g, ell(x, -1, 3.8, 4.6), q, tint(q, INK, .35), { dx: 1, dy: 2, lw: 2.6 }); gloss(g, x - 1.2, -2.8, 1.5, 1.2, 0, .95); } }), 1, -72, -.07 + sin(t * 2) * .03);
    arm(-1, 0);
    g.restore();
  }
  E.rot = (g, s) => { g.save(); g.scale(1.14, 1.14); rot(g, s, false); g.restore(); };
  E.king = (g, s) => { g.save(); g.scale(2.45, 2.45); RES = 2.45; rot(g, s, true); RES = 1; g.restore(); };

  // ---------- light, glows, shots
  function glow(col) { return part('glow' + col, -60, -60, 60, 60, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, col); r.addColorStop(.35, col + '88'); r.addColorStop(1, col + '00'); g.fillStyle = r; g.fillRect(-60, -60, 120, 120); }); }
  function orb(g, t, pop = 1, plain) {
    g.save(); g.scale(pop, pop); if (!plain) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 + sin(t * 4) * .1; put(g, glow('#ffc83d'), 0, 0, 0, .72); g.restore(); }
    put(g, part('rays', -30, -30, 30, 30, g => { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 15 : 25; p.push([cos(a) * r, sin(a) * r]); } const q = new Path2D(); p.forEach((a, i) => i ? q.lineTo(...a) : q.moveTo(...a)); q.closePath(); const f = g.createRadialGradient(0, 0, 10, 0, 0, 25); f.addColorStop(0, '#ff8a1e'); f.addColorStop(1, '#ffd23e'); g.fillStyle = f; g.fill(q); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(q); }), 0, 0, t * .7, 1 + sin(t * 5) * .04);
    put(g, part('orb', -20, -20, 20, 20, g => { cel(g, ell(0, 0, 14.5), '#ffe23e', '#ff9d1c', { dx: 3, dy: 4, dots: [0, 0, 15], lw: 3.6, lit: .8, grain: .1 }); gloss(g, -5, -6, 5, 3.2, -.6, 1); }), 0, 0);
    g.restore();
  }
  function shot(g, k, t, up) {
    if (k === 'mint') { put(g, glow('#8ff0ff'), 0, 0, 0, .34); put(g, part('ice', -18, -18, 18, 18, g => { // a cut crystal: six facets, each catching a different amount of lamp
        const P = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = i % 2 ? 6.6 : 14; P.push([cos(a) * r, sin(a) * r]); } const p = new Path2D(); P.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...q)); p.closePath(); g.lineJoin = 'round'; g.lineWidth = 3.6; g.strokeStyle = '#2b6d9c'; g.stroke(p);
        for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, l = .5 - .5 * cos(a + 2.2 - Math.PI), q = P[(i + 1) % 12]; g.fillStyle = tint(tint('#4aa9dc', '#f4feff', l), i % 2 ? '#ffffff' : '#2f86bf', .22); g.beginPath(); g.moveTo(0, 0); g.lineTo(...P[i]); g.lineTo(...q); g.closePath(); g.fill(); }
        g.fillStyle = 'rgba(255,255,255,.95)'; g.fill(ell(-3, -3.4, 2.4, 1.7)); }), 0, 0, t * 7); }
    else { g.save(); g.globalAlpha = .4; g.fillStyle = '#ff5a3c'; g.fill(up ? ell(0, 11, 5, 11) : ell(-11, 0, 11, 5)); g.restore(); put(g, part('tomb', -14, -16, 14, 14, g => { cel(g, ell(0, 0, 9.5), '#ff5a3c', '#c2263a', { dx: 2, dy: 3, lw: 3.6 }); gloss(g, -3.4, -4, 2.6, 1.8, -.5, .95); line(g, [[0, -8], [2, -12]], 3, '#2f7a3d'); }), 0, 0, t * 9); }
  }

  /** Pose + draw. `s` carries: t, seed, aim, hp 0..1, act, hurt, look. */
  function defender(g, k, s) {
    const seed = s.seed || 0; s.blink = blinkOf(s.t, seed); s.lx = s.lx == null ? (s.aim === 'u' ? 0 : .75) : s.lx; s.ly = s.ly == null ? (s.aim === 'u' ? -.7 : .1) : s.ly;
    if (s.act == null) s.act = 9; if (s.hurt == null) s.hurt = 9; if (s.hp == null) s.hp = 1;
    if (!s.bare) seat(g, k);
    g.save(); g.translate(k === 'chili' ? -8 : 0, -liftOf(k)); g.save();
    if (k === 'butter') g.scale(.88, .9); const born = s.born == null ? 1 : clamp(s.born / .55); if (born < 1) { const e = ease.elastic(born); g.scale(.6 + .4 * e, e); }
    if (s.hurt < .22 && k !== 'rocky') g.rotate(sin(s.hurt * 50) * .07);
    if (k !== 'chili' || !s.fuse) g.rotate(sin(s.t * 1.1 + seed) * .018);
    D[k](g, s); g.restore();
    if (k !== 'rocky' && k !== 'chili' && s.hp < .7) { // plasters, then sweat
      put(g, part('plaster', -16, -12, 16, 12, g => { g.rotate(-.5); cel(g, rrect(-12, -5, 24, 10, 5), '#ffc9a8', '#e08f78', { dx: 1, dy: 3, lw: 3 }); g.fillStyle = '#c96f62'; for (const x of [-3, 1, 5]) { g.fill(ell(x - 1, -1.5, 1)); g.fill(ell(x - 1, 1.5, 1)); } }), k === 'butter' ? 14 : 17, -48);
      if (s.hp < .4) for (let i = 0; i < 2; i++) { const q = (s.t * 1.2 + i * .5) % 1, sx = i ? 34 : -34; g.globalAlpha = 1 - q; g.fillStyle = '#8fe6f6'; g.beginPath(); g.ellipse(sx + (i ? 1 : -1) * q * 8, -56 - q * 12, 3.6, 5.4, i ? .6 : -.6, 0, TAU); g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1; }
    }
    g.restore();
  }
  function pest(g, k, s) {
    const seed = s.seed || 0; s.blink = blinkOf(s.t, seed + 1); s.lx = s.lx == null ? (s.aim === 'd' ? 0 : -.8) : s.lx; s.ly = s.ly == null ? (s.aim === 'd' ? .6 : .15) : s.ly;
    g.save();
    if (s.hurt != null && s.hurt < .16) { const q = 1 - s.hurt / .16; g.scale(1 + q * .09, 1 - q * .07); if (s.aim !== 'd') g.rotate(q * .05); }
    E[k](g, s); g.restore();
  }
  // ---------- light, shadow and frost over a finished pose
  /** A blurred blob for shadows and occlusion. */
  const soft = () => part('soft', -60, -60, 60, 60, g => { const r = g.createRadialGradient(0, 0, 0, 0, 0, 60); r.addColorStop(0, 'rgba(24,10,40,.78)'); r.addColorStop(.45, 'rgba(24,10,40,.6)'); r.addColorStop(.8, 'rgba(24,10,40,.16)'); r.addColorStop(1, 'rgba(24,10,40,0)'); g.fillStyle = r; g.fillRect(-60, -60, 120, 120); });
  /** Colour and strength of the lamps this frame; Scene keeps it current. */
  const lamp = { col: '#ffd27a', p: 1, at: .7 };
  /** Lamps above, dark deck below: grade a finished sprite. */
  function relight(q, w, h) {
    const [R, G, B] = rgb(lamp.col), p = clamp(lamp.p, 0, 1.6) * lamp.at, r = q.createLinearGradient(0, h * .12, 0, h * .92);
    r.addColorStop(0, `rgba(${R},${G},${B},${.26 * p})`); r.addColorStop(.42, `rgba(${R},${G},${B},0)`); r.addColorStop(.6, 'rgba(34,16,66,0)'); r.addColorStop(1, `rgba(34,16,66,${.5 - .38 * p})`);
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = r; q.fillRect(0, 0, w, h); q.globalCompositeOperation = 'source-over';
  }
  let F1 = null, F2 = null;
  /** Freeze a finished sprite: colour drains to ice, rime feathers over it, snow settles on every upward edge, a pale rim surrounds it. */
  function freeze(q, w, h, S, k) {
    F1 = F1 || document.createElement('canvas'); F2 = F2 || document.createElement('canvas');
    for (const c of [F1, F2]) if (c.width < w || c.height < h) { c.width = max(c.width, w); c.height = max(c.height, h); }
    const a = F1.getContext('2d'), b = F2.getContext('2d'), wipe = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); };
    const full = (c, col) => { c.fillStyle = col; c.fillRect(0, 0, w, h); };
    wipe(a); a.drawImage(q.canvas, 0, 0, w, h, 0, 0, w, h);                                        // a: the sprite as it was
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = 'color'; q.globalAlpha = .78 * k; full(q, '#6fc4ee');
    q.globalCompositeOperation = 'screen'; q.globalAlpha = .5 * k; full(q, '#2f6fa6');
    q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(F1, 0, 0, w, h, 0, 0, w, h);
    q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .1 * k; full(q, '#a9def8');
    rimeP = rimeP || q.createPattern(rime, 'repeat'); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .26 * k; q.save(); q.scale(S * .42, S * .42); q.fillStyle = rimeP; q.fillRect(0, 0, w / S / .42 + 1, h / S / .42 + 1); q.restore();
    wipe(b); b.drawImage(F1, 0, 0, w, h, 0, 0, w, h); b.globalCompositeOperation = 'source-in'; full(b, '#f6fdff');   // b: snow colour in its shape
    b.globalCompositeOperation = 'destination-out'; b.drawImage(F1, 0, 0, w, h, 0, 5.4 * S * k, w, h);
    q.globalAlpha = .5 * k; q.drawImage(F2, 0, 0, w, h, 0, 2.4 * S, w, h); q.globalAlpha = k; q.drawImage(F2, 0, 0, w, h, 0, 0, w, h);
    q.globalCompositeOperation = 'multiply'; q.globalAlpha = .2 * k; q.drawImage(F1, 0, 0, w, h, 0, 0, w, h);   // eyes, mouth and markings stay dark under the ice
    a.globalCompositeOperation = 'source-in'; full(a, '#dff6ff'); q.globalCompositeOperation = 'destination-over';
    q.globalAlpha = k; for (let i = 0; i < 6; i++) { const n = i / 6 * TAU, d = 2.7 * S * k; q.drawImage(F1, 0, 0, w, h, cos(n) * d, sin(n) * d, w, h); }
    a.globalCompositeOperation = 'source-in'; full(a, '#1d4a73'); q.globalAlpha = .85 * k; for (let i = 0; i < 6; i++) { const n = i / 6 * TAU, d = 4.6 * S * k; q.drawImage(F1, 0, 0, w, h, cos(n) * d, sin(n) * d, w, h); }   // a dark edge keeps two frozen pests apart
    q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  }
  /** Poses are repainted every few frames, like hand-drawn animation, into one small canvas per character; positions still move every
      frame. That keeps a crowded board fast, and gives a finished sprite to light and freeze. box = [half width, up, down]. */
  const poses = new Map(); let seen = 0, crowd = 0, due = 0, nowT = -1; // how many poses are on screen, and how many were repainted this frame
  function posed(g, id, scale, dpr, [hw, up, down], every, tick, paint, ice = 0) {
    const S = scale * dpr, w = Math.ceil(hw * 2 * S), h = Math.ceil((up + down) * S); let c = poses.get(id);
    if (!c || c.cv.width !== w || c.cv.height !== h) { c = { cv: c ? c.cv : document.createElement('canvas'), n: -9 }; c.cv.width = w; c.cv.height = h; c.g = c.cv.getContext('2d'); poses.set(id, c); }
    c.used = tick; if (tick !== nowT) { nowT = tick; crowd = seen; seen = due = 0; } seen++;
    const wait = every > 1 ? max(every, Math.ceil(crowd / 9)) : 1, age = tick - c.n; // spread the work: a full board repaints a few characters per frame
    if (c.n < 0 || age >= wait && (every === 1 || due < 9 || age > wait + 2)) {
      due++; c.n = tick; const q = c.g; q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, w, h); q.setTransform(S, 0, 0, S, hw * S, up * S); paint(q);
      if (ice > .03) freeze(q, w, h, S, ice); relight(q, w, h);
    }
    g.drawImage(c.cv, -hw * scale, -up * scale, w / dpr, h / dpr);
    if (poses.size > 90) for (const [k, q] of poses) if (tick - q.used > 60) poses.delete(k);
  }
  /** A shaded ball for goo, puffs and sparks of colour. */
  const ball = (col, ink, small) => part('ball' + col + (ink ? 1 : 0) + (small ? 's' : ''), ...(small ? [-6, -6, 6, 6] : [-18, -18, 18, 18]), g => { if (small) g.scale(1 / 3, 1 / 3); cel(g, ell(0, 0, 14.5), col, tint(col, '#5a1f5c', .42), { dx: 3, dy: 5, lw: ink ? small ? 4 : 3 : 0, ink: tint(col, INK, .78) }); });

  window.Art = { svg, tint, rgb, mottle, inner, specks, strokes, soft, lamp, relight, posed, poses, ball, grain, INK, CREAM, TAU, setScale, get scale() { return SCALE; }, ell, smooth, ruffle, rrect, cel, gloss, line, part, put, eye, smile, glow, orb, shot, bubble, leaf, defender, pest, ease, clamp, lerp, basket };
})();
