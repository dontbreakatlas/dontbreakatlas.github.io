/* Letters that leave the text on the page to make a word, and the sounds. */
window.FX = (function () {
  'use strict';
  const air = document.getElementById('air'), cv = document.getElementById('fx'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const zoom = document.getElementById('zoom'), STEP = 1350, FLY = 1250, SWIRL = 2600, HOLD = 1700, BACK = 1500, PACE = 1.07; let act = null, stars = [], dirty = false;
  const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, mix = (a, b, t) => a + (b - a) * t;
  // The view moves in on each letter in turn. It lights up, leaves the text and takes its place in the word,
  // so you can see where every letter came from. Then the view opens up and they circle once more.
  // from: [element holding one letter, the letter it becomes, 'tail' for the stem of the i].
  // near: { x, y, w } where the word is built. far: where it ends. `lifted` runs when the view opens up.
  function spell(from, near, far, lifted) {
    if (act) end();
    return new Promise(res => {
      const word = from.filter(f => f[2] !== 'tail').map(f => [f[0], f[1][0]]), c = document.createElement('canvas').getContext('2d'); c.font = '100px Arcade, monospace';
      const wide = word.map(f => c.measureText(f[1]).width + 8), sum = wide.reduce((a, b) => a + b, 0) + from.filter(f => f[2] === 'gap').length * 34, row = to => { const size = Math.min(to.h || 190, to.w / sum * 100), o = { size }; let x = to.x - sum * size / 200; word.forEach((f, i) => { if (from[i][2] === 'gap') x += 34 * size / 100; o[i] = [x + wide[i] * size / 200, to.y]; x += wide[i] * size / 100; }); return o; }, A = row(near), B = row(far); let n = -1;
      const Z = Math.min(3, Math.max(2, 1150 / innerWidth));
      const list = from.map(([el, ch, part], i) => {
        const st = getComputedStyle(el), px = parseFloat(st.fontSize), tail = part === 'tail', up = st.textTransform === 'uppercase', src = up ? el.textContent.toUpperCase() : el.textContent, root = document.createElement('b'), a = document.createElement('i'), z = document.createElement('i'); if (!tail) n++;
        a.textContent = src; z.textContent = tail ? 'I' : ch[0] === 'Q' ? 'O' : ch; a.style.cssText = `font:${st.fontWeight} ${A.size}px ${st.fontFamily};color:${st.color};scale:${px / A.size}`; z.style.cssText = `font:400 ${A.size}px Arcade,monospace;scale:${px / A.size};opacity:0`; root.append(a, z); root.style.visibility = 'hidden'; air.append(root);
        const home = middle(el), G = A.size / px, put = r => tail ? [r[n][0] + r.size * .27, r[n][1] + r.size * .3] : r[n];
        return { el, root, a, z, i, n, tail, grow: tail ? G * .5 : G, spotA: put(A), spotB: put(B), kB: B.size / A.size, view: [innerWidth / 2 - Z * home[0], innerHeight * .64 - Z * home[1], Z], turn: tail ? -45 : 0, st: 250 + i * STEP };
      });
      act = { t0: performance.now(), list, near, far, A, B, res, lifted, opened: false, let: false, set: false, open: 250 + (from.length - 1) * STEP + 900 + FLY };
      if (calm.matches) { act.t0 -= (act.open + SWIRL) / PACE; for (const o of list) lift(o); }
    });
  }
  function lift(o) { if (o.up) return; o.up = true; o.root.style.visibility = ''; o.el.classList.add('gone'); o.root.classList.add('lit'); }
  function pose(o, x, y, s, r, f, m) { o.now = [x, y, s, r, f, m]; o.root.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) rotateY(${f}deg) scale(${s})`; o.a.style.opacity = m < .5 ? 1 : 0; o.z.style.opacity = m < .5 ? 0 : 1; }
  const view = (x, y, z) => { zoom.style.transform = z > 1.0005 ? `translate(${x}px,${y}px) scale(${z})` : ''; };
  function open() { const a = act; if (a.opened) return; a.opened = true; if (a.lifted) a.lifted(); }
  function letGo() { if (!act || act.let) return; const a = act; open(); view(0, 0, 1); a.let = true; a.tBack = performance.now(); for (const o of a.list) { if (!o.up) { lift(o); pose(o, ...middle(o.el), 1, 0, 0, 0); } o.from = o.now; o.root.classList.remove('word'); } a.res(); }
  function end() { if (!act) return; letGo(); for (const o of act.list) { o.root.remove(); o.el.classList.remove('gone'); } view(0, 0, 1); act = null; }
  function star(x, y, q, vx = 0, vy = 0, life = 1) { stars.push({ x, y, q, vx, vy, t: 0, life }); }
  function frame(now, dt) {
    if (act) step(now, dt);
    if (!stars.length) { if (dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); cv.width = cv.height = 1; /* gives its memory back */ dirty = false; } return; }
    const D = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(innerWidth * D) || cv.height !== Math.round(innerHeight * D)) { cv.width = Math.round(innerWidth * D); cv.height = Math.round(innerHeight * D); }
    dirty = true; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
    for (const p of stars) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .985; p.vy *= .985; const q = p.q * Math.sin(clamp(p.t / p.life) * Math.PI); const e = 3, x = Math.round(p.x / e) * e, y = Math.round(p.y / e) * e, n = Math.round(q / e); g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = '#f5cb52'; g.fillRect(x - n * e, y, (2 * n + 1) * e, e); g.fillRect(x, y - n * e, e, (2 * n + 1) * e); g.fillStyle = '#fff8dc'; g.fillRect(x, y, e, e); } // a four-armed sparkle of square dots
    stars = stars.filter(p => p.t < p.life);
  }
  function step(now, dt) {
    const a = act, t = (now - a.t0) * PACE;
    if (a.let) { const e = smooth((now - a.tBack) * PACE / BACK); a.list.map(o => middle(o.el)).forEach((h, i) => { const o = a.list[i], f = o.from; pose(o, mix(f[0], h[0], e), mix(f[1], h[1], e) - Math.sin(e * Math.PI) * 26, mix(f[2], 1, e), f[3] * (1 - e), f[5] > .5 ? 360 * e : 0, f[5] > .5 ? 1 - e : 0); if (e > .6) o.root.classList.remove('lit'); }); if (e >= 1 || calm.matches) end(); return; }
    // the view
    let v = [0, 0, 1]; if (!calm.matches) { for (const o of a.list) { const e = smooth((t - o.st) / 950); v = v.map((q, i) => mix(q, o.view[i], e)); } const e = smooth((t - a.open) / 1300); v = v.map((q, i) => mix(q, [0, 0, 1][i], e)); view(...v); }
    if (t > a.open) open(); const w = smooth((t - a.open) / SWIRL), n = a.list.length;
    // Where the letters are is read for all of them first, then they are moved: mixing the two makes the browser measure the page again for each letter.
    const home = a.list.map(o => t >= o.st + 620 && !o.start ? middle(o.el) : null);
    for (const [i, o] of a.list.entries()) {
      if (t < o.st + 620) continue; lift(o); const e = smooth((t - o.st - 1000) / FLY);
      if (e <= 0) { const h = home[i], k = v[2], b = smooth((t - o.st - 620) / 380); pose(o, h[0], h[1] - 7 * b, k * (1 + .22 * b), 0, 0, 0); if (Math.random() < dt * 16) star(h[0] + (Math.random() - .5) * 46, h[1] + (Math.random() - .5) * 46, 5 + Math.random() * 7, 0, -12, .9); continue; }
      if (!o.start) { o.start = o.now || [...home[i], 1, 0, 0, 0]; if (o.chime) o.chime(); play.note(o.i); }
      const f = o.start, side = o.i % 2 ? 1 : -1; let x = mix(f[0], o.spotA[0], e) + side * Math.sin(e * Math.PI) * 46, y = mix(f[1], o.spotA[1], e), s = mix(f[2], o.grow, e), r = o.turn * smooth((e - .45) / .55), fl = o.tail ? 0 : 360 * e, m = o.tail ? 0 : e > .25 ? 1 : 0;
      if (w > 0) { // letters keep hold of each other as they circle: the tail stays with its O
        const th = o.n / n *  Math.PI * 2 + w * Math.PI * 2, amt = Math.sin(w * Math.PI) ** 1.5, bx = mix(o.spotA[0], o.spotB[0], w), by = mix(o.spotA[1], o.spotB[1], w), k = mix(1, o.kB, w), ax = mix(a.near.x, a.far.x, w), ay = mix(a.near.y, a.far.y, w) + a.A.size * .75, ox = o.tail ? a.A.size * .27 * k : 0, oy = o.tail ? a.A.size * .3 * k : 0;
        x = mix(bx, ax + Math.cos(th) * a.near.w * .4 + ox, amt); y = mix(by, ay + Math.sin(th) * a.A.size * .95 + oy, amt); s = o.grow * k * (1 + .16 * amt * Math.sin(th)); r = o.turn; fl = 360 * w; }
      pose(o, x, y, s, r, fl, m); if (e > .8) o.root.classList.add('word'); if (e < 1 && Math.random() < dt * 14) star(x + (Math.random() - .5) * 24, y + (Math.random() - .5) * 24, 4 + Math.random() * 6, 0, 16, .9);
    }
    if (!a.set && t > a.open + SWIRL) { a.set = true; play.chord(); if (!calm.matches) for (let i = 0; i < 30; i++) { const q = i / 30 * Math.PI * 2; star(a.far.x + Math.cos(q) * a.far.w * .46, a.far.y + Math.sin(q) * a.B.size * .6, 6 + Math.random() * 8, Math.cos(q) * 70, Math.sin(q) * 55, 1 + Math.random() * .8); } }
    if (t > a.open + SWIRL + HOLD) letGo();
  }

  /* ---------- sound, made on the spot, only after a first tap ---------- */
  let ac = null, on = true, noise = null, out = null, loud = null; // out: keeps loud moments from distorting
  function wake(music) { if (!on && !music) return; try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) d[i] = (v = v * .97 + (Math.random() * 2 - 1) * .1) * 3; out = ac.createDynamicsCompressor(); out.threshold.value = -9; out.ratio.value = 14; out.knee.value = 4; out.attack.value = .001; out.release.value = .12; loud = ac.createGain(); loud.gain.value = .8; { const half = ac.createGain(), soft = ac.createWaveShaper(), c = new Float32Array(1025); for (let i = 0; i < 1025; i++) c[i] = Math.tanh((i / 512 - 1) * 2.6) * .98; half.gain.value = .5; soft.curve = c; out.connect(half); loud.connect(half).connect(soft).connect(ac.destination); } /* a round edge in place of a clipped one */ noise = b; unpack(); } if (ac.state !== 'running') ac.resume(); } catch (e) { ac = null; } }
  const ready = () => on && ac && ac.state === 'running';
  function tone(from, to, len, vol, late = 0, type = 'sine', soft = .006) {
    if (!ready()) return; const t = ac.currentTime + late, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + soft); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
  }
  function rumble(len, vol, cut) {
    if (!ready()) return; const t = ac.currentTime, n = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; n.loop = true; l.type = 'lowpass'; l.frequency.value = cut; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .4); g.gain.exponentialRampToValueAtTime(.0001, t + len); n.connect(l).connect(g).connect(out); n.start(t); n.stop(t + len + .05);
  }
  // Recordings, from sounds.js: c0 a short crack, c1 a longer one, c2 the break, hit the two weights landing.
  const tapes = {}, raw = {};
  function add(more) { Object.assign(raw, more); if (ac) unpack(); }
  function unpack() { for (const k in raw) { const s = atob(raw[k]), b = new Uint8Array(s.length); delete raw[k]; for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); ac.decodeAudioData(b.buffer, buf => { const d = buf.getChannelData(0); let top = 0, i = 0; for (const v of d) top = Math.max(top, Math.abs(v)); while (Math.abs(d[i]) < top * .2) i++; tapes[k] = { buf, lead: i / buf.sampleRate }; }, () => {}); } }
  // `late` is when the snap itself lands.
  function crack(k, vol, late = 0, rate = 1) {
    const x = tapes[k]; if (!ready() || !x) return;
    const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + late - x.lead / rate; s.buffer = x.buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(loud); s.start(Math.max(ac.currentTime, t), Math.max(0, ac.currentTime - t) * rate); if (window.Music) Music.duck(Math.max(0, late - .1), .3 + x.buf.duration * .35);
  }
  const play = {
    note: (i, f = [293.7, 370, 440, 493.9, 587.3, 740][i % 6]) => tone(f, f, 1.8, .06, 0, 'sine', .03),
    tick: () => tone(520, 480, .03, .03, 0, 'triangle'), lock: () => { tone(180, 70, .16, .2); tone(90, 45, .2, .2); }, land: () => { tone(120, 52, .16, .2); rumble(.12, .1, 500); }, whoosh: () => rumble(.9, .13, 420),
    lift: () => tone(150, 290, .4, .05, 0, 'triangle', .1), slam: p => { crack('hit', .6 + p * .25, 0, 1.04 - p * .06); }, crack: p => crack(p > .45 ? 'c1' : 'c0', .6 + p * .4, .06, 1.12 - p * .2),
    equal: () => [293.7, 370, 440, 587.3, 740, 880].forEach((n, i) => tone(n, n, 1.6, .035, i * .16, 'sine', .12)), chord: () => [293.7, 440, 587.3, 740, 1174.7].forEach((n, i) => tone(n, n, 2.4, .05, i * .04, 'triangle', .02)),
    groan: () => { rumble(1, .2, 160); [['c0', .1, .45, 1.15], ['c0', .5, .6, 1], ['c1', .95, .75, 1.08]].forEach(([k, t, v, q]) => crack(k, v, t, q)); }, fall: () => { tone(160, 30, 1.6, .1); rumble(1.7, .07, 420); crack('c2', 1); }, crash: () => { tone(60, 24, 1, .28); rumble(.9, .3, 500); },
  };
  const buzz = p => { try { if (on && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(p); } catch (e) {} };
  return { frame, spell, play, wake, add, buzz, calm, skip: letGo, end, get context() { return ac; }, set on(v) { on = v; } };
})();
