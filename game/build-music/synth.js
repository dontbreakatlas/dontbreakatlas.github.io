/* The score. build.js turns it into the small sound files the game plays: angels, a harp and bells, and an old game console.
   Everything is in D, like the sounds in fx.js. Written for this game. */
window.Music = (function () {
  'use strict';
  const hz = m => 440 * 2 ** ((m - 69) / 12), LOUD = .8;
  const CH = { D: [50, 57, 62, 66, 69], A: [45, 57, 61, 64, 69], Bm: [47, 54, 62, 66, 71], G: [43, 55, 59, 62, 67], Em: [40, 55, 59, 64, 67], As: [45, 57, 62, 64, 69] };

  // Everything one context needs once: the way out, a cathedral, a console's thin square, and noise.
  const kits = new WeakMap();
  function kit(ac) {
    let k = kits.get(ac); if (k) return k; const rate = ac.sampleRate, buf = (n, sec, f) => { const b = ac.createBuffer(n, sec * rate, rate); for (let c = 0; c < n; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = f(i / rate, i); } return b; };
    const out = ac.createGain(), tame = ac.createDynamicsCompressor(), room = ac.createConvolver(), wet = ac.createGain(); out.gain.value = LOUD; tame.threshold.value = -14; tame.ratio.value = 5; tame.attack.value = .008; tame.release.value = .25;
    let low = 0; room.buffer = buf(2, 3.2, t => { low += ((Math.random() * 2 - 1) - low) * (.5 * Math.exp(-t) + .06); return low * Math.min(1, t * 90) * Math.exp(-t * 1.75); }); wet.gain.value = .8; room.connect(wet).connect(out); out.connect(tame).connect(ac.destination);
    const pulse = d => { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let i = 1; i < n; i++) re[i] = 2 / (i * Math.PI) * Math.sin(i * Math.PI * d); return ac.createPeriodicWave(re, im); };
    kits.set(ac, k = { out, room, noise: buf(1, 1.5, () => Math.random() * 2 - 1), thin: pulse(.25), wide: pulse(.5) }); return k;
  }

  // One piece of music that is playing: its own volume, its own choir, and a way to end it.
  function piece(ac, name) {
    const k = kit(ac), live = new Set(), g = ac.createGain(), veil = ac.createBiquadFilter(), send = ac.createGain(), song = ac.createGain(), bend = ac.createConstantSource(), vib = ac.createOscillator(), sway = ac.createGain();
    veil.type = 'lowpass'; veil.frequency.value = 18000; veil.Q.value = .3; veil.connect(g); g.connect(k.out); send.connect(g); /* dry */ const echo = ac.createGain(); g.connect(echo); echo.gain.value = .42; echo.connect(k.room);
    // Throats: what turns a plain buzz into "aah".
    for (const [f, q, v] of [[720, 5, 1.1], [1180, 7, .75], [2650, 9, .5], [3500, 9, .3]]) { const b = ac.createBiquadFilter(), a = ac.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.value = v; song.connect(b).connect(a).connect(veil); }
    { const l = ac.createBiquadFilter(), a = ac.createGain(); l.type = 'lowpass'; l.frequency.value = 620; a.gain.value = .5; song.connect(l).connect(a).connect(veil); }
    bend.offset.value = 0; vib.frequency.value = 5.1; sway.gain.value = 11; vib.connect(sway); bend.start(); vib.start();
    const keep = (o, end) => { live.add(o); o.onended = () => live.delete(o); if (end) o.stop(end); return o; };
    const shape = (t, len, vol, up, down) => { const a = ac.createGain(), p = a.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(vol, t + up); p.setValueAtTime(vol, Math.max(t + up, t + len)); p.setTargetAtTime(0, Math.max(t + up, t + len), down / 3); return a; };
    const tone = (type, m, t, len, vol, up, down, to = veil, cents = 0) => { const o = ac.createOscillator(), a = shape(t, len, vol, up, down); typeof type === 'string' ? o.type = type : o.setPeriodicWave(type); o.frequency.value = hz(m); o.detune.value = cents; o.connect(a).connect(to); o.start(t); keep(o, t + Math.max(up, len) + down * 2); return o; };
    const P = {
      name, g, ac, veil, bend, sway, echo,
      // Three singers to a note, never quite together.
      choir(notes, t, len, vol = .05, up = .5, down = .9) { for (const m of notes) for (const c of [-9, 1, 10]) { const o = tone('sawtooth', m, t + (c + 9) * .002, len, vol, up, down, song, c); bend.connect(o.detune); sway.connect(o.detune); } },
      harp(m, t, vol = .09) { tone('triangle', m, t, .01, vol, .004, 1.5); tone('sine', m + 12, t, .01, vol * .35, .003, .6); },
      bell(m, t, vol = .06) { for (const [r, v, d] of [[0, 1, 2.6], [12, .5, 1.8], [19.02, .3, 1.1], [27.9, .16, .6]]) tone('sine', m + r, t, .01, vol * v, .003, d); },
      chip(m, t, len, vol = .03, wave = 'thin', shake = 0) { const o = tone(k[wave], m, t, len, vol, .006, .06); if (shake) sway.connect(o.detune); return o; },
      bass(m, t, len, vol = .13) { tone('triangle', m, t, len, vol, .008, .07); },
      drum(t, from, to, len, vol) { const o = tone('sine', 40, t, len * .2, vol, .003, len); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .5); },
      hiss(t, len, vol, f, type = 'highpass', up = .002) { const n = ac.createBufferSource(), b = ac.createBiquadFilter(), a = shape(t, up, vol, up, len); n.buffer = k.noise; n.loop = true; b.type = type; b.frequency.value = f; n.connect(b).connect(a).connect(veil); n.start(t, Math.random()); keep(n, t + up + len * 2); return b; },
      // An organ pipe you feel more than hear; the octaves above it are for small speakers.
      deep(m, t, len, vol, up) { for (const [r, v] of [[0, 1], [12, .45], [19, .16], [24, .14]]) { tone('sine', m + r, t, len, vol * v, up, 1.4, veil, -3); tone('sine', m + r, t, len, vol * v * .7, up, 1.4, veil, 4); } },
      // The lightest voices: far up, hardly more than breath, each a little apart from the others. Nothing is struck.
      glow(notes, t, len, vol = .014, up = 1) { for (const m of notes) { for (const c of [-7, 0, 8]) { const o = tone('sine', m, t + (c + 7) * .008, len, vol, up, 1.8, veil, c); sway.connect(o.detune); } tone('sine', m + 12, t + .2, len - .2, vol * .22, up * 1.2, 1.6); const b = P.hiss(t, 1.2, vol * .5, hz(m), 'bandpass', Math.max(.3, len * .6)); b.Q.value = 14; } },
      end(fade = .8) { const t = ac.currentTime; clearInterval(P.timer); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 4); for (const o of live) try { o.stop(t + fade * 1.5); } catch (e) {} for (const o of [bend, vib]) o.stop(t + fade * 1.5); setTimeout(() => { g.disconnect(); echo.disconnect(); }, fade * 1500 + 400); },
    };
    return P;
  }

  /* ---------- the pieces: each writes its notes from time t on ---------- */
  const high = (P, line, t, beat, vol, up = .12) => { for (const [b, l, m] of line) P.choir([m], t + b * beat, l * beat * .92, vol, up, .5); };
  const run = (P, c, t, step, n, vol, up = 12) => { for (let i = 0; i < n; i++) P.harp(CH[c][1 + i % 4] + up * (1 + (i / 4 | 0) % 2), t + i * step, vol); };
  const write = {
    // Will he hold it? A choir far away in a great church: three long chords, one voice above them, and far over that the lightest ones. The last chord wants to come home to D
    // and does not, until the first note of the game does it (music.js starts the game's music exactly 8.2 s in).
    intro(P, t) {
      P.echo.gain.value = .95; P.deep(38, t, 2.9, .02, 1.6); P.deep(34, t + 2.95, 2.5, .02, 1);
      P.choir([50, 57, 62, 64], t, 3, .026, 1.8, 1.7); P.choir([46, 53, 57, 62], t + 2.95, 2.8, .029, 1.3, 1.7);
      P.choir([69], t + .3, 2.6, .034, 1, 1.3); P.choir([74], t + 3, 2.7, .038, 1, 1.3); P.choir([81], t + 1.5, 1.4, .02, .9, 1.2); P.choir([81], t + 4.1, 1.6, .024, 1, 1.2);
      P.glow([81, 86], t + .1, 2.7, .012, 1.2); P.glow([88], t + 1.5, 1.4, .011, .9); P.glow([86, 89], t + 3, 2.6, .013, 1.1); P.glow([93], t + 4.2, 1.5, .008, .9); home(P, t + 5.8, 2.4);
    },
    // "Play again" and "Continue": the last chord only.
    short(P, t) { P.echo.gain.value = .95; home(P, t, 1.95); },
    // Holding its breath before the result of a game that went well.
    rise(P, t) { P.choir(CH.As, t, 2.1, .03, 1.2, .5); P.choir(CH.A, t + 2, 2.4, .045, .5, .5); P.choir([74], t + .4, 1.6, .03, .7, .4); P.choir([81], t + 2, 2.4, .045, .5, .5); wake(P, t + .3, 3.4); for (let i = 0; i < 34; i++) P.drum(t + .3 + i * .1, 112, 110, .22, .03 + i * .0045); },
    // Angels.
    win(P, t) {
      const b = .66, line = [[0, 1, 74], [1, 1, 78], [2, 2, 81], [4, 1, 83], [5, 1, 81], [6, 2, 78], [8, 1, 79], [9, 1, 83], [10, 2, 86], [12, 1, 85], [13, 1, 83], [14, 2, 81], [16, 7, 86]];
      ['D', 'D', 'G', 'D', 'G', 'G', 'A', 'A'].forEach((c, i) => { P.choir(CH[c], t + i * 2 * b, 2 * b, .042, .1, .5); P.drum(t + i * 2 * b, i % 2 ? 116 : 78, i % 2 ? 110 : 73.4, .7, .3); run(P, c, t + i * 2 * b, b / 4, 8, .045); P.bass(CH[c][0], t + i * 2 * b, 1.8 * b, .12); });
      high(P, line, t, b, .062, .07); high(P, line.map(([x, l, m]) => [x, l, { 74: 69, 78: 74, 81: 78, 83: 79, 79: 74, 86: 81, 85: 81 }[m]]), t, b, .035, .1);
      for (const [x, l, m] of line) { P.bell(m, t + x * b, .045); P.chip(m, t + x * b, l * b * .8, .022, 'wide', 1); }
      const e = t + 16 * b; P.choir([38, ...CH.D, 74, 78], e, 7 * b, .05, .1, 2.6); P.drum(e, 78, 73.4, 1.4, .42); P.hiss(t, 1.6, .05, 5200); P.hiss(e, 2.6, .08, 4800); for (let i = 0; i < 20; i++) P.harp([62, 66, 69, 74, 78][i % 5] + 12 * (i / 5 | 0), e + i * .06, .05); [98, 93, 90, 86, 90, 93, 98].forEach((m, i) => P.bell(m, e + 1.3 + i * .33, .026));
    },
    // Quiet heaven under the result, for as long as you look at it.
    heaven(P, t, i) { const c = ['D', 'G', 'Bm', 'A'][i % 4]; P.choir(CH[c], t, 4.4, .017, 1.6, 1.8); P.choir([[78, 79, 78, 76][i % 4]], t + .5, 3.4, .012, 1.4, 1.5); run(P, c, t + .4, .5, 8, .022); return 4.4; },
    // The same promise as a win...
    hope(P, t) { for (const [c, at, len, top] of [['D', 0, 1.7, 78], ['G', 1.6, 1.7, 83], ['A', 3.2, 1.7, 85], ['D', 4.8, 9, 86]]) { P.choir(CH[c], t + at, len, .04, .3, .6); P.choir([top], t + at + .1, len - .1, .05, .25, .5); run(P, c, t + at, .1, 14, .05); P.bell(top, t + at, .045); P.bass(CH[c][0], t + at, Math.min(len, 3), .1); } },
    // ...until it breaks. A needle across the record, a silence, and then the console has its laugh.
    lose(P, t) {
      for (const [at, a, b, l, v] of [[0, 700, 5200, .11, .5], [.13, 4200, 500, .16, .55], [.33, 600, 3600, .08, .35], [.43, 3000, 250, .3, .45]]) { const f = P.hiss(t + at, l, v, a, 'bandpass', .01); f.Q.value = 2.2; f.frequency.setValueAtTime(a, t + at); f.frequency.exponentialRampToValueAtTime(b, t + at + l * 1.2); }
      const s = t + 1.95; [[62, 0, .3], [61, .44, .3], [60, .88, .3], [59, 1.32, 1.5]].forEach(([m, at, len], i) => {
        const w = P.ac.createBiquadFilter(), x = s + at; w.type = 'lowpass'; w.Q.value = 7; w.connect(P.veil); w.frequency.setValueAtTime(380, x); w.frequency.linearRampToValueAtTime(1500, x + .13); w.frequency.linearRampToValueAtTime(520, x + len + .1); if (i === 3) for (let j = 0; j < 6; j++) { w.frequency.linearRampToValueAtTime(1300 - j * 130, x + .35 + j * .22); w.frequency.linearRampToValueAtTime(430, x + .46 + j * .22); }
        for (const [o, v] of [['sawtooth', .16], ['square', .06]]) { const n = P.ac.createOscillator(), g = P.ac.createGain(); n.type = o; n.frequency.setValueAtTime(hz(m - .7), x); n.frequency.exponentialRampToValueAtTime(hz(m), x + .07); if (i === 3) { for (let j = 0; j < 12; j++) n.frequency.linearRampToValueAtTime(hz(m + (j % 2 ? -.5 : .4) - j * .04), x + .3 + j * .1); n.frequency.exponentialRampToValueAtTime(hz(m - 5), x + len + .2); } g.gain.setValueAtTime(0, x); g.gain.linearRampToValueAtTime(v, x + .03); g.gain.setValueAtTime(v, x + len); g.gain.linearRampToValueAtTime(0, x + len + .14); n.connect(g).connect(w); n.start(x); P.own(n, x + len + .3); }
      });
      const e = s + 3.3; [69, 66, 62, 57, 54, 50].forEach((m, i) => P.chip(m, e + i * .085, .06, .06, 'wide')); const last = P.chip(38, e + .62, .34, .12, 'wide'); last.frequency.setValueAtTime(hz(41), e + .62); last.frequency.exponentialRampToValueAtTime(hz(26), e + 1); P.drum(e + .62, 150, 45, .4, .4);
    },
    // Angels over a perfect guess; the word is spelled in the same key.
    spot(P, t) { [['D', 0, 78], ['G', 3.4, 79], ['Bm', 6.8, 78], ['A', 9.6, 81], ['D', 12.1, 86]].forEach(([c, at, top], i, a) => { const len = (a[i + 1] ? a[i + 1][1] - at : 5) + .1; P.choir(CH[c], t + at, len, .022 + i * .005, .9, 1.2); P.choir([top], t + at + .2, len - .2, .018 + i * .008, .8, 1); }); },
    // One bar of the game. 32 of them, then round again: first without the tune, last without the drums. The game comes in at the fifth bar.
    game(P, t, i) {
      const B = 60 / 94, n = i % 32, part = n >> 3, bar = n % 8, c = (part < 2 ? ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'] : ['Bm', 'G', 'D', 'A', 'Em', 'G', 'As', 'A'])[bar], root = CH[c][0], calm = part === 3;
      P.choir(CH[c].slice(1), t, 4 * B, calm ? .021 : .0135, .5, .7); // the angels never leave
      const up = [0, 1, 2, 3, 2, 1, 3, 2]; for (let s = 0; s < 16; s++) if (!calm || s % 2 === 0) { const m = CH[c][1 + up[s % 8]] + 12; calm ? P.harp(m, t + s * B / 4, .045) : P.chip(m, t + s * B / 4, B / 4 * .55, s % 4 ? .011 : .016); }
      if (!calm) { for (const [x, m, l] of [[0, 0, .9], [1.5, 0, .4], [2, 12, .4], [2.5, 7, .4], [3, 0, .4], [3.5, 12, .4]]) P.bass(root + m, t + x * B, l * B, .1); for (const x of [0, 2]) P.drum(t + x * B, 130, 46, .22, .16); for (const x of [.5, 1.5, 2.5, 3.5]) P.hiss(t + x * B, .045, .016, 7000); for (const x of [1, 3]) P.hiss(t + x * B, .1, .022, 2400, 'bandpass'); } else P.bass(root, t, 3.6 * B, .08);
      const tune = part === 1 ? [[[0, 1.5, 78], [1.5, .5, 76], [2, 2, 74]], [[0, 1.5, 76], [1.5, .5, 78], [2, 1, 76], [3, 1, 73]], [[0, 1.5, 74], [1.5, .5, 76], [2, 1, 78], [3, 1, 81]], [[0, 1.5, 79], [1.5, .5, 78], [2, 2, 74]], [[0, 1, 78], [1, 2, 81], [3, 1, 78]], [[0, 1.5, 76], [1.5, .5, 73], [2, 2, 76]], [[0, 1, 79], [1, 1, 78], [2, 1, 76], [3, 1, 74]], [[0, 3, 76]]]
        : part >= 2 ? [[[0, 1, 78], [1, 1, 74], [2, 1, 78], [3, 1, 81]], [[0, 2, 83], [2, 2, 79]], [[0, 1.5, 81], [1.5, .5, 78], [2, 2, 74]], [[0, 3, 76]], [[0, 1, 79], [1, 1, 78], [2, 2, 76]], [[0, 1, 74], [1, 1, 76], [2, 2, 79]], [[0, 2, 76], [2, 2, 74]], [[0, 3, 73]]] : null;
      if (tune) for (const [x, l, m] of tune[bar]) calm ? P.choir([m], t + x * B, l * B * .95, .02, .15, .5) : (P.chip(m, t + x * B, l * B * .82, .03, 'wide', 1), P.chip(m, t + (x + .75) * B, l * B * .5, .009, 'thin'));
      return 4 * B;
    },
  };
  // The question itself: A with a D held in it, opening to a bright A. In its last moments the game's own little tune is heard from afar, already in time.
  function home(P, t, len) {
    const m = len * .55, up = [0, 1, 2, 3, 2, 1, 3, 2], B = 60 / 94 / 4; P.deep(33, t, len, .02, .7); P.choir([45, 52, 57, 62], t, m, .032, .7, .8); P.choir([45, 52, 57, 61, 64], t + m - .15, len - m + .15, .05, .6, 1.3);
    P.choir([74], t + .05, m - .05, .04, .6, .7); P.choir([76, 81], t + m - .1, len - m + .1, .058, .6, 1.4); P.glow([86, 88], t, m, .014, .7); P.glow([85, 88, 93], t + m - .1, len - m + .1, .015, .6);
    P.choir([50, 57, 62, 66, 69], t + len - .04, 1.6, .028, .15, 2); P.choir([74, 78], t + len - .04, 1.6, .024, .18, 2); P.glow([86, 90, 93], t + len, 1.8, .01, .3); // home, over the first bar of the game
    for (let i = 0; i < 12; i++) P.chip(CH.A[1 + up[(i + 4) % 8]] + 12, t + len - (12 - i) * B, B * .55, .0015 + i * .0012);
  }
  // The console booting up: quicker and quicker, higher and higher.
  function wake(P, t, len) { let x = 0, i = 0; while (x < len) { const q = x / len; P.chip([57, 61, 64, 69][i % 4] + 12 * Math.min(2, Math.floor(q * 3)), t + x, .07, .006 + .022 * q); x += .2 - .1 * q; i++; } P.hiss(t, .15, .03, 3000, 'highpass', len); }
  const LOOP = { game: 1, heaven: 1 };

  function start(ac, name, at = ac.currentTime + .05, bars = 0) {
    const P = piece(ac, name); P.own = (o, end) => { o.stop(end); };
    if (!LOOP[name]) { write[name](P, at); return P; }
    let i = 0, t = at; if (bars) { while (i < bars) t += write[name](P, t, i++); return P; } const more = until => { while (t < until) t += write[name](P, t, i++); }; more(at + 1.2); P.more = more; P.timer = setInterval(() => { if (t < ac.currentTime) t = ac.currentTime + .05; more(ac.currentTime + 1.2); }, 200); return P;
  }

  return { start };
})();
