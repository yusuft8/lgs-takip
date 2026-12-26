// Uygulama internetsiz de açılsın diye bütün dosyalar telefonda saklanır. Önce saklanan kopya açılır,
// yenisi arkada indirilir ve bir sonraki açılışta görünür; sürüm numarası tutmak gerekmez.
const DEPO = "lgs-takip";
const DOSYALAR = [
  "./", "stil.css", "uygulama.js", "karne.js", "konular.js", "depo.js", "manifest.webmanifest",
  "pdfjs/pdf.min.js", "pdfjs/pdf.worker.min.js", "simge/180.png", "simge/192.png",
];

// Dosyalar birlikte yenilenir: biri bile inmezse eski sürüm olduğu gibi kalır, sürümler karışmaz.
async function yenile() {
  const yeniler = await Promise.all(DOSYALAR.map(async d => {
    const y = await fetch(d, { cache: "no-cache" });
    if (!y.ok) throw new Error(`${d}: ${y.status}`);
    return new Response(await y.blob(), { headers: { "Content-Type": y.headers.get("Content-Type") } });
  }));
  const depo = await caches.open(DEPO);
  await Promise.all(DOSYALAR.map((d, i) => depo.put(d, yeniler[i])));
}

self.addEventListener("install", e => e.waitUntil(yenile().then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(DEPO).then(d => d.match(e.request)).then(eski => eski ?? fetch(e.request)));
  if (e.request.mode === "navigate") e.waitUntil(yenile().catch(() => {})); // internet yoksa eldeki kopya yeter
});
