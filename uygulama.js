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
const gun = (t, secenek = { day: "numeric", month: "long" }) => new Date(`${t}T12:00`).toLocaleDateString("tr-TR", secenek);
const kisa = ad => ad.split(" ")[0];
const konuAdresi = (ders, ad) => `#konu/${ders}/${encodeURIComponent(ad)}`;

/* ---------- Ortak parçalar ---------- */

// Optik form işaretleri: dolu daire doğru, çarpı kayıp, boş halka boş bırakılan, çizgi sorulmadı.
function isaretler(liste, genislik = liste.length) {
  return h`<svg class="isaretler" viewBox="0 0 ${genislik * 10} 10" aria-hidden="true">${liste.map((s, i) => {
    const x = i * 10 + 5, sira = h`style="--i:${i}"`;
    return s === "D" ? h`<circle class="d" cx="${x}" cy="5" r="3.7" ${sira}/>`
      : s === "Y" ? h`<path class="y" d="M${x - 3} 2l6 6m0-6l-6 6" ${sira}/>`
      : s === "B" ? h`<circle class="b" cx="${x}" cy="5" r="3.2" ${sira}/>`
      : h`<path class="n" d="M${x - 2} 5h4" ${sira}/>`;
  })}</svg>`;
}

function optikForm(d, yeni) {
  const alan = (ad, deger) => deger && h`<div><dt>${ad}</dt><dd>${deger}</dd></div>`;
  return h`<section class="form${yeni ? " yeni" : ""}" aria-label="Cevap formu">
    <ul>${Object.entries(DERSLER).map(([kod, { ad }]) => {
      const t = d.dersler[kod];
      return h`<li><a href="#konular/${kod}" aria-label="${ad}: ${ondalik(t.net)} net, ${t.yanlis} yanlış, ${t.bos} boş">
        <span>${kisa(ad)}</span>${isaretler(d.sorular.filter(s => s.ders === kod).map(s => s.sonuc), 20)}<b>${ondalik(t.net)}</b></a></li>`;
    })}</ul>
    <dl>
      <div class="toplam"><dt>Toplam net</dt><dd>${ondalik(d.net)}</dd></div>
      ${alan("Ortalama", d.ort !== null && ondalik(d.ort))}
      ${alan("Sınıf sırası", d.sira.sinif && d.sira.sinif.join(" / "))}
      ${alan("Puan", d.puan !== null && ondalik(d.puan))}
      ${alan(`${d.yuzde?.yil} yüzdeliği`, d.yuzde && `%${ondalik(d.yuzde.deger)}`)}
    </dl>
  </section>`;
}

const konuSatiri = k => h`<li><a class="konu" href="${konuAdresi(k.ders, k.ad)}">
  <b>${k.ad}</b>
  <small>${DERSLER[k.ders].ad}, ${k.sorular.length} soruda ${k.kayip} kayıp</small>
  ${isaretler(k.deneme.map(x => x === null ? null : x ? "Y" : "D"))}
</a></li>`;

const denemeBagi = d => h`<a href="#deneme/${encodeURIComponent(depo.kimlik(d))}">${d.ad}, ${gun(d.tarih)}</a>`;

function soruKarti(d, s, dersle) {
  const konu = konuBul(s.ders, s.kazanim), anahtar = depo.soruAnahtari(d, s);
  return h`<li class="soru">
    <h3>${dersle ? DERSLER[s.ders].ad : "Soru"} ${s.no}</h3>
    <label>Çözüldü <input type="checkbox" data-degis="cozuldu" data-anahtar="${anahtar}"${depo.durum.cozulen[anahtar] && h` checked`}></label>
    ${dersle ? h`<a href="${konuAdresi(s.ders, konu)}">${konu}</a>` : denemeBagi(d)}
    ${(!dersle || sade(konu) !== sade(s.kazanim)) && h`<p>${s.kazanim}</p>`}
    <p class="cevap">${s.oc ? h`İşaretlediği <i class="y">${s.oc}</i>` : "Boş bırakmış"}, doğrusu <i>${s.dc}</i></p>
    ${s.link?.startsWith("https://") && h`<a class="video" href="${s.link}" target="_blank" rel="noopener">Çözüm videosu</a>`}
  </li>`;
}

const dersSuzgeci = (ekran, secili) => h`<nav class="suzgec" aria-label="Ders seç">
  ${[["", "Tümü"], ...Object.entries(DERSLER).map(([k, d]) => [k, d.ad])].map(([kod, ad]) =>
    h`<a href="#${ekran}${kod && `/${kod}`}"${kod === (secili ?? "") && h` aria-current="true"`}>${ad}</a>`)}
</nav>`;

const yedekDurumu = () => {
  const { yedek } = depo.durum, n = depo.yedeksizKarne();
  return (yedek ? `Son yedek ${gun(yedek.tarih)}.` : "Henüz yedek alınmadı.") + (yedek && n > 0 ? ` Sonrasında ${n} karne eklendi.` : "");
};

/* ---------- Özet ---------- */

// Net tek başına yanıltır: herkesin neti düşen bir denemede sınıftaki yer yükselebilir. İkisini birlikte söyler.
function yorum(son, once) {
  if (!son.sira.sinif || !once?.sira.sinif) {
    const fark = son.net - (son.ort ?? son.net);
    return `${ondalik(son.net)} net` + (fark ? `, deneme ortalamasının ${ondalik(Math.abs(fark))} ${fark > 0 ? "üstünde" : "altında"}.` : ".");
  }
  const yer = d => d.sira.sinif[0] / d.sira.sinif[1], yon = (fark, esik) => Math.abs(fark) < esik ? 0 : Math.sign(fark);
  const net = yon(son.net - once.net, 0.5), sira = yon(yer(once) - yer(son), 0.03), ort = yon(son.ort - once.ort, 2);
  const bag = net && net === ort && net !== sira ? ` ama deneme ortalaması da ${net < 0 ? "düştü" : "arttı"}: ` : net * sira < 0 ? " ama " : ", ";
  return ["Net düştü", "Net aynı kaldı", "Net arttı"][net + 1] + bag
    + (sira ? `sınıf sırası ${once.sira.sinif.join("/")} iken ${son.sira.sinif.join("/")} oldu.` : "sınıftaki yeri değişmedi.");
}

function netGrafigi() {
  const d = depo.durum.denemeler.slice(-15), hepsi = d.flatMap(x => [x.net, x.ort]).filter(v => v != null);
  if (d.length < 2) return null;
  const EN = 340, sol = 24, ust = 16, alt = 132, adim = (EN - sol) / d.length;
  const min = Math.floor(Math.min(...hepsi) / 10) * 10, max = Math.max(Math.ceil(Math.max(...hepsi) / 10) * 10, min + 10);
  const x = i => +(sol + (i + 0.5) * adim).toFixed(1), y = v => +(alt - (v - min) / (max - min) * (alt - ust)).toFixed(1);
  const cizgiler = Array.from({ length: (max - min) / 10 + 1 }, (_, i) => min + i * 10).filter((_, i) => max - min <= 40 || i % 2 === 0);
  const anlat = e => `${gun(e.tarih)}, ${e.ad}: ${ondalik(e.net)} net${e.ort != null ? `, deneme ortalaması ${ondalik(e.ort)}` : ""}.`;
  const son = d.length - 1;
  return h`<section>
    <h2>Net gelişimi</h2>
    <p class="aciklama"><svg viewBox="0 0 10 10" aria-hidden="true"><circle class="d" cx="5" cy="5" r="4"/></svg> Net
      <svg viewBox="0 0 14 10" aria-hidden="true"><path class="ort" d="M1 5h12"/></svg> Deneme ortalaması</p>
    <svg class="grafik" viewBox="0 0 ${EN} 152">
      <rect id="secim" x="${x(son) - adim / 2}" y="${ust - 12}" width="${adim}" height="${alt - ust + 16}" rx="3"/>
      ${cizgiler.map(v => h`<path class="cizgi" d="M${sol} ${y(v)}H${EN}"/><text x="${sol - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`)}
      <polyline points="${d.map((e, i) => `${x(i)},${y(e.net)}`).join(" ")}"/>
      ${d.map((e, i) => h`${e.ort != null && h`<path class="ort" d="M${x(i) - 7} ${y(e.ort)}h14"/>`}<circle class="d" cx="${x(i)}" cy="${y(e.net)}" r="4.5"/>`)}
      <text x="${x(0)}" y="149" text-anchor="middle">${gun(d[0].tarih, { day: "numeric", month: "short" })}</text>
      <text x="${x(son)}" y="149" text-anchor="middle">${gun(d[son].tarih, { day: "numeric", month: "short" })}</text>
      ${d.map((e, i) => h`<rect class="dokun" data-is="nokta" role="button" tabindex="0" aria-label="${anlat(e)}" x="${x(i) - adim / 2}" y="0" width="${adim}" height="152"/>`)}
    </svg>
    <p id="secili" aria-live="polite">${anlat(d[son])}</p>
  </section>`;
}

function kayipDagilimi() {
  const paylar = depo.kayipPaylari();
  return h`<section>
    <h2>Puan en çok nerede kaçıyor</h2>
    <p class="not">Son ${Math.min(6, depo.durum.denemeler.length)} denemede kaybedilen puanın derslere dağılımı. Türkçe, Matematik ve Fen'in katsayısı 4, diğerlerinin 1.</p>
    <ul class="paylar">${paylar.map(p => h`<li><span>${DERSLER[p.kod].ad}</span><i style="--p:${paylar[0].pay ? p.pay / paylar[0].pay : 0}"></i><b>%${Math.round(p.pay * 100)}</b></li>`)}</ul>
  </section>`;
}

function ozet(yeni) {
  const k = depo.karneler(), son = k.at(-1);
  if (!son) return bos();
  const oncelikli = depo.konuAnalizi().filter(x => x.kayip >= Math.min(2, k.length)).slice(0, 5); // tek karnede tekrar aranmaz
  return {
    baslik: yorum(son, k.at(-2)),
    ustYazi: depo.durum.ogrenci.split(" ").slice(0, -1).join(" ") || depo.durum.ogrenci,
    altYazi: `${son.ad}, ${gun(son.tarih)}.${k.length > 1 ? " Önceki karneyle karşılaştırma." : ""}`,
    govde: h`${optikForm(son, yeni)}
      <section>
        <h2>Önce şunu çalış</h2>
        <p class="not">${k.length > 1 ? `Son ${Math.min(6, k.length)} karnede tekrar eden ve puanı en çok etkileyen konular. Sağdaki her işaret bir karne; çarpı, o karnede kayıp var demek.` : "Tek karneye göre. Tekrar eden konular ikinci karneden sonra belli olur."}</p>
        ${oncelikli.length ? h`<ol class="liste sirali">${oncelikli.map(konuSatiri)}</ol>` : h`<p>Tekrar eden kayıp yok.</p>`}
      </section>
      ${netGrafigi()}
      ${kayipDagilimi()}
      ${depo.yedeksizKarne() > 0 && h`<section class="kutu"><p>${yedekDurumu()} Kayıtlar yalnızca bu telefonda duruyor.</p>
        <button class="dugme" data-is="yedekAl">Yedek al</button></section>`}`,
  };
}

const bos = () => ({
  baslik: "LGS Takip",
  altYazi: "Karneleri ekle, tekrar eden zayıf konuları gör.",
  ekleme: false,
  govde: h`<section class="form bos" aria-hidden="true"><ul>${Object.values(DERSLER).map(({ ad, soru }) =>
      h`<li><a><span>${kisa(ad)}</span>${isaretler(Array(soru).fill("B"), 20)}</a></li>`)}</ul></section>
    <section>
      <h2>İlk karneyi ekle</h2>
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

/* ---------- Diğer ekranlar ---------- */

const karneYok = (baslik, ne) => ({ baslik, govde: h`<section><p>${ne}</p></section>` });

function konular(ders) {
  const hepsi = depo.konuAnalizi().filter(k => !ders || k.ders === ders);
  const n = Math.min(6, depo.karneler().length), kayipli = hepsi.filter(k => k.kayip), temizler = hepsi.filter(k => !k.kayip);
  if (!n) return karneYok("Konular", "Karne ekleyince konular burada toplanır.");
  return {
    baslik: "Konular",
    govde: h`${dersSuzgeci("konular", ders)}
      <section>
        <p class="not">Son ${n} karneye göre, önce çalışılması gerekenden başlayarak.</p>
        <p class="aciklama">${[["Y", "kayıp var"], ["D", "hepsi doğru"], [null, "sorulmadı"]].map(([s, ad]) => h`${isaretler([s])} ${ad} `)}</p>
        ${kayipli.length ? h`<ul class="liste">${kayipli.map(konuSatiri)}</ul>` : h`<p>Bu derste kayıp yok.</p>`}
        ${temizler.length > 0 && h`<details><summary>Kaybı olmayan ${temizler.length} konu</summary><ul class="liste">${temizler.map(konuSatiri)}</ul></details>`}
      </section>`,
  };
}

function konu(ders, ad) {
  // Eski bir yanlıştan gelindiyse konu son karnelerde geçmeyebilir; o zaman bütün karnelere bakılır.
  const bul = kac => depo.konuAnalizi(kac).find(x => x.ders === ders && x.ad === ad), k = bul() ?? bul(Infinity);
  if (!k) return konular();
  const sorular = [...k.sorular].sort((a, b) => b.d.tarih.localeCompare(a.d.tarih) || a.no - b.no);
  const kayip = sorular.filter(s => s.sonuc !== "D"), dogru = sorular.filter(s => s.sonuc === "D");
  return {
    baslik: k.ad,
    geri: "konular",
    altYazi: `${DERSLER[ders].ad}. ` + (k.kayip ? `${k.sorular.length} soruda ${k.kayip} kayıp, ${k.deneme.length} karnenin ${k.deneme.filter(x => x > 0).length} tanesinde.` : `${k.sorular.length} sorunun hepsi doğru.`),
    govde: h`<section>
      ${kayip.length > 0 && h`<ul class="liste">${kayip.map(s => soruKarti(s.d, s))}</ul>`}
      ${dogru.length > 0 && h`<details${!kayip.length && h` open`}><summary>Doğru yapılan ${dogru.length} soru</summary>
        <ul class="liste">${dogru.map(s => h`<li class="soru"><h3>Soru ${s.no}</h3>${denemeBagi(s.d)}<p>${s.kazanim}</p></li>`)}</ul></details>`}
    </section>`,
  };
}

let cozulenlerDe = false;
const yanlisListesi = ders => depo.karneler().reverse().map(d => ({
  d, sorular: d.sorular.filter(s => s.sonuc !== "D" && (!ders || s.ders === ders) && (cozulenlerDe || !depo.durum.cozulen[depo.soruAnahtari(d, s)])),
})).filter(g => g.sorular.length);

function yanlislar(ders) {
  if (!depo.karneler().length) return karneYok("Yanlışlar", "Karne ekleyince yanlış ve boş sorular burada listelenir.");
  const gruplar = yanlisListesi(ders);
  return {
    baslik: "Yanlışlar",
    govde: h`${dersSuzgeci("yanlislar", ders)}
      <section>
        <div class="eylem">
          <label><input type="checkbox" data-degis="cozulenler"${cozulenlerDe && h` checked`}> Çözülenleri de göster</label>
          ${gruplar.length > 0 && h`<button class="dugme ikinci" data-is="paylas">Listeyi paylaş</button>`}
        </div>
        ${gruplar.length ? gruplar.map(({ d, sorular }) => h`<h2>${d.ad}<small>${gun(d.tarih)}</small></h2>
          <ul class="liste">${sorular.map(s => soruKarti(d, s, true))}</ul>`) : h`<p>Bekleyen soru yok.</p>`}
      </section>`,
  };
}

function denemeler() {
  const hepsi = [...depo.durum.denemeler].reverse(), eksik = hepsi.filter(d => !d.sorular).length;
  return {
    baslik: "Denemeler",
    govde: h`<section>
        ${hepsi.length ? h`<ul class="liste">${hepsi.map(d => {
          const ic = h`<b>${d.ad}</b><small>${gun(d.tarih)}${!d.sorular && ", yalnızca net"}</small><strong>${ondalik(d.net)}</strong>`;
          return h`<li>${d.sorular ? h`<a class="deneme" href="#deneme/${encodeURIComponent(depo.kimlik(d))}">${ic}</a>` : h`<div class="deneme">${ic}</div>`}</li>`;
        })}</ul>` : h`<p>Henüz deneme yok.</p>`}
        ${eksik > 0 && h`<p class="not">Yalnızca neti olan ${eksik} deneme son karnenin listesinden geldi. Karnelerini de eklersen konuları analize girer.</p>`}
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
  return {
    baslik: d.ad,
    geri: "denemeler",
    altYazi: gun(d.tarih, { day: "numeric", month: "long", year: "numeric" }),
    govde: h`${optikForm(d)}
      <section>
        <div class="tablo"><table>
          <thead><tr><th>Ders</th><th>Doğru</th><th>Yanlış</th><th>Boş</th><th>Net</th><th>Ort.</th></tr></thead>
          <tbody>${Object.entries(DERSLER).map(([kod, { ad }]) => {
            const t = d.dersler[kod];
            return h`<tr><th>${ad}</th><td>${t.dogru}</td><td>${t.yanlis}</td><td>${t.bos}</td><td>${ondalik(t.net)}</td><td>${ondalik(t.ort)}</td></tr>`;
          })}</tbody>
        </table></div>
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

const EKRANLAR = { ozet, konular, konu, yanlislar, denemeler, deneme };
const USTU = { konu: "konular", deneme: "denemeler" };
const kaydirma = {};
const yol = (adres = location.hash) => {
  const [ad, ...gerisi] = adres.replace("#", "").split("/").map(decodeURIComponent);
  return [EKRANLAR[ad] ? ad : "ozet", ...gerisi];
};

function ciz(yeni) {
  const [ad, ...girdi] = yol(), kurulmali = navigator.standalone === false; // bu özellik yalnızca iPhone ve iPad'de var
  const e = kurulmali ? kurulum() : ad === "ozet" ? ozet(yeni) : EKRANLAR[ad](...girdi);
  const baslik = h`<h1>${e.baslik}</h1>`, ustSatir = e.geri || e.ustYazi || e.ekleme !== false;
  $("ust").innerHTML = h`${ustSatir && h`<div class="satir">
      ${e.geri ? h`<a class="geri" href="#${e.geri}">${{ konular: "Konular", denemeler: "Denemeler" }[e.geri]}</a>` : e.ustYazi ? h`<span>${e.ustYazi}</span>` : baslik}
      ${e.ekleme !== false && h`<button class="dugme" data-is="ekle">Deneme ekle</button>`}
    </div>`}
    ${(!ustSatir || e.geri || e.ustYazi) && baslik}${e.altYazi && h`<p>${e.altYazi}</p>`}`.s;
  $("govde").innerHTML = e.govde.s;
  $("govde").querySelector(".suzgec [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" });
  $("sekmeler").hidden = kurulmali;
  for (const a of $("sekmeler").children) a.ariaCurrent = a.hash === `#${USTU[ad] ?? ad}` ? "page" : null;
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
  nokta: b => { $("secim").setAttribute("x", b.getAttribute("x")); $("secili").textContent = b.getAttribute("aria-label"); },
  sil(b) {
    const d = depo.karneler().find(x => depo.kimlik(x) === b.dataset.id);
    if (!confirm(`${d.ad} silinsin mi? Soruları konu analizinden de çıkar.`)) return;
    depo.denemeSil(b.dataset.id);
    location.replace("#denemeler");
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

addEventListener("hashchange", e => {
  const [onceki] = yol(new URL(e.oldURL).hash), [simdi] = yol();
  kaydirma[onceki] = scrollY;
  ciz();
  scrollTo(0, USTU[onceki] === simdi ? kaydirma[simdi] ?? 0 : 0); // ayrıntıdan dönünce listede kaldığı yere
  $("govde").focus({ preventScroll: true });
});

ciz();
navigator.serviceWorker?.register("sw.js");
