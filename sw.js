/*
  Lista della Spesa — service worker v1.0.0
  Mette in cache i file dell'app per farla funzionare offline (anche in modalità aereo).
  Strategia: risponde subito dalla cache e intanto scarica la versione aggiornata,
  che si vede alla riapertura successiva.
  Non tocca i dati dell'utente, che stanno nel localStorage del browser.
*/
const CACHE = 'lista-spesa-v1.0.0';
const FILE_APP = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', evento => {
  evento.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE_APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', evento => {
  evento.waitUntil(
    caches.keys()
      .then(chiavi => Promise.all(chiavi.filter(k => k.startsWith('lista-spesa-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', evento => {
  const req = evento.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Font di Google: dalla cache se ci sono, altrimenti dalla rete; senza rete l'app usa i font di sistema.
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    evento.respondWith(caches.open(CACHE).then(cache => cache.match(req).then(inCache => inCache ||
      fetch(req).then(risp => { if (risp && (risp.ok || risp.type === 'opaque')) cache.put(req, risp.clone()); return risp; }).catch(() => Response.error()))));
    return;
  }
  if (url.origin !== self.location.origin) return;
  evento.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req, { ignoreSearch: true }).then(inCache => {
        const daRete = fetch(req)
          .then(risp => { if (risp && risp.ok) cache.put(req, risp.clone()); return risp; })
          .catch(() => inCache || Response.error());
        if (inCache) { evento.waitUntil(daRete.catch(() => {})); return inCache; }
        return daRete;
      })
    )
  );
});
