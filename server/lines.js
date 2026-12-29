// Mezatçı ve müşteri replikleri. {ad}, {tutar}, {esya} yer tutucudur.
export const say = (rng, arr, vars = {}) => rng.pick(arr).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export const AUCTIONEER = {
  open: ['Hoş geldiniz sayın kapış kapış ahalisi! Bakın bakalım: {ipucu}.', 'Kilidi kestik! {ipucu}. Dokunmak yok, bakmak serbest.', '{ipucu}. Kirası ödenmedi, kısmeti size kaldı.'],
  night: ['Gece mezadı! Uykusu olan eve, parası olan öne. {ipucu}.', 'Gecenin deposu, gündüzün hayali: {ipucu}.'],
  start: ['Açılış {tutar}. Var mı arttıran?', '{tutar} ile başlıyoruz. Elleri görelim!', 'Başlangıç {tutar}. Utanmayın, cüzdanlar duyar.'],
  bid: ['{tutar}! {ad} ciddi.', '{ad} {tutar} dedi. Yok mu arttıran?', '{tutar} oldu! Terleyen var mı?'],
  jump: ['Oo! {ad} {tutar} ile gaza bastı!', 'Yavaş {ad}, tabelayı sökeceksin! {tutar}!'],
  once: ['Satıyorum...', '{tutar}, satıyorum...'],
  twice: ['Satıyorum, satıyorum...', 'Son kez soruyorum, satıyorum...'],
  sold: ['Satıyorum, satıyorum... sattım! {ad}, {tutar}!', 'Sattım! Hayırlı olsun {ad}, {tutar}!'],
  unsold: ['Kimse mi yok? Kapat evladım kepengi.', 'Alıcı çıkmadı. Depo da ben de kırgınız.'],
  last: ['Son teklifler! Benim de evim var.'],
};

export const CUSTOMER = {
  bos: ['Burada bir şey yok ki.', 'Raflar benden boş.', 'Tadilat mı var?'],
  gone: ['Az önce buradaydı!', 'Kaptılar mı? Tüh.', 'Gözümün önünde gitti...'],
  think: ['Hmm...', 'Bizim salona gider mi?', 'Eşime sorsam mı?', 'Bunda bir hikâye var.'],
  pahali: ['Bu fiyata yenisini alırım.', 'Etikette bir sıfır fazla herhâlde.', 'Müze mi burası?', 'Cüzdanım bayıldı.'],
  mutlu: ['Tam aradığım şey!', 'Sarın, alıyorum.', 'Bunu kaçırmam.'],
  tesekkur: ['Hayırlı işler!', 'Yine gelirim.', 'Bereketini gör!'],
  pazarlik: ['{tutar} olur mu ustam?', 'Bir güzellik yap, {tutar}?', 'Öğrenciyim desem? {tutar}.'],
  pazarlik2: ['Hadi {tutar}, son sözüm.', '{tutar} diyelim, helalleşelim.'],
  red: ['Kısmet değilmiş.', 'Başka dükkana bakayım.'],
  ikna: ['Peki, etiket fiyatı olsun.'],
  beklemek: ['Kimse ilgilenmedi, gidiyorum.', 'Sesim mi duyulmuyor?'],
  sahte: ['Bu bildiğin sahte!', 'Taklidini görünce tanırım.'],
  gec: ['Güzelmiş ama bana göre değil.', 'Şöyle bir bakıyordum.'],
};
