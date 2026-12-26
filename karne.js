// Kurumun öğrenci karnesi PDF'ini okur. Tablolar, yazıların sayfadaki konumundan kurulur.
import { DERSLER, sade } from "./konular.js";

const TARIH = /^\d\d\.\d\d\.\d{4}$/;
const DERS_ADI = { TRK: /turkce/, INK: /inkilap/, DIN: /^din/, ING: /ingilizce|yabanci dil/, MAT: /matematik/, FEN: /^fen/ };
const SONUC = { "+": "D", "-": "Y", "": "B" };

// Font bağlı harfleri (ﬁ, ﬂ) tek karakter olarak gömüyor; ayrılmazsa "Grafik" ararken bulunmuyor.
const temiz = s => s.normalize("NFC").replace(/[\ufb00-\ufb06]/g, c => c.normalize("NFKC")).replace(/\s+/g, " ").trim();
const sayi = s => {
  const n = parseFloat(s.replace(/\./g, "").replace(",", "."));
  return Number.isNaN(n) ? null : n;
};
const gun = s => s.split(".").reverse().join("-");
const orta = i => i.x + i.w / 2;
const dersKodu = t => Object.keys(DERS_ADI).find(k => DERS_ADI[k].test(sade(t)));

async function sayfalariAl(veri) {
  let pdfjs;
  try {
    pdfjs = await import("./pdfjs/pdf.min.js");
  } catch {
    throw new Error("PDF okuyucu yüklenemedi. İnternete bağlanıp yeniden dene.");
  }
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("./pdfjs/pdf.worker.min.js", import.meta.url).href;
  const is = pdfjs.getDocument({ data: veri, isEvalSupported: false });
  try {
    const belge = await is.promise, sayfalar = [];
    for (let n = 1; n <= belge.numPages; n++) {
      const sayfa = await belge.getPage(n), ust = sayfa.view[3];
      sayfalar.push({
        yazilar: (await sayfa.getTextContent()).items.filter(i => i.str)
          .map(i => ({ ham: i.str, t: temiz(i.str), x: i.transform[4], y: ust - i.transform[5], w: i.width })),
        linkler: (await sayfa.getAnnotations()).filter(a => a.url?.startsWith("https://"))
          .map(a => ({ url: a.url, x: (a.rect[0] + a.rect[2]) / 2, y: ust - (a.rect[1] + a.rect[3]) / 2 })),
      });
    }
    return sayfalar;
  } catch {
    throw new Error("Bu dosya PDF olarak açılamadı.");
  } finally {
    is.destroy();
  }
}

// Aynı taban çizgisindeki yazılar bir satırdır.
function satirlar(yazilar) {
  const sonuc = [];
  for (const i of [...yazilar].sort((a, b) => a.y - b.y)) {
    const son = sonuc.at(-1);
    if (son && Math.abs(son[0].y - i.y) < 0.6) son.push(i); else sonuc.push([i]);
  }
  return sonuc.map(s => s.sort((a, b) => a.x - b.x));
}
const metin = satir => temiz(satir.map(i => i.ham).join(""));
const dolu = satir => satir.filter(i => i.t);

function baslikOku(yazilar) {
  const bul = t => yazilar.find(i => i.t === t);
  const no = bul("ÖĞRENCİ NO"), ad = bul("AD SOYAD"), sinif = bul("SINIF"), kitapcik = bul("KİTAPÇIK");
  const tarih = yazilar.filter(i => TARIH.test(i.t)).sort((a, b) => a.y - b.y)[0];
  if (!no || !ad || !sinif || !kitapcik || !tarih) return null;
  // Etiketlerin üstünde önce kurum adı, altında denemenin adı var.
  const ust = satirlar(yazilar.filter(i => i.t && i.y < no.y - 2 && i.x > no.x - 5 && i.x < kitapcik.x - 5));
  return {
    ad: ust.slice(1).map(metin).join(" "),
    tarih: gun(tarih.t),
    ogrenci: metin(yazilar.filter(i => i.y > ad.y + 2 && i.y < ad.y + 18 && i.x > ad.x - 3 && i.x < sinif.x - 10)),
  };
}

function ozetOku(yazilar) {
  const dersler = {};
  let ort = null;
  for (const satir of satirlar(yazilar).map(dolu)) {
    if (satir.length !== 7) continue;
    const kod = dersKodu(satir[0].t), [soru, dogru, yanlis, bos, net, ortalama] = satir.slice(1).map(i => sayi(i.t));
    if (kod) dersler[kod] ??= { soru, dogru, yanlis, bos, net, ort: ortalama };
    else if (satir[0].t === "Genel Toplam") ort = ortalama;
  }
  return { dersler, ort };
}

function siralamaOku(yazilar) {
  const satir = satirlar(yazilar).map(dolu).find(s => s.some(i => i.t === "LGS Puanı"));
  if (!satir) return { puan: null, yuzde: null, sira: {} };
  const altinda = baslik => baslik && satir.find(i => Math.abs(orta(i) - orta(baslik)) < 15);
  const sira = Object.fromEntries(Object.entries({ genel: "Genel", sinif: "Sınıf", sube: "Şube", il: "İl", ilce: "İlçe" })
    .map(([k, t]) => [k, altinda(yazilar.find(i => i.t === t))?.t.match(/^(\d+) \/ (\d+)$/)?.slice(1).map(Number) ?? null]));
  // "MEB 26 %": puanın 2026 LGS'deki yüzdelik karşılığı. En yeni yılınki alınır.
  const yuzdeler = satir.filter(i => i.t.startsWith("%")).map(i => {
    const baslik = yazilar.filter(b => /^MEB \d\d$/.test(b.t)).sort((a, b) => Math.abs(orta(a) - orta(i)) - Math.abs(orta(b) - orta(i)))[0];
    return { yil: "20" + baslik?.t.slice(-2), deger: sayi(i.t.slice(1)) };
  });
  return {
    puan: sayi(satir[satir.findIndex(i => i.t === "LGS Puanı") + 1]?.t ?? ""),
    yuzde: yuzdeler.sort((a, b) => b.yil.localeCompare(a.yil))[0] ?? null,
    sira,
  };
}

function gecmisOku(sayfalar) {
  const hepsi = sayfalar.flatMap(s => s.yazilar);
  const sutun = Object.entries({ TRK: "TRK", INK: "İNK", DIN: "DİN", ING: "İNG", MAT: "MAT", FEN: "FEN", net: "T.NET", puan: "PUAN" })
    .map(([k, t]) => [k, hepsi.find(i => i.t === t)]);
  if (sutun.some(([, b]) => !b)) return [];
  const solSinir = orta(sutun[0][1]) - 20;
  return sayfalar.flatMap(s => satirlar(s.yazilar).map(dolu))
    .filter(s => /^\d+$/.test(s[0].t) && TARIH.test(s[1]?.t))
    .map(s => {
      const deger = Object.fromEntries(sutun.map(([k, b]) => [k, sayi(s.find(i => Math.abs(orta(i) - orta(b)) < 15)?.t ?? "")]));
      return {
        ad: metin(s.slice(2).filter(i => i.x < solSinir)),
        tarih: gun(s[1].t),
        dersler: Object.fromEntries(Object.keys(DERSLER).map(k => [k, { net: deger[k] }])),
        net: deger.net,
        puan: deger.puan,
      };
    }).filter(d => d.net !== null);
}

function sorulariOku({ yazilar, linkler }) {
  const solar = yazilar.filter(i => i.t === "S.No").map(i => i.x).sort((a, b) => a - b).filter((x, n, d) => !n || x - d[n - 1] > 20);
  return solar.flatMap((sol, n) => {
    const sag = (solar[n + 1] ?? Infinity) - 3;
    const sutun = yazilar.filter(i => i.t && i.x >= sol - 3 && i.x < sag);
    const [konu, dc, oc, sn] = [/^Konu/, /^DC$/, /^ÖC$/, /^SN$/].map(r => sutun.find(i => r.test(i.t)));
    if (!konu || !dc || !oc || !sn) return [];
    const solda = sutun.filter(i => i.x + i.w < konu.x || i.x < konu.x - 10);
    const basliklar = solda.map(i => ({ y: i.y, kod: dersKodu(i.t) })).filter(b => b.kod).sort((a, b) => a.y - b.y);
    return solda.filter(i => /^\d{1,2}$/.test(i.t)).map(no => {
      const hucre = baslik => sutun.find(i => Math.abs(orta(i) - orta(baslik)) < 5 && Math.abs(i.y - no.y) < 1.5)?.t ?? "";
      const link = linkler.find(l => l.x > sol && l.x < sag && Math.abs(l.y - no.y) < 7);
      return {
        ders: basliklar.filter(b => b.y < no.y).at(-1)?.kod,
        no: Number(no.t),
        kazanim: temiz(satirlar(yazilar.filter(i => i.x >= konu.x - 1 && i.x < dc.x - 1 && Math.abs(i.y - no.y) < 6)).map(metin).join(" ")),
        dc: hucre(dc),
        oc: hucre(oc),
        sonuc: SONUC[hucre(sn).replace(/[−–]/, "-")],
        ...(link && { link: link.url }),
      };
    });
  });
}

// Karnenin kendi tablosu ile soru soru okunan sonuç birebir tutmalı; tutmuyorsa kayıt yapılmaz.
function dogrula(dersler, sorular) {
  for (const [kod, { ad }] of Object.entries(DERSLER)) {
    const t = dersler[kod], s = sorular.filter(x => x.ders === kod), say = r => s.filter(x => x.sonuc === r).length;
    const tutuyor = s.length === t.soru && new Set(s.map(x => x.no)).size === t.soru
      && say("D") === t.dogru && say("Y") === t.yanlis && say("B") === t.bos
      && Math.abs(t.dogru - t.yanlis / 3 - t.net) < 0.011
      && s.every(x => x.kazanim && /^[A-E]$/.test(x.dc));
    if (!tutuyor) throw new Error(`${ad} soruları karnedeki tabloyla tutmadı, bu yüzden karne kaydedilmedi.`);
  }
}

export async function karneOku(veri) {
  const sayfalar = await sayfalariAl(veri);
  const ilk = sayfalar[0].yazilar, baslik = baslikOku(ilk), { dersler, ort } = ozetOku(ilk);
  const eksik = Object.keys(DERSLER).filter(k => !dersler[k]);
  if (!baslik?.ad || !Object.keys(dersler).length) throw new Error("Bu PDF kurumun öğrenci karnesine benzemiyor.");
  if (eksik.length) throw new Error(`Karnede ${eksik.map(k => DERSLER[k].ad).join(", ")} yok. Yalnızca altı dersli LGS denemeleri eklenebilir.`);
  const sorular = sayfalar.flatMap(sorulariOku);
  dogrula(dersler, sorular);
  const { puan, yuzde, sira } = siralamaOku(ilk);
  const net = Math.round(Object.values(dersler).reduce((t, d) => t + d.net, 0) * 100) / 100;
  return { ...baslik, dersler, net, ort, puan, yuzde, sira, sorular, gecmis: gecmisOku(sayfalar) };
}
