/* One painting, seen from closer and closer: a golden scale on an altar, in a hall, in a temple, on a mountain,
   on the world that Atlas carries. The camera pulls back through all of it and returns.
   Atlas himself is repainted from a picture the owner supplied. The rest, all public domain, repainted for this game: the temple after Frederic Edwin Church, its
   mountain after Francisco de Goya and Carl Rottmann (The Metropolitan Museum of Art), the pit after Thomas Moran (Smithsonian American Art Museum).
   The world is painted from Natural Earth's relief maps. The hall and the scale were made for the game. */
window.Scene = (function () {
  'use strict';
  let last = null, lastAt = 0, still0 = '', pose = '', whole = false; // see draw()
  const cv = document.getElementById('sky'), rest = document.createElement('canvas'), rg = rest.getContext('2d'), film = document.createElement('canvas'), fg = film.getContext('2d'), RAD = Math.PI / 180, still = matchMedia('(prefers-reduced-motion:reduce)');
  let g = cv.getContext('2d');
  const C = { ink: '#3b210c', bronze: '#7d5122', gold: '#d9a94e', ivory: '#fffaf0', line: '#5a3412' };
  const pics = {}, ready = ['hall', 'temple', 'peak', 'globe', 'abyss', 'abyssp', 'ground', 'shade', 'titan', 'arm', 'column', 'beam', 'pan', 'shrine', 'altarw', 'altarp', 'iron', 'iron2', 'gild', 'gild2', 'sun', 'medal', 'dove0', 'dove1', 'dove2'].map(n => new Promise(r => { const i = new Image(); i.onerror = r; const show = () => { pics[n] = i; last = null, still0 = ''; r(); }; i.onload = () => i.decode ? i.decode().then(show, show) : show(); i.src = 'data:image/webp;base64,' + window.PICS[n]; })), ok = i => i; // unpacked before it is needed, so nothing stalls the first time it comes into view
  const mix = (a, b, t) => a + (b - a) * t, ramp = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // Everything that moves. The game sets these; draw() only paints them.
  const s = { cam: 0, end: 0, lean: 0, crack: 0, beam: 0, shake: 0, calm: 0, broken: -1, side: 1, flash: 0, bits: [], near: 1, lift: 0, won: false };
  let W = 0, H = 0, D = 1, cx = 0, slab = 0, o = null, u = 1, HW = 1, HH = 1, TW = 1, PW = 1, GR = 1, G = [0, 0], F = [0, 0], zo = .01, ze = .005;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const M = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; // the altar's place on the screen: its scale and where its top is

  // The top of the altar is (0,0). Everything around it is measured from there, in the pixels of the closest view.
  // Atlas and the world use the units of the old print: the world's centre is (860,110), its radius 495. Atlas is placed in the pixels of his own picture: V and N turn them into those.
  const X = x => G[0] + (x - 860) * u, Y = y => G[1] + (y - 110) * u;
  const V = x => X(x + 340), N = y => Y(y + 60);
  function size(q) {
    o = q; ({ cx, slab } = q); W = innerWidth; H = innerHeight; { const r = devicePixelRatio || 1; D = r / Math.max(1, Math.round(r * Math.max(W < 700 || H <= 480 ? 1.4 : 2, Math.sqrt(W * H / 800000)))); } /* one dot: a whole number of real pixels */ const cw = Math.ceil(W * D), ch = Math.ceil(H * D); if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; } cv.style.width = cw / D + 'px'; cv.style.height = ch / D + 'px'; last = null, still0 = ''; torn.clear();
    HH = Math.max(H * 1.76, W * 1.6, (H - slab) / .4); HW = HH / .9; TW = HW * 3; PW = TW * 2; GR = PW * 2; G = [-.06 * GR, .28 * GR]; u = GR / 495; F = [V(600), N(1215)];
    zo = Math.min(.765 * H / (1655 * u), W * .985 / (GR * 2)); tiny = H <= 480 || W < 340 && H <= 600 ? 2 : W < 340 ? 1 : 0; ze = halo()[2] * [.93, .96, .78][tiny] / GR; /* at the end he carries the score instead of the world, so both are about the same size */
  }
  // The light the result is written in.
  const halo = () => H <= 480 || W >= 700 && H <= 580 ? [W / 2, H * .43, H * .36] : [W / 2, H * .37, Math.min(W * .455, H * .25)];
  let tiny = 0;
  const zAt = a => Math.exp(a * Math.log(mix(zo, ze, s.end)));
  function camera() {
    const c = s.cam, z = zAt(c), zf = zAt(1), t = 1 - (1 - c) ** 1.7, j = s.shake, ex = W / 2 + (W < H ? 0 : H * .03) * (1 - s.end) - G[0] * zf, ey = mix(H * .89 - F[1] * zf, halo()[1] + halo()[2] * [.17, .22, .32][tiny] - G[1] * zf, s.end); /* held low, clear of the words */
    M.a = M.d = z; M.e = mix(cx, ex, t) + (Math.random() - .5) * j; M.f = mix(slab, ey, t) + (Math.random() - .5) * j;
  }
  const use = () => g.setTransform(M.a * D, 0, 0, M.a * D, M.e * D, M.f * D), flat = () => g.setTransform(D, 0, 0, D, 0, 0);
  // Dots stay square when a picture is drawn larger than it is; only a picture drawn smaller is averaged.
  for (const c of [g, fg, rg]) { const plain = c.drawImage.bind(c); c.drawImage = (i, ...a) => { const t = c.getTransform(), k = a.length > 4 ? a[6] / a[2] : (a[2] || i.width) / i.width; c.imageSmoothingEnabled = Math.hypot(t.a, t.b) * k < 1; c.imageSmoothingQuality = 'high'; plain(i, ...a); }; }
  const poly = (c, p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); g.fill(); };

  /* ---------- the places ---------- */
  // Each picture holds the one before it. It is gone before its edge could show. (ax, ay): where the altar is in it.
  const seen = (i, w) => { const c = Math.min(w * M.a / W, w * i.height / i.width * M.a / H); return c > 60 ? 0 : ramp(c, 1, 1.36); };
  // Does it hide everything behind it? Then nothing behind it is painted. Their edges are soft, so only the solid middle counts.
  const hall1 = () => M.e - HW * .438 * M.a <= -4 && M.e + HW * .438 * M.a >= W + 4 && M.f - HH * .531 * M.a <= -4 && M.f + HH * .331 * M.a >= H + 4; // the hall: a rectangle
  const temple1 = () => { const w = TW, h = w * pics.temple.height / pics.temple.width, x = M.e + (.5 - .575) * w * M.a, y = M.f + (.5 - .47) * h * M.a; return (Math.max(x, W - x) / (w * M.a * .41)) ** 2 + (Math.max(y, H - y) / (h * M.a * .41)) ** 2 < 1; }; // the temple: an oval
  const peak1 = () => { const w = PW * 1.5, h = w * pics.peak.height / pics.peak.width; return M.e - w * .4496 * M.a <= -4 && M.e + w * .5504 * M.a >= W + 4 && M.f - h * .4394 * M.a <= -4 && M.f + h * .5606 * M.a >= H + 4; };
  function place(i, w, ax, ay, top) {
    if (!ok(i)) return; const h = w * i.height / i.width, a = seen(i, w); if (a <= 0) return;
    const real = g; if (a < 1) { sheet(); g = fg; use(); } g.drawImage(i, -w * ax, -h * ay, w, h); if (top && ok(pics.shrine)) g.drawImage(pics.shrine, w * (.24792 - ax), w * .31542 - h * ay, w * .34333, w * .19375); /* the temple up there, sharper */ if (a < 1) { g = real; dissolve(a); }
  }
  // One picture gives way to the next as a whole.
  const sheet = () => { if (film.width !== cv.width || film.height !== cv.height) { film.width = cv.width; film.height = cv.height; } fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, film.width, film.height); };
  function dissolve(a) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a; g.drawImage(film, 0, 0); g.globalAlpha = 1; use(); }

  // The pit he is held in. It is fixed to his feet and pulls back with everything else.
  let plate = null; // where the top of the platform is on the screen
  function pit() {
    const i = W / H < .8 ? pics.abyssp : pics.abyss, a = ramp(s.cam, .5, .6); if (!ok(i) || a <= 0) return void (plate = null); const k = Math.max(W / i.width, H / i.height) * Math.max(1, M.a / zo), fx = M.e + V(600) * M.a, fy = M.f + F[1] * M.a, iw = i.width * k, ih = i.height * k;
    flat(); const x = clamp(fx - iw / 2, W - iw, 0), y = clamp(fy - ih * .87, H - ih, 0), d = i === pics.abyss ? [320.5, 315, 113, 23] : [149.5, 531.5, 111, 26.5]; g.drawImage(i, x, y, iw, ih); plate = [x + (d[0] - d[2]) * k, y + (d[1] - d[3]) * k, d[2] * 2 * k, d[3] * 2 * k]; use();
  }

  // The sun finds him down there: one clean shaft, cut sharp, and two doves that follow it.
  function sunbeam(front) {
    const a = ramp(s.cam, .8, .97) * (1 - s.end * (front ? 1 : .45)) * (s.broken < 0 ? 1 : Math.max(.35, 1 - s.broken)); if (a <= 0) return; flat(); const fx = M.e + V(600) * M.a, fy = M.f + N(1240) * M.a, k = H * .5, tx = fx - Math.min(W * .62, H * .5), top = -20; g.save();
    for (const [w0, w1, c] of front ? [[.05, .20, 'rgba(255,231,149,.16)']] : [[.17, .54, 'rgba(255,231,149,.30)'], [.115, .40, 'rgba(255,238,170,.40)'], [.05, .22, 'rgba(255,248,220,.62)']]) { g.globalAlpha = a; poly(c, [[tx - w0 * k, top], [tx + w0 * k, top], [fx + w1 * k, fy], [fx - w1 * k, fy]]); { g.fillStyle = c; g.beginPath(); g.ellipse(fx, fy, w1 * k, w1 * k * .13, 0, 0, Math.PI); g.fill(); } }
    g.restore(); use();
  }
  // He held it: the light comes down over the score too, and moves slowly across it.
  function glory(now) {
    const e = s.won ? s.end : 0; if (e <= .01) return; flat(); const [hx, hy, R] = halo(), k = still.matches ? 0 : now / 1000, sway = Math.sin(k * .55) * R * .3, tx = hx - R * 1.15 + sway * .5, top = -20, by = M.f + N(1240) * M.a, to = mix(top, by, e), bx = hx + R * .55 + sway * 1.5;
    g.save(); g.beginPath(); g.rect(0, 0, W, e > .99 ? H : to); g.clip();
    for (const [w0, w1, c, p] of [[.32, 1.0, 'rgba(255,230,150,.11)', 0], [.21, .66, 'rgba(255,229,146,.13)', 1.7], [.09, .30, 'rgba(255,226,136,.18)', 3.1]]) { g.globalAlpha = e * (.82 + .18 * Math.sin(k * 1.1 + p)); poly(c, [[tx - w0 * R, top], [tx + w0 * R, top], [bx + w1 * R, by], [bx - w1 * R, by]]); if (e > .99) { g.save(); g.beginPath(); g.rect(0, by, W, H); g.clip(); g.beginPath(); g.ellipse(bx, by, w1 * R, w1 * R * .13, 0, 0, Math.PI); g.fill(); g.restore(); } }
    g.restore(); use();
  }
  // Their wings are pieces of their own and turn at the shoulder, so every beat is one unbroken movement; between beats they glide.
  function doves(now) {
    const e = s.won ? s.end : 0, a = ramp(s.cam, .9, 1) * (s.won ? 1 : 1 - s.end), [hx, hy, R] = halo(); if (a <= 0 || !ok(pics.dove0) || !ok(pics.dove1) || !ok(pics.dove2)) return; flat();
    const k = still.matches ? 0 : now / 1000, fx = M.e + V(600) * M.a, tx = fx - Math.min(W * .62, H * .5), slim = W < 700, rx = slim ? W * .13 : H * .105;
    for (const [p, v, y, dx, z] of [[.6, .42, slim ? .222 : .135, 0, .13], [3.5, .36, slim ? .30 : .235, slim ? .02 : -.05, .1]]) {
      const t = p + k * v, cx = Math.max(rx + W * .05, tx + (fx - tx) * (y + dx) * 1.05), x = mix(cx + Math.cos(t) * rx, hx + Math.cos(t) * R * .92, e), yy = mix(H * (y + .022 * Math.sin(t * 2) + .008 * Math.sin(k * 1.3 + p)), Math.max(H * z * .32, hy - R * (.80 + .2 * Math.sin(t) ** 2)) + R * .05 * Math.sin(t * 2), e), /* round the top of the score once he has held it */ face = Math.tanh(-Math.sin(t) * 3.2);
      const beat = k * 8.2 + p * 2, amp = .22 + .78 * ramp(Math.sin(t * 2.3 + p), -.55, .35), f = Math.sin(beat), lift = .74 + .44 * amp * f, w = H * z * (slim ? .92 : 1.1), q = w / 420;
      g.save(); g.globalAlpha = a; g.translate(x, yy - f * amp * w * .035); g.scale(face * q, q); g.rotate(-.10 - .07 * Math.cos(t * 2) - .03 * f * amp); g.translate(-200, -190);
      const wing = (i, px, py, h, lean) => { g.save(); g.translate(px, py); g.transform(1.12, 0, lean, h * 1.3, 0, 0); g.translate(-px, -py); g.drawImage(i, 0, 0, 420, 340); g.restore(); };
      wing(pics.dove2, 206, 186, lift * .94, .62 - .60 * lift); g.drawImage(pics.dove0, 0, 0, 420, 340); wing(pics.dove1, 192, 192, lift, .50 - .55 * lift); g.restore();
    }
    use();
  }

  /* ---------- Atlas and the world ---------- */
  const MAIN = [[872, -385], [842, -310], [902, -226], [856, -138], [928, -52], [872, 36], [930, 130], [884, 222], [922, 318], [880, 420]];
  const CRACK = [[0, MAIN], [.1, [[842, -310], [770, -262], [778, -214], [700, -170]]], [.22, [[902, -226], [972, -190], [964, -136], [1050, -96], [1056, -30]]], [.36, [[856, -138], [770, -96], [776, -30], [690, 20], [700, 90], [610, 130]]], [.5, [[928, -52], [1010, -6], [1002, 60], [1100, 110], [1090, 190]]], [.42, [[800, 540], [768, 640], [806, 720], [742, 810], [640, 930]]], [.6, [[806, 720], [868, 760], [858, 830]]], [.66, [[872, 36], [800, 84], [810, 160], [742, 220]]], [.7, [[640, 930], [655, 1060], [610, 1150], [640, 1230], [600, 1310]]], [.78, [[1139, 536], [1150, 606], [1118, 665], [1080, 690]]], [.8, [[930, 130], [1010, 210], [1000, 300], [1080, 350]]]];
  const torn = new Map(); let edge = null; // edge: the last shape drawn, see broken()
  function crackLine(p, f, w) { // a split, drawn as far as it has come; its shape is kept until it grows
    if (f <= 0) return; f = Math.min(1, f); const old = torn.get(p); if (old && old[0] === f) { for (const [c, path] of old[1]) { g.fillStyle = c; g.fill(edge = path); } return; } const made = []; torn.set(p, [f, made]); const L = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])); let left = L.reduce((a, b) => a + b, 0) * Math.min(1, f); const pts = [p[0]];
    for (let i = 0; i < L.length && left > 0; i++) { const t = Math.min(1, left / L[i]); pts.push([mix(p[i][0], p[i + 1][0], t), mix(p[i][1], p[i + 1][1], t)]); left -= L[i]; }
    for (let i = pts.length - 1; i > 0; i--) { const [a, b] = pts[i - 1], [c, d] = pts[i], j = t => Math.sin((a + c) * 7.3 + (b + d) * 3.1 + t * 19) * .13; pts.splice(i, 0, ...[.27, .52, .78].map(t => [mix(a, c, t) - (d - b) * j(t), mix(b, d, t) + (c - a) * j(t)])); } // torn, not ruled
    const n = pts.length - 1; for (const [col, k, dx] of [['rgba(255,233,180,.38)', 1, w * .3], ['#1a100e', 1, 0]]) { const A = [], B = []; pts.forEach((q, i) => { const o = (w * (1 - .82 * i / n) * (i % 4 === 2 ? 1.35 : .85) * (i === n ? .15 : 1)) * k; A.push([X(q[0] - o + dx), Y(q[1])]); B.unshift([X(q[0] + o + dx), Y(q[1])]); }); const path = new Path2D(); A.concat(B).forEach((q, i) => path[i ? 'lineTo' : 'moveTo'](q[0], q[1])); path.closePath(); made.push([col, path]); g.fillStyle = col; g.fill(edge = path); }
  }
  function world() { const r = GR * 1.004; if (ok(pics.globe)) g.drawImage(pics.globe, G[0] - r, G[1] - r, r * 2, r * 2); }
  // Under the world his bent arm reaches up to it; under the score, which hangs lower, it comes down again. `arm` holds that arm in four steps, from down to nearly up.
  const poses = []; const reach = () => Math.round((1 - s.end) * 4);
  function posed() {
    const k = reach(); if (k === 4 || !ok(pics.arm) || !ok(pics.titan)) return pics.titan; if (poses[k]) return poses[k];
    const c = poses[k] = document.createElement('canvas'), x = c.getContext('2d'), w = pics.arm.width / 4, h = pics.arm.height; c.width = pics.titan.width; c.height = pics.titan.height; x.drawImage(pics.titan, 0, 0); x.clearRect(496, 176, w, h); x.drawImage(pics.arm, k * w, 0, w, h, 496, 176, w, h); return c;
  }
  function atlas() { if (ok(pics.titan)) g.drawImage(posed(), V(90), N(150), 820 * u, 1112 * u); }
  // The chains that hold him down: from the iron on his wrists and ankle to rings in the stone.
  const RING = [[80, 1190], [985, 1200], [215, 1300]], HOLD = [[196, 302, 0], [799, 489, 1], [470, 1016, 2]];
  function link(x, y, a, l, flatOn, metal = 'iron') { const i = pics[flatOn ? metal : metal + '2']; if (!ok(i)) return; l *= flatOn ? 1.72 : 1.5; const h = l * i.height / i.width; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(i, -l / 2, -h / 2, l, h); g.restore(); }
  function chains(k) {
    const f = .8 * u;
    for (const [x, y] of RING) { g.fillStyle = 'rgba(10,6,3,.55)'; g.beginPath(); g.ellipse(V(x), N(y + 7), 44 * f, 13 * f, 0, 0, 7); g.fill(); link(V(x), N(y), Math.PI / 2, 46 * f, 1); }
    for (let [x, y, r] of HOLD) {
      if (r === 1) { const d = 1 - reach() / 4; x += 13 * d; y += 27 * d; }
      const x0 = V(x) - k * (N(y) - F[1]), y0 = N(y), x1 = V(RING[r][0]), y1 = N(RING[r][1] - 12), L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(L / (33 * f))), sag = L * .055, at = t => [mix(x0, x1, t), mix(y0, y1, t) + sag * 4 * t * (1 - t)];
      for (let i = 0; i < n; i++) { const [a, b] = at(i / n), [c, d] = at((i + 1) / n); link((a + c) / 2, (b + d) / 2, Math.atan2(d - b, c - a), Math.hypot(c - a, d - b), i % 2 === 0); }
    }
  }
  const crack = ([from, p]) => crackLine(p, from ? (s.crack - from) / .3 : s.crack * 1.05, from ? 7.5 : 12), cracks = w => { for (const c of CRACK) if ((c[1][0][1] > 440) === (w === 2)) crack(c); };
  // The rock he stands on comes up through the platform. It is as wide as the platform allows; only the shadow under him is measured from him.
  function ground() {
    if (plate && ok(pics.ground)) { flat(); g.drawImage(pics.ground, ...plate); use(); } if (M.a * GR > 12 * Math.max(W, H)) return; if (ok(pics.shade)) g.drawImage(pics.shade, V(282), N(1154), 648 * u, 85 * u);
  }
  function medal() { if (s.end <= .01 || !ok(pics.medal)) return; const [x, y, R] = halo(); g.save(); flat(); g.globalAlpha = s.end; g.drawImage(pics.medal, x - R * 1.13, y - R * 1.13, R * 2.26, R * 2.26); g.restore(); }
  function titan() {
    if (M.a * GR > 12 * Math.max(W, H)) return; g.save();
    const a = s.lean * RAD * ramp(s.cam, .75, 1) * (s.broken < 0 ? 1 - s.end : 1), k = Math.tan(a); // his feet stay on the stone: he bends over them, and the world rolls with him
    if (s.broken < 0) {
      g.save(); g.translate(G[0] + k * (F[1] - G[1]), G[1]); g.rotate(a); g.translate(-G[0], -G[1]); world(); if (s.cam > .75) cracks(1); g.restore(); medal();
      g.save(); g.transform(1, 0, -k, 1, k * F[1], 0); atlas(); if (s.cam > .75) cracks(2); g.restore(); chains(k);
    } else { g.translate(F[0], F[1]); g.rotate(a); g.translate(-F[0], -F[1]); broken(); } g.restore();
  }

  // When he breaks: the world and the man come apart along their cracks.
  const mid = [928, -52], acr = [[300, 40], [520, 100], [700, 20], [860, -70], mid], acl = [mid, [1080, 10], [1200, -40], [1420, 40]], top = MAIN.slice(0, 5), low = MAIN.slice(4).concat([[880, 640]]);
  const SHARD = [
    [world, [...top, ...acr.slice(0, 4).reverse(), [300, -460], [872, -460]], -1, -.5, -.55], [world, [...top, ...acl.slice(1), [1420, -460], [872, -460]], 1, -.55, .6], [world, [...low, [300, 640], ...acr.slice(0, 4)], -.55, .1, -.35], [world, [...low, [1420, 640], ...acl.slice(1).reverse()], .7, .05, .45],
    [atlas, [[250, 100], [1500, 100], [1500, 900], [760, 900], [640, 930], [560, 880], [250, 880]], -.25, -.1, -.3], [atlas, [[250, 880], [560, 880], [640, 930], [650, 1060], [600, 1460], [250, 1460]], -.35, .25, -.2], [atlas, [[640, 930], [760, 900], [1500, 900], [1500, 1460], [600, 1460], [650, 1060]], .3, .3, .25]];
  // Once: each piece's middle, how far it reaches, and which cracks run over it.
  const box = (p, m) => [Math.min(...p.map(q => q[0])) - m, Math.min(...p.map(q => q[1])) - m, Math.max(...p.map(q => q[0])) + m, Math.max(...p.map(q => q[1])) + m];
  for (const x of SHARD) { const p = x[1], m = [0, 1].map(i => p.reduce((a, q) => a + q[i], 0) / p.length), A = box(p, 0); x.push(m, Math.max(...p.map(q => Math.hypot(q[0] - m[0], q[1] - m[1]))), CRACK.filter(([, c]) => { const B = box(c, 45); return A[0] < B[2] && B[0] < A[2] && A[1] < B[3] && B[1] < A[3]; })); }
  function broken() {
    const t = s.broken, end = CRACK.filter(c => !c[0] || s.crack > c[0]).pop(); /* the one drawn last: its outline is traced too */ for (const [paint, p, vx, vy, vr, m, far, mine] of SHARD) {
      const x = X(m[0]), y = Y(m[1]); g.save(); g.translate(x + vx * t * 420 * u + s.side * t * 120 * u, y + (vy * t * 520 + t * t * 1500) * u); g.rotate(vr * t * 1.3);
      { const T = g.getTransform(), d = (far + 20) * u * Math.hypot(T.a, T.b); if (T.e + d < 0 || T.f + d < 0 || T.e - d > cv.width || T.f - d > cv.height) { g.restore(); continue; } } // it has fallen out of sight
      g.translate(-x, -y); g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1]))); g.closePath(); g.save(); g.clip(); edge = null; paint(); for (const c of mine) if (c !== end) crack(c); crack(end); g.lineJoin = 'round'; g.lineWidth = 13 * u; g.strokeStyle = '#1a100e'; if (edge) g.stroke(edge); else g.stroke(); g.restore(); g.restore();
    }
  }


  /* ---------- the scale on its altar ---------- */
  // The sun cut into its front. It fades while the slider is there, so nothing sits behind the words.
  function sun(a) {
    if (a <= 0 || !ok(pics.sun)) return; const r = Math.min(o.aw * .15, o.ah * .23) * 1.12; g.save(); g.globalAlpha *= a; g.drawImage(pics.sun, -r, o.ah * .44 - r, r * 2, r * 2); g.restore();
  }
  function altar() {
    const w = o.aw, h = o.ah; g.fillStyle = 'rgba(30,16,6,.5)'; g.beginPath(); g.ellipse(0, h - 2, w * .6, w * .055, 0, 0, 7); g.fill(); const i = W < 700 ? pics.altarp : pics.altarw; if (!ok(i)) return;
    { const k = i.width / (w + 48), a = 52 * k, b = 70 * k, H1 = h + 24; g.drawImage(i, 0, 0, i.width, a, -w / 2 - 24, -8, w + 48, 52); g.drawImage(i, 0, a - 1, i.width, i.height - a - b + 2, -w / 2 - 24, 43.5, w + 48, H1 - 122 + 1); g.drawImage(i, 0, i.height - b, i.width, b, -w / 2 - 24, H1 - 78, w + 48, 70); } sun(ramp(s.cam / Math.max(1e-6, Math.log(.78) / Math.log(zo)), .3, 1));
  }
  function chain(x0, y0, x1, y1) { const l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(l / 9)), a = Math.atan2(y1 - y0, x1 - x0); for (let i = 0; i < n; i++) { const t = (i + .5) / n; link(mix(x0, x1, t), mix(y0, y1, t), a, l / n, i % 2 === 0, 'gild'); } }
  function scale() {
    const { by, arm, pw, lift } = o, a = s.beam * RAD, i = pics.column, h = by + 26, w = Math.min(h * .275, 92), co = Math.cos(a), si = Math.sin(a), bw = arm * 2 / .955, bh = bw * 190 / 1500; if (!ok(i) || !ok(pics.pan) || !ok(pics.beam)) return;
    g.fillStyle = 'rgba(70,36,8,.35)'; g.beginPath(); g.ellipse(6, 1, w * .62, 5, 0, 0, 7); g.fill(); g.drawImage(i, -w / 2, -h, w, h);
    if (o.tops) [-1, 1].forEach((m, k) => { const y = m * arm * si, to = y - o.tops[k] - (s.lift || 0) * (k ? .82 : 1) - 16; if (to > -by + y) chain(m * arm, -by + y, m * arm, to); });
    else for (const m of [-1, 1]) { const x = m * arm * co, y = m * arm * si, top = -by + y + bh * .2, py = -lift + y, ph = pw * 150 / 900; g.fillStyle = 'rgba(70,36,8,.28)'; g.beginPath(); g.ellipse(x, 1, pw * .4, 4, 0, 0, 7); g.fill(); for (const e of [-.96, -.25, .25, .96]) chain(x, top, x + e * pw / 2, py + 1); g.drawImage(pics.pan, x - pw / 2, py - ph * .27, pw, ph); }
    g.save(); g.translate(0, -by); g.rotate(a); g.drawImage(pics.beam, -bw / 2, -bh * .55, bw, bh); g.restore();
  }
  // The shaft of light, falling from high on the left onto the scale. An equal guess makes it brighter.
  function shaft(now, m) {
    let k = HW / 1500, x = -190 * k, y = -HH * .62, a = .78 + .05 * Math.sin(now / 2600) + s.calm * .34; a *= m; g.save(); g.globalCompositeOperation = 'screen';
    const w = o.aw; for (const [top, foot, c] of [[.05, .46, .10], [.03, .33, .12], [.015, .19, .14]]) poly(`rgba(255,231,149,${c * Math.min(1.6, a)})`, [[x - w * top, y], [x + w * top, y], [w * foot, 6], [-w * foot, 6]]);
    g.restore();
  }

  /* ---------- all of it ---------- */
  const motes = Array.from({ length: 26 }, (_, i) => ({ x: (i * .618) % 1, y: (i * .377) % 1, q: 1 + i % 3, p: i }));
  function draw(now, dt) {
    if (!W) return; camera();
    { const now2 = [M.a, M.e, M.f, s.beam, s.lean, s.crack, s.end, s.flash, s.calm, s.lift]; if (last && !s.bits.length && s.cam < .5 && now - lastAt < 90 && now2.every((v, i) => Math.abs(v - last[i]) < 5e-5)) return; last = now2; dt = Math.min(.1, (now - lastAt) / 1000); lastAt = now; } // nothing moves but the light: a few pictures a second are enough
    const z = M.a, back = () => { flat(); g.fillStyle = '#6b6257'; g.fillRect(0, 0, W, H); use(); pit(); sunbeam(false); ground(); }, him = () => { titan(); sunbeam(true); };
    // The hall, with the altar and the scale in it, is one picture and follows the same rule as the others.
    const near = s.near = ramp(Math.min(HW * z / W, HH * z / H), 1, 1.36), room = near === 1 && ok(pics.hall) && hall1(), front = room || ok(pics.temple) && seen(pics.temple, TW) === 1 && temple1(), far = front || ok(pics.peak) && seen(pics.peak, PW * 1.5) === 1 && peak1();
    // Fully pulled back, only he moves: the pit, the light and his shadow are painted once and kept.
    const key = s.cam === 1 && s.broken < 0 && s.shake === 0 ? M.e + ' ' + M.f + ' ' + s.end : '';
    if (far) { whole = false; still0 = ''; use(); }
    else if (key) {
      g.setTransform(1, 0, 0, 1, 0, 0); if (key !== still0) whole = false; if (key !== still0 || rest.width !== cv.width || rest.height !== cv.height) { rest.width = cv.width; rest.height = cv.height; const real = g; g = rg; back(); g = real; }
      still0 = key; const now3 = s.lean + ' ' + s.crack, calm = now3 === pose; pose = now3;
      const all = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(rest, 0, 0); use(); him(); };
      if (!calm) { whole = false; all(); } // and when he stands still too, the lot is one picture (kept in film, which only the zoom needs)
      else { if (!whole) { whole = true; sheet(); const real = g; g = fg; all(); g = real; } g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(film, 0, 0); use(); }
    } else { still0 = ''; whole = false; back(); him(); }
    if (!front) place(pics.peak, PW * 1.5, .4496, .4394, 1); if (!room) place(pics.temple, TW, .575, .47);
    if (near > 0) {
      const real = g; if (near < 1) { sheet(); g = fg; use(); }
      if (ok(pics.hall)) g.drawImage(pics.hall, -HW / 2, -HH * .6, HW, HH); { const a = o.quiet * (1 - ramp(s.cam, .02, .3)); if (a > 0) { g.save(); flat(); g.fillStyle = `rgba(18,10,18,${a})`; g.fillRect(0, 0, W, H); g.restore(); } } /* the room steps back while you guess */ altar(); if (!o.tops || s.cam > .1) shaft(now, 1); scale(); if (!o.tops || s.cam > .1) shaft(now, .22);
      if (near < 1) { g = real; dissolve(near); }
    }
    if (s.cam > .35 && s.broken < 0) { const r = 26 + 5 * Math.sin(now / 300), q = g.createRadialGradient(0, 0, 0, 0, 0, r / z); q.addColorStop(0, 'rgba(255,253,235,.95)'); q.addColorStop(.25, 'rgba(255,238,170,.5)'); q.addColorStop(1, 'rgba(255,230,150,0)'); g.globalAlpha = (1 - near) * ramp(s.cam, .35, .5) * (1 - ramp(s.cam, .9, 1) * .5); g.fillStyle = q; g.fillRect(-r / z, -r / z, 2 * r / z, 2 * r / z); g.globalAlpha = 1; } /* where the hall is */
    if (s.cam > .97 && s.end < .1 && s.broken < 0 && !still.matches && Math.random() < dt * 5) { const a = (Math.random() - .5) * 1.7, p = at(G[0] + Math.sin(a) * GR * .97, G[1] + Math.cos(a) * GR * .97); s.bits.push({ x: p[0], y: p[1], vx: (Math.random() - .5) * 20, vy: 0, vr: (Math.random() - .5) * 9, q: 1 + Math.random() * H * .004, t: 0, c: ['#6b5238', '#8a6f4e', '#3a2c20'][Math.random() * 3 | 0] }); } /* the world crumbles in his hands */
    flat(); if (!still.matches) for (const m of motes) { const y = ((m.y + now / 1000 * (.005 + m.q * .002)) % 1 + 1) % 1, x = m.x * W + Math.sin(now / 2300 + m.p) * 14; g.globalAlpha = (.3 + .3 * Math.sin(now / 900 + m.p * 2)) * (y * H > M.f && s.cam < .2 ? 0 : 1); g.fillStyle = '#fff6d2'; g.fillRect(x, y * H, 1 / D, 1 / D); } g.globalAlpha = 1;
    if (s.broken >= 0) medal(); glory(now); doves(now); flat();
    for (const b of s.bits) { b.t += dt; b.vy += 1100 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.save(); g.translate(b.x, b.y); g.globalAlpha = Math.min(1, Math.max(0, 5 - b.t)); g.rotate(b.t * b.vr); for (const [c, k] of [['#1a100e', 1.45], [b.c, .85]]) poly(c, [[-b.q * k, -b.q * k * .5], [b.q * k * .7, -b.q * k], [b.q * k, b.q * k * .6], [-b.q * k * .3, b.q * k]]); g.restore(); } s.bits = s.bits.filter(b => b.y < H + 40 && b.t < 5);
    if (s.flash > .01) { g.fillStyle = `rgba(255,252,240,${s.flash * .85})`; g.fillRect(0, 0, W, H); }
  }
  // Every place painted once, unseen, while the game loads. The first time costs the most, and it must not fall in the middle of the zoom.
  function warm() { const c = s.cam; for (const x of [0, .11, .4, .6]) { s.cam = x; last = null; draw(lastAt + 1, 0); } s.cam = c; last = null; still0 = ''; }
  const at = (x, y) => [M.a * x + M.e, M.d * y + M.f];
  // Dust and chips, from a spot near the altar or, with `far`, from the world he carries.
  function debris(n, x, y, far) { const p = far ? at(G[0] + x * GR, G[1] + y * GR) : at(x, y); for (let i = 0; i < n; i++) s.bits.push({ x: p[0] + (Math.random() - .5) * 70, y: p[1] + Math.random() * 20, vx: (Math.random() - .5) * 320, vy: -40 - Math.random() * 240, r: 0, vr: (Math.random() - .5) * 12, q: 2 + Math.random() * 4.5, t: 0, c: [C.ivory, C.gold, C.bronze][i % 3] }); }
  // How far to pull back to see the scale in its hall, on the camera's own 0 to 1.
  return { s, M, size, draw, warm, debris, at, ready: Promise.all(ready), get hall() { return Math.log(.78) / Math.log(zo); }, get halo() { return halo(); }, get globe() { return [...at(...G), GR * M.a * 2]; } }; // globe: its middle and width on the screen
})();
