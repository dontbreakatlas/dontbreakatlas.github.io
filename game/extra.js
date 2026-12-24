/* Reads extra.txt and more.txt: cards with a source link instead of quoted page words. Run it alone to put them into data.js. */
'use strict';
const fs = require('fs'), path = require('path');
const UNITS = { s: 1, min: 60, h: 3600, weeks: 604800, days: 86400, months: 2629800, years: 31557600, g: .001, kg: 1, tonnes: 1000, lb: .45359237, mm: .001, cm: .01, m: 1, km: 1000, in: .0254, ft: .3048, 'km/h': 1, mph: 1.609344 };
const trim = n => String(+n.toFixed(n < 10 ? 2 : 1));
const count = n => n >= 1e12 ? trim(n / 1e12) + ' trillion' : n >= 1e9 ? trim(n / 1e9) + ' billion' : n >= 1e6 ? trim(n / 1e6) + ' million' : n >= 1000 ? Math.round(n).toLocaleString('en-US') : trim(n);
const pretty = t => t.replace(/[\d.]+/g, n => +n >= 1e6 ? count(+n) : +n >= 100 ? Math.round(+n).toLocaleString('en-US') : n).replace(/^1 (week|month|year|day)s$/, '1 $1');
exports.extra = () => ['extra.txt', 'more.txt'].flatMap(f => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n')).filter(l => l && l[0] !== '#').map(l => {
  const [k, key, topic, name, v, src, url, modes] = l.split('|'), easy = k[0] === '*', hard = k[0] === '!', kind = k.replace(/^[*!]/, ''), unit = !['count', 'money'].includes(kind);
  const value = unit ? [...v.matchAll(/([\d.]+) (\S+)/g)].reduce((a, [, n, u]) => { if (!UNITS[u]) throw Error('Unit? ' + l); return a + n * UNITS[u]; }, 0) : +v;
  if (!(value > 0) || !/^https:/.test(url)) throw Error('Bad line: ' + l);
  return { key, kind, topic, easy: easy || undefined, hard: hard || undefined, name, value, fact: `${name[0].toUpperCase()}${name.slice(1)}: ${unit ? pretty(v) : (kind === 'money' ? '$' : '') + count(value)}`, src, url, modes: modes ? modes.split(',').filter(m => ['net', 'show', 'play', 'adult', 'dark'].includes(m)) : undefined };
});
// data.js as the game loads it: short rows instead of long records, without the percentages and chances no question uses. facts.json keeps everything.
const KINDS = ['count', 'money', 'time', 'size', 'weight', 'speed'], WIKI = 'https://en.wikipedia.org/w/index.php?oldid=', cap = s => s[0].toUpperCase() + s.slice(1);
// words.txt: cards taken out, and cards said better. The question above the two cards is here too.
const WHO = { count: 'Which number is bigger?', money: 'Which is more money?', time: 'Which lasts longer?', size: 'Which is longer or taller?', weight: 'Which is heavier?', speed: 'Which is faster?' };
exports.words = D => {
  const gone = new Set(), better = new Map();
  for (const l of fs.readFileSync(path.join(__dirname, 'words.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#')) l[0] === '-' ? l.slice(1).split(' ').forEach(k => gone.add(k)) : better.set(...l.split('|'));
  Object.assign(D.who, WHO); D.facts = D.facts.filter(f => !gone.has(f.key));
  for (const f of D.facts) if (better.has(f.key) && f.name !== better.get(f.key)) { const v = f.fact.slice(f.name.length + 2); f.name = better.get(f.key); f.fact = cap(f.name) + ': ' + v; }
};
exports.save = D => {
  exports.words(D);
  const topics = [...new Set(D.facts.map(f => f.topic))], modes = ['net', 'show', 'play', 'adult', 'dark'], out = path.join(__dirname, 'data.js');
  const rows = D.facts.filter(f => KINDS.includes(f.kind)).map(f => {
    if (!f.fact.startsWith(cap(f.name) + ': ')) throw Error('The words do not match: ' + f.key);
    return [f.key, KINDS.indexOf(f.kind), topics.indexOf(f.topic), f.easy ? 1 : f.hard ? 2 : 0, f.name, f.value, f.fact.slice(f.name.length + 2), f.src.startsWith('Wikipedia: ') ? '=' + f.src.slice(11) : f.src, f.url.startsWith(WIKI) ? +f.url.slice(WIKI.length) : f.url, ...(f.modes && f.modes.length ? [f.modes.map(m => modes.indexOf(m)).join('')] : [])];
  });
  // The daily game: best.txt and the days picked in daily.txt.
  const lines = f => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').filter(l => l && l[0] !== '#'), here = new Set(rows.map(r => r[0]));
  const best = lines('best.txt').join(' '), plan = Object.fromEntries(lines('daily.txt').map(l => [Date.parse(l.slice(0, 10)) / 864e5, l.slice(11).split(', ').map(id => id.split(' ').sort().join(' ')).join(', ')]));
  for (const k of best.split(' ').concat(Object.values(plan).join(' ').replace(/,/g, '').split(' '))) if (!here.has(k)) throw Error('best.txt or daily.txt: no card called ' + k);
  const who = Object.fromEntries(KINDS.map(k => [k, D.who[k]]));
  fs.writeFileSync(path.join(__dirname, 'facts.json'), JSON.stringify(D, null, 1) + '\n');
  fs.writeFileSync(out, `/* Made by build-data.js and extra.js from facts.json. Do not edit by hand. */
window.RATIO_DATA = (function (topics, modes, kinds, rows) {
  return { sample: ${!!D.sample}, who: ${JSON.stringify(who)}, best: ${JSON.stringify(best)}, plan: ${JSON.stringify(plan)}, facts: rows.map(function (r) {
    var f = { key: r[0], kind: kinds[r[1]], topic: topics[r[2]], name: r[4], value: r[5], fact: r[4][0].toUpperCase() + r[4].slice(1) + ': ' + r[6], src: r[7][0] === '=' ? 'Wikipedia: ' + r[7].slice(1) : r[7], url: typeof r[8] === 'number' ? '${WIKI}' + r[8] : r[8] };
    if (r[3] === 1) f.easy = true; if (r[3] === 2) f.hard = true; if (r[9]) f.modes = r[9].split('').map(function (i) { return modes[i]; }); return f;
  }) };
})(${JSON.stringify(topics)}, ${JSON.stringify(modes)}, ${JSON.stringify(KINDS)}, [
${rows.map(r => JSON.stringify(r)).join(',\n')}
]);
`);
};
if (require.main === module) {
  const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'facts.json'), 'utf8')), X = exports.extra(), keys = new Set(X.map(x => x.key));
  if (keys.size !== X.length) throw Error('A key is used twice'); D.facts = D.facts.filter(x => !x.extra && !keys.has(x.key)).concat(X.map(x => ({ ...x, extra: true }))); // cards taken out of the lists go too
  exports.save(D); console.log(X.length + ' extra cards, ' + D.facts.length + ' in all');
}
