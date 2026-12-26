// Uygulama internetsiz de açılsın diye bütün dosyalar telefonda saklanır. Önce saklanan kopya açılır,
// yenisi arkada indirilir ve bir sonraki açılışta görünür; sürüm numarası tutmak gerekmez.
const DEPO = "lgs-takip";
const DOSYALAR = [
  "./", "stil.css", "uygulama.js", "karne.js", "konular.js", "depo.js", "manifest.webmanifest",
  "pdfjs/pdf.min.js", "pdfjs/pdf.worker.min.js", "simge/180.png", "simge/192.png",
];

self.addEventListener("install", e => e.waitUntil(caches.open(DEPO).then(d => d.addAll(DOSYALAR)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(DEPO).then(async depo => {
    const eski = await depo.match(e.request);
    const yeni = fetch(e.request.url, { cache: "no-cache" }).then(async y => {
      if (y.ok) await depo.put(e.request, y.clone());
      return y;
    });
    if (!eski) return yeni;
    e.waitUntil(yeni.catch(() => {})); // internet yoksa eldeki kopya yeter
    return eski;
  }));
});
