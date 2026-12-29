// İşletmeler: türler, seviyeler, günlük kâr. Bedeller tek seferlik, kâr oyun günü başınadır.
export const BIZ_SIZES = ['S', 'M', 'L'];            // arsa boyları, küçükten büyüğe
const ROWS = [ // kimlik, ad, boy, kuruluş, işçi yeri, bir ustanın günlük cirosu, renk, açıklama, hazır tabela adları
  ['simit', 'Simit Fırını', 'S', 9000, 2, 3200, '#c4742c', 'Sabahın köründe mahalleyi susam kokusu uyandırır. Az sermaye ister.', ['Susamlı Köşe', 'Çıtır Fırın', 'Taş Fırın Simit', 'Gevrek Usta', 'Sıcak Tepsi']],
  ['berber', 'Berber', 'S', 14000, 2, 3700, '#2f64a3', 'Koltuk hiç boş kalmaz, çay da ikram.', ['Makas Berber', 'Usta Eller', 'Jilet Salon', 'Ayna Berber', 'Köşe Berberi']],
  ['cicek', 'Çiçekçi', 'S', 19000, 2, 4200, '#b0436e', 'Düğün, nişan, özür. Çiçeğin bahanesi bitmez.', ['Papatya Çiçek', 'Bahar Dalı', 'Gül Bahçesi', 'Lale Çiçekçilik', 'Yonca Çiçek']],
  ['kafe', 'Kafe', 'S', 38000, 3, 4500, '#6d4a30', 'Kahvesi güzel olsun, gerisi sohbetle döner.', ['Köpüklü Kahve', 'Fincan Kafe', 'Mola Kafe', 'Telve', 'Pencere Önü']],
  ['market', 'Market', 'M', 90000, 4, 7600, '#2f7d3f', 'Ekmekten ampule ne ararsan var. Mahalle her gün uğrar.', ['Bereket Market', 'Sepet Market', 'Mahalle Market', 'Taze Market', 'Günlük Gıda']],
  ['eczane', 'Eczane', 'M', 130000, 4, 9200, '#c02f36', 'Kapısındaki ışık gece de yanar.', ['Şifa Eczanesi', 'Derman Eczanesi', 'Merkez Eczanesi', 'Umut Eczanesi', 'Yeni Cadde Eczanesi']],
  ['restoran', 'Restoran', 'M', 180000, 5, 9800, '#8f2f2a', 'Akşam masa bulmak zordur. Mutfağı çalışkan el ister.', ['Köz Ocakbaşı', 'Bizim Sofra', 'Lezzet Durağı', 'Bahçeli Lokanta', 'Kaşık Restoran']],
  ['teknoloji', 'Teknoloji Mağazası', 'M', 260000, 5, 13000, '#25507e', 'Kulaklıktan bilgisayara, yeni çıkan ne varsa meraklısı hemen alır.', ['Piksel Dünyası', 'Akıllı Kutu Teknoloji', 'Kablo ve Çip Mağazası', 'Devre Teknoloji', 'Hızlı Ekran Market']],
  ['spor', 'Spor Salonu', 'L', 420000, 6, 16500, '#d06a1f', 'Yılbaşından sonra kapısında kuyruk olur.', ['Demir Salon', 'Zinde Spor', 'Güçlü Kol', 'Terle Spor', 'Form Merkezi']],
  ['otel', 'Otel', 'L', 650000, 7, 18500, '#2f5f73', 'Limandan gelen yolcu ilk buraya sorar.', ['Deniz Feneri Otel', 'Çınar Otel', 'Yakamoz Otel', 'Saray Otel', 'Mavi Körfez Otel']],
  ['bilisim', 'Bilişim Merkezi', 'L', 900000, 7, 23500, '#1c7f78', 'İçeride yüz ekran, dışarıda dünya kadar müşteri.', ['Bulut Bilişim', 'Kod Plaza', 'Sıfırbir Yazılım', 'Ağ Merkezi', 'Veri Kulesi']],
  ['fabrika', 'Fabrika', 'L', 1200000, 8, 26500, '#a5532f', 'Bacası tüttükçe kasası dolar. En büyük yatırımın.', ['Çark Sanayi', 'Demir Yıldız Fabrikası', 'Usta İşi İmalat', 'Büyük Çark', 'Baca Sanayi']],
];
export const BUSINESSES = ROWS.map(([id, name, size, cost, slots, rev, color, desc, names]) => ({ id, name, size, cost, slots, rev, color, desc, names }));
export const BIZ_BY_ID = Object.fromEntries(BUSINESSES.map((b) => [b.id, b]));
export const fits = (type, lotSize) => BIZ_SIZES.indexOf(BIZ_BY_ID[type].size) <= BIZ_SIZES.indexOf(lotSize); // küçük işletme büyük arsaya da kurulur

export const MAX_LEVEL = 3, LEVEL_MULT = [1, 1.4, 1.9]; // ciro çarpanı
export const levelCost = (type, level) => level >= MAX_LEVEL ? 0 : Math.round(BIZ_BY_ID[type].cost * [0.6, 1][level - 1]); // level -> level + 1
export const LEVEL_NAMES = ['Yeni açıldı', 'Tanınıyor', 'Çarşının gözdesi'];

// ---- Ekip ---- İşçi tutma gelene kadar her işletmeyi hazır ekip çalıştırır: tam kadro ustanın kârının bu kadarını getirir
export const WAGE = 1500, ABSENT = 0.06, CREW = 0.75;
export const crewDaily = (type, level) => { const b = BIZ_BY_ID[type]; return b.slots * (1 - ABSENT) * (b.rev * LEVEL_MULT[level - 1] - WAGE); }; // tam kadro usta
export const bizDaily = ({ type, level }) => Math.round(crewDaily(type, level) * CREW);
export const DAY_SWING = 0.15;                       // günlük kâr beklenenin bu kadar altında ya da üstünde olabilir

// ---- Alım satım ----
export const LOT_SELL = 0.8, BIZ_SELL = 0.5;         // arsa ve işletme bozulunca geri dönen pay
export const MAX_LOTS = 6;                           // kişi başına arsa: 26 parsel kalabalıkta da paylaşılsın
export const invested = ({ type, level }) => { let s = BIZ_BY_ID[type].cost; for (let i = 1; i < level; i++) s += levelCost(type, i); return s; };
export const bizRefund = (biz) => Math.round(invested(biz) * BIZ_SELL);
export const lotRefund = (price) => Math.round(price * LOT_SELL);
export const BIZ_NAME_MAX = 24;
