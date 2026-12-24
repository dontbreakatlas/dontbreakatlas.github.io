// node test.js: checks the rules, every question, and that nothing comes back too soon
const assert = require('assert'), fs = require('fs'), L = require('./logic.js');
const at = r => 100 * Math.log10(r);
for (const r of [1.2, 4, 40, 500]) assert.equal(L.close(L.STOPS[L.nearest(at(r))], r), 100, 'nearest stop'); assert.equal(L.close(at(2), 4), L.close(at(8), 4)); assert(L.close(at(2), 4) > 70 && L.close(at(2), 4) < 80);
assert.equal(L.close(at(40), 4), 0); for (const p of [10, 26, 50, 90]) assert(Math.abs(L.close(at(1000 / L.timesOff(p)), 1000) - p) <= 1, 'times off'); assert(L.close(at(3), 4) > L.close(at(2.5), 4)); assert(L.close(at(1 / 1.2), 1.3) < 50, 'wrong side'); assert(L.close(0, 1.2) < 51, 'no answer'); assert.equal(L.close(at(1 / 4), 1 / 4), 100); assert.equal(L.close(-300, 500), 0);
assert.equal(L.show(L.toRatio(300)), '1 : 1,000'); assert.equal(L.show(L.toRatio(-300)), '1,000 : 1'); assert.equal(L.show(1), '1 : 1');
// The scale: a spot-on guess never moves it, it never goes back, and it falls exactly when half can no longer be reached.
assert.equal(L.points(30, L.toRatio(30)), 100); assert.equal(L.tilt([100, 100], 5), 0);
for (let i = 0; i < 20000; i++) {
  const n = [5, 10, 20][i % 3], got = []; let before = 0;
  while (got.length < n) { got.push(Math.floor(Math.random() * 101)); const now = L.tilt(got, n), best = (got.reduce((a, b) => a + b, 0) + 100 * (n - got.length)) / n; assert(now >= before); assert.equal(now > 1 + 1e-9, best < 50 - 1e-9); before = now; }
}
const window = {}; eval(fs.readFileSync(__dirname + '/data.js', 'utf8')); const D = window.RATIO_DATA, Q = L.pairs(D);
const keys = new Set(); for (const f of D.facts) { assert(!/, at (most|least)\b|\b(at least|may|might|reportedly|supposedly|allegedly|estimated?|roughly|approximately|probably|possibly|perhaps|believed to|known to|thought to|as (much|many) as)\b/i.test(f.name), 'small print: ' + f.name); assert(!keys.has(f.key), 'twice ' + f.key); keys.add(f.key); assert(f.value > 0 && f.name && f.topic && f.fact.includes(': ') && /^https:/.test(f.url) && f.src, f.key); }
const ids = new Set(); let left = 0;
for (const q of Q) { const r = Math.max(L.real(q), 1 / L.real(q)); assert(r >= 1.2 && r <= 500, q.id); assert(!ids.has(q.id)); ids.add(q.id); assert(q.a.kind === q.b.kind, 'not the same unit: ' + q.id); assert(q.ask); left += L.real(q) < 1; }
assert(Q.length > 10000); assert(Math.abs(left / Q.length - .5) < .03, 'the bigger one is on one side too often');
const lv = q => [0, 1, 2].filter(n => L.inLevel(q.a, q.b, n)); for (const q of Q) assert(lv(q).length, 'no level: ' + q.id);
let s = 1; const rand = () => (s = s * 16807 % 2147483647) / 2147483647, out = [];
// Every mode at every level: at least 100 questions before any card comes back, and never the same question twice.
for (const clean of [false, true]) for (const m of L.MODES) {
  const deck = L.deck(D, m.id, clean), row = [0, 1, 2].map(n => {
    let least = 1e9;
    for (let t = 0; t < 8; t++) {
      const seen = [], had = new Set(); let first = 0;
      while (seen.length < 160) {
        const q = L.pick(D, deck, n, seen, rand); assert(!seen.includes(q.id)); assert(L.isIn(q.a, m) && L.isIn(q.b, m)); assert(lv(q).includes(n)); assert(!clean || !L.adult(q.a) && !L.adult(q.b)); assert.equal(L.find(D, q.id).a, q.a);
        if (!first && (had.has(q.a.key) || had.has(q.b.key))) first = seen.length; had.add(q.a.key).add(q.b.key); seen.push(q.id);
      }
      least = Math.min(least, first || 160);
    }
    assert(least >= 100, m.name + ' ' + n + ': a card is back after ' + least); return least === 160 ? '160+' : least;
  }); out.push(`${m.name}${clean ? ' without adult questions' : ''}: ${deck.length} cards, no card back for ${row.join(' / ')} questions (easy / medium / hard)`);
}
// The daily game: the same for everybody, five questions, no card back within 40 days, none little known, none from the adult subjects.
{ const last = new Map();
  for (let d = L.FIRST; d < L.FIRST + 1100; d++) {
    const five = L.daily(D, d); assert.equal(five.length, 5, 'day ' + d); assert.deepEqual(five.map(q => q.id), L.daily(D, d).map(q => q.id));
    for (const q of five) for (const f of [q.a, q.b]) { assert(!last.has(f.key) || d - last.get(f.key) >= 40, f.key + ' is back too soon'); last.set(f.key, d); assert(!f.hard && !L.adult(f)); assert.equal(L.find(D, q.id).a, q.a); }
  } }
// A shared link brings back the same questions, and nonsense brings nothing.
{ const ids = Q.filter((q, i) => i % 9000 === 0).slice(0, 10).map(q => q.id); assert.deepEqual(L.unlink(L.link(ids, 78)), { close: 78, ids }); for (const x of ['', '#', '#78', '#999~a.b', '#5~<b>.x', '#menu']) assert.equal(L.unlink(x), null);
  assert.equal(L.message([100, 80, 40, 0], 4, 'https://x.y/', 12 + L.FIRST - 1, ids, 'Lucky.'), 'Don’t Break Atlas daily #12\n55 : 45  He’s still standing\n🎯🟨🟫⬛\nAtlas to me: “Lucky.”\nSame questions. See what he says to you:\nhttps://x.y/'); assert(L.message([0, 0, 0], 5, 'https://x.y/', 0, ids).endsWith('See what he says to you:\nhttps://x.y/' + L.link(ids, 0))); assert(!L.message([90], 1, '', 0, ids).includes('http'));
  for (const day in D.plan) assert.equal(D.plan[day].split(', ').filter(id => L.find(D, id)).length, 5, 'daily.txt: a pair does not fit on day ' + day); }
{ const J = require('./jabs.js'); assert(J.length >= 100); assert.equal(new Set(J).size, J.length); assert(J.win.length); for (const x of [...J, ...J.win]) assert(x.length <= 95, 'too long: ' + x); }
// Every card says what it measures, and none is about a festival.
for (const f of D.facts) { assert(f.name.length <= 82, 'too long: ' + f.key); assert(!/festival|oktoberfest|woodstock|burning man|coachella/i.test(f.name), 'festival: ' + f.key); }
// A question that was on screen is remembered at once, also when difficulty or mode is changed or the game is left.
const G = fs.readFileSync(__dirname + '/game.js', 'utf8'); assert(/function shown\(\) \{ if \(q && !save\.seen\.includes\(q\.id\)\)/.test(G)); assert(/seg\('level'.*if \(phase === 'play'\) shown\(\)/.test(G));
console.log(`OK: ${D.facts.length} facts, ${Q.length} questions.\n${out.join('\n')}`);
