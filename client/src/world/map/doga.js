// Doğa: göl kıyısı, küçük rıhtım, çevredeki tepeler, ağaçlar ve çalılar.
import { PAT } from '../materials.js';
import { BOUNDS, PIER, WATER } from '../../../../shared/map.js';
import { propNote } from './kit.js';

const Q = Math.PI / 2, hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
// Dikdörtgenin içinde 1, dışında w metrede 0'a iner
const near = (x, z, x0, z0, x1, z1, w) => Math.max(0, 1 - Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)) / w);
// Sınır dışındaki tepelerin yüksekliği; deniz yönünde düz kalır
export function hillY(x, z) {
  const d = Math.hypot(Math.max(BOUNDS.minX - x, x - BOUNDS.maxX, 0), Math.max(BOUNDS.minZ - z, z - BOUNDS.maxZ, 0)); if (d <= 0) return 0; const S = WATER.sea, k = x > S.x0 - 30 ? Math.max(0, Math.min(1, Math.max(S.z0 - z, z - S.z1) / 70)) : 1;
  return ((d / 300) ** 1.15 * 78 * (0.55 + 0.9 * noise(x / 75, z / 75)) + 1.5 * noise(x / 14, z / 14) * Math.min(1, d / 20)) * k - (k < 0.02 ? 0.5 : 0);
}
function* hills(R) {
  const { b, ctx } = R, r = ctx.rand, cx = (BOUNDS.minX + BOUNDS.maxX) / 2, cz = (BOUNDS.minZ + BOUNDS.maxZ) / 2, hw = (BOUNDS.maxX - BOUNDS.minX) / 2, hh = (BOUNDS.maxZ - BOUNDS.minZ) / 2, NA = 96, D = [10, 32, 62, 100, 150, 215, 300, 400], G = ['#7f9a5c', '#728f55', '#8c9f5e', '#69864f', '#a3a066', '#7a9562'];
  const P = (i, j) => { const a = i / NA * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = Math.min(hw / Math.abs(s || 1e-6), hh / Math.abs(c || 1e-6)), x = cx + s * (t + D[j]), z = cz + c * (t + D[j]); return [x, j ? hillY(x, z) : 0, z]; };
  for (let j = 0; j + 1 < D.length; j++) { for (let i = 0; i < NA; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; if (q.every((p) => p[1] < -0.2 || (p[0] > WATER.sea.x0 && p[2] > WATER.sea.z0 && p[2] < WATER.sea.z1))) continue; const o = () => ({ c: G[Math.floor(r() * G.length)], rough: 1 }); b.tri3(q[0], q[2], q[1], o()); b.tri3(q[0], q[3], q[2], o()); } yield; }
  const C = ['#efe6d2', '#e2cfae', '#d9b28e', '#e9ddc6', '#cfd3c4']; for (let k = 0; k < 70; k++) { const a = r() * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = Math.min(hw / Math.abs(s), hh / Math.abs(c)) + 60 + r() * 190, x = cx + s * t, z = cz + c * t, y = hillY(x, z); if (y < 4) continue; const w = 6 + r() * 5, h = 5 + r() * 5, d = 6 + r() * 3; b.push(x, y - 2.5, z, Math.atan2(cx - x, cz - z) + (r() - 0.5) * 0.4); b.box(0, 0, 0, w, h, d, { c: C[k % 5], skip: 12 }); b.gable(0, h, 0, w, d, 2, { c: k % 3 ? '#b5573a' : '#a04a34' }, { c: C[k % 5] }); for (const q of [-0.25, 0.25]) b.box(q * w, h * 0.5, d / 2, 1.1, 1.4, 0.1, { c: '#2f4650', pat: PAT.window + 32 * Math.floor(r() * 8), rough: 0.2 }); b.pop(); if (k % 16 === 0) yield; }
}
function* lake(R) {
  const { ctx } = R, r = ctx.rand, L = WATER.lake; for (let i = 0; i < 70; i++) { const a = r() * 6.28; R.inst('reed', L.x + Math.sin(a) * (L.rx + 0.4 + r()), L.z + Math.cos(a) * (L.rz + 0.4 + r()), r() * 6, { s: 0.7 + r() * 0.6 }); } yield;
  for (const [x, z, a] of [[-169.4, 48, -Q], [-169.4, 74, -Q], [-172, 34, -Q]]) R.inst('parkBench', x, z, a, { hit: 'oto' }); for (const [x, z] of [[-169.8, 61], [-172.6, 40], [-168.6, 82]]) ctx.lamp('streetLamp', x, z, 0); R.inst('boat', -190, 60, 0.6, { y: -0.1 }); R.inst('boat', -176.5, 66, 1.9, { y: -0.05 }); R.inst('trashBin', -169.2, 52, 0, { hit: 0.27 });
}
function* quay(R) {
  const { b, d, ctx } = R, r = ctx.rand, { x0, z0, x1, z1 } = PIER, plank = { c: '#9a7650', pat: PAT.planksH, rough: 0.85 }; b.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.06, z1 - z0, plank); for (const z of [z0 + 0.15, z1 - 0.15]) for (let x = x0 + 8; x <= x1; x += 4.4) b.cyl(x, -0.2, z, 0.16, 0.16, 0.9, { c: '#6b4c30', seg: 8 });
  for (const s of [z0, z1]) for (let x = 247; x < x1 - 3; x += 7) R.inst('bollard', x, s + (s === z0 ? 0.5 : -0.5), 0); R.inst('boat', 254, z1 + 3.2, Q, { y: -0.1 }); R.inst('boat', 262, z0 - 3.4, -Q, { y: -0.1 }); ctx.lamp('streetLamp', x1 - 1.4, (z0 + z1) / 2, 0); ctx.lamp('streetLamp', 243, z0 - 1.2, 0); yield;
  R.put('craneHarbor', 239.5, -44, Q, { mass: true, hit: 4.4, h: 6 }); yield; R.put('lighthouse', 241, 112, -Q, { mass: true, hit: 3.5, h: 6 }); const l = propNote('lighthouse').light ?? [0, 20, 0]; ctx.town.halos.push([241, l[1], 112, 6, '#fff0c0']); yield;
  // Konteyner sahası
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const n = r() < 0.4 ? 2 : 1; for (let y = 0; y < n; y++) R.inst('container' + (1 + (i * 3 + k + y) % 4), 201 + i * 5.4, -34 - k * 14.6, 0, { y: y * 2.6, hit: y ? 0 : 'oto', h: n * 2.6, cam: true }); if (k === 1) yield; }
  R.run('fencePanel', 194, -22, 224, -22, { every: 2.02, h: 2.1 }); d.box(209, 0, -21.8, 0.1, 0.1, 0.1, { c: '#888' }); for (const [x, z] of [[196, -26], [224, -26], [210, -76]]) ctx.lamp('floodlight', x, z, z < -50 ? 0 : Math.PI);
}
export const DOGA = [
  { name: 'tepeler', box: [-9999, -9999, 9999, 9999], build: hills, mass: 1e9 },
  { name: 'gol', box: [-258, 26, -166, 98], build: lake },
  { name: 'rihtim', box: [194, -80, 272, 116], build: quay, mass: 520, floor(G) { G.floor('kaldirim', 194, -80, 224, -22, { c: '#8f8d88', pat: PAT.concrete, rough: 0.95 }); G.floor('kaldirim', 234, -60, 245.5, 60, { c: '#a29c90', pat: PAT.concrete, rough: 0.92 }); } },
];
// Ağaç sıklığı: orman sık, göl çevresi ve pist arkası orta, kalan yerler seyrek
function dens(x, z) {
  const n = noise(x / 26, z / 26), c = Math.max(0, n - 0.45); if (x > 126 && x < 190 && z > -58 && z < 60) return 0.03 + c * 0.42; if (x > 206 && z > 80) return 0.02; if (x > -84 && x < 118 && z > 58) return 0.08 + c * 0.2;
  return Math.max(0.05 + c * 0.35, near(x, z, -262, -214, -146, -12, 18) * (0.35 + 0.75 * n), near(x, z, 128, -216, 200, -60, 14) * (0.2 + 0.7 * n));
}
export function* greenery(ctx) {
  const { mask, scatter: S, colliders, rand: r } = ctx, B = BOUNDS, jit = (s) => (r() - 0.5) * s; let k = 0; const conif = (x, z) => near(x, z, -262, -214, -140, -10, 30) + near(x, z, 128, -216, 246, -60, 20) > 0.25 + r() * 0.6;
  const tree = (x, z, y = 0, solid = true) => { const c = conif(x, z), n = c ? (r() < 0.62 ? 'pine1' : 'pine2') : ['tree1', 'tree3', 'tree1', 'pine2'][Math.floor(r() * 4)], s = (c ? 0.8 : 1.0) + r() * 0.55, t = 0.82 + r() * 0.34; S.add(n, x, y, z, r() * 6.28, [s, s * (0.9 + r() * 0.25), s], [t * (0.92 + r() * 0.16), t, t * 0.92]); if (solid) { const q = 0.24 * s; colliders.add(x - q, z - q, x + q, z + q, 0, 3, { cam: false }); } };
  for (let z = B.minZ + 2; z < B.maxZ; z += 5.4) { for (let x = B.minX + 2; x < B.maxX; x += 5.4) { const X = x + jit(4.4), Z = z + jit(4.4); if (X > 245 && Z > -84 && Z < 140 || !mask.free(X, Z, 1.6)) continue; if (r() < dens(X, Z)) tree(X, Z); else if (r() < 0.16) S.add(r() < 0.6 ? 'bush1' : 'bush', X, 0, Z, r() * 6, 0.7 + r() * 0.8, [0.85 + r() * 0.3, 0.9 + r() * 0.25, 0.85]); else if (r() < 0.05) S.add(r() < 0.5 ? 'rock1' : 'rock2', X, -0.06, Z, r() * 6, 0.5 + r() * 0.9); } if (++k % 6 === 0) yield; }
  // Sınır dışı yamaçlar: seyrekleşen ağaçlar (çarpışmasız), sınırda çit ve kayalar
  const edge = function* (n, at) { for (let i = 0; i < n; i++) { const [x, z] = at(), y = hillY(x, z); if (y < -0.4) continue; tree(x, z, Math.max(0, y) - 0.3, false); if (i % 160 === 0) yield; } };
  yield* edge(420, () => [B.minX - 8 + r() * 564, B.minZ - 7 - r() ** 1.5 * 95]); yield* edge(420, () => [B.minX - 8 + r() * 564, B.maxZ + 7 + r() ** 1.5 * 95]); yield* edge(330, () => [B.minX - 7 - r() ** 1.5 * 95, B.minZ - 20 + r() * 462]);
  const F = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; S.add('fenceWood', x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, 1); if (r() < 0.12) S.add('rock1', x0 + (x1 - x0) * t + jit(2), -0.1, z0 + (z1 - z0) * t + (z0 < 0 ? -2 : 2), r() * 6, 0.8 + r()); } }, m = 0.8;
  F(B.minX - m, B.minZ - m, B.maxX + m, B.minZ - m); F(B.minX - m, B.minZ - m, B.minX - m, B.maxZ + m); F(B.minX - m, B.maxZ + m, B.maxX + m, B.maxZ + m); F(B.maxX + m, B.minZ - m, B.maxX + m, -86); F(B.maxX + m, 142, B.maxX + m, B.maxZ + m); F(246, 141.2, B.maxX, 141.2); yield;
}
