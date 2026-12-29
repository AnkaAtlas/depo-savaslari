// Sunucu ve istemcinin ortak sabitleri.
export const PROTOCOL_VERSION = 1;
export const DEFAULT_PORT = 3000;
export const MAX_PLAYERS = 16; // dükkan sayısıyla aynı (layout.js SHOPS)
export const NAME_RE = /^[\p{L}\p{N} _.\-]{2,16}$/u;

// Zaman: oyun dakikası / gerçek saniye
export const DAY_SPEED = 60 / 50;        // 1 oyun saati = 50 sn
export const NIGHT_MULT = 4;             // 00:00-07:00 arası
export const NIGHT_START = 0;
export const NIGHT_END = 7;
export const START_HOUR = 7;             // yeni dünya 1. gün 07:00'de başlar
export const NIGHT_AUCTION_HOUR = 23;    // daha değerli içerik

// Mezat (ms)
export const AUCTION = {
  turMs: 20000,       // üç blok da boşalınca yeni tura kalan süre
  previewMs: 8000, firstBidMs: 14000, soldMs: 5000, gapMs: 1000, maxBiddingMs: 90000,
};

// Teklif sonrası sayaç: teklif sayısı arttıkça kısalır (son saniye kilidini önler)
export const bidResetMs = (bidCount) => bidCount < 6 ? 8000 : bidCount < 12 ? 6000 : 4500;
// Depo başlangıç fiyatı eşya sayısına göre
export const startPriceFor = (count, tier = 1) => [[75, 150, 250], [200, 400, 700], [1500, 2000, 2500], [15000, 18000, 22000]][tier][count <= 8 ? 0 : count <= 12 ? 1 : 2];
// Depo sınıfları: sıra numarası tier'dır. Birimlerin sınıfı layout.js'te, içerik server/units.js'te
export const DEPO_SINIF = [
  { id: 'ucuz', ad: 'Ucuz', renk: '#3f8f5b', not: 'Az para ister, çoğu sıradan eşya' },
  { id: 'orta', ad: 'Orta', renk: '#2f6fa8', not: 'Karışık içerik, arada iyi parça' },
  { id: 'pahali', ad: 'Pahalı', renk: '#b3362b', not: 'Yüksek başlangıç, en değerli eşyalar' },
  { id: 'vip', ad: 'VIP', renk: '#8a6a1e', not: 'İki günde bir, saat 21.00. Kimisi servet, kimisi çöp, kimisi sahte' },
];
export const VIP = { tier: 3, hour: 21, every: 2, previewMs: 20000, arabaSans: 0.3, arabaFark: 20000 }; // çift günlerin 21.00'inde açılır. arabaFark: içinde özel araba varsa başlangıca eklenir
// minute'ten sonraki ilk VIP mezadının oyun dakikası
export const nextVip = (minute) => { for (let d = Math.floor(minute / 1440); ; d++) { const at = d * 1440 + VIP.hour * 60; if (at > minute && (d + 1) % VIP.every === 0) return at; } };
export const isNightAuction = (hour) => hour === NIGHT_AUCTION_HOUR || hour < NIGHT_END;
// Raf işçisi: wage oyun günü başına, pct tahmini değere göre etiket oranı sınırları
export const KORUMA = { wage: 350, guc: 2, bekle: 1700 }; // dükkan koruması: hırsızları kovalar
export const WORKER = { wage: 200, pct: [60, 150], speed: 3 };
// Taban değeri 5000+ olan eşyalar bu günden önce çıkmaz; efsanelerde özel çarpan tavanı
export const LEGEND = { minDay: 3, base: 5000, maxMult: 1.4 };

export const START_MONEY = 2500;
export const START_REP = 100;
export const MAX_REP = 1000;
export const SCRAP_RATE = 0.40;
export const BAILOUT = { below: 400, amount: 500 }; // toplam varlık (para + eşya hurda değeri) eşiğin altındaysa, günde 1;

export const MOVE = { walk: 3.6, run: 6.8, radius: 0.32, height: 1.75, eye: 1.62 };
export const NET = { posHz: 12, tickMs: 100, clockEveryMs: 5000, boardEveryMs: 5000 };

// Karakter animasyonları (pos.a ve müşteri durumlarında kullanılır)
export const ANIM = { idle: 0, walk: 1, run: 2, wave: 3, bid: 4, cheer: 5, think: 6, sad: 7, drive: 8, sit: 9 };
export const EMOTES = { wave: 3, bid: 4, cheer: 5, sad: 7 };

export const UPGRADES = {
  vitrin:    { name: 'Vitrin',            max: 5, icon: 'vitrin',    desc: 'Daha geniş ve ışıklı cam. Yoldan geçen içeri girer.', costs: [400, 950, 2200, 4800, 9500] },
  tabela:    { name: 'Tabela',            max: 5, icon: 'tabela',    desc: 'Boyalı tahtadan neona. Uzaktan görülür.',              costs: [300, 800, 1900, 4200, 8500] },
  reklam:    { name: 'Reklam',            max: 5, icon: 'reklam',    desc: 'El ilanı, gazete, radyo... Adın duyulur.',             costs: [500, 1200, 2700, 5600, 11000] },
  dekor:     { name: 'Dekorasyon',        max: 5, icon: 'dekor',     desc: 'Zemin, duvar, ışık. Müşteri biraz daha cömert olur.',   costs: [350, 900, 2100, 4500, 9000] },
  raf:       { name: 'Raf Sistemi',       max: 5, icon: 'raf',       desc: 'Daha çok ürün sergile.',                               costs: [300, 750, 1700, 3600, 7000] },
  depo:      { name: 'Stok Odası',        max: 4, icon: 'depo',      desc: 'Stokta daha çok eşya tut.',                            costs: [350, 900, 2200, 5000] },
  tezgahtar: { name: 'Tezgâhtar',         max: 3, icon: 'tezgahtar', desc: 'Sen yokken pazarlığı belirlediğin orana göre yürütür.', costs: [900, 2800, 7500] },
  atolye:    { name: 'Atölye',            max: 4, icon: 'atolye',    desc: 'Eşyaları onar. Seviye arttıkça daha iyi, daha ucuz.',   costs: [450, 1300, 3200, 7000] },
  eksper:    { name: 'Ekspertiz Masası',  max: 3, icon: 'eksper',    desc: 'Değer tahmini daralır, ekspertiz ucuzlar.',             costs: [400, 1500, 4500] },
};
export const UPGRADE_KEYS = Object.keys(UPGRADES);
export const emptyUpgrades = () => Object.fromEntries(UPGRADE_KEYS.map((k) => [k, 0]));

export const REP_LEVELS = [
  { min: 0,   name: 'Tanınmayan Esnaf' },
  { min: 150, name: 'Mahalle Esnafı' },
  { min: 350, name: 'Bilinen Dükkan' },
  { min: 600, name: 'Saygın Tüccar' },
  { min: 850, name: 'Çarşının Efsanesi' },
];
export const repLevel = (rep) => { let i = 0; while (i + 1 < REP_LEVELS.length && rep >= REP_LEVELS[i + 1].min) i++; return { index: i, ...REP_LEVELS[i], next: REP_LEVELS[i + 1] || null }; };

// Oyuncu / müşteri görünümü. Tek tamsayı tohumdan türetilebilir ya da oyuncu seçer.
export const LOOK = {
  skin:  ['#f3cfb3', '#e4b08c', '#c98d64', '#a56b45', '#7a4a2e', '#553220'],
  hair:  ['#1d1714', '#3b2519', '#6b4226', '#a8743a', '#d9b36a', '#9a9a98', '#b5452c'],
  shirt: ['#c2412d', '#e0a32e', '#2f7d6b', '#2f5f9e', '#6d4a94', '#e8dfca', '#33383d', '#d9728a', '#5f8f3e', '#8a5a34'],
  pants: ['#2c3440', '#4b3a2c', '#5a6470', '#1f1f24', '#6b5f4a', '#3a4f66'],
  hairStyle: 5,  // 0 kel, 1 kısa, 2 dağınık, 3 uzun, 4 topuz
  hat: 5,        // 0 yok, 1 kasket, 2 fötr, 3 bere, 4 baret
  build: 3,      // 0 ince, 1 orta, 2 iri
};
export const DEFAULT_LOOK = { skin: 1, hair: 1, shirt: 0, pants: 0, hairStyle: 1, hat: 0, build: 1, extra: 0 }; // extra: 0 yok, 1 bıyık, 2 gözlük, 3 önlük
export function lookFromSeed(seed) {
  let s = (seed >>> 0) || 1;
  const r = (n) => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  return { skin: r(LOOK.skin.length), hair: r(LOOK.hair.length), shirt: r(LOOK.shirt.length), pants: r(LOOK.pants.length),
    hairStyle: r(LOOK.hairStyle), hat: r(10) < 6 ? 0 : 1 + r(3), build: r(LOOK.build), extra: r(10) < 6 ? 0 : 1 + r(2) };
}
