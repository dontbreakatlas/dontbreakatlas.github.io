/* Pure rules: scoring, slider scale, formatting, pairing facts, the daily set. Shared by the game and test.js. */
(function (root) {
  'use strict';
  const DAY = 864e5;
  // Slider steps: -300..300, where step/100 = log10(B / A). So -300 = 1000:1, 0 = 1:1, 300 = 1:1000.
  const toRatio = step => 10 ** (step / 100);
  const real = q => q.b.value / q.a.value;
  // How close a guess is, 0 to 100. The nearest slider stop gives 100, 2 times off about 75, 5 times off about 32, 10 times off 0. The wrong side gets half.
  const close = (step, truth) => {
    const log = Math.log10(truth), off = Math.abs(step / 100 - log), p = Math.max(0, 1 - Math.max(0, off - .065) / .935);
    return Math.round(100 * p * (step * log > 0 ? 1 : .5));
  };
  // What a guess scores. Within about 1.3 times counts as a perfect Equal: 100, and the scale does not move.
  const points = (step, truth) => { const c = close(step, truth); return c >= 95 ? 100 : c; };
  // How far the scale has tipped: 0 is level, 1 is the edge. Every point lost tips it, nothing tips it back.
  // Past 1 more than half of all points in the game are gone, so 50% is out of reach and it falls, even with questions left.
  const tilt = (got, n) => got.reduce((a, g) => a + 100 - g, 0) / (n * 50);
  // What he has left, in percent: 100 to begin with, 0 only when he breaks.
  const strength = t => t > 1 + 1e-9 ? 0 : Math.max(1, Math.round(100 - 100 * t));
  // The other way round: how many times off (on the right side) every guess would have to be to average this score.
  const timesOff = p => 10 ** (.065 + .935 * (1 - p / 100));
  // How many times too high or too low one guess was.
  const missBy = (step, truth) => 10 ** Math.abs(step / 100 - Math.log10(truth));
  function num(n) {
    if (n < 1.995) return String(+n.toFixed(2));
    if (n < 9.95) return String(+n.toFixed(1));
    return Math.round(n).toLocaleString('en-US');
  }
  // Few, round stops, so the number stays calm while you drag: 1, 1.2, 1.5, 2 ... 800, 1,000
  const HALF = [...[1, 10, 100].flatMap(k => [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8].map(x => Math.round(x * k * 10) / 10)), 1000];
  const STOPS = [...HALF.slice(1).reverse().map(x => -100 * Math.log10(x)), ...HALF.map(x => 100 * Math.log10(x))];
  const nearest = step => STOPS.reduce((a, b, i) => Math.abs(b - step) < Math.abs(STOPS[a] - step) ? i : a, 0);
  const show = r => r >= 1 ? '1 : ' + num(r) : num(1 / r) + ' : 1';
  function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; }
  const today = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / DAY); // changes at midnight where the player is
  // A plain shuffle: any two cards may meet if they are measured in the same thing and their ratio fits on the scale.
  // One exception: teenagers never stand next to sex.
  const TEEN = f => f.topic === 'school' || /^(awake|awakesleep|hwork)$/.test(f.key), SEXY = f => f.topic === 'sex' || f.topic === 'dating';
  const KINDS = new Set(['count', 'money', 'time', 'size', 'weight', 'speed']);
  // Every allowed pair of facts is a question. The side the bigger one is on comes from the id, so it is fixed and evenly split.
  // Only plain amounts: percentages and chances are left out, they were confusing.
  const steps = (h, s) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h; }, stir = h => { h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; };
  // How hard a question is: well-known things count 0, ordinary 1, little-known 2, and 1 more when they are over 100 times apart.
  const mark = f => f.easy ? 0 : f.hard ? 2 : 1, hardness = (x, y) => mark(x) + mark(y) + (x.value > 100 * y.value || y.value > 100 * x.value ? 1 : 0);
  // Easy takes 0 and 1, Medium 1 to 3, Hard 2 and up, so the levels share some questions.
  const LEVELS = [[0, 1], [1, 3], [2, 5]], inLevel = (x, y, level) => { const h = hardness(x, y); return h >= LEVELS[level][0] && h <= LEVELS[level][1]; };
  function question(data, x, y, h) { // two facts, in the order of their keys
    const big = x.value > y.value ? x : y, small = big === x ? y : x;
    return { id: x.key + ' ' + y.key, h, kind: x.kind, ask: data.who[x.kind], a: h & 1 ? big : small, b: h & 1 ? small : big };
  }
  const fits = (x, y) => { if (x.kind !== y.kind) return false; const r = x.value > y.value ? x.value / y.value : y.value / x.value; return r >= 1.2 && r <= 500 && !(TEEN(x) && SEXY(y)) && !(TEEN(y) && SEXY(x)); };
  function pairs(data) {
    const out = [], F = data.facts.filter(f => KINDS.has(f.kind)).sort((x, y) => x.key < y.key ? -1 : 1), byKind = {};
    F.forEach(f => (byKind[f.kind] = byKind[f.kind] || []).push(f));
    for (const x of F) { const mates = byKind[x.kind], start = steps(2166136261, x.key + ' '); for (let j = mates.indexOf(x) + 1; j < mates.length; j++) if (fits(x, mates[j])) out.push(question(data, x, mates[j], stir(steps(start, mates[j].key)))); }
    return out;
  }
  const index = new WeakMap(), byKey = data => { let m = index.get(data); if (!m) index.set(data, m = new Map(data.facts.map(f => [f.key, f]))); return m; };
  const make = (data, x, y) => { if (x.key > y.key) [x, y] = [y, x]; return question(data, x, y, hash(x.key + ' ' + y.key)); };
  // One question from its id, or nothing if it is no longer in the game.
  function find(data, id) {
    const [k, l] = String(id).split(' '), x = byKey(data).get(k), y = byKey(data).get(l);
    return x && y && k < l && KINDS.has(x.kind) && fits(x, y) ? make(data, x, y) : undefined;
  }
  const deck = (data, mode, clean) => { const m = MODES.find(m => m.id === mode) || MODES[0]; return data.facts.filter(f => KINDS.has(f.kind) && isIn(f, m) && !(clean && adult(f))); };
  // Picks the next question at random from the cards of one mode, that fits the level. `seen` holds the ids of every question this device has had, oldest first.
  // No card comes back while there are cards you have not had. After that, the ones you had longest ago.
  // What this device has had: every question, and when each card last came up.
  function memory(ids) { const m = { had: new Set(), last: new Map(), i: 0, add(id) { m.had.add(id); m.i++; for (const k of id.split(' ')) m.last.set(k, m.i); } }; ids.forEach(m.add); return m; }
  function pick(data, cards, level, seen, rand = Math.random) {
    const { had, last, i } = seen.had ? seen : memory(seen);
    const age = f => { const n = last.get(f.key); return n ? i - n + 1 : 1e9; }, id = (x, y) => x.key < y.key ? x.key + ' ' + y.key : y.key + ' ' + x.key;
    const ok = (x, y) => x !== y && fits(x, y) && inLevel(x, y, level) && !(last.has(x.key) && last.has(y.key) && had.has(id(x, y))), any = a => a[Math.floor(rand() * a.length)];
    // A random card first, then one of its questions, so every card has the same chance.
    const from = pool => {
      const same = {}; for (const f of pool) (same[f.kind] = same[f.kind] || []).push(f);
      for (const left = pool.slice(); left.length;) {
        const j = Math.floor(rand() * left.length), x = left[j]; left[j] = left[left.length - 1]; left.pop();
        const mates = same[x.kind].filter(y => ok(x, y)); if (mates.length) return make(data, x, any(mates));
      }
    };
    const fresh = from(cards.filter(f => !last.has(f.key))); if (fresh) return fresh;
    const old = cards.map(f => [age(f), f]).sort((x, y) => y[0] - x[0]);
    for (let n = 1; n < old.length; n++) for (let m = 0; m < n; m++) if (ok(old[n][1], old[m][1])) return from(old.filter(o => o[0] >= old[n][0] * .8).map(o => o[1]));
    // Every question of this kind has been had: start again with the oldest.
    const all = new Set(had); had.clear(); const again = from(cards); all.forEach(x => had.add(x)); return again;
  }
  // The modes: subjects, then single cards from other subjects that belong there too. Both cards of a question are from the mode.
  const MODES = [['all', 'Random'],
    ['net', 'Internet', 'online tech crypto', 'onlyfans ofcreators phub phubvisit sexcom bathw ashley grind tinderpay swipes matches replika tinderday of ofavg skibidi rickroll rickpay cpenguin ao3 booktok mukbang netshare dinogame rbx iceb jakepaul nft shein view-baby-shark n-labubu musk bezos muskvote fyrefraud minebuy trump moonhoax marsh gta6 beemovie blockbust furries bieberhair octlost uberphones fortpl pogodl mariah willsmith fnbr mineday mcsold subwayd fruitn pubgp pikachu muskids amazemp snowpay csloot fortnt pogomon flappy minew obsidian squidwait wowsubs candyp candylvl alphago fortwc gtaprice acnh codpl gta5d rubrob uhcrev labuceo stardewc luigi64 cuberec jigsaw'],
    ['show', 'Movies & Music', 'screen music', 'marsh hpreject pikachu kimk britney kimpost kenfyre yeezy metgala lipkit rhode jordans n-barbie barbied mountain jakepaul roganv roganp moonwatch santa lofi charlie bieberhair earbite shaq hefgrave titanicship sinking trex blaine bathw mario fyrefraud woodmed louvrejob ringus oldest escobar solomon eggt beastg beastgp domin ojchase swkid mjcoffin gtamusic nixonf beatsul elvdose mariovoice beastgc ninjadrake oscarself selfoscar gangn rickus swkid barbieone'],
    ['play', 'Games', 'play', 'kaisubs subathon jackpot backr beastcount squid squidprize beastg beastgp', 'furries fursuit blaine rollercoaster ducks28 barbied n-barbie supersoak bratz atomkit toysdebt aquad beaniefk furbyx labuceo n-labubu atomsold easybr pollyr cabbag'],
    ['wild', 'Weird World', 'animals body nature space sport food bathroom health faith travel building home science humans transport art money brands wealth farm drink school maths life fashion gross sleep', 'rollercoaster tajw terrac tutm tutco gardner gardnt antw boxjel mikech mikecm winch winct caponej rasput napoleon queen potus jets ismail muskids coronuk alaska greenlp footwar insulin1 amazemp billion supersoak bratz atomkit atomsold beaniefk furbyx toysdebt cokeform clints snowpay fursuit labuceo emoji captcha nukes shortwar cave miners phonecheck nokia roadster everestd bodies mosq lifeboats jackpot cryo cryon cryolow ashes emub emuk dancep pompei centra catac colos molassh taipan rabiesd snaked gagel headaw airbob ebayl pixelpage moodeng escb bisonk andest fr24 concsea segw segws waymod atlasr neural passwn smsday kowloon reichelt doomsd nfoot hindb hindd dbcoop alcatr bodyw area51 area51b dressb eggl laikaw chapot stormy harambe octmugs'],
    ['dark', '18+', 'death crime power history hardship rights sex dating love', 'sharkatt sharkkill lightn depress anx smokers cigs chicks pigsd horsesd cowsd shrimpd chickd beeflife heaviest awake awakesleep hefgrave prosti sexwork tornadow hurricane tsunami sinking airport18 kidney earbite supersize wasted overboard wickdog wickall kenny simsdead hawk woodmed pyramidbuild moonhoax area51 area51b harambe bathw herpes snus juulw hiccup solomon titanicship streisand plasticbag abortion67 abortions pill ivf surro gay gays38 tampons n-cocaine beermile tequila vapers davidst manneken sharkvirgin octmugs octlost hitman escobar births pregnant wolfwords pee n-poop farts barney rewardbl cork archie archiet roulall casinoh casinot wsopmain moneymk moneymw jackpot powerodd vegasv babygrey hangscript smoke7 silkbtc beerfl beerd aquad fappj overd gaydeath nappen louvrejob kenny wickall wickdog simsdead hawkd twhack twhackn catspy mjmem stuxn', 'biebfine cenatarr kidney bathw earbite limewire yahoo yahooc equif equifm note7 metapw bbad1 interv sonicl dogelawsuit clints bezyac diabim zsaf mjmem trampol toileti scamlv cheatm monica clintf clintj airport18 heaviest hiccup queen muskids topless cokeh lsdt mdmat mdmap cannab loveletter wannapc celebp supersize stormyf nvill moonhoax titanicship exorc baywatch streisand plasticbag area51 area51b lawnd jets awake awakesleep pyramidbuild redransom fbfine tutco hawk podkids easybr woodmed fyrefraud harambe simsall sinkingx ftxhole millcough anx actionl mjdoc svalb falkt football greenlp billion usinsure amazemp airpman wasted sf mariahall coronuk heaviest mosqw headawx tutm stuxn sonicl liz titanicship napoleon exfine sheenf pointn krakh solomon piratef']
  ].map(([id, name, topics, more = '', not = '']) => ({ id, name, topics: topics && new Set(topics.split(' ')), more: new Set(more.split(' ')), not: new Set(not.split(' ')) }));
  // Sex, dating, drink, drugs and gambling: part of the mode 18+, and kept out of the daily game.
  const ADULT = [new Set('sex dating love'.split(' ')), new Set('abortion67 abortions pill herpes ivf surro gay gays38 tampons n-cocaine beermile tequila snus cigs vapers smokers juulw hefgrave davidst manneken sharkvirgin octmugs octlost hitman escobar births pregnant wolfwords pee n-poop farts barney rewardbl cork archie archiet roulall casinoh casinot wsopmain moneymk moneymw jackpot powerodd vegasv babygrey hangscript smoke7 silkbtc beerfl beerd aquad fappj overd gaydeath nappen cosby weinst chapokill epstein'.split(' '))], adult = f => ADULT[0].has(f.topic) || ADULT[1].has(f.key) || !!f.modes && f.modes.includes('adult');
  const isIn = (f, m) => !m.topics || m.id === 'dark' && adult(f) || !m.not.has(f.key) && (m.topics.has(f.topic) || m.more.has(f.key) || !!f.modes && f.modes.includes(m.id));
  const inMode = (q, id) => { const m = MODES.find(m => m.id === id) || MODES[0]; return isIn(q.a, m) && isIn(q.b, m); };
  // The daily game: the same five questions for everybody on the same date, worked out from the date alone, so it changes by itself at midnight. Days picked by hand come first (data.plan), any other day draws the strongest cards (data.best).
  // Only cards that are not little known, and none about sex, drink, drugs or gambling.
  // Every card belongs to one of 40 days, so none comes back in the daily game for 40 days, and a card added later changes few days.
  const FIRST = 20810, DAILY = 5; // the first daily game: 23 December 2026
  function daily(data, day) {
    const picked = ((data.plan || {})[day] || '').split(', ').map(id => find(data, id)).filter(Boolean); if (picked.length === DAILY) return picked;
    const near = new Set(); for (const d in data.plan) if (Math.abs(d - day) < 40) for (const k of data.plan[d].split(/, | /)) near.add(k);
    const top = new Map((data.best || '').split(' ').map((k, i) => [k, i])), slot = f => (top.has(f.key) ? top.get(f.key) : hash('day ' + f.key)) % 40; // new strong cards go at the end of the list, so no other day changes
    const pool = data.facts.filter(f => KINDS.has(f.kind) && !f.hard && !adult(f) && !near.has(f.key) && slot(f) === day % 40).map(f => [top.has(f.key) ? 0 : 1, hash(day + ' ' + f.key), f]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]); let best = [];
    for (let turn = 0; turn < pool.length && best.length < DAILY; turn++) { // hardly ever needed: when pairs run out, start again from another card
      const out = [], used = new Set(), n = {};
      for (const [most, hard, strong] of [[2, 1, 1], [3, 2, 1], [2, 1], [5, 1], [5, 2]]) for (const x of pool) {
        if (out.length === DAILY || strong && turn > 2 || used.has(x) || (n[x.kind] || 0) >= most || strong && !top.has(x.key)) continue;
        const y = pool.find(y => y !== x && !used.has(y) && (!strong || top.has(y.key)) && fits(x, y) && hardness(x, y) <= hard); if (y) { used.add(x).add(y); n[x.kind] = (n[x.kind] || 0) + 1; out.push(make(data, x, y)); }
      }
      if (out.length > best.length) best = out; pool.push(pool.shift());
    }
    return best;
  }
  // The score of a game as it is shown at the end: how close, out of 100. Below 50 he broke.
  const score = (got, n) => { const sum = got.reduce((a, b) => a + b, 0), mean = sum / got.length; return tilt(got, n) > 1 + 1e-9 ? Math.min(49, Math.round(mean)) : sum === n * 50 ? 50 : Math.max(51, Math.round(mean)); };
  // What gets sent when you share. A link to a game carries its questions and your score, so a friend plays the same ones.
  const link = (ids, close) => '#' + [close, ...ids.map(id => id.replace(' ', '.'))].join('~');
  const unlink = hash => { const m = /^#(\d{1,3})((?:~[a-z0-9-]+\.[a-z0-9-]+){1,20})$/i.exec(hash || ''); return m && +m[1] <= 100 ? { close: +m[1], ids: m[2].slice(1).split('~').map(x => x.replace('.', ' ')) } : null; };
  // His insult goes along: `said` is the one on your screen.
  function message(got, n, home, day, ids, said) {
    const close = score(got, n), down = tilt(got, n) > 1 + 1e-9, same = home && !day && ids.length <= 20;
    return [`Don’t Break Atlas${day ? ' daily #' + (day - FIRST + 1) : ''}`, `${close} : ${100 - close}  ${down ? `I broke him on question ${got.length} of ${n}` : 'He’s still standing'}`, n <= 20 ? got.map(g => g === 100 ? '🎯' : g >= 70 ? '🟨' : g >= 35 ? '🟫' : '⬛').join('') + (down ? '💥' : '') : '', said ? `Atlas to me: “${said}”` : '', home ? `${day || same ? 'Same questions. ' : ''}See what he says to you:\n${home}${same ? link(ids, close) : ''}` : ''].filter(Boolean).join('\n');
  }
  const api = { FIRST, daily, score, link, unlink, message, MODES, isIn, adult, inMode, STOPS, nearest, toRatio, real, close, points, tilt, strength, timesOff, missBy, num, show, hash, today, pairs, inLevel, deck, find, memory, pick };
  if (typeof module !== 'undefined') module.exports = api; else root.Logic = api;
})(this);
