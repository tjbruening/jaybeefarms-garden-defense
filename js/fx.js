/* JayBeeFarms: Garden Defense — particles, comic bursts, numbers that fly. */
(function () {
  'use strict';
  const { INK, CREAM, TAU, put, part, glow, ease, clamp, lerp, ell } = Art, sin = Math.sin, cos = Math.cos, R = Math.random;
  let P = [], B = [], quake = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function add(o) { if (P.length < 420) P.push(Object.assign({ t: 0, life: .6, vx: 0, vy: 0, g: 0, r: 5, a: R() * 6, va: 0, drag: .4 }, o)); }
  function spray(x, y, n, o) { for (let i = 0; i < n; i++) { const a = (o.dir == null ? R() * TAU : o.dir + (R() - .5) * (o.arc || 1)), v = (o.v || 160) * (.4 + R() * .8); add(Object.assign({}, o, { x: x + (R() - .5) * (o.jit || 6), y: y + (R() - .5) * (o.jit || 6), vx: cos(a) * v, vy: sin(a) * v - (o.lift || 0), r: (o.r || 5) * (.6 + R() * .7), life: (o.life || .6) * (.7 + R() * .6), col: Array.isArray(o.col) ? o.col[R() * o.col.length | 0] : o.col, va: (R() - .5) * 14 })); } }
  function word(x, y, text, o = {}) { if ((o.s || 1) < 1 && B.some(b => b.k === 'word' && Math.abs(b.x - x) < 130 && Math.abs(b.y - y) < 80)) return; if (B.length > 6) B.shift(); B.push({ x, y, text, t: -(o.wait || 0), life: o.life || .75, s: o.s || 1, col: o.col || '#ffd84f', ink: o.ink || '#ffffff00', rot: (R() - .5) * .3, k: 'word' }); }
  function float(x, y, text, col = CREAM, s = 1) { B.push({ x, y, text, t: 0, life: .95, s, col, k: 'float' }); }
  function ring(x, y, r, col, life = .5, w = 8, flat = .55) { P.push({ k: 'ring', x, y, r, col, t: 0, life, w, flat }); }
  function flash(col, a) { P.push({ k: 'flash', col, r: a, t: 0, life: .35 }); }
  function shake(v) { if (!calm) quake = Math.max(quake, v); }
  function update(dt) {
    quake = Math.max(0, quake - dt * 22 * (.3 + quake * .06));
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.t += dt; if (p.t >= p.life) { P[i] = P[P.length - 1]; P.pop(); continue; } if (p.vx == null) continue; const d = Math.pow(p.drag, dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.floor && p.y > p.floor) { p.y = p.floor; p.vy *= -.35; p.vx *= .6; p.va *= .5; } }
    for (let i = B.length - 1; i >= 0; i--) { B[i].t += dt; if (B[i].t >= B[i].life) B.splice(i, 1); }
  }
  function star(g, n, a, b) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const t = i / n * Math.PI, r = i % 2 ? b : a * (1 + (i * 7 % 5) * .05); g[i ? 'lineTo' : 'moveTo'](cos(t) * r, sin(t) * r * .82); } g.closePath(); }
  function draw(g, U, W, H) {
    for (const p of P) {
      const q = p.t / p.life, k = 1 - q;
      if (p.k === 'flash') { g.globalAlpha = p.r * k; g.fillStyle = p.col; g.fillRect(-50, -50, W + 100, H + 100); g.globalAlpha = 1; continue; }
      if (p.k === 'ring') { g.globalAlpha = k; g.strokeStyle = p.col; g.lineWidth = p.w * U * k + .5; g.beginPath(); const r = p.r * ease.out(q); g.ellipse(p.x, p.y, r, r * p.flat, 0, 0, TAU); g.stroke(); g.globalAlpha = 1; continue; }
      const r = p.r * U; g.save(); g.translate(p.x, p.y);
      if (p.k === 'puff') { const s = r * (.5 + ease.out(q) * .9) * (p.line === 0 || q < .45 ? 1 : 1 - ease.inOut((q - .45) / .55)); g.globalAlpha = p.line === 0 ? Math.min(1, k * 1.8) * .85 : 1; g.rotate(sin(p.a) * .4); const b = Art.ball(p.col, p.line !== 0), z = s * 1.24; g.drawImage(b.c, -z, -z, z * 2, z * 2); }
      else if (p.k === 'mist') { const s = r * (.6 + q * .9); g.globalAlpha = sin(q * Math.PI) * .3; const b = glow(p.col); g.drawImage(b.c, -s, -s, s * 2, s * 2); }
      else if (p.k === 'leaf') { g.rotate(p.a); g.scale(1, .45 + .4 * sin(p.t * 9 + p.r)); g.globalAlpha = Math.min(1, k * 3); g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * .9, r, 0); g.quadraticCurveTo(0, r * .9, -r, 0); g.fillStyle = p.col; g.fill(); g.lineWidth = 1.8 * U + .5; g.strokeStyle = INK; g.stroke(); }
      else if (p.k === 'spark') { g.rotate(p.a); g.globalAlpha = Math.min(1, k * 2); const s = r * k; g.fillStyle = p.col; g.beginPath(); g.moveTo(0, -s * 1.7); g.quadraticCurveTo(0, 0, s * 1.7, 0); g.quadraticCurveTo(0, 0, 0, s * 1.7); g.quadraticCurveTo(0, 0, -s * 1.7, 0); g.quadraticCurveTo(0, 0, 0, -s * 1.7); g.fill(); }
      else if (p.k === 'bub') { g.globalAlpha = Math.min(1, k * 2.5); Art.bubble(g, sin(p.t * 7 + p.r) * 3, 0, r); }
      else if (p.k === 'conf') { g.rotate(p.a); g.scale(1, sin(p.t * 8 + p.r)); g.globalAlpha = Math.min(1, k * 4); g.fillStyle = p.col; g.fillRect(-r, -r * .5, r * 2, r); }
      else { const s = r * (.35 + k * .65); const b = Art.ball(p.col, 1, p.r < 9), z = s * 1.3; g.drawImage(b.c, -z, -z, z * 2, z * 2); }
      g.restore();
    }
    g.globalAlpha = 1;
  }
  function drawWords(g, U) {
    const S = Math.max(.72, U);
    for (const b of B) {
      if (b.t < 0) continue;
      const q = b.t / b.life; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      if (b.k === 'word') {
        const e = ease.elastic(clamp(q * 1.9)), out = clamp((q - .78) / .22); g.translate(b.x, b.y); g.rotate(b.rot); g.scale(e * S * b.s * (1 + out * .25), e * S * b.s * (1 + out * .25)); g.globalAlpha = 1 - out;
        g.font = '900 25px Podling'; const w = g.measureText(b.text).width / 2 + 13; g.save(); g.scale(w / 34, 1); star(g, 11, 47, 32); g.restore(); const f = g.createLinearGradient(0, -34, 0, 34); f.addColorStop(0, Art.tint(b.col, '#fff8dc', .5)); f.addColorStop(.5, b.col); f.addColorStop(1, Art.tint(b.col, '#7a1f5c', .34)); g.fillStyle = f; g.fill(); g.lineWidth = 4.4; g.strokeStyle = INK; g.stroke();
        g.lineWidth = 7; g.strokeText(b.text, 0, 1); g.fillStyle = CREAM; g.fillText(b.text, 0, 1);
      } else { g.translate(b.x, b.y - ease.out(q) * 34 * S); g.globalAlpha = 1 - clamp((q - .6) / .4); const e = ease.back(clamp(q * 5)); g.scale(e * b.s * S, e * b.s * S); g.font = '900 24px Podling'; g.lineWidth = 6.5; g.strokeStyle = INK; g.strokeText(b.text, 0, 0); g.fillStyle = b.col; g.fillText(b.text, 0, 0); }
      g.restore();
    }
  }
  const offset = () => quake ? [(R() - .5) * quake, (R() - .5) * quake] : [0, 0];
  window.Fx = { add, spray, word, float, ring, flash, shake, update, draw, drawWords, offset, clear() { P = []; B = []; quake = 0; }, calm };
})();
