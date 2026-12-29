// Dükkan olayları: haraç isteyen iki adam ve raftan eşya kapan hırsızlar. Kimse yaralanmaz: savunulan hırsız korkup kaçar.
// Silahlar yalnız hırsızlara işler, oyunculara hiçbir etkisi yoktur. menzil metre, guc korkutma, bekle ms
export const SILAHLAR = [
  { id: 'supurge', ad: 'Süpürge', fiyat: 0, menzil: 2.6, guc: 1, hasar: 15, bekle: 900, not: 'Her dükkanda bir tane vardır.' },
  { id: 'sopa', ad: 'Beyzbol Sopası', fiyat: 600, menzil: 3, guc: 2, hasar: 30, bekle: 900, not: 'Göstermesi bile yeter.' },
  { id: 'sapan', ad: 'Sapan', fiyat: 900, menzil: 9, guc: 1, hasar: 15, bekle: 900, not: 'Uzaktan, leblebi atar.' },
  { id: 'biber', ad: 'Biber Gazı', fiyat: 1800, menzil: 4.5, guc: 4, hasar: 35, bekle: 2200, not: 'Tek fısta kaçırır ama dolması sürer.' },
  { id: 'boya', ad: 'Boya Tabancası', fiyat: 3500, menzil: 14, guc: 2, hasar: 20, bekle: 700, not: 'Hızlı ve renkli.' },
  { id: 'tuz', ad: 'Tuz Tüfeği', fiyat: 8000, menzil: 20, guc: 4, hasar: 45, bekle: 1100, not: 'Kaya tuzu atar, sesi yeter.' },
];
export const SILAH = Object.fromEntries(SILAHLAR.map((s) => [s.id, s]));
export const CESARET = 4;                 // hırsızın dayanma gücü
export const OLAY = { cevapMs: 40000, kapMs: 5000, hirsiz: 3, ara: [420000, 780000], donus: [120000, 240000], odul: 300, sayginlik: 8 };
export const SILAHCI = [-45, 10.2];       // tezgâhın önü (dünya x, z)
