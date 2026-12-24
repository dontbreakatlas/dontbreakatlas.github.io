/* What has gone viral? node tools/trends.js   (behind a proxy: NODE_USE_ENV_PROXY=1)
   Compares the most read Wikipedia pages of the last month with the 2 weeks before. A page counts as viral when it had
   a day with 300,000 readers or more and its 5 best days were at least 4 times its normal. Prints nothing viral, or a list. */
'use strict';
const DAY = 864e5, WHO = { 'User-Agent': 'RatioGameDataBuilder/1.0 (small trivia game)' }, BIG = 300000, TIMES = 4;
const skip = t => /^(Main_Page|Special:|Wikipedia:|Portal:|Help:|File:|Category:|Template:|Deaths_in_|List_of_|Lists_of_|\d{4}_in_|\.\w+$|XXX)/i.test(t);
(async () => {
  const days = [];
  const day = async i => {
    const d = new Date(Date.now() - i * DAY).toISOString().slice(0, 10).replaceAll('-', '/');
    for (let n = 0; n < 6; n++) {
      const r = await fetch(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${d}`, { headers: WHO, signal: AbortSignal.timeout(15000) }).catch(() => null); if (!r) continue;
      if (r.ok) { days.push([i, new Map((await r.json()).items[0].articles.map(a => [a.article, a.views]))]); break; } await r.text(); // the rest of the answer must be read, or the next one waits for it
      if (r.status === 404) break; // not counted yet
      if (n < 5) await new Promise(z => setTimeout(z, 1000 * Math.min(30, (+r.headers.get('retry-after') || 5) * (n + 1) + 1)));
    }
    await new Promise(z => setTimeout(z, 300));
  };
  let next = 1; await Promise.all([0, 1].map(async () => { while (next <= 46) await day(next++); })); days.sort((a, b) => a[0] - b[0]); // two at a time, no more
  const now = days.filter(([i]) => i <= 32).slice(0, 31), before = days.filter(d => !now.includes(d)); if (now.length < 20 || before.length < 10) throw Error('Too few days could be read: ' + days.length);
  const out = [];
  for (const t of new Set(now.flatMap(([, m]) => [...m.keys()]))) {
    if (skip(t)) continue; const v = now.map(([, m]) => m.get(t) || 0), peak = Math.max(...v); if (peak < BIG) continue;
    const low = before.map(([, m]) => m.get(t) || Math.min(...m.values())).sort((a, b) => a - b), usual = low[low.length >> 1], times = v.sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0) / 5 / usual;
    if (times >= TIMES) out.push({ page: t.replaceAll('_', ' '), peak, times });
  }
  out.sort((a, b) => b.peak - a.peak);
  console.log(out.length ? out.slice(0, 25).map(o => `${o.page} | best day ${o.peak.toLocaleString('en-US')} readers | ${o.times.toFixed(0)}x its normal`).join('\n') : 'NOTHING VIRAL');
})().catch(e => { console.error(String(e)); process.exit(1); });
