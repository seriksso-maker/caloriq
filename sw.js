// Appen virker uten nett: svar fra lageret med en gang, hent ny utgave i bakgrunnen.
// Legger du til en fil, sett den i lista. Øk tallet i versjon.js ved hver ny utgave.
importScripts('versjon.js');
const UTGAVE = 'caloriq-' + self.VERSJON;
const FILER = ['./', 'app.css', 'versjon.js', 'js/app.js', 'js/beregn.js', 'js/lager.js', 'js/mat.js', 'js/rapport.js', 'js/paaminnelse.js', 'js/renhet.js', 'js/skann.js', 'js/trening.js', 'data/matvarer.json',
  'lib/zxing.min.js', 'lib/onest-latin-wght-normal.woff2', 'lib/manrope-latin-wght-normal.woff2', 'manifest.webmanifest', 'ikoner/bue.svg', 'ikoner/bue-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(UTGAVE).then(c => c.addAll(FILER.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(caloriq|matvekt)-/.test(n) && n !== UTGAVE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.ics')) return; // oppslag på nett og kalenderfiler går utenom
  e.respondWith(caches.open(UTGAVE).then(async c => {
    const nokkel = e.request.mode === 'navigate' ? './' : e.request;
    const lagret = await c.match(nokkel, { ignoreSearch: true });
    const nett = fetch(u.href, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(nokkel, r.clone()); return r; });
    if (lagret) { e.waitUntil(nett.catch(() => {})); return lagret; }
    return nett;
  }));
});
