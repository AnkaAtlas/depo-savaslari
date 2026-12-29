// Kuytu satıcılar: başlarında soru işareti olan, eşyayı ucuza satan adamlar. [x, z, yön (r), yer adı]
export const SELLER = { count: 4, items: 3, near: 5, stayMs: [300000, 480000], price: [0.58, 0.78] }; // price: tahmini değerin payı
export const SELLER_SPOTS = [
  [-36, -27.4, Math.PI, 'Çarşının arka sokağı, kuzeybatı'], [36, 27.4, 0, 'Çarşının arka sokağı, güneydoğu'], [-18, 25.6, 0, 'Güney ara sokak'], [18, -25.6, Math.PI, 'Kuzey ara sokak'],
  [-47.5, -9.8, 0, 'Hurdacının yanı'], [52.6, -10, 0, 'Depo girişinin yanı'], [24, -62, -Math.PI / 2, 'Pist yolu'], [22, 78, -Math.PI / 2, 'Yeni Mahalle girişi'],
  [134, -9, 0, 'Galeri yolu'], [196.5, -9.5, 0, 'Liman yolu'], [-140, 8.5, Math.PI, 'Göl yolu'], [134, 9, Math.PI, 'Araba Pazarı yolu'],
];
export const SELLER_NAMES = ['Fısıltı Remzi', 'Paltolu Hikmet', 'Tilki Bahri', 'Gölge Cemil', 'Fötr Sabri', 'Sessiz Müjdat', 'Kasa Dursun', 'Ayaz Nuri'];
