# Don’t Break Atlas

Two random things. One scale. Guess the ratio before Atlas breaks.

- `game/` is the game. `node game/test.js` checks the rules and the questions.
- `site/` is what the website adds: app files, icons, credits and privacy.
- `node tools/build.js` makes the finished website in `dist/`. Any host for plain files can serve it (over https).
- Cloudflare Pages puts it online after every change on `main`. Build command: `node game/test.js && node tools/build.js`, output directory: `dist`, variable `SITE_URL`: the address of the site. If a test fails, the old version stays online.
- `VIRAL.md` is how new questions about viral things are added.
