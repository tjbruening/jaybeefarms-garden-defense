/* JayBeeFarms: Garden Defense — sound effects, sculpted sample by sample. No recordings.
   Each effect is built the way a foley artist would stack it: a contact transient, a body that rings (struck wood, clay, glass,
   metal), a breath or a splash of filtered noise, and for the creatures a small throat with moving vowels.
   Plain functions that return samples, so tests can measure them in Node; js/audio.js plays them. */
(function make(root) {
  'use strict';
  const SR = 44100, TAU = Math.PI * 2, { sin, cos, exp, pow, max, min, abs, tanh, floor } = Math;
  let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * rnd();
  const buf = s => new Float32Array(Math.ceil(s * SR));
  const mix = (a, b, g = 1, at = 0) => { const o = Math.round(at * SR); for (let i = 0; i < b.length && i + o < a.length; i++) if (i + o >= 0) a[i + o] += b[i] * g; return a; };

  // ---- building blocks
  /** A struck object: a set of partials [ratio, level, decay seconds], with a pitch that settles after the hit. */
  function struck(f, parts, len, { bend = 0, bendT = .02, soft = .0015 } = {}) {
    const o = buf(len);
    for (const [q, lv, dc] of parts) { let ph = rnd() * .6; const k = exp(-1 / (dc * SR)); let e = lv; for (let i = 0; i < o.length; i++) { const t = i / SR, w = f * q * (1 + bend * exp(-t / bendT)); ph += TAU * w / SR; o[i] += sin(ph) * e * min(1, t / soft); e *= k; } }
    return o;
  }
  const WOOD = [[1, 1, .09], [2.57, .5, .045], [4.95, .28, .024], [7.9, .14, .013]], CLAY = [[1, 1, .07], [1.83, .55, .05], [3.1, .4, .03], [5.4, .2, .015]],
    TIN = [[1, 1, .2], [1.51, .7, .16], [2.32, .62, .13], [3.17, .42, .1], [4.6, .3, .07], [6.8, .2, .05]], GLASS = [[1, 1, .32], [2.76, .5, .2], [5.4, .28, .11], [8.93, .13, .06]], MALLET = [[1, 1, .34], [3.93, .28, .1], [9.2, .1, .035]], BELL = [[1, 1, .75], [2, .5, .5], [2.99, .3, .36], [4.17, .2, .24], [5.43, .12, .16]];
  /** Noise through a resonant filter whose centre moves. env(t) shapes it. */
  function air(len, freq, q, env, mode = 'b') {
    const o = buf(len); let lo = 0, bd = 0; const F = typeof freq === 'function' ? freq : () => freq;
    for (let i = 0; i < o.length; i++) { const t = i / SR, f = 2 * sin(Math.PI * min(9800, F(t)) / SR / 2), x = rnd() * 2 - 1; let h = 0; for (let k = 0; k < 2; k++) { lo += f * bd; h = x - lo - bd / q; bd += f * h; } o[i] = (mode === 'l' ? lo : mode === 'h' ? h : bd / Math.sqrt(q)) * env(t); }
    return o;
  }
  const hit = (a, d) => t => min(1, t / a) * exp(-max(0, t - a) / d), swell = (a, b, c) => t => t < a ? pow(t / a, 1.6) : t < b ? 1 : exp(-(t - b) / c);
  /** An air bubble bursting in water: a ringing sine whose pitch climbs as it rises. */
  function bubble(f, len, rise = 1.6, d = len / 4) { const o = buf(len); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += TAU * f * (1 + rise * pow(t / len, 1.5)) / SR; o[i] = sin(ph) * exp(-t / d) * min(1, t / .002); } return o; }
  /** A low thud: a drum skin that drops in pitch. */
  function thud(f0, f1, len, d, tl = .03) { const o = buf(len); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += TAU * (f1 + (f0 - f1) * exp(-t / tl)) / SR; o[i] = (sin(ph) + .22 * sin(ph * 2 + .4)) * exp(-t / d) * min(1, t / .0012); } return o; }
  /** A little creature's throat: buzzing folds through three moving formants. pitch(t), vowels [[time, f1, f2, f3], ...]. */
  function voice(len, pitch, vowels, env, { rough = 0, breath = .05, tract = 1 } = {}) {
    const o = buf(len), st = [0, 0, 0].map(() => [0, 0]); let ph = 0, sub = 0;
    for (let i = 0; i < o.length; i++) {
      const t = i / SR, f = pitch(t) * (1 + sin(TAU * 31 * t) * rough * .12); ph = (ph + f / SR) % 1; sub = (sub + f / 2 / SR) % 1;
      const g = ph < .62 ? sin(Math.PI * ph / .62) ** 2 : -1.1 * exp(-(ph - .62) * 26), x = g - .35 + rough * (sub < .5 ? .4 : -.4) + (rnd() - .5) * (breath + rough * .5);
      let a = vowels[0], b = vowels[vowels.length - 1]; for (let k = 0; k < vowels.length - 1; k++) if (t >= vowels[k][0] && t <= vowels[k + 1][0]) { a = vowels[k]; b = vowels[k + 1]; break; } const u = b[0] > a[0] ? min(1, max(0, (t - a[0]) / (b[0] - a[0]))) : 1; let s = x * .12;
      for (let k = 0; k < 3; k++) { const fc = (a[k + 1] + (b[k + 1] - a[k + 1]) * u) * tract, w = 2 * sin(Math.PI * min(9000, fc) / SR), z = st[k]; z[0] += w * z[1]; const h = x - z[0] - z[1] * (k ? .1 : .13); z[1] += w * h; s += z[1] * [.8, .55, .3][k] * .22; }
      o[i] = s * env(t);
    }
    return o;
  }
  const lowpass = (o, f) => { const k = 1 - exp(-TAU * f / SR); let a = 0, b = 0; for (let i = 0; i < o.length; i++) { a += k * (o[i] - a); b += k * (a - b); o[i] = b; } return o; };
  const drive = (o, k) => { const n = tanh(k); for (let i = 0; i < o.length; i++) o[i] = tanh(o[i] * k) / n; return o; };
  /** A small room: eight early reflections and a short diffuse tail, so nothing sounds pasted on. */
  function room(o, wet = .22, tail = .22) {
    const out = buf(o.length / SR + tail), taps = [[.0071, .7], [.0113, -.55], [.0167, .5], [.0229, -.42], [.0311, .34], [.0397, -.28], [.0503, .22], [.0617, -.16]]; mix(out, o);
    const w = lowpass(Float32Array.from(o), 4200); for (const [d, g] of taps) mix(out, w, g * wet, d);
    let n = [1423, 1777, 2053, 2399].map(k => ({ b: new Float32Array(k), i: 0, z: 0 })); for (let i = 0; i < out.length; i++) { let s = 0; const x = i < w.length ? w[i] : 0; for (const c of n) { const y = c.b[c.i]; c.z += .45 * (y - c.z); c.b[c.i] = x + c.z * exp(-6.9 * c.b.length / SR / (tail * 1.6)); c.i = (c.i + 1) % c.b.length; s += y; } out[i] += s * wet * .16; }
    return out;
  }
  /** Phone speakers give up below about 300 Hz. Take the low band down a little and add its overtones, so the ear still hears the weight. */
  function carry(o) {
    const L = lowpass(Float32Array.from(o), 300); let m = 1e-6; for (const x of L) m = max(m, abs(x)); let h = 0, p = 0; const k = exp(-TAU * 320 / SR);
    for (let i = 0; i < o.length; i++) { const d = tanh(L[i] / m * 4.5) + .35 * abs(tanh(L[i] / m * 3)); h = k * (h + d - p); p = d; o[i] += -.38 * L[i] + h * m * .62 * min(1, abs(L[i]) / m * 3 + .02); }
    return lowpass(o, 9500);
  }
  /** Finish: remove DC, set the peak, fade both ends. */
  function done(o, peak = .8) { let x1 = 0, y1 = 0, m = 0; for (let i = 0; i < o.length; i++) { const y = o[i] - x1 + .9965 * y1; x1 = o[i]; y1 = y; o[i] = y; m = max(m, abs(y)); } const g = m ? peak / m : 0, f = min(o.length >> 2, 500); for (let i = 0; i < o.length; i++) o[i] *= g * min(1, i / 24, (o.length - 1 - i) / f); return o; }
  const crunch = (len, n, f, d) => { const o = buf(len); for (let i = 0; i < n; i++) mix(o, air(.05, rr(f * .6, f * 1.6), rr(1.5, 4), hit(.0008, rr(d * .4, d))), rr(.4, 1), pow(rnd(), 1.4) * (len - .05)); return o; };
  const notes = (fs, gap, parts, len, lv = 1) => { const o = buf(len + gap * fs.length); fs.forEach((f, i) => mix(o, struck(f, parts, len, { soft: .003 }), lv, gap * i)); return o; };

  // ---- the effects: [variants, level, recipe]
  const FX = {
    tap: [2, .3, () => { const o = buf(.12); mix(o, struck(rr(620, 660), WOOD, .12)); mix(o, air(.02, 3200, 1.2, hit(.0005, .004)), .5); return room(o, .15, .1); }],
    pick: [2, .36, () => { const o = buf(.26); mix(o, crunch(.07, 6, 3600, .012), .5); mix(o, struck(rr(500, 530), WOOD, .16), .9); mix(o, bubble(620, .1, .7), .4, .04); return room(o, .18, .14); }],
    nope: [1, .4, () => { const o = buf(.36); mix(o, voice(.15, t => 210 - t * 160, [[0, 420, 900, 2300], [.15, 330, 760, 2200]], hit(.01, .07), { tract: 1.2 })); mix(o, voice(.17, t => 168 - t * 190, [[0, 420, 860, 2300], [.17, 300, 680, 2200]], hit(.01, .08), { tract: 1.2 }), 1, .13); mix(o, thud(150, 90, .1, .03), .5); mix(o, thud(130, 80, .1, .03), .5, .13); return room(o, .16, .12); }],
    plant: [3, .62, () => { const o = buf(.42); mix(o, thud(rr(170, 195), 72, .2, .055), .95); mix(o, crunch(.13, 16, 1500, .02), .75); [.0, .035, .075].forEach(t => mix(o, struck(rr(700, 1150), CLAY, .1), .26, t + rr(0, .01))); mix(o, bubble(rr(430, 500), .15, 1.3), .42, .075); return room(o, .2, .18); }],
    snip: [2, .42, () => { const o = buf(.26); for (const [t, g] of [[0, .7], [.075, 1]]) { mix(o, struck(rr(3100, 3500), TIN.map(([q, l, d]) => [q, l, d * .22]), .1), .4 * g, t); mix(o, air(.05, t => 5200 + t * 30000, 2, hit(.002, .012)), .8 * g, t); } mix(o, crunch(.09, 9, 2400, .012), .6, .08); return room(o, .16, .12); }],
    orb: [2, .15, () => { const o = buf(.9), f = rr(1160, 1220); mix(o, struck(f, GLASS, .8, { soft: .02 }), .6); mix(o, struck(f * 1.5, GLASS, .7, { soft: .03 }), .3, .06); mix(o, air(.4, 6800, 5, swell(.12, .16, .08)), .12); return room(o, .5, .5); }],
    collect: [1, .4, () => { const o = buf(.7), f = 659; mix(o, struck(f, MALLET, .6)); mix(o, struck(f * 1.4983, MALLET, .55), .62, .045); mix(o, struck(f * 4, GLASS, .4), .16, .05); mix(o, bubble(f * 1.2, .06, .8), .3); mix(o, air(.25, 7600, 4, swell(.02, .03, .07)), .08, .03); return room(o, .34, .4); }],
    shoot: [4, .36, () => { const o = buf(.2); mix(o, thud(rr(330, 380), 120, .12, .026, .018), 1); mix(o, bubble(rr(300, 350), .07, 1.8, .02), .6); mix(o, air(.09, t => 1700 - t * 9000, 1.6, hit(.001, .018)), .7); return room(lowpass(o, 5200), .15, .1); }],
    ice: [4, .22, () => { const o = buf(.44); mix(o, air(.24, t => 2600 + t * 14000, 1.5, swell(.03, .06, .05)), .7); for (let i = 0; i < 4; i++) mix(o, struck(rr(2100, 3900), GLASS.map(([q, l, d]) => [q, l, d * .34]), .26), rr(.14, .3), i * .026 + rr(0, .012)); return room(o, .36, .3); }],
    hit: [4, .3, () => { const o = buf(.17), c = rr(850, 1050); mix(o, thud(rr(260, 310), 130, .1, .02, .014), .7); mix(o, air(.1, t => c + 1500 * exp(-t / .012), 1.1, hit(.0008, .022)), 2.2); mix(o, bubble(rr(520, 760), .05, 1.1, .012), .35, .012); return room(o, .13, .1); }],
    clonk: [4, .26, () => { const o = buf(.24), f = rr(560, 640); mix(o, struck(f, TIN.map(([q, l, d]) => [q, l, d * .36]), .22, { bend: .05 }), .75); mix(o, struck(f * .52, CLAY, .1), .6); mix(o, air(.02, 4200, 1, hit(.0005, .003)), .6); return room(o, .18, .14); }],
    helmet: [2, .5, () => { const o = buf(.75), f = rr(500, 540); [[0, 1, 1], [.13, .7, 1.12], [.235, .5, 1.2], [.31, .32, 1.27], [.365, .22, 1.31]].forEach(([t, g, q]) => { mix(o, struck(f * q, TIN.map(([a, l, d]) => [a, l, d * .5]), .3, { bend: .04 }), g * .7, t); mix(o, thud(190, 120, .06, .014), g * .5, t); }); mix(o, crunch(.05, 5, 2600, .01), .8); return room(o, .22, .24); }],
    pop: [4, .5, () => { const o = buf(.34), f = rr(260, 330); mix(o, thud(f, 90, .1, .02, .012), .8); mix(o, bubble(f * 1.3, .1, 2.6, .032), 1, .004); mix(o, air(.16, t => 2400 * exp(-t / .05) + 380, 1.3, hit(.001, .034)), .85); [0, 1, 2].forEach(i => mix(o, bubble(rr(600, 1300), .05, 1.5, .012), .3, .05 + i * .034 + rr(0, .01))); return room(o, .18, .16); }],
    split: [2, .5, () => { const o = buf(.5); mix(o, voice(.26, t => 120 + t * 420, [[0, 300, 700, 1900], [.26, 520, 1500, 2500]], swell(.05, .12, .05), { rough: .3 }), .5); mix(o, air(.24, t => 500 + t * 5200, 3, swell(.09, .15, .03)), .55); [.17, .26].forEach((t, i) => mix(o, bubble(i ? 520 : 390, .14, 2, .04), 1, t)); return room(o, .2, .18); }],
    bite: [4, .33, () => { const o = buf(.2); mix(o, crunch(.06, 9, rr(1700, 2200), .014)); mix(o, thud(210, 110, .05, .014), .4); mix(o, crunch(.05, 6, 1200, .012), .7, .085); mix(o, voice(.1, () => rr(236, 240), [[0, 300, 900, 2300], [.1, 620, 1200, 2500]], hit(.02, .035), { tract: 1.35 }), .32, .05); return room(o, .12, .08); }],
    eaten: [2, .52, () => { const o = buf(.85); mix(o, crunch(.18, 22, 1500, .022), .9); mix(o, voice(.52, t => 430 * exp(-t * 1.9) + sin(TAU * 7 * t) * 9, [[0, 760, 1350, 2700], [.2, 560, 1050, 2500], [.52, 330, 760, 2300]], swell(.03, .26, .09), { tract: 1.25 }), .75, .09); mix(o, bubble(300, .16, -.45, .05), .5, .6); return room(o, .22, .24); }],
    punch: [3, .56, () => { const o = buf(.3); mix(o, air(.07, t => 600 + t * 26000, 1.4, swell(.05, .055, .008)), .35); mix(o, thud(rr(210, 235), 58, .2, .05, .02), 1.1, .045); mix(o, air(.06, 1500, .9, hit(.0006, .013)), .9, .045); mix(o, struck(330, CLAY, .06), .3, .045); return room(drive(o, 1.7), .15, .13); }],
    fizz: [3, .3, () => { const o = buf(.62); for (let i = 0; i < 26; i++) { const t = pow(rnd(), .8) * .42; mix(o, bubble(rr(480, 2300), rr(.03, .09), rr(.6, 2), .02), rr(.12, .5), t); } mix(o, air(.55, t => 5200 - t * 2600, 1.2, swell(.05, .1, .13)), .28); return room(o, .26, .22); }],
    smash: [3, .85, () => { const o = buf(.75); mix(o, thud(145, 36, .55, .15, .035), 1.25); mix(o, crunch(.26, 28, 820, .036), .95); mix(o, air(.4, t => 2200 * exp(-t / .07) + 170, .9, hit(.0015, .09), 'l'), .85); [.05, .11, .19, .27].forEach(t => mix(o, struck(rr(380, 720), CLAY, .12), .22, t + rr(0, .02))); return room(drive(o, 1.6), .24, .34); }],
    boom: [2, 1, () => { const o = buf(1.7); mix(o, air(.03, 3600, .8, hit(.0004, .006), 'h'), .7); mix(o, thud(190, 30, 1.3, .36, .05), 1.35); mix(o, air(1.4, t => 5200 * exp(-t / .13) + 210, .8, hit(.003, .26), 'l'), 1.25); mix(o, air(1.1, t => 900 * exp(-t / .3) + 120, 1, t => hit(.02, .3)(t) * (.7 + .3 * sin(t * 71) * sin(t * 47)), 'l'), .8); mix(o, crunch(.9, 34, 1500, .03), .5, .12); return room(drive(o, 1.9), .3, .7); }],
    gush: [1, .72, () => { const o = buf(1.75); mix(o, thud(150, 62, .25, .07), .8); mix(o, air(1.6, t => 480 + 1500 * sin(min(1, t / .8) * 1.5) + 160 * sin(t * 33), .9, swell(.16, .8, .26)), 1); mix(o, air(1.5, t => 3300 + 900 * sin(t * 19), 1, swell(.3, .7, .24)), .42); for (let i = 0; i < 30; i++) mix(o, bubble(rr(260, 1000), rr(.05, .13), rr(.5, 1.6), .032), rr(.1, .42), .08 + rnd() * 1.25); return room(o, .22, .4); }],
    wave: [1, .42, () => room(mix(notes([392, 523.25, 659.25], .1, MALLET, .9), notes([196, 261.6, 329.6], .1, WOOD, .3), .6), .34, .6)],
    swarm: [1, .62, () => { const o = buf(1.5); [0, .26, .52].forEach((t, i) => { const L = i === 2 ? .62 : .2; for (const [f, g] of [[155.6, 1], [233.1, .8], [311.1, .62]]) mix(o, voice(L + .1, q => f * (1 + .035 * exp(-q / .03)) * (1 + .004 * sin(TAU * 5.5 * q)), [[0, 330, 900, 1900], [.05, 640, 1350, 2500], [L, 480, 1050, 2200]], swell(.025, L * .7, .06), { breath: .1 }), g * .5, t); mix(o, thud(130, 62, .3, .07), .35, t); }); return room(drive(o, 1.4), .3, .6); }],
    roar: [2, .9, () => { const o = buf(1.7); for (const [q, g] of [[1, 1], [1.013, .7], [.503, .8]]) mix(o, voice(1.35, t => q * (74 + 58 * sin(min(1, t / 1.2) * Math.PI) + 5 * sin(TAU * 9 * t)), [[0, 280, 620, 1700], [.3, 640, 1080, 2100], [.8, 560, 940, 2000], [1.35, 280, 600, 1700]], swell(.14, .86, .2), { rough: 1, breath: .5, tract: .72 }), g); mix(o, air(1.2, t => 420 + 500 * sin(t * 2.6), 1.1, swell(.15, .75, .18)), .5); mix(o, thud(70, 32, 1, .4), .7); return room(drive(o, 2.1), .32, .8); }],
    unlock: [1, .4, () => { const o = notes([523.25, 659.25, 783.99, 1046.5], .075, MALLET, .9); mix(o, notes([2093, 2637, 3136], .075, GLASS, .6), .16, .2); mix(o, air(.6, t => 5000 + t * 4000, 4, swell(.25, .3, .1)), .08); return room(o, .42, .7); }],
    win: [1, .56, () => { const o = buf(3.6); [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => { mix(o, struck(f, MALLET, 1), .8, i * .12); mix(o, struck(f / 2, WOOD, .3), .5, i * .12); }); [261.6, 392, 523.25, 659.25, 1046.5].forEach((f, i) => { mix(o, struck(f, BELL, 2.4, { soft: .004 }), .55, .78 + i * .012); mix(o, voice(1.7, t => f * (1 + .005 * sin(TAU * 5 * t)), [[0, 500, 1000, 2500], [.4, 720, 1200, 2600], [1.7, 500, 950, 2400]], swell(.2, 1, .28), { breath: .16 }), .1, .78); }); for (let i = 0; i < 12; i++) mix(o, struck([2093, 2637, 3136, 4186][i % 4], GLASS, .5), .1, .9 + i * .09); return room(o, .4, .9); }],
    lose: [1, .56, () => { const o = buf(2.6); [392, 370, 330, 247].forEach((f, i) => { const L = i === 3 ? 1.05 : .34; mix(o, voice(L + .12, t => f * .5 * (1 - (i === 3 ? .13 * t : 0)) * (1 + .012 * sin(TAU * 5.2 * t)), [[0, 380, 800, 2100], [.09, 660, 1080, 2300], [L, 380, 760, 2100]], swell(.04, L * .74, .08), { breath: .12 }), .9, i * .33); mix(o, struck(f, WOOD, .3), .3, i * .33); }); mix(o, thud(90, 50, .5, .12), .22, 1); return room(o, .32, .6); }],
    lampoff: [2, .5, () => { const o = buf(.55); mix(o, struck(rr(1700, 1900), TIN.map(([q, l, d]) => [q, l, d * .2]), .09), .6); mix(o, thud(140, 62, .2, .045), 1); mix(o, voice(.42, t => 120 * exp(-t * 2.6), [[0, 260, 640, 1500], [.42, 190, 420, 1200]], hit(.01, .14)), .45, .02); return room(o, .3, .3); }],
    bloom: [1, .66, () => { const o = buf(2); mix(o, air(.55, t => 300 + t * t * 16000, 1.6, swell(.42, .46, .07)), .6); mix(o, voice(.6, t => 110 + 260 * t, [[0, 300, 700, 2000], [.6, 760, 1300, 2700]], swell(.4, .5, .06)), .35); mix(o, thud(120, 46, .6, .2), .9, .42); [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => { mix(o, struck(f, BELL, 1.2, { soft: .003 }), .42, .42 + i * .045); mix(o, struck(f * 2, GLASS, .6), .15, .45 + i * .045); }); return room(o, .42, .8); }],
    tick: [1, .14, () => room(mix(buf(.05), struck(1500, WOOD, .05)), .1, .05)]
  };
  const PEAK = {}; for (const k in FX) PEAK[k] = FX[k][1];
  /** Render one variant of one effect. */
  function render(k, v = 0) { seed = 1 + v * 7717 + [...k].reduce((a, c) => a * 31 + c.charCodeAt(0) & 0xffffff, 7); for (let i = 0; i < 4; i++) rnd(); return done(carry(FX[k][2]()), .9); }
  const api = { SR, render, names: Object.keys(FX), variants: k => FX[k][0], level: PEAK, source: make.toString() };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sfx = api;
})(typeof window === 'undefined' ? globalThis : window);
