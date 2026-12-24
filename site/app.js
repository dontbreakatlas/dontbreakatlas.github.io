/* The website as an app: keeps the game on the device, and the "Get the app" button in the menu. */
(() => {
  'use strict';
  const button = document.getElementById('getapp'), how = document.getElementById('apphow');
  if ('serviceWorker' in navigator && location.protocol === 'https:' || location.hostname === 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
  const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true; if (installed) return;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1; let offer = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; button.hidden = false; });
  addEventListener('appinstalled', () => { button.hidden = how.hidden = true; });
  if (apple) button.hidden = false; // an iPhone never offers it by itself
  button.onclick = async () => {
    if (offer) { const o = offer; offer = null; o.prompt(); const { outcome } = await o.userChoice; if (outcome) button.hidden = true; return; }
    how.textContent = 'Tap the Share button in your browser, then “Add to Home Screen”.'; how.hidden = false;
  };
})();
