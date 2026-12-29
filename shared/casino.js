// Kumarhane: yalnız oyun içi para. Kurallar ve ödemeler; sonucu sunucu çeker (server/casino.js).
export const BET = { min: 10, max: 5000 };
// Makine: üç makara, simge başına ağırlık. Üçlüde bahis x pay; iki kiraz bahsi geri verir. Uzun vadede dönüş yaklaşık %92
export const SLOT = [{ id: 'kiraz', im: '🍒', w: 5, pay: 4 }, { id: 'limon', im: '🍋', w: 4, pay: 8 }, { id: 'zil', im: '🔔', w: 3, pay: 20 }, { id: 'yildiz', im: '⭐', w: 2, pay: 50 }, { id: 'yedi', im: '7️⃣', w: 1, pay: 400 }];
export const slotPay = (r) => r[0] === r[1] && r[1] === r[2] ? SLOT[r[0]].pay : r.filter((i) => i === 0).length === 2 ? 1 : 0;
// Rulet: tek sıfırlı. pay: bahis dahil dönüş
export const KIRMIZI = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const RULET = {
  kirmizi: { ad: 'Kırmızı', pay: 2, tut: (n) => KIRMIZI.has(n) }, siyah: { ad: 'Siyah', pay: 2, tut: (n) => n > 0 && !KIRMIZI.has(n) },
  tek: { ad: 'Tek', pay: 2, tut: (n) => n % 2 === 1 }, cift: { ad: 'Çift', pay: 2, tut: (n) => n > 0 && n % 2 === 0 },
  dusuk: { ad: '1-18', pay: 2, tut: (n) => n >= 1 && n <= 18 }, yuksek: { ad: '19-36', pay: 2, tut: (n) => n >= 19 },
  d1: { ad: '1-12', pay: 3, tut: (n) => n >= 1 && n <= 12 }, d2: { ad: '13-24', pay: 3, tut: (n) => n >= 13 && n <= 24 }, d3: { ad: '25-36', pay: 3, tut: (n) => n >= 25 },
  sayi: { ad: 'Tek sayı', pay: 36, tut: (n, s) => n === s },
};
// Yirmi bir: kart 0-51; değer sırası A 2..10 J Q K
export const kartAd = (c) => ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c % 13] + '♠♥♦♣'[Math.floor(c / 13)];
export function elSay(k) { let t = 0, as = 0; for (const c of k) { const v = c % 13; if (!v) as++; t += v ? Math.min(10, v + 1) : 1; } return as && t <= 11 ? t + 10 : t; }
