/* Plays the music. The recordings are made from the notes in build-music/synth.js; what depends on the game happens here:
   the swell under a perfect guess, the dull sound after a miss, the angels who start to shake, and the snap. */
window.Music = (function () {
  'use strict';
  const SKIP = { game: 4 * 4 * 60 / 94 }; // where a piece is joined the first time round: four calm bars, then the tune
  const HOME = { intro: 8.2, short: 1.95 }; // when their last chord comes home: the first note of the game
  const LOUD = { intro: 1.6, short: 1.6, spot: 1.5, heaven: 2, rise: 1.2 }, LOOP = { game: 32 * 4 * 60 / 94, heaven: 17.6 }, files = {}, tapes = {}; // LOOP: after how many seconds the next round starts, over the last echo of this one
  let ac = null, on = true, now = null, angels = null, want = null, asked = 0, later = 0, dull = false, opener = null;
  // Unpacked before it is needed, one at a time: what is asked for right now, then what comes up first in a game.
  const ORDER = ['intro', 'short', 'game', 'spot', 'rise', 'win', 'heaven', 'hope', 'lose']; let busy = false;
  async function add(more) {
    Object.assign(files, more); if (busy) return; busy = true;
    for (let n; on && (n = files[want] ? want : ORDER.find(x => files[x]));) { try { await unpack(n); } catch (e) { delete files[n]; } if (want === n) apply(); }
    busy = false;
  }
  const unpack = async n => {
    if (tapes[n] || !files[n]) return; const s = atob(files[n]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    opener = opener || new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100);
    tapes[n] = await new Promise((yes, no) => { const p = opener.decodeAudioData(u.buffer, yes, no); if (p && p.catch) p.catch(no); }); delete files[n];
  };

  function start(name, up = .02, at = 0) {
    const g = ac.createGain(), veil = ac.createBiquadFilter(), t0 = Math.max(at, ac.currentTime + .03), live = new Set(), P = { name, g, veil, t0 }; let t = t0, timer = 0, skip = SKIP[name] || 0;
    veil.type = 'lowpass'; veil.frequency.value = 18000; veil.Q.value = .3; const low = P.low = ac.createGain(); veil.connect(g).connect(low).connect(ac.destination); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(LOUD[name] || 1, t0 + up);
    const spin = () => { const s = ac.createBufferSource(); s.buffer = tapes[name]; s.connect(veil); s.start(t, skip); t -= skip; skip = 0; /* t: when this round would have begun */ live.add(s); s.onended = () => { live.delete(s); s.disconnect(); }; P.tape = s; };
    spin(); if (LOOP[name]) timer = setInterval(() => { if (ac.currentTime > t + LOOP[name] - 3) { t += LOOP[name]; if (t < ac.currentTime) t = ac.currentTime + .05; spin(); } }, 500);
    P.end = fade => { clearInterval(timer); const x = ac.currentTime; hold(g.gain, x); g.gain.setTargetAtTime(0, x, fade / 4); for (const s of live) try { s.stop(x + fade * 1.5); } catch (e) {} setTimeout(() => low.disconnect(), fade * 1500 + 300); };
    return P;
  }
  const hold = (p, x) => { const v = p.value; p.cancelScheduledValues(x); p.setValueAtTime(v, x); };
  const glide = (p, v, k) => { const x = ac.currentTime; hold(p, x); p.setTargetAtTime(v, x, k); };
  const mix = () => { if (now && now.name === 'game') { glide(now.veil.frequency, dull ? 420 : 18000, dull ? .12 : .35); glide(now.g.gain, angels ? .1 : dull ? .8 : 1, .3); } };
  const hush = () => { if (angels) { angels.end(1.6); angels = null; } };

  // Changes to what is asked for. What is not unpacked yet begins as soon as it is.
  function apply() {
    clearTimeout(asked); asked = 0; if (!ac || !on || now && now.name === want) return;
    // Out of the opening the game's music rises from under the choir, as if a door opens on it.
    if (now && want === 'game' && tapes.game && HOME[now.name] && ac.currentTime - now.t0 > HOME[now.name] - 1.3) {
      const x = Math.max(now.t0 + HOME[now.name], ac.currentTime + .03); now.end(7); now = start('game', .02, x); /* its first beat is heard */ now.veil.frequency.setValueAtTime(2500, x); now.veil.frequency.exponentialRampToValueAtTime(18000, x + .9); return;
    }
    if (now) { now.end(want === 'lose' ? .5 : want === 'win' ? .3 : 1); now = null; } clearTimeout(later);
    if (!want || !tapes[want]) return; now = start(want, want === 'game' ? .5 : .02, want === 'lose' ? ac.currentTime + .75 : 0); /* the break is heard alone first */ mix();
    if (want === 'win') later = setTimeout(() => { if (want === 'win') play('heaven'); }, 15500);
  }
  function play(name) { want = name; hush(); mix2(); if (!asked) asked = setTimeout(apply, 0); } // the last wish of a moment counts
  const mix2 = () => { if (ac && on) mix(); };
  return {
    // How long until the opening comes home, and until the first beat of the game's music, in ms. 0: no sound, or already there.
    get home() { return ac && on && now && HOME[now.name] && ac.state === 'running' ? Math.max(0, (now.t0 + HOME[now.name] - ac.currentTime) * 1000) : 0; },
    get beat() { return ac && on && now && now.name === 'game' && ac.state === 'running' ? Math.max(0, (now.t0 - ac.currentTime + (ac.outputLatency || 0)) * 1000) : 0; },
    add, play, stop: () => play(null), get playing() { return now && now.name; },
    set context(c) { if (c && c !== ac) { ac = c; if (want && !asked) asked = setTimeout(apply, 0); } },
    muffle(v) { if (dull !== v) { dull = v; mix2(); } },
    spot(v) { if (!ac || !on) return; hush(); if (v && tapes.spot) angels = start('spot'); mix(); },
    // Steps back while something cracks: from `late` on, for `len` seconds.
    duck(late, len) { for (const p of [now, angels]) if (p && on && p.name !== 'lose') { const g = p.low.gain, x = ac.currentTime + late; g.setTargetAtTime(.45, x, .04); g.setTargetAtTime(1, x + len, .25); } },
    // He starts to shake, and so do they.
    shake() {
      if (!now || now.name !== 'hope') return; const o = ac.createOscillator(), a = ac.createGain(), x = ac.currentTime; o.frequency.value = 5.6; a.gain.setValueAtTime(0, x); a.gain.linearRampToValueAtTime(.05, x + 2.5);
      o.connect(a).connect(now.tape.playbackRate); o.start(); o.stop(x + 12); now.wobble = a; glide(now.tape.playbackRate, .955, 1);
    },
    // Someone pulls the plug on the angels.
    snap() { want = 'lose'; hush(); if (ac && on && now && now.name === 'hope') { if (now.wobble) now.wobble.disconnect(); glide(now.tape.playbackRate, .05, .15); } apply(); },
    set on(v) {
      on = v; if (!v) { clearTimeout(later); hush(); if (now) now.end(.3); now = null; return; }
      add(); if (want === 'win') want = 'heaven'; else if (want === 'lose') want = null; apply();
    },
  };
})();
