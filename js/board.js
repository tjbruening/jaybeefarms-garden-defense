/* JayBeeFarms: Garden Defense — the weekly top 10 and the play counter. Nothing in the game waits on this file: if the board can't be reached, it says so and play goes on. */
(function () {
  'use strict';
  const LIVE = 'https://garden-defense-board.garden-defense-board.workers.dev'; // the Worker's address, filled in by worker/deploy.sh. While it is empty the game shows no board and sends nothing.
  const here = /^(127\.0\.0\.1|localhost)$/.test(location.hostname), API = location.hostname === 'play.jaybeefarms.com' ? LIVE : here ? new URLSearchParams(location.search).get('api') || '' : '';
  const $ = s => document.querySelector(s), body = document.body, STORE = 'gd-name';
  let run = '', retries = 0, mine = null, rows = null, state = 'load', got = -1e9, sending = false, asked = 0;

  /** Where this visit came from: a tag on the link (?s=qr) if there is one, else the site that linked here. No cookie, no visitor id. */
  function source() {
    const q = new URLSearchParams(location.search), tag = (q.get('s') || q.get('utm_source') || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 40), known = { pin: 'pinterest', sticker: 'qr' };
    if (tag) return known[tag] || tag; let h = ''; try { h = new URL(document.referrer).hostname.replace(/^www\./, ''); } catch (e) {}
    return !h || h === location.hostname ? 'direct' : /(^|\.)pinterest\.|^pin\.it$/.test(h) ? 'pinterest' : /^care\./.test(h) ? 'care' : h === 'jaybeefarms.com' ? 'store' : h.slice(0, 40);
  }
  const src = source();
  function hit(e) { if (!API) return; try { navigator.sendBeacon(API + '/hit', JSON.stringify({ e, s: src })); } catch (x) {} }

  async function call(path, data) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try { const r = await fetch(API + path, { method: data ? 'POST' : 'GET', body: data && JSON.stringify(data), signal: c.signal, credentials: 'omit' }), j = await r.json(); if (!r.ok) throw Object.assign(new Error('refused'), { why: j.error }); if (!Array.isArray(j.rows)) throw new Error('shape'); return j; } finally { clearTimeout(t); }
  }
  async function load() {
    if (!API || performance.now() - got < 60000) return; const n = ++asked;
    try { const j = await call('/board'); if (n !== asked) return; rows = j.rows; state = 'ok'; got = performance.now(); } catch (e) { if (n !== asked) return; if (!rows) state = 'off'; }
    draw();
  }
  const num = n => Number(n).toLocaleString('en-US'), put = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
  function draw() {
    const ol = $('#boardRows'), msg = $('#boardMsg'), list = state === 'ok' ? rows : []; ol.textContent = '';
    list.forEach((r, i) => { const li = put('li', mine && mine.place === i + 1 ? 'me' : '', ''); li.append(put('i', '', i + 1), put('b', '', r.name), put('span', '', 'Wave ' + r.wave), put('em', '', num(r.score))); ol.append(li); });
    msg.textContent = state === 'load' ? 'Fetching the board…' : state === 'off' ? "The board can't be reached right now. The game works fine without it." : list.length ? '' : 'No runs yet this week. The top spot is open.';
    const top = list[0]; for (const s of ['#titleStrip', '#endStrip']) { const lead = s === '#endStrip' && mine && !mine.sent ? 'Add your run to the top 10' : 'This week’s top 10'; $(s).firstElementChild.textContent = lead; $(s).lastElementChild.textContent = top ? `1st: ${top.name}, wave ${top.wave}` : state === 'off' ? 'Offline right now' : ''; }
    const f = $('#boardForm'); f.hidden = !mine || mine.sent || !body.classList.contains('board-end'); if (mine) $('#boardRun').textContent = `Your run: wave ${mine.wave}, ${num(mine.score)} points`;
  }
  const say = (t, bad) => { const e = $('#boardSay'); e.textContent = t; e.classList.toggle('bad', !!bad); };
  function mode(m) { body.classList.toggle('board-title', !!API && m === 'title'); body.classList.toggle('board-end', !!API && m === 'end'); open(false); say(''); draw(); if (m) load(); }
  function open(v) { const was = body.classList.contains('board-open'); body.classList.toggle('board-open', v); if (v) $('#boardClose').focus({ preventScroll: true }); else if (was && document.activeElement) document.activeElement.blur(); }

  /** 10 a pest and 1,000 for saving the garden. A win with no retries also earns 200 for each pump that never fired and a point for every second under 20 minutes. */
  const score = (s, win) => s.stats.popped * 10 + (win ? 1000 + (retries ? 0 : Math.max(0, 5 - s.stats.pumps) * 200 + Math.max(0, 1200 - Math.round(s.t))) : 0);

  async function submit(e) {
    e.preventDefault(); if (sending || !mine || mine.sent) return; const it = mine, name = $('#boardName').value.trim(); if (!name) { say('Type a name first.', true); $('#boardName').focus(); return; }
    sending = true; $('#boardSend').disabled = true; say('Sending…');
    try { const j = await call('/run', { name, wave: it.wave, score: it.score, run: it.run, src }); asked++; rows = j.rows; state = 'ok'; got = performance.now(); it.sent = true; it.place = j.place; try { localStorage.setItem(STORE, name); } catch (x) {}
      if (it === mine) say(j.place ? `You're number ${j.place} this week!` : "Run saved. It didn't reach the top 10 this time."); }
    catch (x) { if (it === mine) say(x.why === 'name' ? 'Please pick a different name.' : x.why === 'busy' ? 'Too many tries. Wait a minute, then submit again.' : x.why && x.why !== 'down' ? "That run couldn't be accepted." : "Couldn't reach the board. You can try again, or just play on.", true); }
    sending = false; $('#boardSend').disabled = false; draw();
  }
  window.Board = {
    /** A run begins: fresh from wave 1, or carrying on from a retry. */
    start(fresh) { if (fresh || !run) { run = Array.from(crypto.getRandomValues(new Uint8Array(10)), x => x.toString(16).padStart(2, '0')).join(''); retries = 0; hit('play'); } else retries++; mine = null; mode(''); },
    title() { mine = null; mode('title'); },
    over(s, win) { mine = { wave: s.wave, score: score(s, win), run, sent: false, place: 0 }; try { $('#boardName').value = localStorage.getItem(STORE) || ''; } catch (e) {} mode('end'); }
  };
  if (!API) return;
  $('#boardForm').addEventListener('submit', submit); $('#boardClose').addEventListener('click', () => open(false));
  for (const s of ['#titleStrip', '#endStrip']) $(s).addEventListener('click', () => open(true));
  $('#board').addEventListener('click', e => { if (e.target.id === 'board') open(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  hit('visit');
})();
