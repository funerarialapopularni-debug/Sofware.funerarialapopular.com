/* Service worker de Funeraria La Popular.
   - La interfaz se guarda para que abra aunque no haya internet (modo de solo consulta).
   - Librerías, letras y fotos del catálogo se guardan al usarlas.
   - Los datos y las operaciones van siempre en vivo a la API (nunca se guardan aquí). */
const CACHE = 'lapopular-v7';
const SHELL = ['./', './index.html', './config.js', './manifest.json', './icon.png?v=2', './icon-192.png?v=2'];
const LIBS = [
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js',
  'https://cdn.jsdelivr.net/npm/sweetalert2@11.14.5/dist/sweetalert2.all.min.js',
  'https://cdn.jsdelivr.net/npm/tom-select@2.3.1/dist/css/tom-select.default.min.css',
  'https://cdn.jsdelivr.net/npm/tom-select@2.3.1/dist/js/tom-select.complete.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'
];
const GUARDAR = /^(cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|lh3\.googleusercontent\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(LIBS.map(u => fetch(u, { mode: 'no-cors' }).then(r => c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    // Interfaz: primero la red (para tener siempre la última versión), si no hay internet la copia guardada.
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
    return;
  }
  if (GUARDAR.test(u.hostname)) {
    // Librerías, letras y fotos: la copia guardada al instante y se actualiza por detrás.
    e.respondWith(caches.open(CACHE).then(async k => {
      const guardada = await k.match(e.request);
      const red = fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) k.put(e.request, r.clone()); return r; }).catch(() => guardada);
      return guardada || red;
    }));
  }
  // La API (script.google.com) no se toca: siempre en vivo.
});
