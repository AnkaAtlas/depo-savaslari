// Zemin: çim, yollar, pist, su. Hepsi y=0'da; katman sırası malzemedeki derinlik kaydırmasıyla ayrılır (materials.js groundMaterial).
// Katmanlar: 0 çizgi, 1 asfalt ve parke, 2 kaldırım ve saha, 3 toprak ve kum, 4 çim
import * as THREE from 'three';
import { Batch } from '../batch.js';
import { PAT, groundMaterial, waterMaterial } from '../materials.js';
import { BOUNDS, PIER, ROADS, TRACK, TRACK_LINE, WATER } from '../../../../shared/map.js';
import { CORE } from '../../../../shared/layout.js';
import { ACIK, SERT } from './mask.js';

const LAYER = { cizgi: 0, asfalt: 1, kaldirim: 2, toprak: 3, cim: 4 }, PAINT = '#e9e6da', ASF = { c: '#55575d', pat: PAT.asphalt, rough: 0.92 }, WALK = { c: '#ab9d86', pat: PAT.paving, rough: 0.88 }, PARKE = { c: '#857a6c', pat: PAT.cobble, rough: 0.85 }, SOIL = { c: '#927a58', pat: PAT.soil, rough: 1 }, SAND = { c: '#d3bf92', pat: PAT.soil, rough: 1 };
const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const G0 = rgb('#7f9a5c'), G1 = rgb('#6b8a4c'), G2 = rgb('#a3a368'), G3 = rgb('#55743f');
// Çimin rengi: iki ölçekli gürültü; ormanda koyulaşır. Otlar da aynı rengi alır
export function tint(x, z) { const a = noise(x / 34, z / 34), b = noise(x / 9 + 40, z / 9); let c = mix(G0, G1, a); c = mix(c, G2, Math.max(0, b - 0.62) * 1.5); if (x < -103 && z < -8) c = mix(c, G3, Math.min(0.75, Math.min(-103 - x, -8 - z) / 30)); return c; }

// Yukarı bakan çokgen: köşe sırası ters verilmişse çevirir (3 ya da 4 köşe). o.cs: köşe başına doğrusal renk
export function up(b, P, o = {}) {
  const [a, q, c] = P, ny = (q[2] - a[2]) * (c[0] - a[0]) - (q[0] - a[0]) * (c[2] - a[2]); let cs = o.cs; if (ny < 0) { P = [...P].reverse(); if (cs) cs = [...cs].reverse(); }
  const i = b.nv; P.length === 4 ? b.quad(...P, o) : b.tri3(...P, o); if (cs) for (let k = 0; k < P.length; k++) b.col.set(cs[k], (i + k) * 3); return b;
}
// Pistin eğriliği (1/m): artı değer teğetin soluna (-tz, tx) döner
const N = TRACK_LINE.length, H = TRACK.half; export const curve = TRACK_LINE.map((p, i) => { const a = TRACK_LINE[(i + N - 2) % N], b = TRACK_LINE[(i + 2) % N]; return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / 8; });
const out = (i, u) => { const p = TRACK_LINE[(i + N) % N]; return [p.x - p.tz * u, p.z + p.tx * u]; };

export function createGround({ scene, mask }) {
  const B = Array.from({ length: 5 }, () => new Batch(8192)), at = ([x, z]) => [x, 0, z];
  // Doğru parçalarından şerit: köşeler gönyeli birleşir
  function ribbon(k, pts, half, o, closed = false, off = 0) {
    const n = pts.length, L = []; for (let i = 0; i < n; i++) {
      const p = pts[i], a = closed || i > 0 ? pts[(i + n - 1) % n] : null, b = closed || i < n - 1 ? pts[(i + 1) % n] : null, d1 = a ? [p[0] - a[0], p[1] - a[1]] : [b[0] - p[0], b[1] - p[1]], d2 = b ? [b[0] - p[0], b[1] - p[1]] : d1, l1 = Math.hypot(...d1), l2 = Math.hypot(...d2), n1 = [-d1[1] / l1, d1[0] / l1], n2 = [-d2[1] / l2, d2[0] / l2];
      let mx = n1[0] + n2[0], mz = n1[1] + n2[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const s = 1 / Math.max(0.5, mx * n1[0] + mz * n1[1]); L.push([[p[0] + mx * (off - half) * s, p[1] + mz * (off - half) * s], [p[0] + mx * (off + half) * s, p[1] + mz * (off + half) * s]]);
    }
    for (let i = 0; i + 1 < n + (closed ? 1 : 0); i++) { const a = L[i], b = L[(i + 1) % n]; up(B[k], [at(a[0]), at(a[1]), at(b[1]), at(b[0])], o); }
  }
  const G = {
    floor(layer, x0, z0, x1, z1, o) { B[LAYER[layer]].floor(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), 0, o); mask.rect(x0, z0, x1, z1, layer === 'toprak' ? ACIK : SERT); },
    line(pts, w, c = PAINT, closed = false) { ribbon(0, pts, w / 2, { c, rough: 0.7 }, closed); },
    patch(x, z, rx, rz, c = '#a08a60') { for (let i = 0; i < 18; i++) { const p = (k) => { const a = k / 18 * Math.PI * 2, r = 0.86 + 0.2 * hash(x + k % 18, z); return [x + Math.sin(a) * rx * r, 0, z + Math.cos(a) * rz * r]; }; up(B[3], [[x, 0, z], p(i), p(i + 1)], { c, pat: PAT.soil, rough: 1 }); } mask.disc(x, z, Math.min(rx, rz) * 0.8, ACIK); },
    ribbon,
  };

  // ---- Çim ---- çarşının altı boş kalır, göl ve denizin üstüne taşmaz
  const S = WATER.sea, K = WATER.lake, cell = (x0, z0, x1, z1) => { if (x0 >= CORE.minX && x1 <= CORE.maxX && z0 >= CORE.minZ && z1 <= CORE.maxZ) return; const P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; up(B[4], P.map(at), { c: '#ffffff', pat: PAT.grass, rough: 1, cs: P.map(([x, z]) => tint(x, z)) }); };
  const xs = [], zs = []; for (let x = BOUNDS.minX - 12; x < S.x0; x += 11) xs.push(x); xs.push(S.x0); for (let x = S.x0 + 14; x < BOUNDS.maxX + 14; x += 14) xs.push(x); xs.push(...[CORE.minX, CORE.maxX]); xs.sort((a, b) => a - b); for (let z = BOUNDS.minZ - 12; z < BOUNDS.maxZ + 13; z += 11) zs.push(z); zs.push(S.z0, S.z1, CORE.minZ, CORE.maxZ); zs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < zs.length; j++) if (xs[i + 1] - xs[i] > 0.01 && zs[j + 1] - zs[j] > 0.01 && !(xs[i] >= S.x0 && zs[j] >= S.z0 && zs[j + 1] <= S.z1)) cell(xs[i], zs[j], xs[i + 1], zs[j + 1]);
  // Çarşının boş köşeleri de çim
  for (const s of [-1, 1]) { cell(54, Math.min(s * 22, s * 34), 104.001, Math.max(s * 22, s * 34)); cell(98, Math.min(0, s * 22), 104.001, Math.max(0, s * 22)); cell(-68.001, Math.min(s * 14, s * 34), -50, Math.max(s * 14, s * 34)); cell(-50.001, Math.min(s * 31, s * 34), 54, Math.max(s * 31, s * 34)); }

  // ---- Su ve kıyı ----
  const water = new Batch(2048), deep = rgb('#2f6f86'), mid = rgb('#3f8a98'), shal = rgb('#79b5a8'), sh = (v) => Math.round(v * 255);
  const wq = (P, cs, shore) => { const i0 = water.nv; up(water, P, { c: '#ffffff', cs, rough: 0.1 }); for (let i = 0; i < P.length; i++) { let k = 0; for (let q = 1; q < P.length; q++) if (Math.hypot(water.pos[(i0 + i) * 3] - P[q][0], water.pos[(i0 + i) * 3 + 2] - P[q][2]) < 1e-3) k = q; water.pbr[(i0 + i) * 4 + 3] = sh(shore[k]); } }, WY = 0.02;
  for (const [a, b, ca, cb, sa, sb] of [[0, 7, shal, mid, 0.95, 0.2], [7, 40, mid, deep, 0.2, 0], [40, 460, deep, deep, 0, 0]]) for (let z = S.z0; z < S.z1; z += 40) { const z1 = Math.min(S.z1, z + 40); wq([[S.x0 + a, WY, z], [S.x0 + b, WY, z], [S.x0 + b, WY, z1], [S.x0 + a, WY, z1]], [ca, cb, cb, ca], [sa, sb, sb, sa]); }
  G.floor('toprak', S.x0 - 7, S.z0, S.x0 + 1, S.z1, SAND);
  for (let i = 0; i < 48; i++) { const p = (k, r, y = WY) => { const a = k / 48 * Math.PI * 2; return [K.x + Math.sin(a) * K.rx * r, y, K.z + Math.cos(a) * K.rz * r]; }; up(water, [[K.x, WY, K.z], p(i, 0.7), p(i + 1, 0.7)], { c: '#ffffff', cs: [deep, mid, mid], rough: 0.1 }); wq([p(i, 0.7), p(i + 1, 0.7), p(i + 1, 1), p(i, 1)], [mid, mid, shal, shal], [0, 0, 0.9, 0.9]); up(B[3], [p(i, 0.96, 0), p(i + 1, 0.96, 0), p(i + 1, 1.09, 0), p(i, 1.09, 0)], SAND); }

  // ---- Yollar ----
  for (const r of ROADS.slice(1)) {
    mask.line(r.pts, r.half + r.walk, r.kind === 'toprak' ? ACIK : SERT, r.closed); if (r.kind === 'toprak') { mask.line(r.pts, r.half - 0.6, SERT, r.closed); ribbon(3, r.pts, r.half, SOIL, r.closed); continue; } mask.line(r.pts, r.half + r.walk + 2.5, ACIK, r.closed);
    if (r.kind === 'parke') { ribbon(2, r.pts, r.half, PARKE, r.closed); continue; } if (r.walk) ribbon(2, r.pts, r.half + r.walk, WALK, r.closed); ribbon(1, r.pts, r.half, ASF, r.closed);
    for (const s of [-1, 1]) ribbon(0, r.pts, 0.07, { c: PAINT, rough: 0.7 }, r.closed, s * (r.half - 0.35)); // kenar çizgisi
    const n = r.pts.length; for (let i = 1; i < n + (r.closed ? 1 : 0); i++) { const [a, b] = [r.pts[i - 1], r.pts[i % n]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; for (let t = 7; t < L - 9; t += 7) G.line([[a[0] + d[0] * t, a[1] + d[1] * t], [a[0] + d[0] * (t + 3), a[1] + d[1] * (t + 3)]], 0.14); }
  }
  // Kavşaklar: yan yolun ağzında kenar çizgisi ve kaldırım kesilir
  const mouth = (x, z, half, dx, dz, depth) => { const px = -dz, pz = dx; up(B[1], [[x + px * half, 0, z + pz * half], [x - px * half, 0, z - pz * half], [x - px * half + dx * depth, 0, z - pz * half + dz * depth], [x + px * half + dx * depth, 0, z + pz * half + dz * depth]], ASF); up(B[0], [[x + px * half, 0, z + pz * half], [x - px * half, 0, z - pz * half], [x - px * half + dx * 0.75, 0, z - pz * half + dz * 0.75], [x + px * half + dx * 0.75, 0, z + pz * half + dz * 0.75]], { ...ASF }); };
  mouth(118 + 4.4, 0, 5, 1, 0, 5); mouth(14, -54.4, 5, 0, -1, 5); mouth(-94.4, 0, 4, -1, 0, 5); mouth(14, 52.4, 4, 0, 1, 5); mouth(230 - 3.4, 0, 5, -1, 0, 4); for (const x of [-18, 0, 18]) { mouth(x, -45.6, 3, 0, 1, 4); mouth(x, 43.6, 3, 0, -1, 4); }
  // Yolların kesişimi: içeride çizgi kalmaz. T kavşakta yalnız bağlanan yolun tarafı açılır
  const cross = (x0, z0, x1, z1) => up(B[0], [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], ASF); cross(9.9, 90.3, 18.1, 97.7); cross(9.9, 145.8, 18.1, 149.75);
  // Yaya geçitleri
  for (const [x, z, along] of [[14, -61, 0], [105, 0, 1], [-80, 0, 1], [14, 59, 0], [14, 87, 0], [14, 101, 0], [14, 142.5, 0]]) if (!along) for (let i = 0; i < 7; i++) G.line([[x - 3.6 + i * 1.2, z - 1.4], [x - 3.6 + i * 1.2, z + 1.4]], 0.55);

  // ---- Pist ----
  const TP = TRACK_LINE.map((p) => [p.x, p.z]); mask.line(TP, H + 1.5, SERT, true); mask.line(TP, H + 9, ACIK, true); const fold = (i, s) => curve[i] * s > 0 && Math.abs(curve[i]) * (H + 0.6) > 0.94, TASF = { c: '#4b4d54', pat: PAT.asphalt, rough: 0.9 };
  for (let i = 0; i < N; i++) { const j = i + 1; up(B[1], [at(out(i, -H)), at(out(i, H)), at(out(j, H)), at(out(j, -H))], TASF); if (Math.abs(curve[i]) * H > 0.9) { const [x, z] = TP[i]; for (let k = 0; k < 24; k++) { const p = (q) => [x + Math.sin(q / 12 * Math.PI) * H, 0, z + Math.cos(q / 12 * Math.PI) * H]; up(B[1], [[x, 0, z], p(k), p(k + 1)], TASF); } }
    for (const s of [-1, 1]) if (!fold(i, s) && !fold((i + 1) % N, s)) { up(B[0], [at(out(i, s * (H - 0.5))), at(out(i, s * (H - 0.32))), at(out(j, s * (H - 0.32))), at(out(j, s * (H - 0.5)))], { c: PAINT, rough: 0.7 }); const bend = Math.abs(curve[i]) > 0.012; if (bend) up(B[0], [at(out(i, s * (H - 0.1))), at(out(i, s * (H + 0.85))), at(out(j, s * (H + 0.85))), at(out(j, s * (H - 0.1)))], { c: i % 2 ? '#c8372c' : '#efe9dc', rough: 0.75 }); } }
  { const g = TRACK_LINE[0], X = (u, v) => [g.x + g.tx * u - g.tz * v, 0, g.z + g.tz * u + g.tx * v]; for (let a = 0; a < 3; a++) for (let k = 0; k < 16; k++) up(B[0], [X(a * 0.8 - 1.2, -H + k * H / 8), X(a * 0.8 - 0.4, -H + k * H / 8), X(a * 0.8 - 0.4, -H + (k + 1) * H / 8), X(a * 0.8 - 1.2, -H + (k + 1) * H / 8)], { c: (a + k) % 2 ? '#f2efe6' : '#1c1e22', rough: 0.7 }); }
  G.floor('asfalt', 7, -87, 21, -83, TASF); void PIER; // pist yolunun ağzı

  const meshes = [];
  return { G, finish() { for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(B[k].build(), groundMaterial(k)); m.name = 'zemin' + k; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = -1 + k * 0.1; scene.add(m); meshes.push(m); } const w = new THREE.Mesh(water.build(), waterMaterial()); w.name = 'su'; w.receiveShadow = true; w.matrixAutoUpdate = false; scene.add(w); meshes.push(w); return meshes; }, dispose() { for (const m of meshes) m.geometry.dispose(); } };
}
