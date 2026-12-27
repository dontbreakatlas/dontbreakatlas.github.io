/* Makes the website: node tools/build.js  ->  dist/
   The game is copied as it is. What is added: the app files, the icons, the credits and the pictures shown when a link is shared.
   SITE_URL (optional): the address the site gets, so shared links show their picture. */
'use strict';
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist'), SITE = (process.env.SITE_URL || '').replace(/\/?$/, '/');
const FILES = ['data.js', 'logic.js', 'fx.js', 'music.js', 'pics.js', 'scene.js', 'jabs.js', 'game.js', 'sounds.js', 'music-start.js', 'music-rest.js', 'style.css'];
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of FILES) fs.copyFileSync(path.join(root, 'game', f), path.join(out, f));
for (const d of ['img', 'fonts']) fs.cpSync(path.join(root, 'game', d), path.join(out, d), { recursive: true });
fs.cpSync(path.join(root, 'site'), out, { recursive: true });

const once = (s, a, b) => { if (s.split(a).length !== 2) throw Error('Not found exactly once: ' + a); return s.replace(a, () => b); };
let html = fs.readFileSync(path.join(root, 'game', 'index.html'), 'utf8');
html = html.replace(/<meta name="claude:search"[^>]*>\n/, '').replace(/<link rel="icon"[^>]*>\n/, '');
const about = 'Two random things. One scale. Guess the ratio before Atlas breaks.', pic = SITE === '/' ? 'share.jpg' : SITE + 'share.jpg';
html = once(html, '<link rel="stylesheet" href="style.css">', `<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="app.css">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/32.png" sizes="32x32" type="image/png">
<link rel="icon" href="icons/96.png" sizes="96x96" type="image/png">
<link rel="apple-touch-icon" href="icons/180.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Don’t Break Atlas">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="google-site-verification" content="KDkYhUBHRTgcs214-Zc98npEtgJhmLru44bdUKcJXx0">
<meta property="og:type" content="website">
<meta property="og:title" content="Don’t Break Atlas">
<meta property="og:description" content="${about}">
<meta property="og:image" content="${pic}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
${SITE === '/' ? '' : `<meta property="og:url" content="${SITE}">\n<link rel="canonical" href="${SITE}">\n`}<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob: https://dontbreakatlas.goatcounter.com; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'">`);
html = once(html, '    <button type="button" id="restart">Change mode</button>\n', '    <button type="button" id="restart">Change mode</button>\n    <button type="button" id="getapp" hidden>Get the app</button>\n    <p class="small" id="apphow" hidden></p>\n');
html = once(html, '  </div>\n</div>\n<p id="say"', '    <p class="small" id="legal"><a href="about.html">Credits and privacy</a></p>\n  </div>\n</div>\n<p id="say"');
html = once(html, '<script src="game.js"></script>\n', '<script src="game.js"></script>\n<script src="count.js"></script>\n<script src="app.js"></script>\n');
fs.writeFileSync(path.join(out, 'index.html'), html);

// The app works without internet: everything is kept on the phone, and swapped as a whole when anything here has changed.
const list = []; (function walk(d) { for (const f of fs.readdirSync(path.join(out, d)).sort()) { const p = path.posix.join(d, f); if (fs.statSync(path.join(out, p)).isDirectory()) walk(p); else if (!['sw.js', '404.html', 'share.jpg'].includes(p)) list.push(p); } })('');
const h = createHash('sha256'); for (const f of list) h.update(f).update(fs.readFileSync(path.join(out, f)));
const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8');
fs.writeFileSync(path.join(out, 'sw.js'), once(once(sw, "'VERSION'", `'${h.digest('hex').slice(0, 12)}'`), '[/*FILES*/]', JSON.stringify(['./', ...list.filter(f => f !== 'index.html')])));
console.log(`dist/: ${list.length + 3} files, ${(list.reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0) / 1e6).toFixed(1)} MB`);
