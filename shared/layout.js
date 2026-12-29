// Dünya yerleşimi (metre, Y yukarı). Sunucu müşteri yollarını, istemci 3D sahneyi buradan kurar.
import { VIP_ALAN } from './eglence.js';
import { DEALER, LOTS, PLACES, lotToWorld } from './map.js';
export { BOUNDS } from './map.js';
export const CORE = { minX: -68, maxX: 104, minZ: -34, maxZ: 34 }; // çarşının kendisi; dışı map.js'te

export const STREET = { minX: -62, maxX: 54, roadHalf: 5, walkEdge: 11 }; // yol z -5..5, kaldırım 5..11

// ---- Dükkanlar: yerel koordinatta kapı z=0'da +z'ye (yola) bakar, içerisi z<0 ----
export const SHOP = { halfW: 6, depth: 15, height: 4, wall: 0.2, doorHalf: 1.1, doorH: 2.5 };
export const SHOPS = [-27, -9, 9, 27].flatMap((x) => [
  { x, z: -11, rot: 0 },          // kuzey sırası, güneye bakar
  { x, z: 11, rot: Math.PI },     // güney sırası, kuzeye bakar
]).concat(
  [-106, -120, -134].flatMap((x) => [{ x, z: -11, rot: 0 }, { x, z: 11, rot: Math.PI }]), // Göl Yolu çarşısı (8-13)
  [190, 206].map((x) => ({ x, z: 11, rot: Math.PI })),                                     // Liman Yolu çarşısı (14-15)
);
export function shopToWorld(shop, p) {
  const s = SHOPS[shop]; const f = s.rot === 0 ? 1 : -1;
  return [s.x + f * p[0], p[1] || 0, s.z + f * p[2]];
}
export function worldToShop(shop, p) {
  const s = SHOPS[shop]; const f = s.rot === 0 ? 1 : -1;
  return [f * (p[0] - s.x), p[1] || 0, f * (p[2] - s.z)];
}
export const shopRot = (shop, r = 0) => SHOPS[shop].rot + r;
export function shopAt(x, z) {
  for (let i = 0; i < SHOPS.length; i++) { const s = SHOPS[i], lz = s.rot === 0 ? z - s.z : s.z - z; if (Math.abs(x - s.x) <= SHOP.halfW && lz <= 0 && lz >= -SHOP.depth) return i; } // her karede kişi başına çağrılır: dizi yaratma
  return -1;
}

// Sergi yuvaları (yerel). kind: 'floor' her eşyayı alır (küçükler kaide üstünde), 'shelf' yalnız def.shelf olanları.
// order: raf geliştirmesiyle açılma sırası; açık yuvalar = SHOP_SLOTS.slice(0, slotCount(upgrades))
const FZ = [-3.6, -6.0, -8.4, -10.8], SZ = [-2.4, -4.8, -7.2, -9.6];
const F = (x, z) => ({ kind: 'floor', pos: [x, 0, z], rotY: x < 0 ? Math.PI / 2 : -Math.PI / 2, stand: [x < 0 ? -1.2 : 1.2, z], aisle: z });
const V = (x) => ({ kind: 'floor', pos: [x, 0, -1.15], rotY: 0, stand: [x < 0 ? -2.1 : 2.1, -1.6], aisle: -1.6, vitrin: true });
const S = (side, z, tier) => ({ kind: 'shelf', pos: [side * 5.5, tier ? 1.68 : 0.82, z], rotY: side < 0 ? Math.PI / 2 : -Math.PI / 2, stand: [side * 4.35, z], aisle: z, tier });
export const SHOP_SLOTS = [
  V(-3.9), V(3.9), F(-2.6, FZ[0]), F(2.6, FZ[0]), S(-1, SZ[0], 0), S(1, SZ[0], 0), S(-1, SZ[0], 1), S(1, SZ[0], 1),   // 0-7
  F(-2.6, FZ[1]), F(2.6, FZ[1]), S(-1, SZ[1], 0), S(1, SZ[1], 0),                                                      // 8-11
  S(-1, SZ[1], 1), S(1, SZ[1], 1), F(-2.6, FZ[2]), F(2.6, FZ[2]),                                                      // 12-15
  S(-1, SZ[2], 0), S(1, SZ[2], 0), S(-1, SZ[2], 1), S(1, SZ[2], 1),                                                    // 16-19
  F(-2.6, FZ[3]), F(2.6, FZ[3]), S(-1, SZ[3], 0),                                                                      // 20-22
  S(1, SZ[3], 0), S(-1, SZ[3], 1), S(1, SZ[3], 1),                                                                     // 23-25
].map((s, id) => ({ id, ...s }));

// İç mobilya (yerel): merkez + yarı ölçü, çarpışma ve yerleşim için
export const SHOP_FIXTURES = {
  counter:   { pos: [2.9, 0, -13.0], half: [1.6, 0.55, 0.45], stand: [2.9, -12.0], use: [2.9, -12.3] },
  workbench: { pos: [-3.3, 0, -13.9], half: [1.5, 0.5, 0.5], use: [-3.3, -12.9] },
  stock:     { pos: [0, 0, -14.9], half: [0.9, 1.2, 0.1], use: [0, -14.1] },
};

// ---- Depo tesisi ----
export const UNIT = { halfW: 3, depth: 7, height: 3.4, doorHalf: 2.4, doorH: 3.0 };
// Üç beşli blok: 0-4 kuzey sırası (ucuz), 5-9 güney sırası (orta), 10-14 kuzey sırasının arkası, çevre yoluna bakar (pahalı)
export const UNITS = [[-13, 0], [13, Math.PI], [-27, Math.PI]].flatMap(([z, rot]) => [0, 1, 2, 3, 4].map((i) => ({ x: 62 + 7 * i, z, rot }))).concat({ x: 202, z: 98, rot: Math.PI }); // 15: VIP deposu, Eğlence Bölgesi'ndeki VIP alanında
export const unitTier = (i) => Math.floor(i / 5); // blok sırası = sınıf (constants.js DEPO_SINIF)
export function unitToWorld(unit, p) {
  const s = UNITS[unit]; const f = s.rot === 0 ? 1 : -1;
  return [s.x + f * p[0], p[1] || 0, s.z + f * p[2]];
}
export const YARD = { minX: 54, maxX: 98, minZ: -41, maxZ: 13 }; // ortadaki ve kuzeydeki avlu
export const inYard = (x, z) => (x > VIP_ALAN.x0 && x < VIP_ALAN.x1 && z > VIP_ALAN.z0 && z < VIP_ALAN.z1) || x >= YARD.minX - 1 && x <= YARD.maxX + 1 && z >= YARD.minZ - 1 && z <= YARD.maxZ + 1;
// Deponun önü: kapısının karşısındaki şerit. Teklif yalnız buradan verilir (pay: sunucunun hoş gördüğü fazlalık)
export function depoOnunde(unit, x, z, pay = 0) {
  const s = UNITS[unit], f = s.rot === 0 ? 1 : -1, dx = Math.abs(x - s.x), dz = f * (z - s.z);
  return dx <= (unit === UNITS.length - 1 ? 7 : 4) + pay && dz >= -1 - pay && dz <= 11 + pay;
}
export const UNIT_AUCTIONEER = [-3.4, 1.5];

// ---- Hurdacı ----
export const SCRAP = { x: -56, z: 0, counter: [-51.5, 0], radius: 6 };

// ---- Hızlı yolculuk ----
// ---- Banka şubesi ---- (çarşının doğusu, manavın yanı)
export const BANK = { x: 37, z: -11, w: 8, d: 15, rot: 0, door: [37, -11] };
export const inBank = (x, z) => Math.abs(x - BANK.x) <= BANK.w / 2 && z <= BANK.z && z >= BANK.z - BANK.d;
// Şubede sayılan yer: bina içi ve kapı önü
export const inBranch = (x, z) => inBank(x, z) || Math.hypot(x - BANK.door[0], z - BANK.door[1]) <= 8;

// Kapalı mekanlar: arabayla girilemeyen kapılar (dünya x,z; half: kapının yarı eni)
export const ROOMS = [...SHOPS.map((s, i) => ({ id: 'shop:' + i, door: [s.x, s.z], half: SHOP.doorHalf })), ...UNITS.map((s, i) => ({ id: 'unit:' + i, door: [s.x, s.z], half: UNIT.doorHalf })), { id: 'banka', door: BANK.door, half: 1.2 }, { id: 'galeri', door: DEALER.door, half: 1.9 }];

export function travelPoint(to) {
  if (to === 'depo') return { pos: [58, 0, 0], r: -Math.PI / 2 };
  if (to === 'hurda') return { pos: [-48, 0, 0], r: Math.PI / 2 };
  if (to === 'silah') return { pos: [-45, 0, 7.4], r: 0 };
  if (to === 'banka') return { pos: [BANK.door[0], 0, BANK.door[1] + 3], r: BANK.rot };
  const m = /^shop:(\d{1,2})$/.exec(to); if (m && SHOPS[+m[1]]) { const i = +m[1]; const w = shopToWorld(i, [0, 0, 2.2]); return { pos: w, r: SHOPS[i].rot }; }
  const a = /^lot:(\d{1,2})$/.exec(to); if (a && LOTS[+a[1]]) return { pos: lotToWorld(+a[1], [0, 0, 2.6]), r: LOTS[+a[1]].rot === 0 ? Math.PI : 0 }; // arsaya bakar
  const pl = Object.hasOwn(PLACES, to) && PLACES[to]; return pl ? { pos: [...pl.pos], r: pl.r } : null;
}
// Yön kuralı: r (rotY)=0 iken karakter/eşya +z'ye bakar; ileri vektör = (sin r, cos r).

// ---- Müşteri giriş/çıkış noktaları ve yolları ----
export const CUSTOMER_SPAWNS = [[-44, 8], [-44, -8], [44, 8], [44, -8], [-18, 25], [0, 25], [18, 25], [-18, -25], [0, -25], [18, -25],
  [-97, 27], [-97, -27], [-143, 26], [-143, -26], [181, 27], [216, 27]]; // son altısı yeni çarşılar için: her dükkan en yakın dördünü kullanır
// Dükkana yakın giriş noktaları, yakından uzağa. Yeni çarşıların müşterisi eski çarşıdan yürütülmez (ve tersi): arada duvarlar var
export function spawnsFor(shop) {
  const x = SHOPS[shop].x, d = (s) => { const p = pathToShop(s, shop); let t = 0; for (let i = 1; i < p.length; i++) t += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return t; };
  return CUSTOMER_SPAWNS.filter((_, i) => shop < 8 ? i < 10 : i >= 10 && (CUSTOMER_SPAWNS[i][0] < 0) === (x < 0)).map((s) => ({ s, d: d(s) })).sort((a, b) => a.d - b.d).slice(0, 4).map((e) => e.s);
}
// Sokaktan dükkan kapısının içine: dünya [x,z] noktaları
export function pathToShop(from, shop) {
  const s = SHOPS[shop]; const side = Math.sign(s.z); const pts = [[from[0], from[1]]];
  const walk = side * 8;
  if (Math.abs(from[1]) > 12) pts.push([from[0], Math.sign(from[1]) * 8]);
  if (Math.sign(pts[pts.length - 1][1]) !== side) pts.push([s.x, -walk]);
  pts.push([s.x, walk]);
  const inside = shopToWorld(shop, [0, 0, -1.2]); pts.push([inside[0], inside[2]]);
  return pts;
}
export const pathFromShop = (shop, to) => pathToShop(to, shop).reverse();
// Dükkan içinde orta koridor üzerinden: yerel [x,z] -> yerel [x,z]
export function pathInShop(shop, a, b) {
  const pts = [a]; if (Math.abs(a[0]) > 0.6) pts.push([0, a[1]]); if (Math.abs(b[0]) > 0.6 || Math.abs(a[0]) > 0.6) pts.push([0, b[1]]); pts.push(b);
  return pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]).map((p) => { const w = shopToWorld(shop, [p[0], 0, p[1]]); return [w[0], w[2]]; });
}
