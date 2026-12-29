// Eğlence Bölgesi: kumarhane masaları, VIP alanı, çatışma alanı ve poligon. Yönler layout.js kuralıyla (r=0 +z'ye bakar).
export const CASINO = { x0: 129, z0: 72, x1: 167, z1: 104, h: 6, door: [148, 72], half: 2.2 }; // kapısı yola (-z) bakar, içine girilir
export const VIP_ALAN = { x0: 181, z0: 71, x1: 223, z1: 110 };
export const ARENA = { x0: 127, z0: 114, x1: 167, z1: 156, kapi: [167, 135], half: 2.5 };
export const POLIGON = { x0: 181, z0: 118, x1: 223, z1: 152, cizgi: 124, masa: [184.5, 121] }; // atıcılar çizginin gerisinde, hedefler +z'de

// ---- Kumarhane ---- masa: {tur, x, z, r}; koltuk: {masa, tur, x, z, r}
export const MASALAR = [], KOLTUKLAR = [];
const masa = (tur, x, z, r, yer) => { const m = MASALAR.length; MASALAR.push({ tur, x, z, r }); for (const [kx, kz, kr] of yer) KOLTUKLAR.push({ masa: m, tur, x: x + kx, z: z + kz, r: kr }); };
for (let i = 0; i < 10; i++) masa('makine', 130.5, 77 + i * 2.6, Math.PI / 2, [[1.35, 0, -Math.PI / 2]]);
for (let i = 0; i < 6; i++) masa('makine', 142 + i * 2.4, 98.6, Math.PI, [[0, -1.35, 0]]);
for (const x of [140.5, 148, 155.5]) masa('rulet', x, 80.5, 0, [[-0.75, -1.35, 0], [0.75, -1.35, 0], [-0.75, 1.35, Math.PI], [0.75, 1.35, Math.PI]]);
for (const x of [139, 145, 151, 157]) masa('yirmibir', x, 89.5, 0, [[-1.35, -1.2, 0.25], [-0.45, -1.35, 0.08], [0.45, -1.35, -0.08], [1.35, -1.2, -0.25]]);
export const casinoda = (x, z, pay = 0) => x > CASINO.x0 - pay && x < CASINO.x1 + pay && z > CASINO.z0 - pay && z < CASINO.z1 + pay;

// ---- Çatışma alanı ---- siperler [x0, z0, x1, z1, yükseklik]; 1,1 m ve altının üstünden zıplanır
export const SIPER = [
  [146, 133, 148, 137, 2.4], [136, 124, 142, 125, 2.4], [152, 145, 158, 146, 2.4], [136, 144, 137, 150, 2.4], [157, 120, 158, 126, 2.4], [131, 134, 134, 135.2, 1.05], [160, 134.8, 163, 136, 1.05],
  [144, 119, 147, 120, 1.05], [147, 150, 150, 151, 1.05], [140, 131, 141, 133.5, 1.05], [153, 136.5, 154, 139, 1.05], [131, 120, 132.6, 121.6, 1.05], [161.4, 148.4, 163, 150, 1.05], [142, 140, 144.5, 141, 1.05], [149.5, 129, 152, 130, 1.05],
];
export const ARENA_DOGUM = [[130, 117, 0.8], [164, 117, -0.8], [130, 153, 2.3], [164, 153, -2.3], [147, 116.5, 0], [147, 153.5, Math.PI]];
export const arenada = (x, z) => x > ARENA.x0 && x < ARENA.x1 && z > ARENA.z0 && z < ARENA.z1;
// a -> b arasında ayakta duran birini gizleyen (yüksek) siper var mı
export function siperli(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  for (const [x0, z0, x1, z1, h] of SIPER) {
    if (h < 1.5) continue; let t0 = 0, t1 = 1; const kes = (p, d, lo, hi) => { if (Math.abs(d) < 1e-9) return p > lo && p < hi; let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); return t0 < t1; };
    if (kes(ax, dx, x0, x1) && kes(az, dz, z0, z1)) return true;
  }
  return false;
}
export const CAN = 100, ARENA_KORUMA = 2500; // doğunca bu kadar ms vurulmaz

// ---- Poligon ---- hedef yerleri: [x, z, puan]
export const HEDEFLER = [[0, 131, 10], [1, 137, 15], [2, 147, 25]].flatMap(([, z, p]) => [187, 194.5, 202, 209.5, 217].map((x) => [x, z, p]));
export const ATIS = { sureMs: 30000, hedefMs: 2400, ayni: 3, bekle: 320, yaricap: 0.62, y: 1.45, odulGunde: 3 };
export const poligonda = (x, z) => x > POLIGON.x0 - 0.5 && x < POLIGON.x1 && z > POLIGON.z0 && z < POLIGON.cizgi + 1.5;
