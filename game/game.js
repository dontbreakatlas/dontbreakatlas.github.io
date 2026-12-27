(function () {
'use strict';
const L = window.Logic, DATA = window.RATIO_DATA, FX = window.FX, found = {}, $ = id => found[id] || (found[id] = document.getElementById(id)), body = document.body, root = document.documentElement;
if (!DATA || !DATA.facts) { $('ask').textContent = 'data.js is missing. Run: node build-data.js'; $('lock').disabled = true; return; }
const known = new Map(), byId = id => { if (!known.has(id)) known.set(id, L.find(DATA, id)); return known.get(id); };
const KEY = 'ratio-v7', SIZES = [5, 10, 20, 50, 100], calm = FX.calm, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- saved game and options (falls back to memory if storage is blocked) ---------- */
let save = { n: 5, level: 1, answers: true, sound: true, day: 0, ids: [], got: [], seen: [], dir: 1 };
// Whatever was stored is checked first: a damaged or edited save is mended, or left out.
const read = k => { try {
  const s = JSON.parse(localStorage.getItem(k)); if (!s || ![s.ids, s.got, s.seen].every(Array.isArray) || !SIZES.includes(s.n) || ![0, 1, 2].includes(s.level)) return null;
  s.ids = s.ids.filter(x => typeof x === 'string'); s.seen = s.seen.filter(x => typeof x === 'string').slice(-4000); if (s.got.length > s.ids.length || !s.got.every(x => x >= 0 && x <= 100)) s.got = []; s.dir = s.dir < 0 ? -1 : 1;
  const p = s.play, d = s.daily; if (!p || typeof p !== 'object' || !(p.day > 0 || p.friend >= 0 && p.friend <= 100)) s.play = null; if (!d || !(d.day > 0) || ![d.ids, d.got].every(Array.isArray) || !d.ids.length || !d.ids.every(x => typeof x === 'string') || d.got.length > d.ids.length || !d.got.every(x => x >= 0 && x <= 100)) s.daily = null; return s;
} catch (e) { return null; } };
const old = read('ratio-v6'); // settings and used questions from before the scale
save = read(KEY) || (old ? { ...save, n: old.n, level: old.level, answers: old.answers, seen: [...old.seen, ...old.ids].slice(-4000) } : save);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };

let q = null, phase = '', step = 0;
// save.play: a game with set questions. { day } is the daily one, { friend } one from a link, with the friend's score. Otherwise you get your own.
const N = () => save.play ? save.ids.length : save.n;

/* ---------- the scale and the camera ---------- */
const Scene = window.Scene, S = Scene.s, MAX = 15, sides = ['A', 'B'].map((k, i) => ({ el: $(k), name: $(k).children[0], value: $(k).children[1], s: i ? 1 : -1 }));
let w = 0, h = 0, len = 0, ww = 0, wh = 0, by = 0, arm = 0, up = 0, half = 0; // the stage; the scale; a weight; the beam's height; its half length; how high the pans hang; half the slider
const spr = () => ({ a: 0, to: 0, v: 0 }), beam = spr(), lean = spr(), crack = spr(), cam = { a: 0, from: 0, to: 0, t: 1, ms: 900 }, end = { a: 0, to: 0 }, knob = { x: 0, to: 0 }, lift = { a: 0, to: 0, v: 0, drop: false };
let tremble = 0, calmEye = 0, ghost = null, real = false, far1 = 0;
const xAt = log => clamp(log, -3, 3) / 3 * half, out = on => { if (on) body.classList.add('out'); on ? move(Scene.hall, 1100) : move(0, 2600); };
function move(to, ms = 1250) { cam.from = cam.a; cam.to = to; cam.t = 0; cam.ms = ms; }
// On an upright phone the two hang over and under each other, so the words get the whole width: A on the short chain, B on the long one.
const stacked = () => innerHeight > 480 && (innerWidth < 480 || innerWidth < 700 && innerHeight <= 680), HANG = 22, TAG = 17; let stack = false; // HANG: how far in the chains are; TAG: how far a button hangs below its sign
const low = () => innerHeight <= 480 || innerWidth >= 700 && innerHeight <= 580; // a phone on its side, or a low window
const padT = () => Math.max(wh < 215 ? 12 : 17, wh * .06), padB = () => (wh < 215 ? 28 : 42) + wh * .025; // clear of the frame above and the gold foot below
function layout() {
  const was = stack; stack = stacked(); body.classList.toggle('stack', stack);
  const r = $('stage').getBoundingClientRect(); w = r.width; h = r.height; if (!w || !h) return;
  const flat = low(), row = innerHeight <= 480, big = w > 600 && !flat, huge = innerWidth >= 1600 && innerHeight >= 1200, mid = big && innerWidth < 700, slim = big && !mid && h < 245, tiny = !flat && innerHeight <= 680, wee = !flat && innerHeight <= 580, gap = big ? 40 : flat ? 36 : wee ? 8 : 10, ring = flat ? 13 : slim ? 22 : big && !mid ? 38 : wee ? 15 : tiny ? 20 : 26, top = flat ? 13 : slim ? 20 : big && !mid ? 30 : tiny ? 18 : 26;
  len = Math.min(w - 2, huge ? 1060 : big ? 820 : flat ? 640 : 460); ww = (len - gap) / 2; up = flat ? 13 : slim ? 16 : big && !mid ? 22 : wee ? 13 : tiny ? 16 : 20; by = Math.min(h - top, huge ? 850 : big ? 660 : 480); wh = by - ring - up; if (big) { ww = Math.min(ww, Math.max(340, wh * 1.2)); } arm = (ww + gap) / 2; half = $('rail').clientWidth / 2 - $('knob').offsetWidth / 2;
  if (stack) {
    len = w; ww = w - HANG * 2; by = h - (h > 300 ? 32 : 26); up = 16; arm = w / 2 - HANG; wh = Math.min(210, (by - 34 - TAG * 2 - 7) / 2); put($('sign'), 'transform', `translateY(${-by}px)`); // the beam and a little chain, a sign, its button, a sign, its button
    for (const s of sides) { s.hang = s.s < 0 ? TAG * 2 + 5 + wh : TAG + 2; s.el.classList.remove('wide', 'low'); Object.assign(s.el.style, { width: ww + 'px', height: wh + 'px', padding: '9px 26px 17px' }); }
  } else for (const s of sides) { s.el.style.width = ww * .97 + 'px'; s.el.classList.toggle('wide', ww > wh * 1.25); s.el.style.height = wh + 'px'; s.el.classList.toggle('low', !row && wh < 215); s.el.style.paddingBlock = row ? `${wh * .125}px ${wh * .175}px` : `${padT()}px ${padB()}px`; s.el.style.paddingInline = ww * (row ? .15 : w < 380 ? .165 : big ? .14 : .155) + 'px'; }
  const aw = innerWidth < 700 ? innerWidth + 24 : (big ? Math.min(w - 2, huge ? 1060 : 820) : len) + 110; Scene.size({ cx: r.left + w / 2, slab: r.bottom, aw, ah: Math.max(innerHeight - r.bottom + 98, 250), by, arm, pw: ww + 6, lift: up, quiet: stack ? .74 : .42, tops: stack ? sides.map(s => s.hang + wh) : null });
  root.style.setProperty('--aw', aw + 'px'); root.style.setProperty('--half', half + 'px'); const m = Scene.halo, res = $('result').style; $('shout').style.top = ($('tilt').getBoundingClientRect().bottom || 8) + 14 + 'px'; /* always clear of the bar */ res.top = m[1] + 'px'; res.width = m[2] * 1.8 + 'px'; res.setProperty('--r', m[2] + 'px');
  if (body.classList.contains('mid')) center(); if (phase === 'choose') place();
  { const y = $('lock').offsetTop + $('lock').offsetHeight; $('again').style.top = y + 'px'; $('again').style.height = Math.min(54, innerHeight - y) + 'px'; } seat();
  if (q && was !== stack && was !== null) showValues(real); else fitNames(); // the buttons say less on an upright phone
  { const mine = xAt(step / 100); if (real) ghost = mine; knob.x = knob.to = real ? xAt(Math.log10(L.real(q))) : mine; } // on the answer: the knob on the real one, `you` on your guess
  draw(0);
}
// The first of 0..n that fits (n if none does), trying few: every try makes the browser lay the page out again.
function first(n, fits) { if (n < 1 || fits(0)) return 0; let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; if (fits(m)) b = m; else a = m; } return b; }
function fitNames() {
  if (!q || !wh) return; const row = innerHeight <= 480 /* words and button side by side */;
  for (const s of sides) { const v = s.value; v.style.fontSize = v.style.height = ''; const z = parseFloat(getComputedStyle(v).fontSize), n = Math.max(0, Math.ceil(z - 14)), k = first(n, k => { v.style.fontSize = z - k + 'px'; return v.offsetWidth <= ww * (row ? .3 : .7); }); v.style.fontSize = k ? z - k + 'px' : ''; }
  { const tall = Math.max(...sides.map(s => s.value.offsetHeight)); for (const s of sides) s.value.style.height = tall + 'px'; } // both on one level, whatever they say
  for (const s of sides) {
    const v = s.value;
    const free = stack ? wh - (wh < 150 ? 27 : 36) : row ? wh * .64 : wh - padT() - padB() - v.offsetHeight - 8, size = stack ? 50 : Math.min(innerWidth >= 1600 && innerHeight >= 1200 ? 80 : w > 600 ? 62 : 46, wh * (row ? .27 : .2));
    const n = Math.max(0, Math.ceil((size - 11) * 2) - 1), k = first(n, k => { s.name.style.fontSize = size - k / 2 + 'px'; return s.name.offsetHeight <= free && s.name.scrollWidth <= s.name.clientWidth + 1; }); s.name.style.fontSize = size - k / 2 + 'px';
  }
}
let clock = performance.now(), meterAt = -1, degAt = -1;
const had = new WeakMap(), put = (el, k, v) => { let m = had.get(el); if (!m) had.set(el, m = {}); if (m[k] !== v) el.style[k] = m[k] = v; }; // the page is only touched when something moved
function draw(dt) {
  if (!cam.to && cam.a < .035 && body.classList.contains('out') && !body.classList.contains('intro')) body.classList.remove('out'); /* the page returns once the view has */
  Object.assign(S, { cam: cam.a, end: end.a, lean: lean.a, crack: crack.a, beam: beam.a, calm: calmEye });
  Scene.draw(clock, dt); const M = Scene.M, b = beam.a * Math.PI / 180, see = S.near; put($('scale'), 'visibility', see ? '' : 'hidden'); if (see) { put($('scale'), 'transform', `matrix(${M.a},0,0,${M.a},${M.e},${M.f})`); put($('scale'), 'opacity', see); }
  if (see) S.lift = lift.a; if (see) for (const s of sides) put(s.el, 'transform', `translate(${stack ? s.s * HANG : s.s * arm * Math.cos(b)}px,${s.s * arm * Math.sin(b) - (stack ? s.hang : up - 2) - lift.a * (s.s > 0 === stack ? .82 : 1)}px) rotate(${lift.a ? Math.sin(clock / 90 + s.s) * lift.a * .03 : 0}deg) translate(-50%,-100%)`); /* the pans hang, so what you read stays level */
  put($('knob'), 'transform', `translate(${knob.x}px)`); put($('fill'), 'transform', `scaleX(${knob.x})`); if ($('you').hidden !== (ghost === null)) $('you').hidden = ghost === null; if (ghost !== null) put($('you'), 'transform', `translate(${ghost}px)`);
  const d = L.strength(tiltShown); if (degAt !== d) $('deg').textContent = (degAt = d) + '%'; if (meterAt !== tiltShown) { meterAt = tiltShown; $('meter').style.setProperty('--t', d / 100); $('tilt').classList.toggle('hot', d < 34); }
}
const spring = (o, dt, k, c) => { o.v += (k * (o.to - o.a) - c * o.v) * dt; o.a += o.v * dt; if (Math.abs(o.v) < .002 && Math.abs(o.to - o.a) < .0002) { o.a = o.to; o.v = 0; } }; // it comes to a real rest, and then nothing on the page is touched
const toward = (o, k, tiny) => { o.a += (o.to - o.a) * Math.min(1, k); if (Math.abs(o.to - o.a) < tiny) o.a = o.to; };
let last = 0, tiltShown = 0;
function frame(now) {
  requestAnimationFrame(frame); /* asked for first: whatever goes wrong in one picture, the next one comes */ const dt = Math.min(.05, Math.max(0, now - last) / 1000 || 0); last = now;
  if (!calm.matches) {
    clock = now; if (cam.t < 1) { cam.t = Math.min(1, cam.t + dt * 1000 / (rush ? Math.min(cam.ms, 500) : cam.ms)); const t = cam.t, e = t ** 3 * (t * (t * 6 - 15) + 10); /* one even movement */ cam.a = cam.from + (cam.to - cam.from) * e; }
    for (let i = 0; i < 2; i++) { spring(beam, dt / 2, 190, 13); spring(lean, dt / 2, 26, 5.2); }
    toward(crack, dt * 6, .0002); toward(end, dt * 3.2, .0002); knob.x += (knob.to - knob.x) * Math.min(1, dt * (real ? 5 : 26)); if (Math.abs(knob.to - knob.x) < .02) knob.x = knob.to;
    if (lift.drop) { lift.v += 5200 * dt; lift.a = Math.max(0, lift.a - lift.v * dt); } else toward(lift, dt * 8, .01);
    S.shake = Math.max(tremble * 5, S.shake * Math.exp(-dt * 7)); if (S.shake < .2) S.shake = 0; S.flash *= Math.exp(-dt * 2.4); if (S.flash < .002) S.flash = 0;
    if (S.broken >= 0) S.broken += dt * .7;
    draw(dt);
  }
  FX.frame(now, dt);
}
// With reduced motion nothing travels: every change is there at once.
function settle() { if (!calm.matches) return; cam.a = cam.to; cam.t = 1; for (const o of [beam, lean, crack, end]) { o.a = o.to; o.v = 0; } knob.x = knob.to; lift.a = lift.to = 0; tremble = S.shake = S.flash = 0; draw(0); }
let asked = 0, wide = innerWidth; const relayout = () => { if (!asked) asked = requestAnimationFrame(() => { asked = 0; layout(); if (body.classList.contains('held') || body.classList.contains('intro') && phase === 'rolling' && cam.a === 1) sky(); }); };
new ResizeObserver(relayout).observe($('stage')); addEventListener('resize', () => { relayout(); if (innerWidth !== wide) { wide = innerWidth; if (phase === 'show') FX.skip(); } }); // letters in flight go home when the phone is turned
if (document.fonts) Promise.all([Scene.ready, ...['20px Arcade', '500 20px Pixel', '600 20px Pixel'].map(f => document.fonts.load(f))]).then(() => { if (phase === 'start') Scene.warm(); layout(); }).catch(() => {});
// Pictures the page asks for later (the mode box, the menu, the signs, the pressed states): fetched as soon as the start is up, so none of them pops in late.
let kept; Scene.ready.then(() => { kept = 'modes frame-light wing-l wing-r frame seg segon paper tune-on tune-off sign-count sign-money sign-time sign-weight sign-size sign-speed rail rail-ab'.split(' ').map(n => { const i = new Image(); i.src = `img/${n}.png`; return i; }); });
const tiltNow = () => L.tilt(save.got, N()), fell = () => tiltNow() > 1 + 1e-9;
function lean2(t) { tiltShown = t; lean.to = save.dir * MAX * Math.min(1, t); crack.to = Math.min(1, t); }

/* ---------- waiting that a tap can cut short ---------- */
let rush = false, waiting = null, turn = 0;
const wait = (ms, read) => new Promise(r => { const t = setTimeout(end, calm.matches && !read ? Math.min(ms, 20) : rush ? Math.min(ms, 60) : ms); function end() { clearTimeout(t); waiting = null; r(); } waiting = end; });
// Browsers allow sound only after a tap. Music and sound effects are switched on and off apart.
const music = () => save.music === undefined ? save.sound !== false : save.music, wake = () => { FX.wake(music()); Music.context = FX.context; };
addEventListener('click', wake, true); document.addEventListener('visibilitychange', () => { const ac = FX.context; if (ac) document.hidden ? ac.suspend() : wake(); });
addEventListener('pointerdown', e => { wake(); if ((phase === 'rolling' || phase === 'show') && !e.target.closest('header,#menu,#tune')) { rush = true; if (waiting) waiting(); FX.skip(); } }, true);
addEventListener('keydown', e => { wake(); if (body.classList.contains('intro') && phase === 'rolling' && !e.repeat && !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { rush = true; if (waiting) waiting(); } }, true);

/* ---------- words ---------- */
// What the two sides are measured in: on each weight while you guess, in the hint, and in the comparison.
const UNIT = {
  count: ['how many?', 'Show number', 'Slide toward the bigger number.', 'more'],
  money: ['how much $?', 'Show $', 'Slide toward the bigger amount.', 'more'],
  time: ['how long?', 'Show time', 'Slide toward the one that lasts longer.', 'longer'],
  weight: ['how heavy?', 'Show weight', 'Slide toward the heavier one.', 'heavier'],
  size: ['how long?', 'Show size', 'Slide toward the longer or taller one.', 'longer'],
  speed: ['how fast?', 'Show speed', 'Slide toward the faster one.', 'faster'],
};
const cap = s => s && (/^i[A-Z]/.test(s) ? s : s[0].toUpperCase() + s.slice(1)), valueOf = s => s.fact.split(': ').pop();
const cmp = r => { const n = L.num(Math.max(r, 1 / r)); return n === '1' ? 'The same' : `${cap((r >= 1 ? q.b : q.a).name)}: ${n}× ${UNIT[q.kind][3]}`; };
const short = t => t.startsWith('Wiki') ? 'Wikipedia' + (/\((one \w+|[^()]*figure)\)$/.test(t) ? ', ' + RegExp.$1 : '') : t;
function setNumbers(r) { L.show(r).split(' : ').forEach((t, i) => { $(i ? 'nB' : 'nA').textContent = t; }); }

// The daily game can be left and picked up again, but not played twice.
function playDaily() {
  const day = L.today(), d = save.daily && save.daily.day === day && save.daily.ids.every(byId) ? save.daily : { day, ids: L.daily(DATA, day).map(q => q.id), got: [], dir: 1 };
  Object.assign(save, { play: { day }, ids: d.ids.slice(), got: d.got.slice(), dir: d.dir }); store();
}
// The small button next to the big one: Skip while you guess, Share at the end.
function side(text) { const b = $('side'); b.hidden = !text; b.disabled = false; b.textContent = text || ''; b.classList.toggle('light', !!text); body.classList.toggle('two', !!text); seat(); }
function seat() { const a = $('lock'), b = $('side'); if (!b.hidden) Object.assign(b.style, { left: a.offsetLeft + a.offsetWidth + 8 + 'px', top: a.offsetTop + 'px', height: a.offsetHeight + 'px' }); }
// Skip: this question goes, another one takes its place, and nothing is scored.
function skip() { if (phase !== 'play' || save.play) return; shown(); save.ids.splice(save.got.length, 1); topUp(); store(); FX.play.lock(); round(byId(save.ids[save.got.length]), save.got.length); }
// The address a shared result points to. None while the game is only a private page or an app on a phone.
const home = () => { const c = document.querySelector('link[rel=canonical]'); return c ? c.href : /^http/.test(location.protocol) && !/claude|\.invalid$/.test(location.hostname) ? location.origin + location.pathname : ''; };
async function share() {
  const text = L.message(save.got, N(), home(), save.play && save.play.day, save.ids, jab(L.tilt(save.got, N()) <= 1 + 1e-9)), b = $('side'); let ok = false;
  if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (e) {} t.remove(); b.focus({ preventScroll: true }); }
  if (phase !== 'over') return; b.textContent = ok ? 'Copied' : 'No luck'; setTimeout(() => { if (phase === 'over') b.textContent = 'Share'; }, 1800);
}
$('side').onclick = () => phase === 'over' ? share() : skip();

/* ---------- a round ---------- */
// Fills the game up to the chosen length. Remembers what this device has had, so nothing comes back.
function topUp() {
  if (save.play || save.ids.length >= save.n) return; const cards = L.deck(DATA, save.mode, save.adult === false), had = L.memory([...save.seen, ...save.ids]);
  while (save.ids.length < save.n) { const { id } = L.pick(DATA, cards, save.level, had); save.ids.push(id); had.add(id); }
}
// A question counts as had once it has been on the screen, whatever happens next: a new difficulty, another mode, a new game or a reload.
function shown() { if (q && !save.seen.includes(q.id)) { save.seen = [...save.seen, q.id].slice(-4000); store(); } }
function newGame() {
  S.broken = -1; save.play = null; save.day = L.today(); save.got = []; save.ids = []; save.dir = 1; topUp(); store(); next();
}
const done = () => save.got.length >= N() || fell();
function next() { done() ? finish() : round(byId(save.ids[save.got.length]), save.got.length); }

// You may look at one side's real answer before you guess. It is remembered, so a reload does not give you the other side too.
function showValues(real) {
  const seen = save.peek && save.peek.id === q.id ? save.peek.side : -1;
  sides.forEach((c, i) => {
    const s = i ? q.b : q.a, can = phase === 'play' && seen < 0, open = real || seen === i; c.value.disabled = !can; c.value.classList.toggle('real', open);
    c.value.textContent = open ? valueOf(s) : UNIT[q.kind][can ? 1 : 0];
    if (can) c.value.setAttribute('aria-label', `Show the real answer for: ${s.name}`); else c.value.removeAttribute('aria-label');
  });
  fitNames();
}
sides.forEach((c, i) => { c.value.onclick = () => {
  if (phase !== 'play' || c.value.disabled) return;
  save.peek = { id: q.id, side: i }; store(); showValues(); $('slider').focus({ preventScroll: true });
  $('say').textContent = (i ? q.b : q.a).fact;
}; });

let fades = []; const still = () => { for (const f of fades) f.cancel(); fades = []; }; // whatever comes next, the slow entrance is over
const ask = () => { $('ask').textContent = 'What is the ratio?'; };
function round(question, n, at = 0) {
  const me = ++turn; q = question; phase = 'play'; rush = false; body.classList.remove('reveal', 'over', 'ended', 'held'); $('result').hidden = true;
  FX.end(); tremble = 0; beam.to = 0; lift.to = 0; lift.drop = false; S.broken = -1; ghost = null; real = false; calmEye = 0; end.to = 0; body.classList.remove('hush', 'lift'); $('shout').textContent = ''; if (cam.to) out(false); Music.muffle(false); Music.play('game'); lean2(tiltNow());
  $('count').textContent = `${n + 1} / ${N()}`; $('count').setAttribute('aria-label', `Question ${n + 1} of ${N()}`);
  ask(); $('who').textContent = q.ask; $('sign').dataset.kind = q.kind; $('src').textContent = '';
  sides.forEach((s, i) => { s.name.textContent = cap((i ? q.b : q.a).name); });
  $('slider').disabled = $('lock').disabled = false; $('lock').textContent = 'Lock in'; side(save.play ? '' : 'Skip');
  setStep(at); showValues(); layout(); settle();
  still(); if (stack && !calm.matches && !at && cam.a < .05) fades = ['ctl', 'note', 'lock'].map(k => $(k).animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1 }], 1400)); // on a phone: first the two things, then the slider
  // New weights are set down in the pans.
  if (!calm.matches && cam.a < .035) sides.forEach((s, i) => { s.el.animate([{ translate: '0 -110vh' }, { translate: '0 0', offset: .66, easing: 'ease-out' }, { translate: '0 -12px', offset: .8, easing: 'ease-in' }, { translate: '0 0' }], { duration: 620, delay: i * 110, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'backwards' }); setTimeout(() => { if (me === turn && phase === 'play') { FX.play.land(); beam.v += s.s * 14; } }, 410 + i * 110); });
  setTimeout(() => { if (me === turn && phase === 'play') shown(); }, 500);
  $('slider').focus({ preventScroll: true });
  $('say').textContent = `What is the ratio? ${$('who').textContent} ${q.a.name}, on the left, or ${q.b.name}, on the right.`;
}
let numT = 0;
function setStep(v) {
  const was = step; step = L.STOPS[L.nearest(v)]; const r = L.toRatio(step); $('slider').value = step; $('slider').setAttribute('aria-valuetext', cmp(r));
  knob.to = xAt(step / 100); body.classList.toggle('moved', !!step); if (step !== was && phase === 'play') FX.play.tick(); settle();
  // Words and numbers settle a few times a second instead of flickering on every pixel.
  const say = () => { numT = 0; if (phase !== 'play') return; setNumbers(L.toRatio(step)); $('note').textContent = step ? cmp(L.toRatio(step)) : stack || innerHeight <= 480 ? '' : save.got.length ? UNIT[q.kind][2] : 'Slide toward the bigger one. Further means more times bigger.'; };
  if (!step) { clearTimeout(numT); say(); } else if (!numT) numT = setTimeout(say, 140);
}

/* ---------- what happens after a guess ---------- */
// The word is made of letters taken from the text on the page, one at a time.
const SPOT = () => [...$('quote').querySelectorAll('s')].map((l, i) => [l, 'SPOTON'[i], i === 4 ? 'gap' : '']); // gap: a space before it
const arrive = async () => { while (cam.t < .97) { await new Promise(r => setTimeout(r, 40)); if (calm.matches) return; } };
const near = () => ({ x: innerWidth / 2, y: innerHeight * .33, w: Math.min(innerWidth * .86, 760), h: innerHeight * .24 });
const far = () => { const r = $('ask').getBoundingClientRect(), s = $('stage').getBoundingClientRect(); return { x: innerWidth / 2, y: (r.top + s.top) / 2 + 4, w: Math.min(innerWidth * .8, 560), h: Math.max(66, (s.top - r.top) * 1.2) }; };
const tag = (name, text, cls = '') => { const x = document.createElement(name); x.textContent = text; if (cls) x.className = cls; return x; }, shout = (big, small) => $('shout').replaceChildren(tag('b', big), tag('small', small)), line = t => $('shout').replaceChildren(tag('b', t, 'ask'));
const shout2 = () => line('Will Atlas be able to carry the world?'); // asked while the view pulls back
// The space over the earth, for words alone: its middle.
const sky = () => { const e = end.a; end.a = 0; draw(0); const [, y, d] = Scene.globe; root.style.setProperty('--sky', (y - d / 2) / 2 + 'px'); end.a = e; draw(0); };
const holds = () => { sky(); body.classList.add('held'); line('Atlas managed to hold the world.'); };
async function equal(me) {
  phase = 'show'; body.classList.add('hush'); Music.spot(true); FX.play.equal(); FX.buzz(12); await FX.spell(SPOT(), near(), far(), () => { calmEye = 1; body.classList.add('lift'); }); if (me !== turn) return;
  FX.buzz(20); await wait(1300); if (me === turn) Music.spot(false); calmEye = 0; body.classList.remove('hush', 'lift');
}
// miss: 0 to 1, how far off. dir: the side that was heavier than you thought. tilt: how far it leans after this.
// doom: this one breaks him. The angels do not know yet.
async function tip(me, miss, dir, tilt, text, doom) {
  phase = 'rolling'; out(true); lift.drop = false; lift.v = 0; lift.to = 60 + miss * 60; FX.play.lift(); settle(); await wait(1100); if (me !== turn) return; // in the hall: the weights rise
  const before = tiltShown; lift.drop = true; lift.to = 0; await wait(190); if (me !== turn) return; lift.a = 0; lift.drop = false; // and drop: the scale tips
  beam.to = dir * Math.asin(Math.min(.3, (up - 2) / arm * (.45 + miss * .55))) * 180 / Math.PI; beam.v = dir * 90; Music.muffle(true); S.shake = calm.matches ? 0 : 5 + miss * 12; FX.play.slam(miss); FX.buzz(40 + miss * 90); if (!calm.matches) Scene.debris(5 + Math.round(miss * 14), dir * arm, 0);
  shout(text, 'The scale tips.'); settle(); await wait(1300); if (me !== turn) return;
  shout2(); if (doom) Music.play('hope'); move(1, far1++ ? 3900 : 4800); FX.play.whoosh(); settle(); await arrive(); if (me !== turn) return; // out of the hall, off the mountain, away from the world
  if (doom) Music.shake(); lean2(tilt); lean.v += save.dir * (8 + miss * 26); S.shake = calm.matches ? 0 : 4 + miss * 9; FX.play.crack(miss); if (!calm.matches) Scene.debris(4 + Math.round(miss * 12), 0, .5, true);
  const less = L.strength(before) - L.strength(tilt); $('shout').replaceChildren(tag('small', `${text}. ${tilt > 1 ? 'Atlas can’t hold it.' : less > 0 ? `Atlas loses ${less}% strength.` : 'Atlas barely feels it.'}`)); /* one line, so the globe stays in view */ settle(); await wait(1900);
}
async function back() { $('shout').textContent = ''; body.classList.remove('held'); beam.to = 0; out(false); Music.muffle(false); Music.play('game'); FX.play.whoosh(); settle(); await arrive(); }
async function breakUp(me) {
  if (calm.matches) return Music.snap();
  tremble = .8; FX.play.groan(); FX.buzz([40, 40, 60, 40, 90]); await wait(1000); if (me !== turn) return;
  tremble = 0; S.shake = 26; S.flash = .8; S.side = save.dir; S.broken = 0; Music.snap(); Scene.debris(44, 0, .1, true); FX.play.crash(); FX.play.fall(); FX.buzz(250); $('shout').textContent = ''; phase = 'falling';
  await new Promise(r => setTimeout(r, 1500));
}
async function lock() {
  if (phase !== 'play') return; still(); shown();
  const me = ++turn, guess = L.toRatio(step), r = L.real(q), log = Math.log10(r), got = L.points(step, r), dir = log * 100 > step ? 1 : -1, text = `${L.num(L.missBy(step, r))}× off`;
  phase = 'rolling'; rush = false; clearTimeout(numT); numT = 0; setNumbers(guess); $('slider').disabled = $('lock').disabled = $('side').disabled = true; $('note').textContent = '';
  if (!tiltNow()) save.dir = dir; // it leans the way of your first miss, and never back
  save.got.push(got); if (save.play && save.play.day) save.daily = { day: save.play.day, ids: save.ids, got: save.got, dir: save.dir }; store(); // saved straight away, so a reload carries on from here
  if (save.got.length === 1) dispatchEvent(new CustomEvent('atlas', { detail: 'game-started' })); if (done()) dispatchEvent(new CustomEvent('atlas', { detail: 'game-finished' }));
  showValues(); FX.play.lock(); await wait(350); if (me !== turn) return;
  const landed = () => {
    if (!save.answers) return; body.classList.add('reveal'); ghost = knob.x; real = true; knob.to = xAt(log); setNumbers(r); showValues(true);
    $('ask').textContent = got === 100 ? 'Spot on.' : text; $('note').textContent = cmp(r); settle();
  };
  if (got === 100) { await equal(me); if (me === turn) landed(); }
  else {
    landed(); if (save.answers) await wait(2300, done()); if (me !== turn) return; // the real numbers first, on the weights, then the fall
    if (!done() || fell()) { await tip(me, (100 - got) / 100, dir, tiltNow(), text, fell()); if (me !== turn) return; if (!fell()) await back(); }
  }
  if (me !== turn) return;
  $('say').textContent = `${got === 100 ? 'Spot on' : 'You were ' + text}. ${save.answers ? `${q.a.fact}. ${q.b.fact}. ` : ''}You guessed ${L.show(guess)}.`;
  if (fell()) { await breakUp(me); if (me === turn) finish(); return; }
  if (done()) { if (got === 100) await wait(save.answers ? 2200 : 250, true); if (me === turn) { lean2(tiltNow()); finish(); } return; } // the last question and he holds: the numbers, then straight to the win
  if (!save.answers) { await wait(250); if (me === turn) next(); return; }
  sources(); phase = 'done'; side(''); $('lock').textContent = 'Next'; $('lock').disabled = false; $('lock').focus({ preventScroll: true });
}
function sources() {
  if (DATA.sample) { $('src').textContent = 'SAMPLE DATA, not real'; return; }
  const link = x => { const a = document.createElement('a'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = short(x.src); a.title = x.src; a.setAttribute('aria-label', 'Source: ' + x.src); return a; };
  $('src').replaceChildren(...[q.a, q.b].filter((x, i, all) => x.src !== 'Exact odds' && all.findIndex(y => y.src === x.src) === i).flatMap((x, i) => i ? [' · ', link(x)] : [link(x)]));
}

/* ---------- the opening ---------- */
// The first thing you see is Atlas and a Start button. Start always tells the opening, then closes in on the scale; "Play again" gets the last line only. A tap or a key skips it.
// Start sits in the middle of the globe. It is a little wider than the earth, fades when pressed, and is back in its own place for the first question.
function center() {
  draw(0); const [x, y, d] = Scene.globe, b = $('lock'), set = (k, v) => root.style.setProperty(k, Math.round(v) + 'px'), tall = clamp(d * .24, 50, 92);
  body.classList.remove('mid'); set('--pull', b.offsetHeight - tall); body.classList.add('mid'); /* takes no more room than the button it stands in for, so nothing shifts */
  set('--wide', Math.min(innerWidth - 6, d * 1.16)); set('--tall', tall); set('--word', clamp(d * .085, 20, 34)); set('--midx', x - innerWidth / 2); set('--mid', y - b.offsetTop - b.offsetHeight / 2);
  // The name fills the wall above the globe: as big as fits, in one line or two.
  const t = $('title'), room = y - d / 2 - t.offsetTop, w = innerWidth - 32, one = Math.min(room * .52, w / 17.6), two = Math.min((room - 10) / 2.1, w / 5.2), high = two > one * 1.15, size = Math.max(16, Math.floor(high ? two : one));
  t.classList.toggle('tall', high); set('--t', size); set('--ty', Math.max(6, (room - size * (high ? 1.8 : 1.1)) * .6));
}
function opening() {
  ++turn; still(); phase = 'start'; side(''); Music.stop(); $('slider').disabled = true; $('lock').disabled = false; const on = save.got.length > 0; $('lock').textContent = on ? 'Continue' : 'Start'; $('again').hidden = !on; body.classList.add('out', 'intro', 'start', 'mid'); cam.a = cam.from = cam.to = 1; cam.t = 1; center(); $('lock').focus({ preventScroll: true });
}
async function intro(full, now) { // now: straight to the modes, nothing told
  still(); side('');
  body.classList.remove('start'); $('again').hidden = true;
  const fresh = !save.got.length;
  if (calm.matches && !full && !fresh) { body.classList.remove('intro', 'mid'); return next(); }
  const me = ++turn;
  phase = 'rolling'; rush = false; $('slider').disabled = $('lock').disabled = true; body.classList.add('out', 'intro'); cam.a = cam.from = cam.to = 1; cam.t = 1; settle();
  if (!now) Music.play(full ? null : 'short'); sky();
  if (full) {
    await Promise.race([Promise.all([Scene.ready, document.fonts ? document.fonts.load('600 20px Pixel') : 0]).catch(() => {}), new Promise(r => setTimeout(r, 4000))]); if (me !== turn) return;
    Music.play('intro'); await wait(350, true); if (me !== turn) return; line('Atlas carries the weight of the world on his shoulders.'); await wait(2700, true); if (me !== turn) return;
    line('Every wrong guess tips the scale and throws him off balance.'); lean.v += 16; await wait(2800, true); if (me !== turn) return;
  }
  if (!now) { line('Will he be able to hold it?'); await wait(full ? 1300 : 900, true); if (me !== turn) return; } else $('shout').textContent = '';
  if (fresh && save.play) { line(`Your friend got ${save.play.friend} : ${100 - save.play.friend} on these. Beat that.`); await wait(2600, true); if (me !== turn) return; }
  if (!now && !rush) { await wait(Music.home - 700, true); if (me !== turn) return; } Music.play('game');
  if (!now && !rush) { await wait(30, true); await wait(Music.beat, true); if (me !== turn) return; } // the menu, or the way in, comes with the first beat
  if (fresh && !save.play) { $('shout').textContent = ''; await choose(); if (me !== turn) return; if (done()) { body.classList.remove('intro', 'mid'); lean2(tiltNow()); return finish(); } }
  move(0, 3000); FX.play.whoosh(); settle(); while (cam.a >= .034 && me === turn) await new Promise(r => setTimeout(r, 16)); if (me !== turn) return;
  body.classList.remove('intro', 'mid'); next();
}

// Before a new game, as the main music starts: which questions?
let chosen = null;
function place() { draw(0); root.style.setProperty('--midy', Math.round(Scene.globe[1] - innerHeight / 2) + 'px'); }
function choose() {
  phase = 'choose'; rush = false; daily(); place(); $('modes').hidden = false; ($('modes').querySelector('[aria-pressed=true]') || $('modes').firstChild).focus({ preventScroll: true });
  return new Promise(r => { chosen = id => {
    chosen = null; $('modes').hidden = true; $('shout').textContent = ''; FX.play.lock(); phase = 'rolling'; rush = false;
    if (id === 'daily') { playDaily(); q = byId(save.ids[0]); return r(); }
    if (id !== (save.mode || 'all')) { save.mode = id; save.ids = []; topUp(); store(); } q = byId(save.ids[0]);
    for (const b of $('modes').querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', b.dataset.v === id); r();
  }; });
}
const today = document.createElement('button'); today.type = 'button'; today.className = 'day'; today.onclick = () => { if (chosen) chosen('daily'); };
function daily() { const d = save.daily, mine = d && d.day === L.today() && d.got.length ? d : null, over = mine && (d.got.length >= d.ids.length || L.tilt(d.got, d.ids.length) > 1 + 1e-9), c = over && L.score(d.got, d.ids.length); today.replaceChildren('Daily game', tag('small', over ? `You got ${c} : ${100 - c}. New one at midnight.` : mine ? `Continue at question ${d.got.length + 1} of ${d.ids.length}` : 'Same 5 questions for everyone')); }
$('modes').replaceChildren(today, ...L.MODES.map((m, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.dataset.v = m.id; b.style.setProperty('--k', k); b.setAttribute('aria-pressed', m.id === (save.mode || 'all')); b.onclick = () => { if (chosen) chosen(m.id); }; return b; }), document.createElement('u') /* the wings */, document.createElement('i')); // the last one is the shine on the frame

/* ---------- the end ---------- */
async function finish() {
  const me = ++turn, down = fell(), sum = save.got.reduce((a, b) => a + b, 0), even = !down && sum === N() * 50;
  phase = 'falling'; rush = false; // the ending is never hurried by an earlier tap
  body.classList.add('out'); $('shout').textContent = ''; if (cam.to < 1) { shout2(); if (!down) Music.play('rise'); move(1, 3800); FX.play.whoosh(); settle(); await arrive(); if (me !== turn) return; $('shout').textContent = ''; } if (!down) { Music.play('win'); FX.play.chord(); }
  S.won = !down; end.to = 1; settle(); await wait(500); if (me !== turn) return;
  over(down, even);
}
// What Atlas thinks of you, when he breaks and when he holds: shuffled, none twice before all have been shown, and the same one after a reload.
function jab(won) {
  const all = won ? JABS.win : JABS, key = won ? 'saidWon' : 'saidLost', game = save.ids.join() + save.got.join(); if (save.jab && save.jab.game === game && all[save.jab.k]) return all[save.jab.k];
  let had = Array.isArray(save[key]) ? save[key] : [], left = all.map((x, k) => k).filter(k => !had.includes(k)); if (!left.length) { left = all.map((x, k) => k).filter(k => k !== had[had.length - 1]); had = []; }
  const k = left[Math.floor(Math.random() * left.length)]; save[key] = [...had, k]; save.jab = { game, k }; store(); return all[k];
}
function over(down, even) {
  phase = 'over'; body.classList.remove('reveal', 'moved'); tremble = 0; body.classList.add('over'); $('result').hidden = false; $('result').classList.toggle('won', S.broken < 0);
  const close = L.score(save.got, N()), day = save.play && save.play.day, vs = save.play && save.play.friend, off = 100 - close, n = save.got.filter(g => g === 100).length;
  side('Share'); $('verdict').textContent = even ? 'Dead even.' : day ? `Daily #${day - L.FIRST + 1}` : ''; $('verdict').hidden = !$('verdict').textContent;
  $('tally').textContent = `${close} : ${off}`;
  $('key').textContent = `Points: ${close} close, ${off} off`;
  const jeer = jab(!down), lines = [vs !== undefined && vs !== null ? `Your friend got ${vs} : ${100 - vs}.` : '', jeer, n && !down ? `${n} spot-on guess${n > 1 ? 'es' : ''}.` : ''].filter(Boolean);
  $('means').replaceChildren(...lines.flatMap((x, k) => { const b = x === jeer && document.createElement('b'); if (b) b.textContent = x; return b ? [b] : [x + (lines[k + 1] && lines[k + 1] !== jeer ? '\n' : '')]; }));
  $('fate').textContent = down ? 'The weight was too much to carry.' : 'Atlas managed to hold the world.';
  $('lock').textContent = day ? 'More modes' : 'Play again'; $('lock').disabled = false; $('lock').focus({ preventScroll: true });
  $('say').textContent = `${even ? 'Dead even. ' : ''}${$('key').textContent}. ${lines.join(' ')} ${$('fate').textContent}`;
}

/* ---------- menu ---------- */
function seg(id, items, now, pick) {
  $(id).replaceChildren(...items.map(([v, text]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.v = v; if (now) b.setAttribute('aria-pressed', v === now());
    b.onclick = () => { if (now && v === now()) return; pick(v); if (now) for (const x of $(id).children) x.setAttribute('aria-pressed', x === b); }; return b;
  }));
}
function menu(open) { $('menu').hidden = !open; $('anew').hidden = !!(save.play && save.play.day); /* the daily game has one try */ $('game').inert = open; if (open) { $('menu').scrollTop = 0; $('resume').focus(); } else if (phase === 'play') $('slider').focus({ preventScroll: true }); else $('pause').focus({ preventScroll: true }); }
$('pause').onclick = () => menu(true);
$('resume').onclick = () => menu(false);
seg('howmany', SIZES.map(n => [n, n]), () => save.n, n => { save.n = n; newGame(); });
// A new difficulty keeps what you answered and swaps the questions still to come.
seg('level', [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], () => save.level, v => { if (phase === 'play') shown(); save.level = v; if (phase === 'over') return newGame(); if (save.play) return store(); save.ids.length = save.got.length; topUp(); store(); if (phase === 'play') round(byId(save.ids[save.got.length]), save.got.length); });
// Without adult questions the ones still to come make place for others, and the last mode is only Dark Side.
const grown = q => L.adult(q.a) || L.adult(q.b), modeName = () => { $('modes').querySelector('[data-v=dark]').textContent = save.adult === false ? 'Dark Side' : L.MODES.find(m => m.id === 'dark').name; };
seg('adult', [[true, 'Show'], [false, 'Hide']], () => save.adult !== false, v => {
  save.adult = v; modeName(); const k = save.got.length, now = save.ids[k]; if (v || phase === 'over') return store();
  if (phase === 'play') shown(); save.ids = save.ids.filter((id, i) => i < k || !grown(byId(id))); topUp(); if (!save.ids.length) return newGame(); store(); if (phase === 'play' && save.ids[k] !== now) next();
});
modeName(); seg('answers', [[true, 'Show'], [false, 'Hide']], () => save.answers, v => { save.answers = v; store(); });
seg('sound', [[true, 'On'], [false, 'Off']], () => save.sound !== false, v => { save.sound = v; FX.on = v; store(); wake(); });
seg('music', [[true, 'On'], [false, 'Off']], music, v => { save.music = v; store(); Music.on = v; wake(); tune(); });
// The same switch, always in the corner.
function tune() { $('tune').setAttribute('aria-pressed', music()); for (const b of $('music').children) b.setAttribute('aria-pressed', (b.dataset.v === 'true') === music()); }
$('tune').onclick = () => { [...$('music').children].find(b => (b.dataset.v === 'true') !== music()).click(); }; tune();
/* ---------- input ---------- */
$('lock').onclick = () => { if (phase === 'play') lock(); else if (phase === 'done') next(); else if (phase === 'over') { if (save.play && save.play.day) startOver(); else { newGame(); intro(false); } } else if (phase === 'start') intro(!save.got.length); };
const startOver = () => { newGame(); intro(false, true); };
$('again').onclick = startOver; $('anew').onclick = () => { menu(false); newGame(); }; $('restart').onclick = () => { menu(false); startOver(); };
$('slider').oninput = e => { if (phase === 'play') setStep(+e.target.value); };
// The knob follows the finger.
let held = false;
const drag = e => { const r = $('rail').getBoundingClientRect(); const v = (e.clientX - r.left - r.width / 2) / xAt(3) * 300; if (L.STOPS[L.nearest(v)] !== step) setStep(v); };
$('grab').onpointerdown = e => { if (phase !== 'play') return; held = true; $('grab').setPointerCapture(e.pointerId); drag(e); $('slider').focus({ preventScroll: true }); e.preventDefault(); };
$('grab').onpointermove = e => { if (held && phase === 'play') drag(e); };
$('grab').onpointerup = $('grab').onpointercancel = () => { held = false; };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const open = !$('menu').hidden;
  if (body.classList.contains('intro')) return; if (e.key === 'Escape' && !e.repeat) return menu(!open);
  if (open) { if (e.key === 'Tab') { const all = [...$('menu').querySelectorAll('button')], i = all.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); } } return; }
  if (phase !== 'play') return;
  const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -5, PageUp: 5 }[e.key];
  if (by) { e.preventDefault(); setStep(L.STOPS[clamp(L.nearest(step) + by, 0, L.STOPS.length - 1)]); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); setStep(e.key === 'Home' ? -300 : 300); }
  else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON' && !e.repeat) { e.preventDefault(); lock(); }
});

FX.on = save.sound !== false; Music.on = music();
// A link from a friend starts their game. Left open over midnight, yesterday's daily game is over.
{ const f = L.unlink(location.hash), ids = f && f.ids.filter(id => byId(id) && !(save.adult === false && grown(byId(id)))); if (ids && ids.length) { S.broken = -1; Object.assign(save, { play: { friend: f.close }, ids, got: [], dir: 1 }); store(); } if (f) history.replaceState(null, '', location.pathname + location.search); }
addEventListener('hashchange', () => { if (L.unlink(location.hash)) location.reload(); });
if (!save.ids.length || save.ids.length < N() || done() || save.ids.some(x => !byId(x)) || save.play && save.play.day && save.play.day !== L.today()) newGame(); else next();
opening();
lean.a = lean.to; crack.a = crack.to; requestAnimationFrame(frame);
})();
