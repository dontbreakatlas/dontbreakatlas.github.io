#!/usr/bin/env node
/* Rebuilds data.js. No dependencies, Node 18+.
     node build-data.js     (behind a proxy: NODE_USE_ENV_PROXY=1 node build-data.js)
   facts.txt holds the figures and the exact words they come from.
   Every page is read in one fixed version. If a figure is not on its page, the build stops. */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const RAW = 'https://raw.githubusercontent.com/', MIN = 1.2, MAX = 500, AGENT = { 'User-Agent': 'RatioGameDataBuilder/1.0 (small trivia game)' };

function parse(t) { // CSV with quoted fields
  const rows = [[]]; let f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += c; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { rows[rows.length - 1].push(f); f = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(f.replace(/\r$/, '')); f = ''; rows.push([]); } else f += c; }
  if (f) rows[rows.length - 1].push(f);
  return rows.filter(r => r.length > 1);
}
async function csv(p) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(RAW + p, { headers: { 'User-Agent': 'RatioGameDataBuilder/1.0' }, signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Error('HTTP ' + r.status); return parse(Buffer.from(await r.arrayBuffer()).toString('latin1')); }
    catch (e) { if (i === 4) throw Error(p + ': ' + e.message); await new Promise(r => setTimeout(r, 1000 * i)); }
  }
}
const old = rev => 'https://en.wikipedia.org/w/index.php?oldid=' + rev;
// Tables of followers, views, streams and sales. Fixed versions too.
const LISTS = {
  ig: [1392238728, 'Most-followed Instagram accounts, Nov 2026', 1e6], yt: [1391736516, 'Most-subscribed YouTube channels, Dec 2026', 1e6],
  view: [1391515843, 'Most-viewed YouTube videos, Aug 2026', 1e9], song: [1392674490, 'Spotify streaming records, Dec 2026', 1e9], game: [1392379959, 'Best-selling video games, Dec 2026', 1e6],
};
const LIVE = [ // list, topic, wording, then the exact row names (row=nicer name)
  ['ig', 'online', '* Instagram followers', 'Cristiano Ronaldo=Ronaldo|Kylie Jenner|Taylor Swift|NASA|Nike'],
  ['yt', 'online', '* YouTube subscribers', 'MrBeast|Blackpink'],
  ['view', 'music', '“*” views on YouTube', 'Baby Shark Dance=Baby Shark|Gangnam Style|Axel F=Crazy Frog|Wheels on the Bus'],
  ['song', 'music', '“*” streams on Spotify', 'Blinding Lights|Birds of a Feather|Mr. Brightside|Billie Jean|Bohemian Rhapsody|Espresso|Wonderwall|Smells Like Teen Spirit'],
  ['game', 'play', 'copies of * sold', 'Grand Theft Auto V=GTA V|Wii Sports|Stardew Valley|Elden Ring'],
];
const STEP = { tt: 2, ig: 1, yt: 2, tw: 2, view: 2, song: 2, game: 1 }; // cells from the name to the number
const text = h => h.replace(/<(style|sup)\b[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/[†"]/g, '').replace(/\s+/g, ' ').trim();
const rowsOf = html => html.split(/<tr\b/).slice(1).map(t => t.split(/<t[dh]\b[^>]*>/).slice(1).map(text));
async function wiki(rev) { // table rows of one exact page version, kept in the temp folder since a version never changes
  const f = path.join(require('os').tmpdir(), `ratio-wiki-${rev}.html`);
  if (fs.existsSync(f)) return rowsOf(fs.readFileSync(f, 'utf8'));
  for (let i = 1; ; i++) {
    const r = await fetch('https://en.wikipedia.org/w/api.php?action=parse&prop=text&format=json&formatversion=2&oldid=' + rev, { headers: { 'User-Agent': 'RatioGameDataBuilder/1.0 (small trivia game; 7 pages per rebuild)' }, signal: AbortSignal.timeout(20000) });
    if (r.ok) { const j = await r.json(); fs.writeFileSync(f, j.parse.text); await new Promise(z => setTimeout(z, 1000)); return rowsOf(j.parse.text); }
    if (i === 6) throw Error('Wikipedia HTTP ' + r.status); await new Promise(z => setTimeout(z, (1 + (+r.headers.get('retry-after') || 5)) * 1000));
  }
}
// Plain words of many page versions at once, kept in the temp folder.
const plain = t => t.replace(/<ref[^>/]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,3}/g, '').replace(/&nbsp;|\{\{(?:nbsp|spaces|sp)\}\}/gi, ' ').replace(/\s+/g, ' ');
async function pages(revs) {
  const file = r => path.join(os.tmpdir(), `ratio-text-${r}.txt`), out = {}, need = revs.filter(r => !fs.existsSync(file(r)));
  for (let k = 0; k < need.length; k += 40) for (let more = {}; more;) {
    const u = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'ids|content', rvslots: 'main', format: 'json', formatversion: 2, revids: need.slice(k, k + 40).join('|'), ...more });
    let r; for (let i = 0; i < 6; i++) { r = await fetch('https://en.wikipedia.org/w/api.php?' + u, { headers: AGENT }); if (r.status !== 429) break; await new Promise(z => setTimeout(z, (1 + (+r.headers.get('retry-after') || 5)) * 1000)); }
    if (!r.ok) throw Error('Wikipedia HTTP ' + r.status);
    const j = await r.json(); for (const p of j.query.pages) for (const v of p.revisions || []) fs.writeFileSync(file(v.revid), plain(v.slots.main.content));
    more = j.continue;
  }
  for (const r of revs) out[r] = fs.readFileSync(file(r), 'utf8');
  return out;
}
// These rest on a single study or survey. The card stays short; the source line says so.
const ONE = Object.fromEntries('menlike womenlike sexdreams dateman datewoman'.split(' ').map(k => [k, ' (one study)']).concat([['nose', ' (one survey)']]));
const trim = n => String(+n.toFixed(n < 10 ? 2 : 1));
const count = n => n >= 1e12 ? trim(n / 1e12) + ' trillion' : n >= 1e9 ? trim(n / 1e9) + ' billion' : n >= 1e6 ? trim(n / 1e6) + ' million' : n >= 1000 ? Math.round(n).toLocaleString('en-US') : trim(n);
const words = { count, share: n => n + '%', money: n => '$' + (n < 10 && n % 1 ? n.toFixed(2) : count(n)) };
// Times, weights, lengths and speeds are written with their unit in facts.txt ("1 h 25 min", "42.5 cm") and shown that way. To compare them they become seconds, kilos, metres and km/h.
const UNITS = { s: 1, seconds: 1, min: 60, minutes: 60, h: 3600, hours: 3600, days: 86400, weeks: 604800, months: 2629800, years: 31557600, g: .001, kg: 1, tonnes: 1000, lb: .45359237, carat: .0002, mm: .001, cm: .01, m: 1, km: 1000, ft: .3048, in: .0254, 'km/h': 1, 'm/s': 3.6, 'm/min': .06, mph: 1.609344, 'km/s': 3600 };
const measure = t => [...t.matchAll(/([\d.]+) (\S+)/g)].reduce((a, [, n, u]) => { if (!UNITS[u]) throw Error('Unit? ' + t); return a + n * UNITS[u]; }, 0);
const pretty = t => t.replace(/(\d)\.\d+ s$/, '$1 s').replace(/[\d.]+/g, n => +n >= 1e6 ? count(+n) : +n >= 100 ? Math.round(+n).toLocaleString('en-US') : n);
const cap = s => s[0].toUpperCase() + s.slice(1);

(async () => {
  // 1. facts.txt
  const lines = f => fs.readFileSync(path.join(__dirname, f), 'utf8').split('\n').filter(l => l && l[0] !== '#');
  const raw = [], who = {}, revOf = {}; let g = '';
  for (const l of lines('facts.txt')) {
    if (l[0] === '@') { g = l.slice(1).split(' ')[0]; who[g] = l.slice(g.length + 2); continue; }
    const p = l.split('|'); if (g === 'pages') revOf[p[0]] = p[1]; else raw.push([g, ...p]);
  }
  const T = await pages([...new Set(Object.values(revOf))]), F = {};
  const digits = x => String(x).replace(/\D/g, '').replace(/^0+|0+$/g, '');
  for (const [g, mark, topic, name, v, page, quoted, note] of raw) {
    const key = mark.replace(/^[*!]/, ''), easy = mark[0] === '*', hard = mark[0] === '!', [needle, spelled] = quoted.replace(/¦/g, '|').split('~'), unit = / /.test(v), value = unit ? measure(v) : +v; if (F[key]) throw Error('Twice: ' + key);
    if (!T[revOf[page]] || !T[revOf[page]].includes(needle)) throw Error(`Not on the page "${page}": ${needle}`);
    if (unit) { // every number shown must be in the quoted words, or be the one there in another unit
      const shown = (spelled && spelled[0] === '=' ? spelled.slice(1) : v).match(/[\d.]+/g), there = (spelled && spelled[0] !== '=' ? spelled : needle).match(/[\d.,]+/g).map(digits);
      if (!shown.every(n => there.includes(digits(n)))) throw Error(`${key}: ${v} is not in "${needle}"`);
      if (spelled && spelled[0] === '=' && Math.abs(measure(spelled.slice(1)) / value - 1) > .012) throw Error(`${key}: ${v} is not ${spelled}`);
    } else
    // The figure itself must be in the quoted words. (The space station's speed is given there in mph, so it is converted.)
    if (key === 'iss') { if (Math.abs(17500 * 1.609344 - value) > .01) throw Error('iss'); } else if (!(spelled ? [spelled] : needle.match(/[\d.,]+(?:e\d+)?/g)).some(n => digits(n.replace(/e\d+$/, '')) === digits(value.toPrecision(15).replace(/e.*$/, '')))) throw Error(`${key}: ${v} is not in "${needle}"`);
    F[key] = { g, topic, easy, hard, name, value, fact: `${cap(name)}: ${unit ? pretty(v) : (words[g] || count)(value)}`, src: 'Wikipedia: ' + page.replace(/ \(new\)$/, '') + (note ? ` (${note})` : ONE[key] || ''), url: old(revOf[page]) };
  }
  // 2. live tables, animals and people
  const tables = {}; await Promise.all(Object.entries(LISTS).map(async ([k, [rev]]) => { tables[k] = await wiki(rev); }));
  const add = (key, topic, name, value, src, url) => { if (!(value > 0)) throw Error('No number: ' + key); F[key] = { g: 'count', topic, easy: true, name, value, fact: `${cap(name)}: ${count(value)}`, src, url }; };
  for (const [k, topic, wording, rows] of LIVE) for (const x of rows.split('|')) {
    const [row, nice = row] = x.split('='), [rev, src, unit] = LISTS[k], hit = tables[k].find(c => c.includes(row) && /^[\d.,]+$/.test(c[c.indexOf(row) + STEP[k]] || '')); if (!hit) throw Error('Row not found: ' + row);
    add(k + '-' + nice.toLowerCase().replace(/[^a-z0-9]+/g, '-'), topic, wording.replace('*', /^\*/.test(wording) ? nice + '’s' : nice), parseFloat(hit[hit.indexOf(row) + STEP[k]].replace(/,/g, '')) * unit, 'Wikipedia: ' + src, old(rev));
  }
  const set = encodeURIComponent('Livestock counts - HYDE & FAO (2017)'), live = await csv(`owid/owid-datasets/master/datasets/${set}/${set}.csv`), pop = await csv('datasets/population/main/data/population.csv'), row = live.find(r => r[0] === 'World' && r[1] === '2014');
  for (const [name, col, unit] of [['turkeys', 'Turkeys', 1000], ['pigs', 'Pigs', 1], ['sheep', 'Sheep', 1], ['cows', 'Cattle', 1], ['horses', 'Horses', 1], ['donkeys', 'Asses', 1]])
    add(name, 'animals', name + ' on Earth', row[live[0].findIndex(h => h.startsWith(col + ' '))] * unit, 'UN FAO via Our World in Data, 2014', 'https://github.com/owid/owid-datasets/tree/master/datasets/' + set.replace(/\(/g, '%28').replace(/\)/g, '%29'));
  add('humans', 'humans', 'humans alive', +pop.find(r => r[0] === 'World' && r[2] === '2025')[3], 'World Bank, 2025', 'https://github.com/datasets/population');
  const text2 = fs.readFileSync(path.join(os.tmpdir(), 'ratio-wiki-' + (await wiki(1384812734), 1384812734) + '.html'), 'utf8').replace(/<sup[\s\S]*?<\/sup>/g, '').replace(/<[^>]+>/g, '').replace(/&#160;|&nbsp;/g, ' ').replace(/\s+/g, ' ');
  add('pidigits', 'maths', 'digits of π in the world record for reciting it from memory', +text2.match(/certified by Guinness World Records ?, is ([\d,]+) digits/)[1].replace(/,/g, ''), 'Wikipedia: Piphilology', old(1384812734));

  // 3. exact odds, and the real-life chances they can meet
  const W = 'https://en.wikipedia.org/wiki/', birthday = n => { let p = 1; for (let i = 0; i < n; i++) p *= (365 - i) / 365; return 1 - p; };
  const tidy = p => (p >= .1 ? Math.round(p * 100) : +(p * 100).toPrecision(2)) + '%'; // always a percentage, so both sides read the same way
  const ODDS = {
    heads3: ['a coin landing on heads 3 times in a row', 1 / 8, 'Coin_flipping'], heads6: ['a coin landing on heads 6 times in a row', 1 / 64, 'Coin_flipping'],
    sixes: ['rolling two sixes with two dice', 1 / 36, 'Dice'], yahtzee: ['five dice all landing on the same number', 6 / 6 ** 5, 'Yahtzee'],
    b23: ['two people in a room of 23 sharing a birthday', birthday(23), 'Birthday_problem'], b30: ['two people in a room of 30 sharing a birthday', birthday(30), 'Birthday_problem'], santa: ['nobody drawing their own name in Secret Santa', 1 / Math.E, 'Derangement'],
    aces: ['getting two aces as your first two cards', 1 / 221, 'Poker_probability'], pin: ['guessing a 4-digit PIN first try', 1e-4, 'Personal_identification_number'],
    rps: ['winning rock paper scissors on the first throw', 1 / 3, 'Rock_paper_scissors'], tf: ['guessing 10 true-or-false questions all right', 1 / 1024, 'Binomial_distribution'],
  };
  const LIFE = `muslim person being Muslim|christian person being Christian|hindu person being Hindu|buddhist person being Buddhist|atheist person being an atheist|nones person having no religion|poorest person living in extreme poverty|obese person being obese|shortsight person being short-sighted|cbmen man being colour-blind|cbwomen woman being colour-blind|baldm man balding by age 50|baldw woman losing hair by age 50|migr person getting migraines|bond person having seen a James Bond film|islands person living on an island|righty person being right-handed|hangxiety person getting anxious when hungover|legal person living in a place where same-sex marriage is legal|cousin marriage being between cousins|menlike man’s like on a dating app becoming a match|womenlike woman’s like on a dating app becoming a match|influencer influencer making over $100,000 a year|tornado tornado spinning the opposite way to most|lostbtc bitcoin being lost forever|mps politician in parliament being a woman|salmon salmon egg surviving|bats mammal species being a bat`;
  for (const [k, [name, value, page]] of Object.entries(ODDS)) F['odds-' + k] = { g: 'odds', topic: 'maths', easy: ['heads3', 'rps', 'sixes'].includes(k), hard: ['yahtzee', 'santa', 'aces'].includes(k), name, value, fact: `${cap(name)}: ${tidy(value)}`, src: 'Exact odds', url: W + page };
  for (const l of LIFE.split('|')) { const [, k, name] = l.match(/^(\S+) (.+)$/), f = F[k]; F['life-' + k] = { ...f, easy: false, hard: false, g: 'odds', topic: 'life', name: 'a random ' + name, value: f.value / 100, fact: `A random ${name}: ${f.value}%` }; }
  who.odds = 'The chance of…';
  // 4. The facts go to the game; logic.js pairs them up, always across topics.
  const facts = Object.entries(F).map(([key, f]) => ({ key, kind: f.g, topic: f.topic, easy: f.easy || undefined, hard: f.hard || undefined, name: f.name, value: f.value, fact: f.fact, src: f.src, url: f.url }));
  facts.push(...require('./extra.js').extra().map(x => ({ ...x, extra: true })));
  require('./extra.js').save({ sample: false, who, facts });
  const qs = require('./logic.js').pairs({ who, facts }), by = {}; for (const q of qs) by[q.kind] = (by[q.kind] || 0) + 1;
  console.log(`Facts: ${facts.length}. Topics: ${new Set(facts.map(f => f.topic)).size}. Questions: ${qs.length}. Easy, medium, hard: ${[0, 1, 2].map(n => qs.filter(q => require('./logic.js').inLevel(q.a, q.b, n)).length)}`, by);
})().catch(e => { console.error('FAILED: ' + e.message); process.exitCode = 1; });
