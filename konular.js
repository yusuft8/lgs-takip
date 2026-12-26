// Dersler LGS'deki sırayla. Katsayılar LGS puan hesabındaki ders ağırlıkları.
export const DERSLER = {
  TRK: { ad: "Türkçe", katsayi: 4, soru: 20 },
  INK: { ad: "İnkılap Tarihi", katsayi: 1, soru: 10 },
  DIN: { ad: "Din Kültürü", katsayi: 1, soru: 10 },
  ING: { ad: "İngilizce", katsayi: 1, soru: 10 },
  MAT: { ad: "Matematik", katsayi: 4, soru: 20 },
  FEN: { ad: "Fen Bilimleri", katsayi: 4, soru: 20 },
};

// Karşılaştırma için: küçük harf, Türkçe harfler ve şapkalar sadeleşmiş, kesme işareti yok.
export const sade = s => s.toLocaleLowerCase("tr").normalize("NFKD")
  .replace(/[\u0300-\u036f’‘'`´]/g, "").replace(/ı/g, "i").replace(/\s+/g, " ").trim();

// Her yayın aynı konuya başka ad veriyor ve karne uzun adları kesiyor. Kurallar MEB'in 8. sınıf
// kazanımlarına ve konu adlarına göre yazıldı; sıra önemli, ilk tutan kural geçerli.
const KURALLAR = {
  TRK: [
    ["Fiilimsiler", /fiilimsi|(isim|sifat|zarf)[- ]?fiil/],
    ["Cümlenin Ögeleri", /cumle.*oge|yuklem/],
    ["Fiilde Çatı", /\bcati/],
    ["Cümle Türleri", /cumle(nin)? (tur|cesit)/],
    ["Anlatım Bozukluğu", /anlatim bozuk/],
    ["Yazım ve Noktalama", /yazim|noktalama|buyuk harf|yazdiklarini duzenle/],
    ["Söz Sanatları", /soz sanat/],
    ["Metin Türleri", /metin tur/],
    ["Anlatım Biçimleri ve Düşünceyi Geliştirme", /anlatim (bicim|teknik)|dusunceyi gelistirme/],
    ["Grafik, Görsel ve Sözel Mantık", /grafik|tablo|cizelge|gorsel|mantik|muhakeme/],
    ["Paragrafta Anlam", /paragraf/], // "Paragrafın Akışını Bozan Cümle" cümle kuralına takılmasın
    ["Sözcükte Anlam", /sozcuk|kelime|deyim|atasoz|ozdeyis|es ses|soz (grup|obek)/],
    ["Cümlede Anlam", /cumle|neden-sonuc|oznel|ortulu/],
    ["Paragrafta Anlam", /meti?n|ana (fik|dusunce|duygu)|yardimci (fik|dusunce)|okudu|konusunu|cikarim|baslik/],
  ],
  INK: [
    ["Atatürk Dönemi Dış Politika", /dis politika|hatay|montro|antant|sadabat|milletler cemiyeti/],
    ["Atatürk'ün Ölümü ve Sonrası", /\bolumu|ikinci dunya|turk milletine biraktigi/],
    ["Demokratikleşme Çabaları", /demokratikles|suikast|cok partili|yonelik tehdit|ilk yillarinda/],
    ["Ya İstiklal Ya Ölüm", /ya istiklal|milli bir destan|kurtulus savas|(dogu|guney|bati) cephesi|maarif kongre|tekalif|sakarya|buyuk taarruz|lozan|mudanya|sanat ve edebiyat|milli mucadele donemi(nin|nde)/],
    ["Millî Uyanış", /milli uyanis|birinci dunya|mondros|kuva-?\s?yi|hazirlik donem|misak|ayaklanma|sevr|cemiyet|genelge|erzurum|sivas/],
    ["Atatürkçülük ve Çağdaşlaşan Türkiye", /ataturkculuk|cagdaslasan|ilke|inkilap|(siyasi|toplumsal) alanda|(hukuk|ekonomi|saglik) alaninda|egitim ve kultur|cumhuriyetin sagladigi|saltanat|halifelik|iktisat/],
    ["Bir Kahraman Doğuyor", /bir kahraman|avrupadaki gelisme|genclik donem|cocuklu|(ogrenim|askerlik|fikir) hayat/],
  ],
  DIN: [
    ["Zekât ve Sadaka", /zekat|sadaka|infak|paylasma|yardimlasma|suayb|\bmaun/],
    ["Hz. Muhammed'in Örnekliği", /muhammed|kureys/],
    ["Din ve Hayat", /din ve hayat|birey ve toplum|temel gaye|emniyet|yusuf|\basr/],
    ["Kader İnancı", /\bkader|\bkaza\b|\bmusa|kursi|iradesi|tevekkul/],
    ["Kur'an-ı Kerim ve Özellikleri", /kuran|temel kaynak|\bnuh/],
  ],
  // İngilizce kazanımların çoğu "Students will be able to understand short and simpl…" gibi kesiliyor;
  // hangi üniteye ait olduğu anlaşılmayanlar son iki genel başlığa düşer.
  ING: [
    ["Friendship", /friend|accepting and refusing|apologi|invitation|interact with|structure a talk|simple letter|understand the specific/],
    ["Teen Life", /teen|what they prefer|regular acti|phrases and e/],
    ["On the Phone", /phone|related vocabulary|phrases and r|decision/],
    ["In the Kitchen", /kitchen|process|the gist|the overall|of unkn|ask and answer|a series of/],
    ["The Internet", /internet|basic paragraph/],
    ["Adventures", /adv[ea]nture|comparing/],
    ["Tourism", /touris|brochure/],
    ["Chores", /chores|various short/],
    ["Science", /scien|actions happening|write simple desc/],
    ["Natural Forces", /natural forces|disaster/],
    ["Okuduğunu Anlama", /understand|identify|find/],
    ["Kelime Bilgisi", /kelime|vocabulary/],
    ["Yazma ve Konuşma", /students will be able to/],
  ],
  MAT: [
    ["Cebirsel İfadeler ve Özdeşlikler", /cebirsel|ozdeslik|carpanlara ayir/],
    ["Eşitsizlikler", /esitsizlik/],
    ["Dönüşüm Geometrisi", /donusum geo|oteleme|yansima/],
    ["Doğrusal Denklemler", /denklem|koordinat|dogrusal|egim/],
    ["Veri Analizi", /\bveri(ler\w*)?\b|sutun|(daire|cizgi) grafi/],
    ["Olasılık", /olasi|esit sansa/],
    ["Çarpanlar ve Katlar", /carpanlar ve kat|tam sayi carpan|\bebob|\bekok|ortak (bolen|kat)|aralarinda asal|asal (say|carpan)/],
    ["Üslü İfadeler", /uslu|tam sayi kuvvet|bilimsel gosterim|ondalik gosterim|10un/],
    ["Kareköklü İfadeler", /karekok|tam ?kare|gercek sayi|rasyonel/],
    ["Eşlik ve Benzerlik", /benzer|eslik/],
    ["Üçgenler", /ucgen|pisagor/],
    ["Geometrik Cisimler", /geometrik cisim|prizma|silindir|piramid|piramit|\bkoni/],
    ["Çember ve Daire", /cember|daire/],
  ],
  FEN: [
    ["Madde Döngüleri ve Çevre Sorunları", /dongu|kuresel (iklim|isinma)|sera etki|\bozon|cevre sorun/],
    ["Elektrik Enerjisinin Dönüşümü", /elektrik enerji|guc santral/],
    ["Elektrik Yükleri ve Elektriklenme", /elektrik|topraklama/],
    ["DNA ve Genetik Kod", /\bdna|nukleotid|kromozom|genetik kod/],
    ["Kalıtım", /kalitim|caprazlama|akraba evlilik|akraba evliligi/],
    ["Mutasyon ve Modifikasyon", /mutasyon|modifikasyon/],
    ["Adaptasyon", /adaptasyon|cevreye uyum|yasadiklari cevre/],
    ["Biyoteknoloji", /biyoteknoloj|genetik muhendis/],
    ["Basınç", /basinc/],
    ["Mevsimler ve İklim", /mevsim|iklim|hava (olay|hareket)|yarim kure|gunes (cevre|isin)|dunyanin gunes/],
    ["Periyodik Sistem", /periyodik|element|ametal/],
    ["Fiziksel ve Kimyasal Değişimler", /kimyasal degisim/],
    ["Kimyasal Tepkimeler", /tepkime|bilesik/],
    ["Asitler ve Bazlar", /\basit/],
    ["Maddenin Isı ile Etkileşimi", /isinma|hal degis|\bisi\b/],
    ["Türkiye'de Kimya Endüstrisi", /kimya endustri/],
    ["Basit Makineler", /basit makine|kaldirac|makara|egik duzlem/],
    ["Besin Zinciri ve Enerji Akışı", /besin zincir|enerji akis/],
    ["Fotosentez ve Solunum", /fotosentez|solunum|enerji donusum/],
    ["Sürdürülebilir Kalkınma", /surdurulebilir|geri donusum|kati atik|kaynak/],
  ],
};

// Eşleşmeyen kazanım kendi adıyla kalır: ayrı konu olarak görünür, kaybolmaz.
export const konuBul = (ders, kazanim) =>
  KURALLAR[ders].find(([, kural]) => kural.test(sade(kazanim)))?.[0] ?? kazanim;
