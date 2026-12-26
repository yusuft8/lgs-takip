// Ekranlar. Adresin # kısmı hangi ekranın çizileceğini söyler; her değişiklikte ekran baştan çizilir.
import { DERSLER, konuBul, sade } from "./konular.js";
import { karneOku } from "./karne.js";
import * as depo from "./depo.js";

const $ = id => document.getElementById(id);

// PDF'ten gelen her yazı bu şablondan geçer ve kaçışlanır; yalnızca h`` çıktısı HTML sayılır.
class Html { constructor(s) { this.s = s; } }
const icerik = v => v instanceof Html ? v.s : Array.isArray(v) ? v.map(icerik).join("")
  : v === null || v === undefined || v === false ? "" : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const h = (parca, ...deger) => new Html(parca.map((p, i) => p + (i < deger.length ? icerik(deger[i]) : "")).join(""));

const ondalik = n => n?.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "-";
const yon = n => Math.abs(n) < 0.005 ? 0 : Math.sign(n);
const isaretli = n => n === null ? "-" : ["−", "", "+"][yon(n) + 1] + ondalik(Math.abs(n));
const eksi = (x, y) => x == null || y == null ? null : x - y;
const gun = (t, secenek = { day: "numeric", month: "long" }) => new Date(`${t}T12:00`).toLocaleDateString("tr-TR", secenek);
const kisaGun = t => gun(t, { day: "numeric", month: "short" });
const kisa = ad => ad.split(" ")[0];
const adres = (...parca) => `#${parca.map(encodeURIComponent).join("/")}`;
const denemeAdresi = d => adres("deneme", depo.kimlik(d));

/* ---------- Ortak parçalar ---------- */

// Optik form işaretleri: dolu daire doğru, çarpı yanlış, boş halka boş bırakılan.
function isaretler(liste, genislik = liste.length) {
  return h`<svg class="isaretler" viewBox="0 0 ${genislik * 10} 10" aria-hidden="true">${liste.map((s, i) => {
    const x = i * 10 + 5, sira = h`style="--i:${i}"`;
    return s === "D" ? h`<circle class="d" cx="${x}" cy="5" r="3.7" ${sira}/>`
      : s === "Y" ? h`<path class="y" d="M${x - 3} 2l6 6m0-6l-6 6" ${sira}/>`
      : h`<circle class="b" cx="${x}" cy="5" r="3.2" ${sira}/>`;
  })}</svg>`;
}

function optikForm(d, yeni) {
  return h`<section class="form${yeni ? " yeni" : ""}" aria-label="Cevap formu">
    <ul>${Object.entries(DERSLER).map(([kod, { ad }]) => {
      const t = d.dersler[kod];
      return h`<li><a href="${adres("ders", kod)}" aria-label="${ad}: ${ondalik(t.net)} net, ${t.yanlis} yanlış, ${t.bos} boş">
        <span>${kisa(ad)}</span>${isaretler(d.sorular.filter(s => s.ders === kod).map(s => s.sonuc), 20)}<b>${ondalik(t.net)}</b></a></li>`;
    })}</ul>
    <p class="toplam"><span>Toplam net</span><small>${[["D", "doğru"], ["Y", "yanlış"], ["B", "boş"]].map(([s, ad]) => h`<span>${isaretler([s])} ${ad}</span>`)}</small><b>${ondalik(d.net)}</b></p>
  </section>`;
}

// Bir sayının işareti yeterince şey anlatmadığında (sıra, yüzdelik) yön sözle yazılır.
const yonSozu = y => ["geriledi", "aynı", "yükseldi"][y + 1];
const yuzdeSozu = y => ["kötüleşti", "aynı", "iyileşti"][y + 1]; // yüzdelikte küçük sayı daha iyi
const yer = d => d.sira?.sinif ? d.sira.sinif[0] / d.sira.sinif[1] : null;
const siraYonu = (a, b) => { const f = eksi(yer(a), yer(b)); return f === null ? null : Math.abs(f) < 0.03 ? 0 : Math.sign(f); };

// Karnedeki "Ortalama", denemeye girenlerin ortalama neti; ekranda "herkesin ortalaması" diye geçer.
// Kendi neti ile alt alta durunca aradaki fark çubukların boyundan görünür.
function ciftCubuk(d) {
  const fark = eksi(d.net, d.ort);
  return h`<div class="cift">
    <h3>${gun(d.tarih)} <small>${d.ad}</small></h3>
    <p><span>Kendi neti</span><i class="kendisi" style="--p:${d.net / 90}"></i><b>${ondalik(d.net)}</b></p>
    ${fark !== null && h`<p><span>Herkesin ortalaması</span><i class="herkes" style="--p:${d.ort / 90}"></i><b>${ondalik(d.ort)}</b></p>`}
    <p class="sonuc">${fark === null ? "Herkesin ortalaması yalnızca karnesi yüklenen denemelerde var."
      : h`Herkesten <strong class="${fark < 0 ? "kotu" : "iyi"}">${ondalik(Math.abs(fark))} net ${fark < 0 ? "az" : "fazla"}</strong>`}</p>
  </div>`;
}

// İki denemenin zorluğu farklı olabilir; netin düşmesi tek başına kötüye gidiş demek değil. Bunu sözle söyler.
function farkiAnlat(a, b) {
  const fark = eksi(eksi(b.net, b.ort), eksi(a.net, a.ort));
  if (fark === null) return null;
  const ort = b.ort - a.ort;
  const zorluk = Math.abs(ort) < 2 ? "Herkesin ortalaması iki denemede birbirine yakın."
    : `Herkesin ortalaması ${ondalik(Math.abs(ort))} net ${ort < 0 ? "düştü, yani bu deneme büyük ihtimalle daha zordu" : "yükseldi, yani bu deneme büyük ihtimalle daha kolaydı"}.`;
  return h`<p class="anlat">${zorluk} ${Math.abs(fark) < 1 ? "Diğerlerine göre durumu aynı kaldı." : h`Diğerlerine göre durumu <strong class="${fark < 0 ? "kotu" : "iyi"}">${ondalik(Math.abs(fark))} net ${fark < 0 ? "kötüleşti" : "iyileşti"}</strong>.`}</p>`;
}

// İki denemenin ölçüleri yan yana. Herkesin ortalaması renksiz: düşmesi öğrenci için iyi ya da kötü değil.
function onceSonra(a, b, hepsi) {
  const sayi = (ad, x, y, bicim = ondalik) => [ad, bicim(x), bicim(y), isaretli(eksi(y, x)), eksi(y, x) === null ? 0 : yon(y - x)];
  const s = siraYonu(a, b), yuzde = eksi(a.yuzde?.deger, b.yuzde?.deger);
  const satirlar = [
    hepsi && sayi("Kendi neti", a.net, b.net),
    hepsi && [...sayi("Herkesin ortalaması", a.ort, b.ort).slice(0, 4), 0],
    hepsi && sayi("Herkesten farkı", eksi(a.net, a.ort), eksi(b.net, b.ort), isaretli),
    ["Sınıf sırası", a.sira?.sinif?.join("/") ?? "-", b.sira?.sinif?.join("/") ?? "-", s === null ? "-" : yonSozu(s), s],
    sayi("Puan", a.puan, b.puan),
    hepsi && [`Yüzdelik (${(b.yuzde ?? a.yuzde)?.yil})`, a.yuzde ? `%${ondalik(a.yuzde.deger)}` : "-", b.yuzde ? `%${ondalik(b.yuzde.deger)}` : "-", yuzde === null ? "-" : yuzdeSozu(yon(yuzde)), yon(yuzde ?? 0)],
  ].filter(satir => satir && (satir[1] !== "-" || satir[2] !== "-"));
  return h`<div class="tablo"><table class="yanyana">
    <thead><tr><td></td><th>${kisaGun(a.tarih)}</th><th>${kisaGun(b.tarih)}</th><th>Fark</th></tr></thead>
    <tbody>${satirlar.map(([ad, x, y, fark, iyi]) => h`<tr><th>${ad}</th><td>${x}</td><td>${y}</td><td class="${iyi > 0 && "iyi"}${iyi < 0 && "kotu"}">${fark}</td></tr>`)}</tbody>
  </table></div>`;
}

// Sıfırdan sağa ya da sola uzayan çubuklar: sağ iyi, sol kötü. Hepsi artıysa sıfır çizgisi sola yaslanır.
function farkCubuklari(liste) {
  const enBuyuk = Math.max(...liste.map(x => Math.abs(x.fark)), 0.01);
  return h`<ul class="farklar${liste.every(x => x.fark >= 0) && " solda"}">${liste.map(({ ad, fark }) => h`<li class="${["eksi", "sifir", "arti"][yon(fark) + 1]}" style="--p:${Math.abs(fark) / enBuyuk}">
    <span>${ad}</span><div><i></i><b>${isaretli(fark)}</b></div></li>`)}</ul>`;
}

const EGILIM = { 1: ["iyi", "düzeliyor"], 0: ["", "sürüyor"], "-1": ["kotu", "geriliyor"] };
function konuSatiri(k, _i, _liste, dersiz) {
  const [sinif, soz] = EGILIM[k.gelisim?.yon] ?? [];
  return h`<li><a class="git" href="${adres("konu", k.ders, k.ad)}">
    <b>${k.ad}</b>
    <small>${!dersiz && `${DERSLER[k.ders].ad}, `}${k.sorular.length} soruda ${k.sorular.length - k.kayip} doğru</small>
    ${soz && h`<em class="${sinif}">${soz}</em>`}
  </a></li>`;
}

const denemeBagi = d => h`<a href="${denemeAdresi(d)}">${d.ad}, ${gun(d.tarih)}</a>`;

function soruKarti(d, s, dersle) {
  const konu = konuBul(s.ders, s.kazanim), anahtar = depo.soruAnahtari(d, s);
  return h`<li class="soru">
    <h3>${dersle ? DERSLER[s.ders].ad : "Soru"} ${s.no}</h3>
    <label>Çözüldü <input type="checkbox" data-degis="cozuldu" data-anahtar="${anahtar}"${depo.durum.cozulen[anahtar] && h` checked`}></label>
    ${dersle ? h`<a href="${adres("konu", s.ders, konu)}">${konu}</a>` : denemeBagi(d)}
    ${(!dersle || sade(konu) !== sade(s.kazanim)) && h`<p>${s.kazanim}</p>`}
    <p class="cevap">${s.oc ? h`İşaretlediği <i class="y">${s.oc}</i>` : "Boş bırakmış"}, doğrusu <i>${s.dc}</i></p>
    ${s.link?.startsWith("https://") && h`<a class="video" href="${s.link}" target="_blank" rel="noopener">Çözüm videosu</a>`}
  </li>`;
}

const dersSuzgeci = (ekran, secili) => h`<nav class="suzgec" aria-label="Ders seç">
  ${[["", "Tümü"], ...Object.entries(DERSLER).map(([k, d]) => [k, d.ad])].map(([kod, ad]) =>
    h`<a href="${kod ? adres(ekran, kod) : adres(ekran)}"${kod === (secili ?? "") && h` aria-current="true"`}>${ad}</a>`)}
</nav>`;

const yedekDurumu = () => {
  const { yedek } = depo.durum, n = depo.yedeksizKarne();
  return (yedek ? `Son yedek ${gun(yedek.tarih)}.` : "Henüz yedek alınmadı.") + (yedek && n > 0 ? ` Sonrasında ${n} deneme eklendi.` : "");
};

// Zaman içinde net. noktalar: {d, net, ort}; ort yalnızca karnesi olan denemelerde var. Bir denemeye dokununca
// detay(d) altında açılır. Dokuzdan çok deneme olunca grafik yana kayar, sayılar üst üste binmez.
let detayCiz;
function grafik(noktalar, { min, max, detay }) {
  const n = noktalar.length, SOL = 26, EKRAN = 340, BOY = 196, ust = 26, alt = 168, adim = n > 9 ? 35 : (EKRAN - SOL) / n, EN = n * adim, son = n - 1;
  const x = i => +((i + 0.5) * adim).toFixed(1), y = v => +(alt - (v - min) / (max - min) * (alt - ust)).toFixed(1);
  const aralik = [2, 5, 10, 20].find(a => (max - min) / a <= 5), kendi = noktalar.reduce((t, e) => t + e.net, 0) / n;
  const cizgiler = Array.from({ length: Math.floor((max - min) / aralik) + 1 }, (_, i) => min + i * aralik), kisaSayi = v => v.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
  // Sayı noktanın üstünde durur; iki komşusu da yukarıdaysa çizgiye değmesin diye altına geçer.
  const altta = i => noktalar[i - 1]?.net > noktalar[i].net && noktalar[i + 1]?.net > noktalar[i].net && !(y(noktalar[i].ort ?? min - 99) - y(noktalar[i].net) < 26);
  detayCiz = i => detay(noktalar[i].d);
  return h`<p class="aciklama"><span><svg viewBox="0 0 10 10" aria-hidden="true"><circle class="d" cx="5" cy="5" r="4"/></svg> Kendi neti</span>
      ${noktalar.some(e => e.ort != null) && h`<span><svg viewBox="0 0 14 10" aria-hidden="true"><path class="ort" d="M1 5h12"/></svg> Herkesin ortalaması</span>`}
      ${n > 1 && h`<span><svg viewBox="0 0 16 10" aria-hidden="true"><path class="kendi" d="M0 5h16"/></svg> Kendi ortalaması ${ondalik(kendi)}</span>`}</p>
    <div id="kayar">
      <svg class="grafik eksen" viewBox="0 0 ${SOL} ${BOY}" style="width:${SOL / EKRAN * 100}%" aria-hidden="true">${cizgiler.map(v => h`<text x="${SOL - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`)}</svg>
      <svg class="grafik" viewBox="0 0 ${EN} ${BOY}" style="width:${EN / EKRAN * 100}%">
        <rect id="secim" x="${x(son) - adim / 2}" y="4" width="${adim}" height="${BOY - 6}" rx="3"/>
        ${cizgiler.map(v => h`<path class="cizgi" d="M0 ${y(v)}H${EN}"/>`)}
        ${n > 1 && h`<path class="kendi" d="M0 ${y(kendi)}H${EN}"/>`}
        ${noktalar.map((e, i) => e.ort != null && h`<path class="ara" d="M${x(i)} ${y(e.net)}V${y(e.ort)}"/><path class="ort" d="M${x(i) - 8} ${y(e.ort)}h16"/><text x="${x(i)}" y="${y(e.ort) + (e.ort > e.net ? -7 : 14)}">${kisaSayi(e.ort)}</text>`)}
        <polyline points="${noktalar.map((e, i) => `${x(i)},${y(e.net)}`).join(" ")}"/>
        ${noktalar.map((e, i) => h`<circle class="d" cx="${x(i)}" cy="${y(e.net)}" r="4.5"/><text class="deger" x="${x(i)}" y="${y(e.net) + (altta(i) ? 18 : -9)}">${kisaSayi(e.net)}</text><text x="${x(i)}" y="${BOY - 8}">${kisaGun(e.d.tarih)}</text>`)}
        ${noktalar.map((e, i) => h`<rect class="dokun" data-is="nokta" data-i="${i}" role="button" tabindex="0" aria-label="${gun(e.d.tarih)}, ${e.d.ad}: ${ondalik(e.net)} net" x="${x(i) - adim / 2}" y="0" width="${adim}" height="${BOY}"/>`)}
      </svg>
    </div>
    ${n > 9 && h`<p class="not">Eski denemeler için grafiği sağa çek.</p>`}
    <div id="detay">${detayCiz(son)}</div>`;
}

// Grafikte seçilen denemenin ayrıntısı. kod verilirse yalnızca o dersin, verilmezse denemenin bütünü.
function denemeDetayi(d, kod) {
  const { denemeler } = depo.durum, once = denemeler[denemeler.indexOf(d) - 1], net = x => kod ? x?.dersler[kod].net : x?.net, ort = kod ? d.dersler[kod].ort : d.ort;
  const fark = eksi(net(d), net(once)), t = kod && d.sorular && d.dersler[kod], renk = f => `${f !== null && yon(f) > 0 && "iyi"}${f !== null && yon(f) < 0 && "kotu"}`.replaceAll("false", "");
  return h`<h3>${gun(d.tarih)} <small>${d.ad}</small></h3>
    <dl class="kunye">
      <div><dt>${kod ? DERSLER[kod].ad : "Toplam"} neti</dt><dd>${ondalik(net(d))}</dd></div>
      <div><dt>Önceki denemeye göre</dt><dd class="${renk(fark)}">${isaretli(fark)}</dd></div>
      <div><dt>Herkesin ortalaması</dt><dd>${ort == null ? h`<small>karnesi yüklü değil</small>` : ondalik(ort)}</dd></div>
    </dl>
    ${kod ? t && h`<p>${t.dogru} doğru, ${t.yanlis} yanlış, ${t.bos} boş.</p>` : h`<div class="tablo"><table class="dersnet">
      <thead><tr><td></td><td></td><th>Net</th><th>Öncekine göre</th></tr></thead>
      <tbody>${Object.entries(DERSLER).map(([k, { ad, soru }]) => {
        const n = d.dersler[k].net, f = eksi(n, once?.dersler[k].net);
        return h`<tr><th>${kisa(ad)}</th><td><i class="kendisi" style="--p:${n / soru}"></i></td><td>${ondalik(n)}</td><td class="${renk(f)}">${isaretli(f)}</td></tr>`;
      })}</tbody></table></div>`}
    <p class="eylem">${d.sorular && h`<a href="${denemeAdresi(d)}">Denemeyi aç</a>`} ${once && h`<a href="${adres("karsilastir", depo.kimlik(once), depo.kimlik(d))}">Öncekiyle karşılaştır</a>`}</p>`;
}

const karneYok = (baslik, ne) => ({ baslik, govde: h`<section><p>${ne}</p></section>` });

/* ---------- Özet ---------- */

// Net tek başına yanıltır: herkesin neti düşen bir denemede sınıftaki yer yükselebilir. İkisini birlikte söyler.
function yorum(son, once) {
  const net = once && (Math.abs(son.net - once.net) < 0.5 ? 0 : Math.sign(son.net - once.net)), sira = once && siraYonu(once, son);
  const netSozu = ["Net düştü", "Net aynı kaldı", "Net arttı"][net + 1];
  if (sira === null || sira === undefined) return netSozu ? `${netSozu}.` : `İlk deneme ${ondalik(son.net)} net.`;
  if (sira === 0) return `${netSozu}, sınıftaki yeri aynı.`;
  if (net === sira) return `Net de sınıf sırası da ${net > 0 ? "yükseldi" : "geriledi"}.`;
  return `${netSozu}${net ? " ama" : ","} sınıfta ${yonSozu(sira)}.`;
}

function netGelisimi() {
  const d = depo.durum.denemeler, hepsi = d.flatMap(x => [x.net, x.ort]).filter(v => v != null);
  const min = Math.floor(Math.min(...hepsi) / 10) * 10, max = Math.max(Math.ceil(Math.max(...hepsi) / 10) * 10, min + 10);
  return d.length > 1 && h`<section><h2>Net gelişimi</h2>
    <p class="not">Bir denemeye dokun, ayrıntısı altında açılsın.</p>
    ${grafik(d.map(x => ({ d: x, net: x.net, ort: x.ort })), { min, max, detay: x => denemeDetayi(x) })}</section>`;
}

function ozet(yeni) {
  const k = depo.karneler(), son = k.at(-1);
  if (!son) return bos();
  const { denemeler } = depo.durum, once = denemeler[denemeler.indexOf(son) - 1];
  const oncelikli = depo.konuAnalizi().filter(x => x.kayip >= Math.min(2, k.length)).slice(0, 3); // tek karnede tekrar aranmaz
  return {
    baslik: yorum(son, once),
    ustYazi: depo.durum.ogrenci.split(" ").slice(0, -1).join(" ") || depo.durum.ogrenci,
    altYazi: `Son deneme: ${son.ad}, ${gun(son.tarih)}`,
    govde: h`${optikForm(son, yeni)}
      ${once && h`<section>
        <h2>Önceki denemeye göre</h2>
        ${ciftCubuk(once)}${ciftCubuk(son)}
        ${farkiAnlat(once, son)}
        ${onceSonra(once, son)}
        <p><a class="dugme ikinci" href="${adres("karsilastir", depo.kimlik(once), depo.kimlik(son))}">Ders ders karşılaştır</a></p>
      </section>`}
      <section>
        <h2>Önce neye çalışmalı</h2>
        <p class="not">Son ${Math.min(6, k.length)} denemede tekrar tekrar kaçan ve puanı en çok etkileyen konular.</p>
        ${oncelikli.length ? h`<ol class="liste sirali">${oncelikli.map(konuSatiri)}</ol>` : h`<p>Tekrar eden konu yok.</p>`}
        <p><a class="dugme ikinci" href="#konular">Bütün konular</a></p>
      </section>
      ${netGelisimi()}
      ${depo.yedeksizKarne() > 0 && h`<section><h2>Yedek</h2><p>${yedekDurumu()} Kayıtlar yalnızca bu telefonda duruyor.</p>
        <p><button class="dugme" data-is="yedekAl">Yedek al</button></p></section>`}`,
  };
}

const bos = () => ({
  baslik: "LGS Takip",
  altYazi: "Denemeleri ekle, tekrar eden zayıf konuları gör.",
  ekleme: false,
  govde: h`<section class="form bos" aria-hidden="true"><ul>${Object.values(DERSLER).map(({ ad, soru }) =>
      h`<li><a><span>${kisa(ad)}</span>${isaretler(Array(soru).fill("B"), 20)}</a></li>`)}</ul></section>
    <section>
      <h2>İlk denemeyi ekle</h2>
      <ol class="adimlar">
        <li>Karnenin PDF'ini aç ve Paylaş'a dokun.</li>
        <li>Dosyalar'a Kaydet'i seç.</li>
        <li>Buraya dön ve PDF'i seç. Birden çok karneyi birlikte seçebilirsin.</li>
      </ol>
      <p><button class="dugme" data-is="ekle">Deneme ekle</button></p>
      <p class="not">PDF yalnızca bu telefonda okunur, hiçbir yere gönderilmez.</p>
      <p><button class="dugme ikinci" data-is="yedekSec">Yedekten geri yükle</button></p>
    </section>`,
});

/* ---------- Dersler ve konular ---------- */

const DERS_YONU = { 1: ["iyi", "kendi ortalamasının üstünde"], 0: ["", "kendi ortalamasında"], "-1": ["kotu", "kendi ortalamasının altında"] };

function dersler() {
  if (!depo.durum.denemeler.length) return karneYok("Dersler", "Deneme ekleyince her dersin gidişi burada görünür.");
  const paylar = depo.kayipPaylari(), son = depo.durum.denemeler.length;
  return {
    baslik: "Dersler",
    altYazi: "Bir derse dokun: gelişimi, konuları ve yanlışları.",
    govde: h`<section>
        <ul class="liste">${Object.entries(DERSLER).map(([kod, { ad, soru }]) => {
          const g = depo.dersGelisimi(kod), [sinif, soz] = DERS_YONU[g.yon], net = g.liste.map(d => d.dersler[kod].net).slice(-15);
          const nokta = net.map((n, i) => [4 + i * 72 / Math.max(1, net.length - 1), 25 - n / soru * 22].map(v => v.toFixed(1)));
          return h`<li><a class="git ders" href="${adres("ders", kod)}">
            <b>${ad}</b><small>${g.kac > 0 && h`<em class="${sinif}">${soz}</em>`}</small>
            <svg viewBox="0 0 80 28" aria-hidden="true"><polyline points="${nokta.join(" ")}"/><circle class="d" cx="${nokta.at(-1)[0]}" cy="${nokta.at(-1)[1]}" r="3.5"/></svg>
            <strong>${ondalik(net.at(-1))}<small>/${soru}</small></strong></a></li>`;
        })}</ul>
        <p class="not">Sağdaki sayı son denemenin neti.</p>
      </section>
      <section>
        <h2>Puan en çok nerede kaçıyor</h2>
        <p class="not">Son ${Math.min(6, son)} denemede kaybedilen puanın derslere dağılımı. Türkçe, Matematik ve Fen'in katsayısı 4, diğerlerinin 1.</p>
        <ul class="paylar">${paylar.map(p => h`<li><span>${DERSLER[p.kod].ad}</span><i style="--p:${paylar[0].pay ? p.pay / paylar[0].pay : 0}"></i><b>%${Math.round(p.pay * 100)}</b></li>`)}</ul>
      </section>`,
  };
}

function ders(kod) {
  if (!DERSLER[kod] || !depo.durum.denemeler.length) return dersler();
  const { ad, soru } = DERSLER[kod], g = depo.dersGelisimi(kod), net = d => d.dersler[kod].net;
  const konular = depo.konuAnalizi().filter(k => k.ders === kod), bekleyen = yanlisListesi(kod).reduce((t, x) => t + x.sorular.length, 0);
  const farklar = depo.karneler().slice(-6).reverse().map(d => ({ ad: kisaGun(d.tarih), fark: eksi(net(d), d.dersler[kod].ort) })).filter(x => x.fark !== null);
  return {
    baslik: ad,
    geri: "#dersler",
    altYazi: g.kac === 0 ? `${ondalik(net(g.liste[0]))} net.` : g.kac === 1 ? `Son deneme ${ondalik(g.son)} net, önceki ${ondalik(g.once)}.`
      : `Son ${g.kac} denemenin ortalaması ${ondalik(g.son)}, önceki ${g.kac} denemenin ${ondalik(g.once)}.`,
    govde: h`<section>
        <h2>Gelişimi</h2>
        <p class="not">Bir denemeye dokun, ayrıntısı altında açılsın.</p>
        ${grafik(g.liste.map(d => ({ d, net: net(d), ort: d.dersler[kod].ort })), { min: 0, max: soru, detay: d => denemeDetayi(d, kod) })}
        <dl class="kunye">
          <div><dt>Kendi ortalaması</dt><dd>${ondalik(g.ortalama)}</dd></div>
          <div><dt>En iyi, ${kisaGun(g.enIyi.tarih)}</dt><dd>${ondalik(net(g.enIyi))}</dd></div>
          <div><dt>En düşük, ${kisaGun(g.enDusuk.tarih)}</dt><dd>${ondalik(net(g.enDusuk))}</dd></div>
        </dl>
      </section>
      ${farklar.length > 0 && h`<section>
        <h2>Herkesin ortalamasına göre</h2>
        <p class="not">Karnedeki ortalama, yani denemeye girenlerin ortalama neti. Sağa uzayan çubuk onun üstünde, sola uzayan altında demek.</p>
        ${farkCubuklari(farklar)}
      </section>`}
      ${konular.length > 0 && h`<section>
        <h2>Konuları</h2>
        <p class="not">Önce çalışılması gerekenden başlayarak.</p>
        <ul class="liste">${konular.map(k => konuSatiri(k, 0, null, true))}</ul>
        ${bekleyen > 0 && h`<p><a class="dugme ikinci" href="${adres("yanlislar", kod)}">Kaçan ${bekleyen} soruyu aç</a></p>`}
      </section>`}`,
  };
}

function konular(ders) {
  const hepsi = depo.konuAnalizi().filter(k => !ders || k.ders === ders);
  const n = Math.min(6, depo.karneler().length), kacan = hepsi.filter(k => k.kayip), temizler = hepsi.filter(k => !k.kayip);
  if (!n) return karneYok("Konular", "Karne ekleyince konular burada toplanır.");
  return {
    baslik: "Bütün konular",
    geri: "#dersler",
    altYazi: `Son ${n} denemeye göre, önce çalışılması gerekenden başlayarak.`,
    govde: h`${dersSuzgeci("konular", ders)}
      <section>
        ${kacan.length ? h`<ul class="liste">${kacan.map(konuSatiri)}</ul>` : h`<p>Bu derste kaçan soru yok.</p>`}
        ${temizler.length > 0 && h`<details><summary>Hepsi doğru yapılan ${temizler.length} konu</summary><ul class="liste">${temizler.map(konuSatiri)}</ul></details>`}
      </section>`,
  };
}

function konu(ders, ad) {
  // Eski bir yanlıştan gelindiyse konu son karnelerde geçmeyebilir; o zaman bütün karnelere bakılır.
  const bul = liste => depo.konuAnalizi(liste).find(x => x.ders === ders && x.ad === ad), k = bul() ?? bul(depo.karneler());
  if (!k) return konular();
  const sorular = [...k.sorular].sort((a, b) => b.d.tarih.localeCompare(a.d.tarih) || a.no - b.no);
  const kacan = sorular.filter(s => s.sonuc !== "D"), dogru = sorular.filter(s => s.sonuc === "D"), { once, son, yon: y } = k.gelisim ?? {};
  return {
    baslik: k.ad,
    geri: adres("ders", ders),
    altYazi: once ? `${{ 1: "Düzeliyor", 0: "Sürüyor", "-1": "Geriliyor" }[y] ?? "Doğru sayısı"}: önceden ${once.dogru}/${once.soru}, son denemede ${son.dogru}/${son.soru} doğru.`
      : `${sorular.length} soruda ${dogru.length} doğru.`,
    govde: h`<section>
        <h2>Deneme deneme</h2>
        <ul class="denemeler">${[...new Set(sorular.map(s => s.d))].map(d => {
          const s = sorular.filter(x => x.d === d);
          return h`<li><span>${kisaGun(d.tarih)}</span>${isaretler(s.map(x => x.sonuc))}<small>${s.length} soruda ${s.filter(x => x.sonuc === "D").length} doğru</small></li>`;
        })}</ul>
      </section>
      ${kacan.length > 0 && h`<section><h2>Kaçan sorular</h2><ul class="liste">${kacan.map(s => soruKarti(s.d, s))}</ul></section>`}
      ${dogru.length > 0 && h`<section><details><summary>Doğru yapılan ${dogru.length} soru</summary>
        <ul class="liste">${dogru.map(s => h`<li class="soru"><h3>Soru ${s.no}</h3>${denemeBagi(s.d)}<p>${s.kazanim}</p></li>`)}</ul></details></section>`}`,
  };
}

/* ---------- Karşılaştır ---------- */

function karsilastir(idA, idB, gorunum) {
  const hepsi = depo.durum.denemeler, bul = id => hepsi.find(d => depo.kimlik(d) === id);
  if (hepsi.length < 2) return karneYok("Karşılaştır", "Karşılaştırmak için en az iki deneme gerekir.");
  const ikinci = bul(idB) ?? hepsi.at(-1), birinci = bul(idA) ?? hepsi[hepsi.indexOf(ikinci) - 1] ?? hepsi[1];
  const [a, b] = [birinci, ikinci].sort((x, y) => hepsi.indexOf(x) - hepsi.indexOf(y)); // ters seçilse de eski olan solda durur
  const ikiKarne = a.sorular && b.sorular, ortalamayla = ikiKarne && gorunum === "ortalama";
  const deger = (d, kod) => ortalamayla ? eksi(d.dersler[kod].net, d.dersler[kod].ort) : d.dersler[kod].net, bicim = ortalamayla ? isaretli : ondalik;
  const farklar = Object.entries(DERSLER).map(([kod, { ad }]) => ({ ad, fark: eksi(deger(b, kod), deger(a, kod)) })).filter(x => x.fark !== null);
  const sirali = [...farklar].sort((x, y) => y.fark - x.fark), artan = sirali[0], dusen = sirali.at(-1);
  const secim = (id, etiket, secili) => h`<label>${etiket}<select id="${id}" data-degis="karsilastir">${[...hepsi].reverse().map(d =>
    h`<option value="${depo.kimlik(d)}"${d === secili && h` selected`}>${kisaGun(d.tarih)}, ${d.ad}${!d.sorular && " (yalnızca net)"}</option>`)}</select></label>`;
  const dyb = (d, kod) => { const t = d.dersler[kod]; return d.sorular && h`<small>${t.dogru}D ${t.yanlis}Y ${t.bos}B</small>`; };
  return {
    baslik: "Karşılaştır",
    altYazi: "İki deneme seç, aradaki farkı gör.",
    govde: h`<section class="secimler">${secim("once", "Önce", a)}${secim("sonra", "Sonra", b)}</section>
      ${a === b ? h`<section><p>İki farklı deneme seç.</p></section>` : h`
      <section><h2>Genel</h2>${ciftCubuk(a)}${ciftCubuk(b)}${farkiAnlat(a, b)}${onceSonra(a, b, true)}</section>
      <section>
        <h2>Derslerde ne değişti</h2>
        ${ikiKarne ? h`<div class="ikili" role="group" aria-label="Neye göre">
          <button data-is="gorunum" data-gorunum=""${!ortalamayla && h` aria-pressed="true"`}>Nete göre</button>
          <button data-is="gorunum" data-gorunum="ortalama"${ortalamayla && h` aria-pressed="true"`}>Herkese göre</button></div>`
          : h`<p class="not">Doğru, yanlış, ortalama ve konu karşılaştırması için iki denemenin de karnesi yüklü olmalı.</p>`}
        ${ortalamayla && h`<p class="not">Denemelerin zorluğu farklı olabilir. Burada net yerine, herkesin ortalamasıyla arasındaki fark karşılaştırılıyor.</p>`}
        ${artan.fark > 0 && h`<p>En çok <b>${artan.ad}</b> yükseldi (${isaretli(artan.fark)}).</p>`}
        ${dusen.fark < 0 && h`<p>En çok <b>${dusen.ad}</b> düştü (${isaretli(dusen.fark)}).</p>`}
        ${farkCubuklari(farklar)}
        ${ikiKarne && h`<p class="not">${ortalamayla ? "Herkesin ortalamasından farkı" : "Net"}, altında doğru (D), yanlış (Y) ve boş (B) sayısı.</p>`}
        <div class="tablo"><table class="yanyana">
          <thead><tr><td></td><th>${kisaGun(a.tarih)}</th><th>${kisaGun(b.tarih)}</th></tr></thead>
          <tbody>${Object.entries(DERSLER).map(([kod, { ad }]) => h`<tr><th><a href="${adres("ders", kod)}">${ad}</a></th>
            <td>${bicim(deger(a, kod))}${dyb(a, kod)}</td><td>${bicim(deger(b, kod))}${dyb(b, kod)}</td></tr>`)}</tbody>
        </table></div>
      </section>
      ${ikiKarne && konuDegisimi(a, b)}`}`,
  };
}

function konuDegisimi(a, b) {
  const kacti = x => x && x.dogru < x.soru, tarafli = depo.konuAnalizi([a, b]).map(k => ({ ...k, once: k.deneme[0], sonra: k.deneme[1] }));
  const grup = (ad, ne, liste) => liste.length > 0 && h`<section><h2>${ad}</h2><p class="not">${ne}</p>
    <ul class="liste">${liste.map(k => h`<li><a class="git" href="${adres("konu", k.ders, k.ad)}"><b>${k.ad}</b>
      <small>${DERSLER[k.ders].ad}. Önce ${k.once ? `${k.once.dogru}/${k.once.soru}` : "sorulmadı"}, sonra ${k.sonra.dogru}/${k.sonra.soru} doğru.</small></a></li>`)}</ul></section>`;
  return h`${grup("Düzelen konular", "Önce kaçan soru vardı, sonra hepsi doğru.", tarafli.filter(k => kacti(k.once) && k.sonra && !kacti(k.sonra)))}
    ${grup("Yeni kaçan konular", "Önce kaçan soru yoktu, sonra çıktı.", tarafli.filter(k => !kacti(k.once) && kacti(k.sonra)))}
    ${grup("İkisinde de kaçan konular", "Asıl çalışılması gerekenler.", tarafli.filter(k => kacti(k.once) && kacti(k.sonra)))}`;
}

/* ---------- Yanlışlar ve denemeler ---------- */

let cozulenlerDe = false;
const yanlisListesi = ders => depo.karneler().reverse().map(d => ({
  d, sorular: d.sorular.filter(s => s.sonuc !== "D" && (!ders || s.ders === ders) && (cozulenlerDe || !depo.durum.cozulen[depo.soruAnahtari(d, s)])),
})).filter(g => g.sorular.length);

function yanlislar(ders) {
  if (!depo.karneler().length) return karneYok("Yanlışlar", "Karne ekleyince yanlış ve boş sorular burada listelenir.");
  const gruplar = yanlisListesi(ders);
  return {
    baslik: "Yanlışlar",
    altYazi: "Yanlış ve boş sorular. Çözünce işaretle, listeden çıksın.",
    govde: h`${dersSuzgeci("yanlislar", ders)}
      <section>
        <div class="eylem">
          <label><input type="checkbox" id="cozulenler" data-degis="cozulenler"${cozulenlerDe && h` checked`}> Çözülenleri de göster</label>
          ${gruplar.length > 0 && h`<button class="dugme ikinci" data-is="paylas">Listeyi paylaş</button>`}
        </div>
        ${gruplar.length ? gruplar.map(({ d, sorular }) => h`<h2>${d.ad}<small>${gun(d.tarih)}, ${sorular.length} soru</small></h2>
          <ul class="liste">${sorular.map(s => soruKarti(d, s, true))}</ul>`) : h`<p>Bekleyen soru yok.</p>`}
      </section>`,
  };
}

function denemeler() {
  const hepsi = [...depo.durum.denemeler].reverse(), eksik = hepsi.filter(d => !d.sorular).length;
  return {
    baslik: "Denemeler",
    altYazi: "Bir denemeye dokun, ayrıntısını gör. Yedek en altta.",
    govde: h`<section>
        ${hepsi.length ? h`<ul class="liste">${hepsi.map(d => {
          const ic = h`<b>${d.ad}</b><small>${gun(d.tarih)}${!d.sorular && ", yalnızca net"}</small><strong>${ondalik(d.net)}</strong>`;
          return h`<li>${d.sorular ? h`<a class="git" href="${denemeAdresi(d)}">${ic}</a>` : h`<div class="git">${ic}</div>`}</li>`;
        })}</ul>` : h`<p>Henüz deneme yok.</p>`}
        ${eksik > 0 && h`<p class="not">Yalnızca neti olan ${eksik} deneme son karnenin listesinden geldi. Karnelerini de eklersen konuları da görünür.</p>`}
      </section>
      <section>
        <h2>Yedek</h2>
        <p>${yedekDurumu()} Kayıtlar yalnızca bu telefonda duruyor. Yedeği iCloud'a kaydedersen telefon değişse de geri yüklersin.</p>
        <div class="eylem">
          ${hepsi.length > 0 && h`<button class="dugme" data-is="yedekAl">Yedek al</button>`}
          <button class="dugme ikinci" data-is="yedekSec">Yedekten geri yükle</button>
        </div>
      </section>`,
  };
}

function deneme(id) {
  const d = depo.karneler().find(x => depo.kimlik(x) === id);
  if (!d) return denemeler();
  const { denemeler: hepsi } = depo.durum, once = hepsi[hepsi.indexOf(d) - 1];
  const alan = (ad, deger) => deger && h`<div><dt>${ad}</dt><dd>${deger}</dd></div>`;
  return {
    baslik: d.ad,
    geri: "#denemeler",
    altYazi: gun(d.tarih, { day: "numeric", month: "long", year: "numeric" }),
    govde: h`${optikForm(d)}
      <section>
        <dl class="kunye">
          ${alan("Herkesin ortalaması", d.ort !== null && ondalik(d.ort))}
          ${alan("Sınıf sırası", d.sira.sinif && d.sira.sinif.join(" / "))}
          ${alan("Puan", d.puan !== null && ondalik(d.puan))}
        </dl>
        ${d.yuzde && h`<p class="not">Bu puanın ${d.yuzde.yil} LGS'deki karşılığı ilk %${ondalik(d.yuzde.deger)}.</p>`}
        ${once && h`<p><a class="dugme" href="${adres("karsilastir", depo.kimlik(once), id)}">Önceki denemeyle karşılaştır</a></p>`}
      </section>
      <section>
        <h2>Ders ders</h2>
        <div class="tablo"><table>
          <thead><tr><td></td><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>Herkes</th></tr></thead>
          <tbody>${Object.entries(DERSLER).map(([kod, { ad }]) => {
            const t = d.dersler[kod];
            return h`<tr><th>${ad}</th><td>${t.dogru}</td><td>${t.yanlis}</td><td>${t.bos}</td><td>${ondalik(t.net)}</td><td>${ondalik(t.ort)}</td></tr>`;
          })}</tbody>
        </table></div>
        <p class="not">Herkes: denemeye girenlerin ortalama neti.</p>
        <p><button class="dugme tehlike" data-is="sil" data-id="${id}">Bu denemeyi sil</button></p>
      </section>`,
  };
}

// iPhone'da Safari sekmesi ile ana ekran uygulamasının kayıtları ayrıdır; sekmede başlanırsa kayıt orada kalır.
const kurulum = () => ({
  baslik: "Ana ekrana ekle",
  altYazi: "LGS Takip ana ekrandan açılınca çalışır.",
  ekleme: false,
  govde: h`<section>
    <ol class="adimlar">
      <li>Safari'de Paylaş'a dokun <svg class="paylas" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 15V2M6 6l4-4 4 4M6 10H3v12h14V10h-3"/></svg>. Görmüyorsan önce ⋯ düğmesine bas.</li>
      <li>Ana Ekrana Ekle'yi seç, sonra Ekle'ye dokun.</li>
      <li>Bu sayfayı kapat, ana ekrandaki LGS Takip simgesine dokun.</li>
    </ol>
    <p class="not">Neden gerekli: iPhone, Safari sekmesinde tutulan kayıtları 7 gün kullanılmayınca silebilir. Ana ekrandaki uygulamanın kayıtları kalır.</p>
  </section>`,
});

/* ---------- Çizim ---------- */

const EKRANLAR = { ozet, dersler, ders, konular, konu, karsilastir, yanlislar, denemeler, deneme };
const SEKME = { ders: "dersler", konular: "dersler", konu: "dersler", deneme: "denemeler" };
const yol = (hash = location.hash) => {
  const [ad, ...gerisi] = hash.replace("#", "").split("/").map(decodeURIComponent);
  return [EKRANLAR[ad] ? ad : "ozet", ...gerisi];
};

function ciz(yeni) {
  const [ad, ...girdi] = yol(), kurulmali = navigator.standalone === false; // bu özellik yalnızca iPhone ve iPad'de var
  const e = kurulmali ? kurulum() : ad === "ozet" ? ozet(yeni) : EKRANLAR[ad](...girdi);
  const baslik = h`<h1>${e.baslik}</h1>`, ustSatir = e.geri || e.ustYazi || e.ekleme !== false;
  $("ust").innerHTML = h`${ustSatir && h`<div class="satir">
      ${e.geri ? h`<a class="geri" href="${e.geri}">Geri</a>` : e.ustYazi ? h`<span>${e.ustYazi}</span>` : baslik}
      ${e.ekleme !== false && h`<button class="dugme" data-is="ekle">Deneme ekle</button>`}
    </div>`}
    ${(!ustSatir || e.geri || e.ustYazi) && baslik}${e.altYazi && h`<p>${e.altYazi}</p>`}`.s;
  $("govde").innerHTML = e.govde.s;
  $("govde").querySelector(".suzgec [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  if ($("kayar")) $("kayar").scrollLeft = $("kayar").scrollWidth; // en yeni deneme sağda
  $("sekmeler").hidden = kurulmali;
  for (const a of $("sekmeler").children) a.ariaCurrent = a.hash === `#${SEKME[ad] ?? ad}` ? "page" : null;
}

let iletiSuresi;
function ileti(metin, hata) {
  const kutu = $("ileti");
  clearTimeout(iletiSuresi);
  kutu.className = hata ? "hata" : "";
  kutu.innerHTML = h`<p>${metin}</p><button data-is="iletiKapat">Kapat</button>`.s;
  kutu.hidden = false;
  if (!hata) iletiSuresi = setTimeout(() => { kutu.hidden = true; }, 5000);
}
const hataMetni = e => e.name === "QuotaExceededError" ? "Telefonda uygulamaya ayrılan yer doldu, kaydedilemedi." : e.message;

/* ---------- Eylemler ---------- */

async function karneleriEkle(dosyalar) {
  const eklenen = [], hatalar = [];
  ileti("Karne okunuyor…");
  for (const dosya of dosyalar) {
    try {
      const d = await karneOku(await dosya.arrayBuffer()), { ogrenci } = depo.durum;
      if (ogrenci && sade(ogrenci) !== sade(d.ogrenci) && !confirm(`Bu karne ${d.ogrenci} adına, kayıtlar ise ${ogrenci} adına. Yine de eklensin mi?`)) continue;
      depo.karneEkle(d);
      eklenen.push(d);
    } catch (e) {
      hatalar.push(`${dosya.name.normalize("NFC")}: ${hataMetni(e)}`);
    }
  }
  $("ileti").hidden = true;
  if (eklenen.length) {
    navigator.storage?.persist?.();
    const tek = eklenen.length === 1 && depo.kimlik(eklenen[0]);
    history.replaceState(null, "", tek && tek !== depo.kimlik(depo.karneler().at(-1)) ? `#deneme/${encodeURIComponent(tek)}` : "#ozet");
    ciz(true);
    scrollTo(0, 0);
  }
  if (hatalar.length) ileti([eklenen.length && `${eklenen.length} karne eklendi.`, ...hatalar].filter(Boolean).join(" "), true);
  else if (eklenen.length) ileti(eklenen.length === 1 ? `${eklenen[0].ad} eklendi.` : `${eklenen.length} karne eklendi.`);
}

// Kullanıcı paylaşımı kapatırsa hata değil, vazgeçmedir.
const paylasimAc = veri => navigator.share(veri).then(() => true, e => { if (e.name === "AbortError") return false; throw e; });

const TIKLA = {
  ekle: () => $("pdf").click(),
  yedekSec: () => $("yedek").click(),
  iletiKapat: () => { $("ileti").hidden = true; },
  nokta: b => { $("secim").setAttribute("x", b.getAttribute("x")); $("detay").innerHTML = detayCiz(+b.dataset.i).s; },
  gorunum: b => yerindeGit(adres("karsilastir", $("once").value, $("sonra").value, b.dataset.gorunum)),
  sil(b) {
    const d = depo.karneler().find(x => depo.kimlik(x) === b.dataset.id);
    if (!confirm(`${d.ad} silinsin mi? Soruları konu analizinden de çıkar.`)) return;
    depo.denemeSil(b.dataset.id);
    yerindeGit("#denemeler");
    ileti(`${d.ad} silindi.`);
  },
  async paylas() {
    const metin = ["LGS yanlışları", ...yanlisListesi(yol()[1]).map(({ d, sorular }) => [`${d.ad}, ${gun(d.tarih)}`, ...sorular.map(s =>
      `• ${DERSLER[s.ders].ad} ${s.no}: ${konuBul(s.ders, s.kazanim)} (${s.oc ? `işaretlediği ${s.oc}` : "boş"}, doğrusu ${s.dc})${s.link ? `\n  ${s.link}` : ""}`)].join("\n"))].join("\n\n");
    if (navigator.share) return paylasimAc({ text: metin });
    await navigator.clipboard.writeText(metin);
    ileti("Liste panoya kopyalandı.");
  },
  async yedekAl() {
    const dosya = new File([depo.yedekMetni()], `lgs-takip-yedek-${new Date().toLocaleDateString("sv")}.json`, { type: "application/json" });
    if (navigator.canShare?.({ files: [dosya] })) {
      if (!await paylasimAc({ files: [dosya] })) return;
    } else {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(dosya), download: dosya.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    depo.yedekAlindi();
    ciz();
    ileti("Yedek alındı.");
  },
};

const DEGIS = {
  cozuldu: b => depo.cozulduIsaretle(b.dataset.anahtar, b.checked),
  cozulenler: b => { cozulenlerDe = b.checked; ciz(); },
  karsilastir: () => yerindeGit(adres("karsilastir", $("once").value, $("sonra").value, yol()[3] ?? "")),
};

const calistir = async (is, b) => { try { await is?.(b); } catch (e) { ileti(hataMetni(e), true); } };

document.addEventListener("click", e => { const b = e.target.closest("[data-is]"); if (b) calistir(TIKLA[b.dataset.is], b); });
document.addEventListener("change", e => { if (e.target.dataset.degis) calistir(DEGIS[e.target.dataset.degis], e.target); });
document.addEventListener("keydown", e => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button]")) { e.preventDefault(); calistir(TIKLA[e.target.dataset.is], e.target); }
});
$("pdf").addEventListener("change", e => { const d = [...e.target.files]; e.target.value = ""; karneleriEkle(d); });
$("yedek").addEventListener("change", e => {
  const [dosya] = e.target.files;
  e.target.value = "";
  if (dosya) calistir(async () => { depo.yedekYukle(await dosya.text()); ciz(); ileti("Yedek geri yüklendi."); });
});

// Ana ekran uygulamasında tarayıcının geri tuşu yok. "Geri", uygulama içinde nereden gelindiyse oraya ve aynı
// yere döner; uygulama doğrudan o ekranda açıldıysa bağlantının kendi adresine gider.
const kaydirma = {};
let ileri = false, yerinde = false, adim = 0;
function yerindeGit(hash) { yerinde = hash !== location.hash; location.replace(hash); }
document.addEventListener("click", e => {
  const geri = e.target.closest(".geri");
  if (geri && adim) { e.preventDefault(); history.back(); }
  ileri = !!e.target.closest('a[href^="#"]') && !(geri && adim);
}, true);
addEventListener("hashchange", e => {
  const onceki = new URL(e.oldURL).hash, ayniEkran = yerinde && yol(onceki)[0] === yol()[0], ust = scrollY, odak = document.activeElement?.id;
  if (!yerinde) adim = Math.max(0, adim + (ileri ? 1 : -1));
  kaydirma[onceki] = ust;
  ciz();
  scrollTo(0, ayniEkran ? ust : ileri || yerinde ? 0 : kaydirma[location.hash] ?? 0);
  (odak && ayniEkran && $(odak) || $("govde")).focus({ preventScroll: true });
  ileri = yerinde = false;
});

ciz();
navigator.serviceWorker?.register("sw.js");
