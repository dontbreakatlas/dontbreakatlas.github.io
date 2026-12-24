/* Adds new cards, but only if every number is really on its Wikipedia page.
     node tools/add-cards.js new.txt            checks only
     node tools/add-cards.js new.txt --write    checks, then puts them in game/more.txt and game/data.js
   One card per line:  kind|key|topic|modes|text|value|Wikipedia page|words on that page, with the number in them
     *count|slavnow|rights||people living as slaves today|49600000|Slavery in the 21st century|49.6 million
   *  in front of the kind: famous (easy). !: little known (hard). kinds: count money time size weight speed. */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const G = path.join(__dirname, '..', 'game'), KINDS = ['count', 'money', 'time', 'size', 'weight', 'speed'], MODES = ['net', 'show', 'play', 'wild', 'adult', 'dark'];
const UNITS = ['s', 'min', 'h', 'weeks', 'days', 'months', 'years', 'g', 'kg', 'tonnes', 'lb', 'mm', 'cm', 'm', 'km', 'in', 'ft', 'km/h', 'mph'];
const WORDS = Object.fromEntries('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ').map((w, i) => [w, i + 1])); Object.assign(WORDS, { thirty: 30, forty: 40, fifty: 50, sixty: 60 });
const plain = t => t.replace(/\{\{(?:US|AU|CA)?\$\|?([^}|]*)[^}]*\}\}/g, '$$$1').replace(/<ref[^>/]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->/g, '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/'''|''/g, '').replace(/&nbsp;|\{\{(?:nbsp|spaces|sp)\}\}/g, ' ').replace(/\{\{convert\|([\d.,]+)\|([^|}]+)[^}]*\}\}/gi, '$1 $2').replace(/\s+/g, ' ');
const numbers = s => [...(s.replace(/,,/g, ',').match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => +x.replace(/,/g, '')), ...Object.keys(WORDS).filter(w => RegExp(`\\b${w}\\b`, 'i').test(s)).map(w => WORDS[w])];
// Twenty pages at a time: Wikipedia slows down whoever asks too often.
const pages = new Map();
async function load(titles) {
  const u = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'ids|content', rvslots: 'main', format: 'json', formatversion: 2, redirects: 1, titles: titles.join('|') });
  for (let n = 0; n < 5; n++) {
    const r = await fetch(u, { headers: { 'User-Agent': 'RatioGameDataBuilder/1.0 (small trivia game)' }, signal: AbortSignal.timeout(30000) }), body = await r.text();
    if (r.ok) {
      const { query } = JSON.parse(body), to = new Map([...(query.normalized || []), ...(query.redirects || [])].map(x => [x.from, x.to]));
      for (const t of titles) { let u = t; while (to.has(u)) u = to.get(u); const p = query.pages.find(p => p.title === u), v = p && p.revisions && p.revisions[0]; pages.set(t, v && { title: p.title, rev: v.revid, text: plain(v.slots.main.content) }); }
      return;
    }
    const s = Math.min(60, (+r.headers.get('retry-after') || 3) + 1); console.log(`Wikipedia says ${r.status}, waiting ${s} s`); await new Promise(z => setTimeout(z, 1000 * s));
  }
  throw Error('Wikipedia does not answer');
}
(async () => {
  const [file, write] = process.argv.slice(2), D = JSON.parse(fs.readFileSync(path.join(G, 'facts.json'), 'utf8')), keys = new Set(D.facts.map(f => f.key)), topics = new Set(D.facts.map(f => f.topic)), names = new Set(D.facts.map(f => f.name.toLowerCase())), good = []; let bad = 0;
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => l.trim() && l[0] !== '#'), titles = [...new Set(lines.map(l => l.split('|')[6]).filter(Boolean))];
  for (let i = 0; i < titles.length; i += 20) { await load(titles.slice(i, i + 20)); await new Promise(z => setTimeout(z, 900)); }
  for (const line of lines) {
    const p = line.split('|'), [k, key, topic, modes, text, value, title] = p, words = p.slice(7).join('|'), kind = k.replace(/^[*!]/, ''), no = why => { bad++; console.log('NO  ' + key + ': ' + why); };
    if (p.length < 8 || !words) { no('needs 8 fields'); continue; } if (!KINDS.includes(kind)) { no('kind ' + kind); continue; } if (!/^[a-z0-9]{2,14}$/.test(key) || keys.has(key)) { no('key is odd or already used'); continue; }
    if (!topics.has(topic)) { no('topic must be one of: ' + [...topics].join(' ')); continue; } if (modes.split(' ').some(m => m && !MODES.includes(m))) { no('modes'); continue; }
    if (text.length < 4 || text.length > 82 || /[<>&"]/.test(text) || names.has(text.toLowerCase())) { no('text too long (82 at most), used before, or with odd signs'); continue; }
    const unit = !['count', 'money'].includes(kind), m = value.match(/^([\d.]+)(?: (\S+))?$/); if (!m || !(+m[1] > 0) || unit !== !!m[2] || unit && !UNITS.includes(m[2])) { no('value ' + value); continue; }
    const w = pages.get(title); if (!w) { no('no page called ' + title); continue; }
    const at = w.text.search(RegExp(words, 'i')), hit = at >= 0 && w.text.match(RegExp(words, 'i'))[0]; if (!hit) { no('those words are not on the page'); continue; }
    if (!numbers(hit).some(g => [1, 1e3, 1e6, 1e9, 1e12].some(x => Math.abs(g * x - m[1]) <= .011 * m[1]))) { no(`${value} is not in “${hit}”`); continue; }
    keys.add(key); names.add(text.toLowerCase()); good.push([k, key, topic, text, value, 'Wikipedia: ' + w.title, 'https://en.wikipedia.org/w/index.php?oldid=' + w.rev, modes.trim().replace(/ +/g, ',')].join('|'));
    console.log(`ok  ${key}: ${text} = ${value}\n      … ${w.text.slice(Math.max(0, at - 130), at + hit.length + 90)} …`); 
  }
  console.log(`${good.length} good, ${bad} not`); if (bad) process.exitCode = 1;
  if (write === '--write' && !bad && good.length) { fs.appendFileSync(path.join(G, 'more.txt'), good.join('\n') + '\n'); console.log(execFileSync('node', [path.join(G, 'extra.js')]).toString() + execFileSync('node', [path.join(G, 'test.js')]).toString()); }
})().catch(e => { console.error(String(e)); process.exit(1); });
