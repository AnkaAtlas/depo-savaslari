// Model kitaplığının ortak parçaları: malzeme kısaltmaları ve sık kullanılan küçük şekiller.
// Kullanım: b.box(1, .1, 1, W.oak([0, .5, 0], { bevel: .01 }))
import * as THREE from 'three';
import { GeoBuilder, bakeAO } from './geo.js';
export { ringX, ringY, ringZ } from './geo.js';

export const mat = (c, rough = 0.8, metal = 0, glow = 0) => { const f = (p, o) => ({ c, rough, metal, glow, p, ...o }); f.c = c; return f; };
export const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;

export const W = { oak: mat('#b07a45', 0.7), honey: mat('#c98f4e', 0.62), pine: mat('#d9b27a', 0.78), walnut: mat('#6e4128', 0.55), mahog: mat('#7d3420', 0.45), dark: mat('#43291b', 0.6), ebony: mat('#241a16', 0.5), grey: mat('#8d7a66', 0.92) };
export const K = {
  brass: mat('#d3a244', 0.3, 0.72), gold: mat('#efbb3c', 0.24, 0.75), copper: mat('#cd6f3e', 0.32, 0.7), silver: mat('#d5d9dc', 0.26, 0.7), steel: mat('#9aa3aa', 0.38, 0.65),
  iron: mat('#4a4f55', 0.55, 0.5), chrome: mat('#dfe5e8', 0.14, 0.8), gun: mat('#33383d', 0.42, 0.45), bronze: mat('#8a6434', 0.38, 0.65), tin: mat('#a9adab', 0.5, 0.5), rust: mat('#9a5430', 0.92, 0.12),
};
export const C = { black: mat('#1d1e21', 0.55), rubber: mat('#26272a', 0.92), white: mat('#f1ece0', 0.6), cream: mat('#ead9b8', 0.65), paper: mat('#f0e6cf', 0.95), grey: mat('#8b8d8c', 0.7), red: mat('#c23b2c', 0.5), blue: mat('#2f64a3', 0.5), green: mat('#3f8a57', 0.55), yellow: mat('#e8b130', 0.5), card: mat('#c39a68', 0.92) };
export const cloth = (c) => mat(c, 0.95);
export const paint = (c, r = 0.38) => mat(c, r, 0.08);
export const glow = (c, g = 0.8) => mat(c, 0.5, 0, g);

export const circle = (r, n = 16, x = 0, y = 0, ry = r) => Array.from({ length: n }, (_, i) => [x + cos((i / n) * TAU) * r, y + sin((i / n) * TAU) * ry]);
export const star = (n, R, r, x = 0, y = 0, a0 = PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + (i / (n * 2)) * TAU, q = i % 2 ? r : R; return [x + cos(a) * q, y + sin(a) * q]; });
export const mirrorPts = (half) => [...half, ...half.slice().reverse().filter((p) => Math.abs(p[0]) > 1e-6).map(([x, y]) => [-x, y])];
export const rnd = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

// İki nokta arasında silindir (çubuk)
export function rod(b, a, q, r, m, seg = 6, r2 = r) {
  const d = [q[0] - a[0], q[1] - a[1], q[2] - a[2]], L = Math.hypot(...d); if (L < 1e-6) return b;
  // +y'yi d yönüne çeviren Euler (XYZ): önce z sonra x
  const rz = -Math.asin(Math.max(-1, Math.min(1, d[0] / L))), rx = Math.atan2(d[2], d[1]);
  return b.cyl(r2, r, L, m([(a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2], { r: [rx, 0, rz], seg, open: seg < 5 })); // çok ince çubukta kapak gereksiz
}
// Kapalı çokgeni Catmull-Rom ile yumuşatır (n: kenar başına parça)
export function smooth(pts, n = 3) {
  const L = pts.length, out = []; for (let i = 0; i < L; i++) { const [a, b, c, d] = [pts[(i + L - 1) % L], pts[i], pts[(i + 1) % L], pts[(i + 2) % L]]; for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); } } return out;
}
// Torna ayak: aşağı incelen, bilezikli
export const leg = (b, x, z, h, r, m, y = 0, seg = 8) => b.turn([[0, 0], [r * 0.55, 0], [r * 0.6, h * 0.04], [r, h * 0.72], [r * 0.72, h * 0.76], [r * 1.1, h * 0.82], [r * 1.1, h]], m([x, y, z], { seg }));
export const legs4 = (b, x, z, h, r, m, y = 0) => { for (const i of [-1, 1]) for (const j of [-1, 1]) leg(b, i * x, j * z, h, r, m, y); };
export const knob = (b, p, r, m, rot = [PI / 2, 0, 0]) => b.turn([[r * 0.45, 0], [r * 0.45, r * 0.6], [r, r * 0.9], [r * 0.95, r * 1.5], [0, r * 1.8]], m(p, { r: rot, seg: 8 }));
// Pahlı silindir (y ekseni, taban y=0)
export const puck = (b, r, h, m, p, o = {}) => { const v = o.v ?? Math.min(r, h) * 0.18; return b.turn([[0, 0], [r - v, 0], [r, v], [r, h - v], [r - v, h], [0, h]], m(p, { seg: 16, crease: 0.9, ...o })); };
// Açık kap (iç yüzlü): taban y=0
export const cup = (b, rb, rt, h, t, m, p, o = {}) => b.turn([[0, 0], [rb, 0], [rt, h], [rt - t, h], [rb - t, t], [0, t]], m(p, { seg: 14, ...o }));

// Köşeleri oynatılmış küre: taş (flat) ya da yaprak yığını. Aynı köşe aynı miktarda oynar, yüzey yırtılmaz.
export function lump(b, r, m, { detail = 1, amp = 0.22, seed = 1, flat = true, cut = -1 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detail), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = sin(Math.round(x * 50) * 12.99 + Math.round(y * 50) * 78.23 + Math.round(z * 50) * 37.7 + seed * 9.1) * 43758.55, k = r * (1 + ((h - Math.floor(h)) * 2 - 1) * amp); P.setXYZ(i, x * k, Math.max(cut * r, y * k), z * k); }
  if (flat) g.computeVertexNormals(); return b.geom(g, m);
}

// Kurucuyu çalıştırır, dims içine oturtur (yalnız küçültür), tabanı 0'a çeker, yumuşak gölgeyi pişirir.
export function finish(fn, { dims = null, center = true, ground = true, ao = 0.55, res = 30 } = {}) {
  const b = new GeoBuilder(); fn(b); const g = b.build();
  let { min, max } = g.boundingBox; const size = [max.x - min.x, max.y - min.y, max.z - min.z];
  if (dims) { const s = Math.min(1, ...size.map((v, i) => (dims[i] * 0.999) / v)); g.userData.fit = s; g.userData.raw = size; if (s < 1) g.scale(s, s, s); }
  g.computeBoundingBox(); ({ min, max } = g.boundingBox);
  if (center || ground) g.translate(center ? -(min.x + max.x) / 2 : 0, ground ? -min.y : 0, center ? -(min.z + max.z) / 2 : 0);
  if (ao) bakeAO(g, { strength: ao, res, ground });
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

// Basit çizgi yazı tipi (büyük harf). Her vuruş düz bir şerittir (2 üçgen), +z'ye bakar.
const oval = [[0.5, 1], [0.15, 0.9], [0, 0.65], [0, 0.35], [0.15, 0.1], [0.5, 0], [0.85, 0.1], [1, 0.35], [1, 0.65], [0.85, 0.9], [0.5, 1]], cee = [[1, 0.82], [0.75, 1], [0.3, 1], [0, 0.7], [0, 0.3], [0.3, 0], [0.75, 0], [1, 0.18]], ess = [[0.95, 0.85], [0.7, 1], [0.25, 1], [0, 0.8], [0.1, 0.58], [0.9, 0.42], [1, 0.2], [0.75, 0], [0.25, 0], [0.03, 0.15]];
const FONT = {
  A: [[[0, 0], [0.5, 1], [1, 0]], [[0.2, 0.36], [0.8, 0.36]]], B: [[[0, 0], [0, 1], [0.7, 1], [0.9, 0.78], [0.7, 0.53], [0, 0.53]], [[0.7, 0.53], [1, 0.28], [0.75, 0], [0, 0]]], C: [cee], Ç: [cee, [[0.5, 0], [0.5, -0.22]]], D: [[[0, 0], [0, 1], [0.6, 1], [1, 0.65], [1, 0.35], [0.6, 0], [0, 0]]], E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.52], [0.8, 0.52]]], F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.52], [0.8, 0.52]]], G: [[...cee, [1, 0.45], [0.55, 0.45]]], H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]], I: [[[0.5, 0], [0.5, 1]]], İ: [[[0.5, 0], [0.5, 0.92]], [[0.5, 1.12], [0.5, 1.28]]], K: [[[0, 0], [0, 1]], [[1, 1], [0, 0.42]], [[0.3, 0.6], [1, 0]]], L: [[[0, 1], [0, 0], [0.9, 0]]], M: [[[0, 0], [0, 1], [0.5, 0.35], [1, 1], [1, 0]]], N: [[[0, 0], [0, 1], [1, 0], [1, 1]]], O: [oval], Ö: [oval, [[0.28, 1.15], [0.28, 1.28]], [[0.72, 1.15], [0.72, 1.28]]], P: [[[0, 0], [0, 1], [0.75, 1], [1, 0.75], [0.75, 0.48], [0, 0.48]]], R: [[[0, 0], [0, 1], [0.75, 1], [1, 0.76], [0.75, 0.5], [0, 0.5]], [[0.5, 0.5], [1, 0]]], S: [ess], Ş: [ess, [[0.5, 0], [0.5, -0.22]]], T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]], U: [[[0, 1], [0, 0.3], [0.25, 0], [0.75, 0], [1, 0.3], [1, 1]]], Ü: [[[0, 1], [0, 0.3], [0.25, 0], [0.75, 0], [1, 0.3], [1, 1]], [[0.28, 1.15], [0.28, 1.28]], [[0.72, 1.15], [0.72, 1.28]]], V: [[[0, 1], [0.5, 0], [1, 1]]], Y: [[[0, 1], [0.5, 0.5], [1, 1]], [[0.5, 0.5], [0.5, 0]]], Z: [[[0, 1], [1, 1], [0, 0], [1, 0]]], '-': [[[0.1, 0.45], [0.9, 0.45]]],
  3: [[[0, 1], [0.95, 1], [0.45, 0.6], [0.95, 0.4], [0.9, 0.1], [0.5, 0], [0, 0.1]]], 6: [[[0.85, 1], [0.3, 0.75], [0, 0.35], [0.2, 0], [0.8, 0], [1, 0.3], [0.75, 0.55], [0.1, 0.45]]], 8: [[[0.5, 0.52], [0.08, 0.75], [0.5, 1], [0.92, 0.75], [0.5, 0.52], [0, 0.25], [0.5, 0], [1, 0.25], [0.5, 0.52]]], 9: [[[0.15, 0], [0.7, 0.25], [1, 0.65], [0.8, 1], [0.2, 1], [0, 0.7], [0.25, 0.45], [0.9, 0.55]]],
  0: [oval], 1: [[[0.2, 0.75], [0.55, 1], [0.55, 0]]], 2: [[[0, 0.8], [0.3, 1], [0.75, 1], [1, 0.75], [0, 0], [1, 0]]], 4: [[[0.75, 0], [0.75, 1], [0, 0.3], [1, 0.3]]], 5: [[[0.95, 1], [0.1, 1], [0.05, 0.55], [0.7, 0.6], [1, 0.3], [0.7, 0], [0, 0.08]]], 7: [[[0, 1], [1, 1], [0.35, 0]]],
};
// Ortalanmış yazı: p merkez, h harf yüksekliği. o: w (harf eni/h), sw (vuruş kalınlığı/h), r
export function text(b, str, p, h, m, o = {}) {
  const w = h * (o.w ?? 0.62), sw = h * (o.sw ?? 0.17), gap = h * (o.gap ?? 0.3), adv = (c) => (c === ' ' ? w * 0.6 : 'Iİ'.includes(c) ? w * 0.35 : w); let L = -gap; for (const c of str) L += adv(c) + gap; let x = -L / 2; b.push(p, o.r ?? [0, 0, 0]);
  for (const c of str) { const a = adv(c); for (const line of FONT[c] ?? []) for (let i = 0; i + 1 < line.length; i++) { const ox = 'Iİ'.includes(c) ? x + a / 2 - w / 2 : x, [x0, y0] = [ox + line[i][0] * w, (line[i][1] - 0.5) * h], [x1, y1] = [ox + line[i + 1][0] * w, (line[i + 1][1] - 0.5) * h], l = Math.hypot(x1 - x0, y1 - y0); b.plane(l + sw * 0.75, sw, m([(x0 + x1) / 2, (y0 + y1) / 2, i * 0.0002], { r: [0, 0, Math.atan2(y1 - y0, x1 - x0)] })); } x += a + gap; }
  return b.pop();
}
