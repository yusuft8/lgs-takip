// Kayıt ve analiz. Bütün durum telefonda, tek bir localStorage kaydında durur.
import { DERSLER, konuBul, sade } from "./konular.js";

const ANAHTAR = "lgs-takip";
const SON = 6; // analiz son 6 denemeye bakar; eski hatalar bugünkü durumu gölgelemesin

export let durum = JSON.parse(localStorage.getItem(ANAHTAR)) ?? { surum: 1, ogrenci: null, denemeler: [], cozulen: {}, yedek: null };

// Önce diske yazılır: yer kalmadıysa hata fırlar, eldeki kayıt değişmez.
function kaydet(yeni) {
  localStorage.setItem(ANAHTAR, JSON.stringify(yeni));
  durum = yeni;
}

export const kimlik = d => `${d.tarih}|${d.ad}`;
export const soruAnahtari = (d, s) => `${kimlik(d)}|${s.ders}${s.no}`;
export const karneler = () => durum.denemeler.filter(d => d.sorular);

// Karnenin geçmiş listesi deneme adını "…" ile kesiyor, o yüzden ad baştan karşılaştırılır.
function ayniDeneme(a, b) {
  const [x, y] = [a, b].map(d => sade(d.ad).replace(/(…|\.\.\.)$/, "").trim());
  return a.tarih === b.tarih && (x.startsWith(y) || y.startsWith(x)
    || Object.keys(DERSLER).every(k => a.dersler[k].net === b.dersler[k].net));
}

function denemeKoy(liste, d) {
  const i = liste.findIndex(x => ayniDeneme(x, d));
  if (i < 0) liste.push(d);
  else if (d.sorular || !liste[i].sorular) liste[i] = d; // yalnızca net olan satır, tam karnenin yerine geçemez
}

const sirala = liste => liste.sort((a, b) => a.tarih.localeCompare(b.tarih));

export function karneEkle({ gecmis, ...karne }) {
  const yeni = structuredClone(durum);
  for (const d of [...gecmis, karne]) denemeKoy(yeni.denemeler, d);
  sirala(yeni.denemeler);
  yeni.ogrenci ??= karne.ogrenci;
  kaydet(yeni);
}

export function denemeSil(id) {
  kaydet({ ...durum, denemeler: durum.denemeler.filter(d => kimlik(d) !== id) });
}

export function cozulduIsaretle(anahtar, cozuldu) {
  const cozulen = { ...durum.cozulen };
  if (cozuldu) cozulen[anahtar] = 1; else delete cozulen[anahtar];
  kaydet({ ...durum, cozulen });
}

export const yedekMetni = () => JSON.stringify(durum);
export const yedekAlindi = () => kaydet({ ...durum, yedek: { tarih: new Date().toLocaleDateString("sv"), karneler: karneler().map(kimlik) } });
export const yedeksizKarne = () => karneler().filter(d => !durum.yedek?.karneler.includes(kimlik(d))).length;

// Geri yükleme eldekinin üstüne yazmaz, birleştirir: yanlış dosya seçilse bile kayıt kaybolmaz.
export function yedekYukle(metin) {
  let y;
  try { y = JSON.parse(metin); } catch { /* aşağıdaki denetim yakalar */ }
  const gecerli = d => /^\d{4}-\d\d-\d\d$/.test(d?.tarih) && typeof d.ad === "string" && Object.keys(DERSLER).every(k => d.dersler?.[k]);
  if (y?.surum !== 1 || !Array.isArray(y.denemeler) || !y.denemeler.every(gecerli)) throw new Error("Bu dosya LGS Takip yedeği değil.");
  const yeni = structuredClone(durum);
  for (const d of y.denemeler) denemeKoy(yeni.denemeler, d);
  sirala(yeni.denemeler);
  yeni.ogrenci ??= y.ogrenci;
  yeni.cozulen = { ...y.cozulen, ...yeni.cozulen };
  kaydet(yeni);
}

// Son sorulduğu denemedeki başarı daha öncekilerle karşılaştırılır. Yön 1 düzeliyor, -1 geriliyor, 0 sürüyor;
// null ise söylenecek bir şey yok: az soru var ya da tek yanlıştan hüküm çıkmaz.
function gelisim(deneme) {
  const sorulan = deneme.filter(Boolean), son = sorulan.pop();
  const once = sorulan.reduce((t, x) => ({ soru: t.soru + x.soru, dogru: t.dogru + x.dogru }), { soru: 0, dogru: 0 });
  if (once.soru < 2 || son.soru < 2) return null;
  const fark = son.dogru / son.soru - once.dogru / once.soru, kacanSon = son.soru - son.dogru, kacanOnce = once.soru - once.dogru;
  const yon = kacanOnce > 1 && (!kacanSon || fark >= 0.1) ? 1 : kacanSon > 1 && fark <= -0.1 ? -1 : kacanOnce && kacanSon ? 0 : null;
  return { once, son, yon };
}

// Verilen karnelerdeki soruları konulara toplar, önce çalışılması gerekenden başlayarak sıralar.
// deneme[i]: i. karnede o konudan sorulan ve doğru yapılan soru sayısı, sorulmadıysa null.
export function konuAnalizi(liste = karneler().slice(-SON)) {
  const konular = new Map();
  liste.forEach((d, i) => {
    for (const s of d.sorular) {
      const ad = konuBul(s.ders, s.kazanim), anahtar = `${s.ders}|${ad}`, dogru = s.sonuc === "D";
      if (!konular.has(anahtar)) konular.set(anahtar, { ders: s.ders, ad, sorular: [], deneme: liste.map(() => null), kayip: 0, kayipNet: 0 });
      const k = konular.get(anahtar), sayi = k.deneme[i] ??= { soru: 0, dogru: 0 };
      k.sorular.push({ ...s, d });
      sayi.soru += 1;
      sayi.dogru += dogru;
      k.kayip += !dogru;
      k.kayipNet += { D: 0, Y: 4 / 3, B: 1 }[s.sonuc]; // yanlış, kendisiyle birlikte üçte bir doğruyu da götürür
    }
  });
  const oncelik = k => {
    const sorulan = k.deneme.filter(Boolean);
    return DERSLER[k.ders].katsayi * k.kayipNet * sorulan.filter(x => x.dogru < x.soru).length / sorulan.length;
  };
  return [...konular.values()].map(k => ({ ...k, oncelik: oncelik(k), gelisim: gelisim(k.deneme) }))
    .sort((a, b) => b.oncelik - a.oncelik || b.sorular.length - a.sorular.length);
}

// Bir dersin bütün denemelerdeki seyri. Yön: son denemenin neti, öğrencinin o dersteki kendi ortalamasına göre.
export function dersGelisimi(kod) {
  const net = d => d.dersler[kod].net, liste = durum.denemeler.filter(d => net(d) !== null);
  const ort = l => l.reduce((t, d) => t + net(d), 0) / l.length, sirali = [...liste].sort((a, b) => net(b) - net(a));
  const kac = Math.min(3, Math.floor(liste.length / 2)), ortalama = ort(liste), fark = net(liste.at(-1)) - ortalama;
  return {
    liste, ortalama, enIyi: sirali[0], enDusuk: sirali.at(-1), yon: Math.abs(fark) < DERSLER[kod].soru / 20 ? 0 : Math.sign(fark),
    kac, son: ort(liste.slice(-kac)), once: ort(liste.slice(-2 * kac, -kac)),
  };
}

// Kaybedilen puanın derslere dağılımı: kayıp net × katsayı. Karnesi olmayan eski denemeler de sayılır.
export function kayipPaylari() {
  const paylar = Object.entries(DERSLER).map(([kod, { katsayi, soru }]) => ({
    kod, kayip: katsayi * durum.denemeler.slice(-SON).reduce((t, d) => t + soru - (d.dersler[kod].net ?? soru), 0),
  }));
  const toplam = paylar.reduce((t, p) => t + p.kayip, 0);
  return paylar.map(p => ({ ...p, pay: toplam ? p.kayip / toplam : 0 })).sort((a, b) => b.pay - a.pay);
}
