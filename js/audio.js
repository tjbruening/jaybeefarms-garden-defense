/* JayBeeFarms: Garden Defense — wakes the audio, plays the effects from js/sfx.js, and performs the music live. No recordings. */
(function () {
  'use strict';
  let ac = null, out, sfx, mus, noiseBuf, verb, on = { sfx: true, music: true }, last = {}, mood = 0, playing = false, nextT = 0, beat = 0, timer = 0, duck = 1;
  try { Object.assign(on, JSON.parse(localStorage.getItem('gd-audio') || '{}')); } catch (e) {}

  // ---- getting sound out of the phone
  // Every iPhone browser is WebKit, but each app hands WebKit a different audio session and autoplay policy. So nothing is assumed:
  //  1. ask for the "playback" session, the one media players use;  2. resume() explicitly inside a finished tap;
  //  3. treat every state except "running" (WebKit also has "interrupted") as asleep, and try again on every tap;
  //  4. check that the audio clock really moves. If it doesn't, throw the context away and build a new one on the next tap,
  //     and if that fails too, send the mix through an <audio> element, which takes a different road to the speaker.
  let stale = false, fails = 0, proven = false, el = null, checking = 0, resting = false, note = 'waiting for a tap';
  function build() {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) { note = 'no Web Audio here'; return; }
    const c = new C(), comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
    const o = c.createGain(); o.gain.value = .85; o.connect(comp);
    if (fails >= 2 && fails % 4 >= 2 && c.createMediaStreamDestination) { const d = c.createMediaStreamDestination(); comp.connect(d); el = el || document.createElement('audio'); el.setAttribute('playsinline', ''); el.srcObject = d.stream; } else { if (el) { el.pause(); el.srcObject = null; el = null; } comp.connect(c.destination); }
    const s = c.createGain(), m = c.createGain(); s.connect(o); m.connect(o);
    // copyToChannel, not getChannelData: privacy browsers may hand back an altered view of the latter
    const fill = (b, ch, f) => { const d = new Float32Array(b.length); for (let i = 0; i < d.length; i++) d[i] = f(i); b.copyToChannel ? b.copyToChannel(d, ch) : b.getChannelData(ch).set(d); };
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate); fill(nb, 0, () => Math.random() * 2 - 1);
    const len = c.sampleRate * 1.6 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) fill(ir, k, i => (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2));
    const v = c.createConvolver(); v.buffer = ir; const vg = c.createGain(); vg.gain.value = .22; v.connect(vg); vg.connect(o);
    ac = c; out = o; sfx = s; mus = m; noiseBuf = nb; verb = v; nextT = 0; live = 0; for (const k in bank) for (const e of bank[k]) if (e) e.b = null; // only now is it whole
    c.onstatechange = () => { if (c === ac && c.state !== 'running' && !resting && !document.hidden) nap(c.resume()); }; apply();
  }
  const nap = p => { if (p && p.catch) p.catch(() => {}); };
  /** Wake the audio. `tap` means we are inside a real gesture, the only time a browser will let sound begin. */
  function wake(tap) {
    try {
      if (tap && stale) { stale = false; const dead = ac; ac = null; if (dead) nap(dead.close()); }
      if (!ac) { if (!tap) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} build(); if (!ac) return; }
      if (tap) resting = false;
      if (ac.state !== 'running') nap(ac.resume());
      if (tap && !proven) { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 64, ac.sampleRate); s.connect(ac.destination); s.start(0); if (el) nap(el.play()); }
      if (tap && (!proven || ac.state !== 'running') && !checking) { const c = ac, t0 = c.currentTime; checking = setTimeout(() => { checking = 0; if (c !== ac || resting || document.hidden) return; proven = c.state === 'running' && c.currentTime > t0 + .05; if (proven) note = el ? 'playing through <audio>' : 'playing'; else { fails++; stale = true; note = `no output (${c.state}, clock ${c.currentTime.toFixed(2)}); rebuilding on next tap`; } }, 700); }
    } catch (e) { note = 'error: ' + e.message; stale = true; fails++; proven = false; }
  }
  const init = () => wake(true);
  for (const k of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(k, init, { capture: true, passive: true });
  for (const k of ['pageshow', 'focus']) addEventListener(k, () => { if (!resting || !document.hidden) { resting = false; wake(false); } });
  function rest(v) { if (!ac) return; resting = v; if (v) nap(ac.suspend()); else { proven = false; wake(false); } }
  function apply() { if (!ac) return; const t = ac.currentTime; sfx.gain.setTargetAtTime(on.sfx ? .8 : 0, t, .03); mus.gain.setTargetAtTime(on.music ? .5 * duck : 0, t, .15); }
  function set(k, v) { on[k] = v; try { localStorage.setItem('gd-audio', JSON.stringify(on)); } catch (e) {} apply(); }

  // ---- sound effects: rendered by js/sfx.js, off the main thread where possible, before anyone presses Play
  const bank = {}; for (const k of Sfx.names) bank[k] = [];
  let live = 0, combo = 0, comboT = 0, side = 0;
  (function prepare() {
    const jobs = []; for (const k of Sfx.names) for (let v = 0; v < Sfx.variants(k); v++) jobs.push([k, v]);
    const slow = () => { const n = jobs.shift(); if (!n) return; if (!bank[n[0]][n[1]]) bank[n[0]][n[1]] = { d: Sfx.render(...n) }; setTimeout(slow, 60); };
    try {
      const w = new Worker(URL.createObjectURL(new Blob([`const window = undefined; (${Sfx.source})(self); onmessage = e => { for (const [k, v] of e.data) { const d = Sfx.render(k, v); postMessage([k, v, d], [d.buffer]); } postMessage(0); }`], { type: 'text/javascript' })));
      w.onmessage = e => { if (!e.data) { w.terminate(); return; } const [k, v, d] = e.data; bank[k][v] = bank[k][v] || { d }; }; w.onerror = e => { e.preventDefault(); w.terminate(); slow(); }; w.postMessage(jobs);
    } catch (e) { slow(); }
  })();
  const PITCHED = { collect: 1, orb: 1, wave: 1, swarm: 1, unlock: 1, win: 1, lose: 1, bloom: 1, gush: 1, roar: 1 }, STEP = [0, 2, 4, 7, 9, 12, 14, 16];
  const gap = { shoot: 45, ice: 60, hit: 40, clonk: 60, bite: 90, pop: 35, punch: 60, fizz: 80, tick: 40, orb: 200 };
  function play(k) {
    if (!ac || !on.sfx || document.hidden || !bank[k]) return; const n = performance.now(); if (n - (last[k] || -1e9) < (gap[k] || 20)) return; last[k] = n;
    if (live > 22 && gap[k]) return; // a crowded wave stays clear
    try {
      let v = Math.random() * Sfx.variants(k) | 0; if (v === last[k + '#']) v = (v + 1) % Sfx.variants(k); last[k + '#'] = v;
      const e = bank[k][v] = bank[k][v] || { d: Sfx.render(k, v) }; if (!e.b) { e.b = ac.createBuffer(1, e.d.length, Sfx.SR); e.b.copyToChannel ? e.b.copyToChannel(e.d, 0) : e.b.getChannelData(0).set(e.d); }
      let rate = PITCHED[k] ? 1 : .94 + Math.random() * .12, vol = Sfx.level[k] * (PITCHED[k] ? 1 : .86 + Math.random() * .28);
      if (k === 'collect') { combo = n - comboT < 900 ? Math.min(7, combo + 1) : 0; comboT = n; rate = Math.pow(2, STEP[combo] / 12); }
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = e.b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
      if (side && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = side; g.connect(p); p.connect(sfx); } else g.connect(sfx);
      const c = ac; live++; s.onended = () => { if (c === ac) live--; }; s.start();
    } catch (e) {}
  }

  // ---- the two voices the music is played on
  function tone(f, o = {}) {
    const t = o.at || ac.currentTime + (o.d || 0), a = ac.createOscillator(), g = ac.createGain(), l = o.l || .12, v = o.v == null ? .2 : o.v;
    a.type = o.w || 'sine'; a.frequency.setValueAtTime(f, t); if (o.to) a.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.tl || l));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0008, t + l);
    let n = a; if (o.lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = o.lp; n.connect(q); n = q; }
    n.connect(g); g.connect(o.bus || sfx); if (o.rv) { const s = ac.createGain(); s.gain.value = o.rv; g.connect(s); s.connect(verb); } a.start(t); a.stop(t + l + .05);
  }
  function hiss(o = {}) {
    const t = o.at || ac.currentTime + (o.d || 0), s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), l = o.l || .15; s.buffer = noiseBuf; s.loop = true; q.type = o.ft || 'bandpass'; q.Q.value = o.q || 1; q.frequency.setValueAtTime(o.f || 1200, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + l);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .2, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0008, t + l); s.connect(q); q.connect(g); g.connect(o.bus || sfx); s.start(t, Math.random() * .8); s.stop(t + l + .05);
  }

  // ---- music: a little marimba-and-bass groove that thickens with the danger (mood 0 calm, 1 busy, 2 swarm, 3 final)
  const N = m => 440 * Math.pow(2, (m - 69) / 12);
  const PROG = [[[48, [60, 64, 67, 71]], [45, [57, 60, 64, 67]], [41, [57, 60, 65, 69]], [43, [59, 62, 65, 67]]], [[45, [57, 60, 64, 69]], [41, [57, 60, 65, 69]], [38, [57, 62, 65, 69]], [40, [56, 59, 64, 68]]]];
  const RIFF = [[0, 2, 4, 7, 10, 12], [0, 3, 6, 8, 11, 14], [2, 4, 6, 10, 12, 15]];
  function sched() {
    if (!ac || !playing || !on.music) { nextT = ac ? ac.currentTime + .1 : 0; return; }
    const spb = 60 / (mood > 2 ? 126 : mood > 1 ? 116 : 104) / 4;
    if (nextT < ac.currentTime - .3) nextT = ac.currentTime + .05;
    while (nextT < ac.currentTime + .22) {
      const st = beat % 16, bar = beat / 16 | 0, dark = mood > 1 ? 1 : 0, [root, ch] = PROG[dark][bar % 4], at = nextT + (st % 2 ? spb * .14 : 0), riff = RIFF[(bar / 2 | 0) % 3];
      if (st === 0) ch.forEach(m => tone(N(m), { at, l: spb * 15, a: .35, v: .028, w: 'triangle', lp: 900, bus: mus, rv: .5 }));
      if ([0, 6, 8].includes(st) || (mood > 1 && st % 4 === 2)) tone(N(root), { at, l: spb * 3.2, v: .26, w: 'triangle', lp: 620, bus: mus });
      if (riff.includes(st)) { const m = ch[(st * 3 + bar) % 4] + 12; tone(N(m), { at, l: .32, v: .1, bus: mus, rv: .6 }); tone(N(m) * 4, { at, l: .05, v: .022, bus: mus }); }
      if (bar % 8 > 3 && [0, 3, 6, 10].includes(st)) tone(N(ch[(st + bar * 2) % 4] + 24), { at, l: .4, v: .035, bus: mus, rv: .9 });
      if (mood > 0) { if (st % 8 === 0) tone(120, { at, l: .16, v: .3, to: 44, bus: mus }); if (st % 8 === 4) hiss({ at, f: 1900, l: .09, v: .1, bus: mus }); }
      if (st % 2 === 0 || mood > 1) hiss({ at, ft: 'highpass', f: 7500, l: .03, v: st % 4 === 2 ? .045 : .02, bus: mus });
      nextT += spb; beat++;
    }
  }
  window.Sound = { init, play, set, pan(v) { side = v; }, get on() { return on; }, mood(m) { mood = m; }, music(p) { if (p && !playing) { beat = 0; nextT = 0; } playing = p; if (!timer) timer = setInterval(sched, 60); }, duck(v) { duck = v; apply(); }, suspend: rest,
    get report() { let s = 'not offered'; try { if (navigator.audioSession) s = navigator.audioSession.type; } catch (e) {} return `audio ${ac ? ac.state : 'not started'} · clock ${ac ? ac.currentTime.toFixed(1) : '-'} · ${ac ? ac.sampleRate : '-'} Hz\nsession ${s} · tries ${fails + 1} · ${note}\nsound ${on.sfx ? 'on' : 'off'} · music ${on.music ? 'on' : 'off'} · page ${document.hidden ? 'hidden' : 'visible'}`; } };
  // add #sound to the address to see what the audio system is doing, on a phone that has no console
  if (/[#?&]sound\b/.test(location.href)) addEventListener('DOMContentLoaded', () => { const d = document.createElement('pre'); d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:8px 10px;font:12px/1.5 monospace;color:#fff;background:rgba(0,0,0,.82);border-radius:8px;pointer-events:none;white-space:pre-wrap;max-width:94vw'; document.body.append(d); setInterval(() => d.textContent = window.Sound.report, 300); });
})();
