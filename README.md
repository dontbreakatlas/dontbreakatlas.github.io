# Don’t Break Atlas

Two random things. One scale. Guess the ratio before Atlas breaks.

- `game/` is the game. `node game/test.js` checks the rules and the questions.
- `site/` is what the website adds: app files, icons, credits and privacy.
- `node tools/build.js` makes the finished website in `dist/`. Any host for plain files can serve it (over https).
- `.github/workflows/website.yml` tests it, builds it and puts it online after every change on `main`, at https://dontbreakatlas-cloud.github.io/dont-break-atlas/. If a test fails, the old version stays online.
- `VIRAL.md` is how new questions about viral things are added.
