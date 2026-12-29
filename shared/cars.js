// Arabalar: katalog, renkler, değer, bakım, ilan sözleri. Hız m/sn, ivme m/sn².
import { roundPrice } from './economy.js';

// id, fiyat, azami hız, ivme, yol tutuş 0-1, [genişlik, yükseklik, uzunluk], sınıf
const ROWS = [
  ['minik', 9000, 24, 4.2, .56, [1.5, 1.45, 3.0], 'Külüstür'], ['emektar', 14000, 26, 4.4, .5, [1.7, 1.42, 4.1], 'Külüstür'], ['kamyonet', 19000, 25, 4.6, .52, [1.8, 1.8, 4.6], 'Külüstür'],
  ['sehirli', 38000, 31, 6.2, .68, [1.7, 1.48, 3.7], 'Günlük'], ['aile', 62000, 34, 6.4, .64, [1.8, 1.5, 4.6], 'Günlük'], ['arazi', 110000, 33, 6.8, .7, [1.95, 1.9, 4.5], 'Günlük'],
  ['sporhb', 165000, 42, 9, .82, [1.8, 1.42, 4.0], 'Spor'], ['klasik', 290000, 39, 7.6, .62, [1.7, 1.25, 4.2], 'Klasik'], ['luks', 480000, 46, 9.6, .78, [1.9, 1.45, 5.0], 'Lüks'],
  ['kas', 760000, 52, 12, .72, [1.95, 1.32, 4.8], 'Spor'], ['super', 1600000, 62, 15.5, .93, [2.0, 1.15, 4.5], 'Süper'], ['hiper', 3200000, 72, 19, 1, [2.05, 1.1, 4.6], 'Süper'],
  ['sultan', 650000, 64, 16.5, .95, [2.05, 1.18, 4.75], 'VIP'], // galeride ve ikinci elde satılmaz, yalnız VIP depodan çıkar
];
const TEXTS = [
  ['Bozkır Pıtırcık', 'Küçücük ama inatçı. Yokuşta sen de biraz itersin.'],
  ['Derya Kısmet 94', 'Üç kuşak büyüttü, hâlâ ilk marşta çalışır. Bazen.'],
  ['Balyoz Yükçü', 'Kasası dolu, vicdanı rahat. Hızdan söz etmeyelim.'],
  ['Poyraz Minik', 'Dar sokakların kralı, park yeri derdi yok.'],
  ['Yuvam Gezgin SW', 'Bagajına bir dükkan sığar, arka koltuğuna bir mahalle.'],
  ['Kaçkar Dağcı 4x4', 'Çamur, taş, çimen dinlemez. Asfaltta biraz sıkılır.'],
  ['Atak Kıvılcım RS', 'Işıkta yanına duran pişman olur. Kırmızı çizgiyi sever.'],
  ['Lodos Yazlık 68', 'Tavanı aç, saçın rüzgarda dağılsın; sahilde herkes sana bakar.'],
  ['Alaz Asil V6', 'Kapısı bile usulca kapanır. İçinde dünya susar.'],
  ['Kuzey Fırtına V8', 'Sesi üç sokak öteden gelir. Virajda saygı ister.'],
  ['Zirve Şimşek GT', 'Gaza dokun, ufuk yaklaşsın.'],
  ['Göktaşı Apex X', 'Dünyada birkaç tane var. Biri senin olabilir.'],
  ['Altın Sultan VIP', 'Galeride yok, parayla da alınmaz. VIP deponun kapısı sana açılırsa olur.'],
];
export const CARS = ROWS.map(([id, price, top, accel, grip, size, cls], i) => ({ id, name: TEXTS[i][0], desc: TEXTS[i][1], price, top, accel, grip, size, cls, ozel: cls === 'VIP' }));
export const VIP_ARABA = 'sultan', GALERI = CARS.filter((c) => !c.ozel);
export const CAR_BY_ID = Object.fromEntries(CARS.map((c) => [c.id, c]));
export const CAR_COLORS = [['Kırmızı', '#c2362b'], ['Sarı', '#efb321'], ['Yeşil', '#2f7d57'], ['Turkuaz', '#3f9c94'], ['Mavi', '#2f5f9e'], ['Mor', '#6a4a96'], ['Krem', '#e6dcc0'], ['Beyaz', '#f2f2ee'], ['Gri', '#8b9196'], ['Siyah', '#22262a'], ['Turuncu', '#e0742b'], ['Bordo', '#7a2430']].map(([name, hex]) => ({ name, hex }));
export const MAX_CARS = 8, MAX_LISTED = 3;                             // garaj ve aynı anda ikinci el ilanı sınırı
export const NEW_PRICE = 0.97;                                         // sıfır fiyatının bu katından pahalı ikinci ele NPC alıcı çıkmaz: galeriden alıp üstüne koyarak satılamaz
// Araba: {id, model, color, cond 0-100, km, listed: ilan fiyatı|null}
export const carValue = (c) => CAR_BY_ID[c.model].price * (0.4 + 0.6 * Math.max(0, Math.min(100, c.cond)) / 100) * Math.max(0.55, 1 - 0.45 * c.km / 250000);
export const DEALER_BUY = 0.85;                                        // galeri anında bu oranla alır
export const dealerOffer = (c) => roundPrice(carValue(c) * DEALER_BUY);
// En düşük bedel: durumu her çizikte onartıp bakım giderinden kaçılmasın. 0,49: hurda alıp onartıp galeriye satmak kazandırmaz
export const repairCarCost = (c) => c.cond >= 100 ? 0 : roundPrice(CAR_BY_ID[c.model].price * Math.max(0.004, 0.49 * (100 - c.cond) / 100));
export const paintCost = (c) => roundPrice(Math.max(400, CAR_BY_ID[c.model].price * 0.02));
export const KM_PER_M = 0.008, WEAR_PER_KM = 0.02;                     // sürülen metre -> sayaç km'si, km başına durum kaybı
export const CAR_LIST = { min: 0.4, max: 2 };                          // ilan fiyatı değerin bu katları arasında
// Oyun saati başına alıcı çıkma olasılığı (fiyat / değer)
export const buyerChance = (ratio) => Math.max(0.004, Math.min(0.75, 0.24 * Math.exp(-7 * (ratio - 1))));
// Pist madalyaları (tek tur süresi, ödül bir kez): süreler shared/drive.js benzetimiyle ayarlanır
export const MEDALS = [{ id: 'altin', name: 'Altın', ms: 20500, prize: 15000 }, { id: 'gumus', name: 'Gümüş', ms: 26500, prize: 6000 }, { id: 'bronz', name: 'Bronz', ms: 32500, prize: 2000 }];
export const TEST_DRIVE_MS = 150000;
export const kmh = (ms) => Math.round(ms * 3.6);
// İkinci el ilanları: satıcı adları ve sözleri
export const AD_SELLERS = ['Emekli Rasim', 'Öğretmen Nurten', 'Kaporta Hasan', 'Dayı Bekir', 'Terzi Müzeyyen', 'Kaptan Yavuz', 'Fırıncı Cemal', 'Muhtar Sabri', 'Doktor Leyla', 'Şoför İlyas', 'Komşu Hatice', 'Antrenör Tolga'];
export const CAR_ADS = ['Doktordan, haftada bir sahile indi.', 'Boyası var, hatası yok. Hatası varsa da söylerim.', 'Hanım istemiyor diye satıyorum, yoksa vermem.', 'Motor şiir gibi, dinlemeye gel.', 'Askere gidiyorum, acil satılık.', 'Kapalı garajda uyudu, yağmur görmedi.', 'Lastikler yeni sayılır, geçen yıl taktım.', 'Klima var, çalışmıyor ama var.', 'Takas olur, simit fırınıyla bile.', 'İlk sahibinden, bütün faturalar torpidoda.', 'Biraz yağ yer ama kim yemiyor ki.', 'Düğünde gelin arabası oldu, uğurludur.', 'Ufak bir göçük var, hatırası büyük.', 'Son fiyat budur, gelen pazarlığa gelmesin.', 'Uzun yol arabası, yakıtı koklar.', 'Torun büyüdü, sığmıyoruz artık.'];
