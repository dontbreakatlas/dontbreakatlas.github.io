/* Counts visits, games started and games finished, with GoatCounter: no cookies, nothing saved on the device. Only on the real site. */
(() => {
  'use strict';
  if (location.hostname !== 'dontbreakatlas.github.io' || navigator.webdriver) return;
  const send = (path, event) => {
    const u = new URLSearchParams({ p: path, t: event ? path : document.title, r: document.referrer, s: innerWidth, q: location.search, rnd: Math.random().toString(36).slice(2) });
    if (event) u.set('e', 'true');
    new Image().src = 'https://dontbreakatlas.goatcounter.com/count?' + u;
  };
  send('/');
  addEventListener('atlas', e => send(e.detail, true));
})();
