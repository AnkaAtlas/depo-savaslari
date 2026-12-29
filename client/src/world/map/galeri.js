// Oto Galeri (camlı showroom, teşhir alanı) ve İkinci El Araba Pazarı (bayrak ipleri, büro kulübesi).
import { PAT, INSIDE } from '../materials.js';
import { DEALER, CARLOT } from '../../../../shared/map.js';
import { plate } from './bina.js';

const D = DEALER, DARK = '#23282c';
function* dealer(R) {
  const { b, d, g, ctx } = R, w = D.x1 - D.x0, dd = D.z1 - D.z0, x = (D.x0 + D.x1) / 2, z = (D.z0 + D.z1) / 2, H = 5.4, I = INSIDE, door = D.door[0], fr = { c: DARK, metal: 0.5, rough: 0.4 };
  // Çatı, alın, arka ve yan duvarlar (yanların ön yarısı da cam)
  b.box(x, H, z, w + 1.6, 1.1, dd + 1.6, { c: '#f2eee4', top: '#8f8a84' }); b.box(x, H + 0.12, D.z1 + 0.86, w + 1.7, 0.86, 0.1, { c: '#1f4f7a' }); b.box(x, 0, D.z0 + 0.15, w, H, 0.3, { c: '#d9d5ca', pat: PAT.stucco }); const zs = z - 3;
  for (const s of [-1, 1]) { const X = s < 0 ? D.x0 + 0.15 : D.x1 - 0.15; b.box(X, 0, (D.z0 + zs) / 2, 0.3, H, zs - D.z0, { c: '#d9d5ca', pat: PAT.stucco }); b.box(X, 0, (zs + D.z1) / 2, 0.3, 0.25, D.z1 - zs, { c: '#8f8a84' }); for (let q = 0; q <= 4; q++) b.box(X, 0.25, zs + (D.z1 - zs) * q / 4, 0.12, H - 0.25, 0.12, fr); g.box(X, 0.25, (zs + D.z1) / 2, 0.03, H - 0.25, D.z1 - zs, { c: '#ffffff' }); R.col(X - 0.15, D.z0, X + 0.15, D.z1, 0, H); }
  const n = 12, step = w / n; for (let i = 0; i <= n; i++) { const X = D.x0 + i * step; if (Math.abs(X - door) > 1) b.box(X, 0, D.z1, 0.14, H, 0.14, fr); } b.box(x, 3.1, D.z1, w, 0.12, 0.12, fr);
  for (const [a, e] of [[D.x0, door - 1.9], [door + 1.9, D.x1]]) { b.box((a + e) / 2, 0, D.z1, e - a, 0.25, 0.2, { c: '#8f8a84' }); g.box((a + e) / 2, 0.25, D.z1, e - a, H - 0.25, 0.03, { c: '#ffffff' }); R.col(a, D.z1 - 0.1, e, D.z1 + 0.1, 0, H); } g.box(door, 3.1, D.z1, 3.8, H - 3.1, 0.03, { c: '#ffffff' });
  R.col(D.x0, D.z0, D.x1, D.z0 + 0.3, 0, H); ctx.colliders.add(door - 1.9, D.z1 - 0.1, door + 1.9, D.z1 + 0.1, 3.1, H); ctx.colliders.add(D.x0 - 0.8, D.z0 - 0.8, D.x1 + 0.8, D.z1 + 0.8, H, H + 1.2); b.box(door, 3.15, D.z1 + 1.1, 5, 0.16, 2.2, { c: '#a3262b' });
  for (const s of [-1, 1]) { b.box(door + s * 1.9, 0, D.z1, 0.16, 3.1, 0.16, fr); b.cyl(door + s * 2.3, 0, D.z1 + 2.05, 0.08, 0.08, 3.15, { c: '#c9ced0', metal: 0.6, rough: 0.3 }); }
  R.sign(plate(ctx, 1024, 96, 'OTO GALERİ', { bg: '#1f4f7a', fg: '#ffffff', weight: 900, size: 84 }), x, H + 0.55, D.z1 + 0.92, 0, 9, 0.84, 0.6); yield;
  // İç mekân: karo zemin, teşhir tablaları, danışma, koltuklar, ışık bantları
  b.floor(D.x0 + 0.3, D.z0 + 0.3, D.x1 - 0.3, D.z1, 0.012, { c: '#e6e2d8', pat: PAT.tile + I, rough: 0.25 }); b.quad([D.x0 + 0.3, H - 0.01, D.z0 + 0.3], [D.x1 - 0.3, H - 0.01, D.z0 + 0.3], [D.x1 - 0.3, H - 0.01, D.z1], [D.x0 + 0.3, H - 0.01, D.z1], { c: '#efece3', pat: PAT.stucco + I }); b.quad([D.x0 + 0.3, 0, D.z0 + 0.31], [D.x1 - 0.3, 0, D.z0 + 0.31], [D.x1 - 0.3, H, D.z0 + 0.31], [D.x0 + 0.3, H, D.z0 + 0.31], { c: '#3c4a55', pat: PAT.stucco + I });
  R.sign(plate(ctx, 1024, 80, 'HAYALİNDEKİ ARABA BURADA', { bg: '#3c4a55', fg: '#f0c566' }), x, 4.1, D.z0 + 0.33, 0, 14, 1.1, 0.35); const cars = [['car1', 144, -36, 0.7], ['car2', 168.5, -36, -0.7], ['car3', 146, -25, 2.2], ['van', 167, -25, -2.2]], tn = [[1.1, 0.6, 0.55], [0.7, 0.95, 1.2], [1.2, 1.1, 0.7], [0.9, 1.05, 0.9]];
  for (let i = 0; i < 4; i++) { const [k, X, Z, a] = cars[i]; b.cyl(X, 0, Z, 3.1, 3.0, 0.16, { c: '#f4f1e8', seg: 32, pat: I }); b.cyl(X, 0.16, Z, 2.75, 2.75, 0.02, { c: DARK, seg: 32, rough: 0.3, pat: I }); d.geom(R.prop(k), X, 0.18, Z, a, 1, { tint: tn[i] }); R.col(X - 2, Z - 2, X + 2, Z + 2, 0, 1.4, { cam: false }); d.box(X, H - 0.35, Z, 2.6, 0.08, 0.12, { c: '#fff1cf', glow: 0.95 }); yield; }
  R.put('counter', 156, -38.4, 0); yield; R.put('bench', 152.2, -41.6, 0); yield; R.put('bench', 159.6, -41.6, 0); yield; for (const [px, pz] of [[150.2, -41.8], [161.6, -41.8], [152.6, -18.2], [159.4, -18.2]]) R.put('plant', px, pz, px, { s: 1.25 }); yield; for (const X of [146, 156, 166]) d.box(X, H - 0.12, -30.5, 0.5, 0.08, 12, { c: '#fff4da', glow: 0.8 });
  ctx.lights.add({ x: 156, y: 3.2, z: -24, range: 18, power: 26, color: '#fff0d2', inside: true, bias: 4 }); ctx.lights.add({ x: 156, y: 3.2, z: -35, range: 17, power: 22, color: '#fff0d2', inside: true, bias: 4 });
  // Ön saha: ışıklar, bayraklar, totem
  for (const [X, Z] of D.show) ctx.town.pools.push([X, 0.016, Z, 2.6, '#fff0cf']); for (let i = 0; i < 9; i++) if (i !== 4) R.inst('flagPole', 134.6 + i * 5.35, -9.8, 0, { hit: 0.12, tint: [[1, 1, 1], [0.75, 0.95, 1.3], [1.2, 1.05, 0.6]][i % 3] }); for (const X of [134, 178.4]) ctx.lamp('floodlight', X, -15.4, X < 150 ? 0.8 : -0.8);
  b.box(181, 0, -11, 1.3, 7.2, 0.5, { c: '#1f4f7a' }); b.box(181, 4.6, -11, 3.2, 2.4, 0.7, { c: '#f2eee4' }); const t = plate(ctx, 256, 160, 'GALERİ', { bg: '#a3262b', fg: '#fff', sub: 'SIFIR KM' }); for (const s of [0, Math.PI]) R.sign(t, 181, 5.8, -11 + (s ? -0.37 : 0.37), s, 2.9, 2.1, 0.6); R.col(180.3, -11.3, 181.7, -10.7, 0, 7, { cam: false });
}
function* lot(R) {
  const { b, d, ctx } = R, L = CARLOT, F = ['#c8372c', '#f0c040', '#2d7f9a', '#4f8a4a', '#f4efe2'];
  // Çit: yola bakan yüz (kuzey) açık
  R.run('fencePanel', L.x0, L.z1 + 0.6, L.x1, L.z1 + 0.6, { every: 2.02, h: 2.1 }); R.run('fencePanel', L.x1 + 0.4, L.z0, L.x1 + 0.4, L.z1 + 0.6, { every: 2.02, h: 2.1 }); R.run('fencePanel', L.x0 - 0.4, 18, L.x0 - 0.4, L.z1 + 0.6, { every: 2.02, h: 2.1 }); yield;
  // Bayrak ipleri
  const P = []; for (const z of [16.4, 27, 38.6]) for (let i = 0; i < 4; i++) { const x = 141.5 + i * 11.8; P.push([x, z]); b.cyl(x, 0, z, 0.07, 0.05, 5.4, { c: '#dfe3e3', metal: 0.5, rough: 0.4, seg: 6 }); R.col(x - 0.08, z - 0.08, x + 0.08, z + 0.08, 0, 3, { cam: false }); }
  const rope = (a, e) => { const dx = e[0] - a[0], dz = e[1] - a[1], l = Math.hypot(dx, dz), n = Math.round(l / 0.62), ux = dx / l * 0.2, uz = dz / l * 0.2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 5.3 - Math.sin(t * Math.PI) * 0.75, x = a[0] + dx * t, z = a[1] + dz * t, c = { c: F[i % 5], rough: 0.9 }; d.tri3([x - ux, y, z - uz], [x + ux, y, z + uz], [x, y - 0.42, z], c); d.tri3([x + ux, y, z + uz], [x - ux, y, z - uz], [x, y - 0.42, z], c); } };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) rope(P[j * 4 + i], P[j * 4 + i + 1]); for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) rope(P[j * 4 + i], P[j * 4 + 4 + i]); yield;
  // Büro: görevli desk noktasında, kulübe arkasında
  const kx = L.desk[0] - 0.4, kz = L.desk[1] + 3.6; b.box(kx, 0.3, kz, 4.4, 2.6, 2.8, { c: '#e8dcc0', pat: PAT.planksH, skip: 8 }); b.box(kx, 0, kz, 4.2, 0.3, 2.6, { c: '#6f6a62' }); b.box(kx, 2.9, kz + 0.1, 5, 0.18, 3.8, { c: '#a3262b' }); d.box(kx - 1.2, 0.3, kz - 1.42, 0.95, 2.1, 0.06, { c: '#2f5d50' }); d.box(kx + 0.8, 1.2, kz - 1.42, 1.7, 1.1, 0.06, { c: '#35505a', pat: PAT.window + 64, rough: 0.12 }); d.box(kx - 1.2, 0, kz - 1.9, 1.3, 0.16, 0.9, { c: '#8a6a48' }); R.col(kx - 2.2, kz - 1.4, kx + 2.2, kz + 1.4, 0, 3.1);
  b.box(kx, 3.05, kz - 1.76, 4.6, 0.68, 0.08, { c: '#7d1f22' }); R.sign(plate(ctx, 512, 72, 'ARABA PAZARI BÜRO', { bg: '#a3262b', fg: '#fbf3df' }), kx, 3.39, kz - 1.82, Math.PI, 4.4, 0.62, 0.35); R.put('plant', kx + 2.7, kz - 1.2, 0); ctx.town.halos.push([kx, 2.7, kz - 1.9, 1, '#ffd9a0']); ctx.lights.add({ x: kx, y: 2.8, z: kz - 3, range: 10, power: 16, color: '#ffd9a0', inside: false });
  // Giriş panosu
  for (const s of [-1, 1]) { b.box(157 + s * 4.6, 0, 10, 0.35, 5.6, 0.35, { c: '#7d1f22' }); R.col(157 + s * 4.6 - 0.2, 9.8, 157 + s * 4.6 + 0.2, 10.2, 0, 5, { cam: false }); } b.box(157, 4.3, 10, 9.6, 1.3, 0.22, { c: '#7d1f22' }); const uv = plate(ctx, 1024, 116, 'İKİNCİ EL ARABA PAZARI', { bg: '#f0c040', fg: '#7d1f22', weight: 900 }); for (const s of [0, Math.PI]) R.sign(uv, 157, 4.95, 10 + (s ? -0.12 : 0.12), s, 9.2, 1.04, 0.45);
  for (const [x, z] of [[176.6, 13], [176.6, 41.5], [137.6, 41.5]]) ctx.lamp('floodlight', x, z, Math.atan2(157 - x, 27 - z)); R.put('tirePile', 175.6, 27.4, 0.3); R.inst('barrel', 175.4, 24.6, 0, { hit: 0.3 }); R.inst('trafficCone', 149.4, 13); R.inst('trafficCone', 165, 13); R.inst('trashBin', 143, 12.4, 0, { hit: 0.27 });
}
const con = { c: '#a8a49a', pat: PAT.concrete, rough: 0.9 };
export const GALERI = [
  { name: 'galeri', box: [134, -45, 182, -9], build: dealer, det: 90, floor(G) {
    G.floor('kaldirim', 132.6, -46, 180, -9, { c: '#b9b3a4', pat: PAT.paving, rough: 0.8 }); for (const [x, z] of D.show) { G.floor('asfalt', x - 2.9, z - 1.7, x + 2.9, z + 1.7, { c: '#3d4146', pat: PAT.concrete, rough: 0.5 }); G.line([[x - 2.75, z - 1.55], [x + 2.75, z - 1.55], [x + 2.75, z + 1.55], [x - 2.75, z + 1.55]], 0.1, '#e8c766', true); } G.floor('asfalt', 180, -46, 194, -9, { c: '#62646a', pat: PAT.asphalt, rough: 0.92 }); for (let i = 0; i < 10; i++) G.line([[182, -44 + i * 3], [187.4, -44 + i * 3]], 0.12); } },
  { name: 'pazar', box: [135, 9, 179, 45], build: lot, det: 100, floor(G) {
    G.floor('kaldirim', 135.4, 9, 178.6, 44.8, con); for (const [x, z] of CARLOT.spots) { for (const s of [-1, 1]) G.line([[x + s * 1.9, z - 3], [x + s * 1.9, z + 3]], 0.12, '#f0c040'); G.line([[x - 1.9, z + 3], [x + 1.9, z + 3]], 0.12, '#f0c040'); } } },
];
