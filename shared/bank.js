// Banka: kredi, vadeli hesap, yatırım araçları. Gün = oyuncunun oyunda geçirdiği oyun günü (me.mins / 1440); çevrim dışıyken işlemez.
export const DAY_MINS = 1440;
export const LOAN_TERMS = [{ days: 3, rate: 0.08 }, { days: 7, rate: 0.15 }, { days: 14, rate: 0.26 }];        // rate: vadenin toplam faizi
export const DEPOSIT_TERMS = [{ days: 1, rate: 0.005 }, { days: 3, rate: 0.018 }, { days: 7, rate: 0.05 }];
export const LOAN = { min: 1000, maxOpen: 3, cap: 5_000_000, lateFee: 0.05, lateRep: 8, earlyInterest: 0.35 };  // erken kapatmada kalan faizin bu oranı ödenir
export const DEPOSIT = { min: 500, maxOpen: 5, cap: 5_000_000 };
// Toplam borç sınırı: net varlık (borç düşülmüş) ve saygınlığa göre. Çekilebilecek tutar bundan açık borç çıkınca kalandır.
export const loanLimit = (netWorth, rep, debt = 0) => Math.max(0, Math.floor((Math.min(LOAN.cap, 3000 + Math.max(0, netWorth) * 0.6 * (0.5 + rep / 1000)) - debt) / 500) * 500);
// Kredi: {id, amount, rate, days, paid (ödenen taksit), daily, left (kalan toplam ödeme), nextAt (me.mins), late}
export const loanTotal = (amount, term) => Math.round(amount * (1 + term.rate));
export const loanDaily = (amount, term) => Math.ceil(loanTotal(amount, term) / term.days);
export const loanPayoff = (l) => { const interest = l.amount * l.rate * Math.min(1, l.left / (l.amount * (1 + l.rate))); return Math.min(l.left, Math.ceil(l.left - interest * (1 - LOAN.earlyInterest))); };
// Mevduat: {id, amount, rate, days, endsAt (me.mins)}; vadesinden önce bozulursa faizsiz döner
export const depositReturn = (d) => Math.floor(d.amount * (1 + d.rate) + 1e-6);

// Yatırım araçları: fiyat her oyun saatinde değişir. vol: saatlik oynaklık, drift: günlük eğilim
export const ASSETS = [
  { id: 'altin', name: 'Altın', base: 2400, vol: 0.006, drift: 0.004, desc: 'Yastık altının kralı, düğün sezonunda yüzünü hiç kara çıkarmaz.' },
  { id: 'doviz', name: 'Döviz Sepeti', base: 40, vol: 0.004, drift: 0.003, desc: 'En sakin araç. Az kazandırır, uykunu kaçırmaz.' },
  { id: 'endeks', name: 'Çarşı Endeksi', base: 950, vol: 0.012, drift: 0.006, desc: 'Çarşının bütün esnafına birden ortak olursun.' },
  { id: 'emlak', name: 'Emlak Fonu', base: 320, vol: 0.008, drift: 0.006, desc: 'Tuğla tuğla büyür, sabırlı olanı sever.' },
  { id: 'tekno', name: 'Tekno Hisse', base: 180, vol: 0.024, drift: 0.008, desc: 'Garajda kurulmuş bir yazılım firması. Bir uçar, bir düşer.' },
  { id: 'coin', name: 'DepoCoin', base: 12, vol: 0.05, drift: 0.004, desc: 'Kimse ne işe yaradığını bilmiyor ama herkes konuşuyor. Çok oynak.' },
];
export const ASSET_BY_ID = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
export const TRADE_FEE = 0.005, TRADE_MIN = 100, HIST = 72;            // alışta ve satışta komisyon (şubede yok); grafikte tutulan saat sayısı
export const HOLD_CAP = 3_000_000;                                     // araç başına en çok yatırılan para (maliyet)
export const roundAsset = (v) => v >= 100 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;

// Fiyatı oynatan haberler
export const NEWS = {
  altin: { up: ['Düğün sezonu açıldı, kuyumcuların önünde sıra var.', 'Merkez bankaları altın topluyor, vitrinler boşaldı.', 'Belirsizlik arttı, esnaf parasını altına çeviriyor.'], down: ['Düğün sezonu bitti, takılar bozduruluyor.', 'Yeni bir altın damarı bulundu, fiyatlar gevşedi.', 'Yatırımcı altından çıkıp hisseye geçti.'] },
  doviz: { up: ['Limana yabancı ticaret gemileri yanaştı, döviz talebi arttı.', 'İthalatçılar ödeme gününde dövize yüklendi.', 'Yaz tatilcileri döviz bürolarını doldurdu.'], down: ['Yerli üretim artınca döviz ihtiyacı azaldı, kur geri çekildi.', 'Turist akını başladı, piyasada döviz bollaştı.', 'İhracat rekoru kırıldı, kur sakinledi.'] },
  endeks: { up: ['Çarşıda bayram alışverişi başladı, kasalar dolu.', 'Yeni otobüs hattı çarşının kapısına kadar geliyor.', 'Esnaf odası rekor ciro açıkladı.'], down: ['Yağmur çarşıyı boşalttı, siftah yapamayan çok.', 'Şehir dışında büyük bir alışveriş merkezi açıldı.', 'Kiralar arttı, birkaç dükkan kepenk indirdi.'] },
  emlak: { up: ['Mahalleye metro geliyor, tapu dairesinde kuyruk var.', 'Kentsel dönüşüm onaylandı, arsalar değerlendi.', 'Öğrenciler geldi, kiralık ev kalmadı.'], down: ['Konut kredisi faizleri arttı, alıcı beklemeye geçti.', 'Yeni bloklar bitti, boş daire çoğaldı.', 'İmar planı iptal edildi, projeler durdu.'] },
  tekno: { up: ['Yeni uygulaması bir günde milyon kez indirildi.', 'Büyük bir firma ortak olmak istiyor.', 'Yazılımı belediyelere satılıyor.'], down: ['Sunucuları çöktü, kullanıcılar isyanda.', 'Kurucusu istifa etti, yatırımcı tedirgin.', 'Rakibi aynı uygulamayı bedava çıkardı.'] },
  coin: { up: ['Sosyal medyada herkes DepoCoin konuşuyor, grafikler yemyeşil.', 'Ünlü bir şarkıcı klibinde DepoCoin gösterdi.', 'Hurdacı artık DepoCoin de alıyormuş.'], down: ['Büyük bir cüzdan her şeyini sattı, panik var.', 'Borsa bakıma girdi, kimse çıkamıyor.', 'Heves geçti, konuşan kalmadı.'] },
};
