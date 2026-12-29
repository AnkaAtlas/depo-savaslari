// Karakterin birleşik geometrisi. Dinlenme pozu: ayakta, kollar yanda, +z'ye bakar, yaklaşık 1,75 m.
import * as THREE from 'three';
import { GeoBuilder } from './geo.js';
import { mat, ringY, ringZ, rod, PI, sin, cos, rnd } from './kit.js';

const BONE = { pelvis: 0, torso: 1, head: 2, uArmL: 3, fArmL: 4, uArmR: 5, fArmR: 6, thighL: 7, shinL: 8, footL: 9, thighR: 10, shinR: 11, footR: 12, apron: 13 };
const SLOT = { raw: 0, skin: 1, hair: 2, shirt: 3, pants: 4, accent: 5 };
const GROUP = { always: 0, hair: 1, hat: 2, extra: 3, eye: 4, hairTop: 5 }; // hairTop: şapka varken gizlenir
const HAT = { kasket: 1, fotr: 2, bere: 3, baret: 4 }, EXTRA = { biyik: 1, gozluk: 2, onluk: 3 };

const HEAD_SCALE = 1.07;
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const waistW = (x, y) => step(0.93, 1.07, y), neckW = (x, y) => step(1.42, 1.49, y), elbowW = (x, y) => step(1.125, 1.015, y), kneeW = (x, y) => step(0.55, 0.41, y);

// Kafa kesitleri: y, yarı genişlik, yarı derinlik, z kayması
const HEAD = [[1.432, 0.02, 0.026, 0.03], [1.446, 0.058, 0.066, 0.024], [1.485, 0.092, 0.1, 0.014], [1.54, 0.112, 0.12, 0.005], [1.6, 0.12, 0.13, 0], [1.66, 0.115, 0.127, -0.003], [1.705, 0.092, 0.102, -0.005], [1.733, 0.05, 0.056, -0.005], [1.741, 0.006, 0.006, -0.005]];
function headAt(y) { const H = HEAD; if (y <= H[0][0]) return H[0].slice(1); for (let i = 0; i + 1 < H.length; i++) if (y <= H[i + 1][0]) { const t = (y - H[i][0]) / (H[i + 1][0] - H[i][0]); return [1, 2, 3].map((k) => H[i][k] + (H[i + 1][k] - H[i][k]) * t); } return H[H.length - 1].slice(1); }

// Kafayı saran kabuk: hem(açı) alt sınır yüksekliği (açı 0 = ön), th kalınlık
function shell(b, hem, th, m, { rows = 6, n = 16, top = 1.742, minR = 0, flare = 0, lock = 0 } = {}) {
  const rings = [];
  for (let i = 0; i <= rows + 1; i++) {
    const f = Math.min(1, i / rows), inner = i > rows; const ring = [];
    for (let j = 0; j < n; j++) {
      const a = (j / n) * PI * 2, y0 = top + th, h = hem(a); const e = 1 - cos(f * PI * 0.5); const y = y0 + (h - y0) * (0.12 * f + 0.88 * e);
      let [rx, rz, oz] = headAt(Math.max(1.5, Math.min(y - th * 0.75, 1.7405))); const t = inner ? -0.004 : th;
      rx = Math.max(rx, y < 1.6 ? minR : 0) + t + flare * Math.max(0, 1.6 - y); rz = Math.max(rz, y < 1.6 ? minR : 0) + t + flare * Math.max(0, 1.6 - y); const lk = lock * Math.min(1, f * 1.6) * (j % 2 ? 1 : -1); rx += lk; rz += lk; if (i === 0) { rx = rz = 0.004; }
      ring.push([sin(a) * rx, y, oz + cos(a) * rz]);
    }
    rings.push(ring);
  }
  return b.loft(rings, { ...m([0, 0, 0]), caps: false });
}

export function buildBody() {
  const parts = [];
  const add = (bone, slot, fn, { group = 0, value = 0, w = null } = {}) => { const b = new GeoBuilder(); fn(b); parts.push({ g: b.build(), bone, slot, group, value, w }); };
  const white = mat('#ffffff', 0.88), skin = mat('#ffffff', 0.62), hairM = mat('#ffffff', 0.72), pantsM = mat('#ffffff', 0.92);
  const tint = (v, r = 0.88) => mat(new THREE.Color(v, v, v), r); // renk yuvası çarpanı

  // ---- Gövde ----
  const n = 14, T = (y, rx, rz, z = 0) => ringY(y, rx, rz, { n, z, pow: 0.9 });
  add(BONE.pelvis, SLOT.pants, (b) => b.loft([T(0.79, 0.085, 0.075), T(0.82, 0.14, 0.1), T(0.88, 0.152, 0.108), T(0.935, 0.146, 0.103)], pantsM([0, 0, 0])), { w: waistW });
  add(BONE.pelvis, SLOT.raw, (b) => { b.loft([T(0.912, 0.151, 0.108), T(0.914, 0.155, 0.112), T(0.942, 0.154, 0.111), T(0.944, 0.14, 0.1)], { ...mat('#33241b', 0.55)([0, 0, 0]), caps: false }); b.box(0.042, 0.032, 0.008, mat('#d3a244', 0.35, 0.6)([0, 0.928, 0.114], { bevel: 0.004 })); }, { w: waistW });
  add(BONE.pelvis, SLOT.shirt, (b) => {
    b.loft([T(0.93, 0.15, 0.107), T(0.965, 0.155, 0.112), T(1.03, 0.151, 0.109), T(1.12, 0.161, 0.113, 0.002), T(1.22, 0.18, 0.12, 0.004), T(1.31, 0.191, 0.113, 0), T(1.355, 0.182, 0.1, -0.004), T(1.388, 0.142, 0.085, -0.006), T(1.42, 0.07, 0.066, -0.002)], white([0, 0, 0]));
    b.loft([T(1.4, 0.082, 0.072, 0), T(1.452, 0.066, 0.066, 0.002), T(1.448, 0.056, 0.056, 0.002), T(1.41, 0.05, 0.05, 0)], { ...tint(1.12)([0, 0, 0]), caps: false }); // yaka
    b.mirror(() => b.shape([[0.004, 0], [0.052, 0.034], [0.066, 0.012], [0.036, -0.032]], { ...tint(1.12)([0, 1.408, 0.083], { r: [-0.5, 0.25, 0] }) }));
  }, { w: waistW });
  add(BONE.pelvis, SLOT.shirt, (b) => { // düğme patı ve cep
    const pts = [[0.95, 0.113], [1.03, 0.111], [1.12, 0.1165], [1.22, 0.1255], [1.31, 0.1145], [1.375, 0.0915]];
    for (let i = 0; i + 1 < pts.length; i++) { const [y0, z0] = pts[i], [y1, z1] = pts[i + 1]; b.plane(0.026, Math.hypot(y1 - y0, z1 - z0), tint(0.8)([0, (y0 + y1) / 2, (z0 + z1) / 2 + 0.0025], { r: [-Math.atan2(z1 - z0, y1 - y0) * -1, 0, 0] })); }
    b.box(0.062, 0.062, 0.006, tint(0.86)([0.082, 1.235, 0.109], { r: [0, 0.42, 0], bevel: 0.003 }));
  }, { w: waistW });
  add(BONE.pelvis, SLOT.raw, (b) => { for (const [y, z] of [[1.0, 0.1155], [1.09, 0.1185], [1.18, 0.1255], [1.27, 0.1235]]) b.cyl(0.0065, 0.0065, 0.005, mat('#efe6d2', 0.5)([0, y, z + 0.002], { r: [PI / 2, 0, 0], seg: 6 })); }, { w: waistW });
  add(BONE.torso, SLOT.skin, (b) => b.loft([ringY(1.4, 0.05, 0.05, { n: 10 }), ringY(1.45, 0.046, 0.047, { n: 10, z: 0.002 }), ringY(1.505, 0.049, 0.052, { n: 10, z: 0 })], { ...skin([0, 0, 0]), caps: false }), { w: neckW });

  // ---- Kollar, bacaklar ----
  for (const s of [1, -1]) {
    const R = (y, r, z = 0) => ringY(y, r, r * 1.06, { n: 9, x: s * 0.202, z }), up = s > 0 ? BONE.uArmL : BONE.uArmR, lo = up + 1;
    add(up, SLOT.shirt, (b) => { b.loft([ringY(1.386, 0.02, 0.024, { n: 9, x: s * 0.168 }), ringY(1.374, 0.04, 0.045, { n: 9, x: s * 0.179 }), ringY(1.34, 0.0535, 0.062, { n: 9, x: s * 0.193 }), R(1.27, 0.055), R(1.12, 0.0485), R(1.07, 0.048), R(1.03, 0.0475), R(0.995, 0.048)], white([0, 0, 0])); }, { w: elbowW });
    add(lo, SLOT.shirt, (b) => b.loft([R(1.004, 0.047), R(1.0, 0.0535), R(0.968, 0.053), R(0.964, 0.04)], { ...tint(1.1)([0, 0, 0]), caps: false })); // kıvrılmış kol ağzı
    add(lo, SLOT.skin, (b) => {
      b.loft([R(0.99, 0.041), R(0.92, 0.039), R(0.845, 0.029), R(0.815, 0.029)], { ...skin([0, 0, 0]), caps: false });
      b.box(0.04, 0.094, 0.076, skin([s * 0.2, 0.782, 0.004], { bevel: 0.017 })); b.box(0.034, 0.066, 0.068, skin([s * 0.194, 0.72, 0.008], { r: [0, 0, -s * 0.22], bevel: 0.015 }));
      b.box(0.027, 0.058, 0.026, skin([s * 0.192, 0.772, 0.047], { r: [-0.55, 0, 0], bevel: 0.011 }));
    });
    const L = (y, rx, rz = rx * 1.08, z = 0) => ringY(y, rx, rz, { n: 9, x: s * 0.088, z }), th = s > 0 ? BONE.thighL : BONE.thighR;
    add(th, SLOT.pants, (b) => b.loft([L(0.92, 0.05, 0.07), L(0.88, 0.075, 0.092), L(0.8, 0.081, 0.093), L(0.68, 0.073, 0.082), L(0.56, 0.064, 0.071), L(0.48, 0.06, 0.066, 0.002), L(0.4, 0.058, 0.064, -0.002), L(0.27, 0.055, 0.062, -0.004), L(0.13, 0.052, 0.062, 0.002), L(0.105, 0.054, 0.066, 0.004)], pantsM([0, 0, 0])), { w: kneeW });
    add(th + 1, SLOT.pants, (b) => b.loft([L(0.128, 0.053, 0.064, 0.003), L(0.126, 0.058, 0.07, 0.003), L(0.098, 0.058, 0.071, 0.004), L(0.096, 0.045, 0.055, 0.004)], { ...tint(0.82)([0, 0, 0]), caps: false }));
    add(th + 2, SLOT.raw, (b) => {
      const Z = (z, rx, h, y0 = 0.02) => ringZ(z, rx, h / 2, { n: 8, pow: 0.75, x: s * 0.09, y: y0 + h / 2, ph: PI / 8 }), shoe = mat('#4a3022', 0.5);
      b.loft([Z(-0.078, 0.026, 0.06), Z(-0.07, 0.04, 0.095), Z(-0.02, 0.046, 0.105), Z(0.035, 0.047, 0.092), Z(0.09, 0.051, 0.066), Z(0.14, 0.047, 0.054), Z(0.172, 0.026, 0.036)], shoe([0, 0, 0]));
      const S = (y, k) => [[-0.086, 0.024], [-0.05, 0.044], [0.03, 0.047], [0.1, 0.054], [0.155, 0.044], [0.182, 0.018]]; const sole = (y, k) => { const h = S(); return [...h, ...h.slice().reverse().map(([z, w]) => [z, -w])].map(([z, w]) => [s * 0.09 + w * k, y, 0.047 + (z - 0.047) * k]); };
      b.loft([sole(0, 0.97), sole(0.024, 1.03)], mat('#241a15', 0.85)([0, 0, 0]));
    });
  }

  // ---- Baş ----
  add(BONE.head, SLOT.skin, (b) => {
    b.loft(HEAD.map(([y, rx, rz, z]) => ringY(y, rx, rz, { n: 14, z, pow: 0.94 })), skin([0, 0, 0]));
    b.mirror(() => b.sphere(0.03, skin([0.12, 1.585, -0.006], { s: [0.42, 1, 0.72], seg: 7, seg2: 5, r: [0, -0.3, 0] })));
    b.loft([ringY(1.553, 0.008, 0.006, { n: 6, z: 0.135 }), ringY(1.56, 0.019, 0.017, { n: 6, z: 0.138 }), ringY(1.575, 0.015, 0.019, { n: 6, z: 0.135 }), ringY(1.612, 0.007, 0.009, { n: 6, z: 0.127 })], tint(0.97, 0.6)([0, 0, 0])); // burun
  });
  add(BONE.head, SLOT.raw, (b) => b.mirror(() => { b.sphere(0.0215, mat('#fbf7ef', 0.35)([0.046, 1.603, 0.1165], { s: [0.92, 1, 0.42], seg: 9, seg2: 4, r: [0, 0.36, 0] })); b.sphere(0.0135, mat('#2a1c16', 0.25)([0.0455, 1.602, 0.1225], { s: [0.95, 1.08, 0.5], seg: 7, seg2: 3, r: [0, 0.3, 0] })); b.sphere(0.0038, mat('#ffffff', 0.2, 0, 0.5)([0.0495, 1.608, 0.1298], { seg: 4, seg2: 3 })); }), { group: GROUP.eye });
  add(BONE.head, SLOT.hair, (b) => b.mirror(() => b.box(0.044, 0.0095, 0.011, hairM([0.047, 1.64, 0.1215], { r: [0, 0.36, -0.07], bevel: 0.004 }))));
  add(BONE.head, SLOT.raw, (b) => b.tube([[-0.024, 1.519, 0.1165], [-0.012, 1.513, 0.1205], [0.012, 1.513, 0.1205], [0.024, 1.519, 0.1165]], 0.0038, mat('#8c3f34', 0.6)([0, 0, 0], { seg: 5, seg2: 4 })));

  // ---- Saç ---- (açı 0 = ön, PI = ense)
  const back = (a) => (1 - cos(a)) / 2, side = (a) => Math.abs(sin(a));
  const hemShort = (a) => 1.672 - 0.05 * step(0.18, 0.5, back(a)) - 0.115 * step(0.55, 0.95, back(a)) - 0.02 * step(0.8, 1, side(a));
  add(BONE.head, SLOT.hair, (b) => shell(b, hemShort, 0.014, hairM), { group: GROUP.hair, value: 1 });
  add(BONE.head, SLOT.hair, (b) => { for (let i = 0; i < 4; i++) b.capsule(0.017, 0.07, hairM([-0.045 + i * 0.03, 1.703 + 0.008 * sin(i * 2), 0.098 - 0.004 * i], { r: [0.35, 0, 1.25 - i * 0.12], seg: 5 })); }, { group: GROUP.hairTop, value: 1 });
  add(BONE.head, SLOT.hair, (b) => shell(b, (a) => hemShort(a) - 0.012, 0.018, hairM), { group: GROUP.hair, value: 2 });
  add(BONE.head, SLOT.hair, (b) => {
    const r = rnd(7); for (let i = 0; i < 17; i++) { const u = i / 17, a = i * 2.4, e = 0.15 + 1.2 * u; const x = sin(a) * sin(e) * 0.112, z = cos(a) * sin(e) * 0.122 - 0.004, y = 1.605 + cos(e) * 0.128; if (z > 0.08 && y < 1.67) continue; const t = 0.45 + r() * 0.3; b.cone(0.05, 0.12, hairM([x * 1.13, y + 0.02, z * 1.13], { r: [cos(a) * e * 0.8 + t * 0.9, 0, -sin(a) * e * 0.8 - 0.55 + (r() - 0.5) * 0.3], seg: 6, s: [1.25, 1, 0.8] })); }
  }, { group: GROUP.hairTop, value: 2 });
  add(BONE.head, SLOT.hair, (b) => {
    shell(b, (a) => 1.69 - 0.24 * step(0.2, 0.42, back(a)) - 0.05 * step(0.5, 1, back(a)) + (Math.round((a / PI) * 11) % 2 ? -0.018 : 0.012) * step(0.3, 0.5, back(a)), 0.015, hairM, { rows: 7, n: 22, minR: 0.108, flare: -0.02, lock: 0.0055 });
    b.mirror(() => b.loft([ringY(1.722, 0.02, 0.016, { n: 6, x: 0.022, z: 0.075 }), ringY(1.69, 0.044, 0.02, { n: 6, x: 0.055, z: 0.103 }), ringY(1.64, 0.022, 0.032, { n: 6, x: 0.109, z: 0.07 }), ringY(1.55, 0.02, 0.04, { n: 6, x: 0.121, z: 0.05 }), ringY(1.475, 0.02, 0.034, { n: 6, x: 0.112, z: 0.04 }), ringY(1.44, 0.006, 0.01, { n: 6, x: 0.1, z: 0.035 })], hairM([0, 0, 0])));
  }, { group: GROUP.hair, value: 3 });
  add(BONE.head, SLOT.hair, (b) => { shell(b, (a) => hemShort(a) - 0.012 * back(a), 0.013, hairM); b.sphere(0.054, hairM([0, 1.635, -0.16], { s: [1, 0.95, 0.9], seg: 9, seg2: 6 })); b.torus(0.03, 0.009, tint(0.6)([0, 1.63, -0.126], { r: [0.15, 0, 0], seg: 9, seg2: 4 })); }, { group: GROUP.hair, value: 4 });

  // ---- Şapkalar ----
  const H = (y, rx, rz, z = 0, o = {}) => ringY(y, rx, rz, { n: 13, z, ...o });
  const tweed = mat('#6f6455', 0.95), tweedD = mat('#5a5145', 0.95);
  add(BONE.head, SLOT.raw, (b) => {
    b.loft([H(1.652, 0.128, 0.14, -0.004), H(1.655, 0.138, 0.15, -0.004), H(1.69, 0.152, 0.168, 0.002), H(1.722, 0.146, 0.166, 0.01), H(1.748, 0.11, 0.13, 0.008), H(1.76, 0.04, 0.05, 0)], tweed([0, 0, 0]));
    b.loft([[0.0, 1], [0.35, 1], [0.7, 0.94], [1, 0.62]].map(([t, w]) => ringZ(0.118 + t * 0.082, 0.118 * w, 0.009 - t * 0.003, { n: 8, y: 1.67 - t * 0.022 })), tweedD([0, 0, 0])); b.sphere(0.012, tweedD([0, 1.763, 0], { s: [1, 0.5, 1], seg: 6, seg2: 4 }));
  }, { group: GROUP.hat, value: HAT.kasket });
  add(BONE.head, SLOT.raw, (b) => {
    const felt = mat('#5b4a3c', 0.92), W = (y, rx, rz, d) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * PI * 2; return [sin(a) * rx, y + 0.016 * Math.abs(sin(a)) ** 2 * d - 0.012 * Math.max(0, cos(a)) * d, cos(a) * rz]; });
    b.loft([W(1.662, 0.12, 0.13, 0), W(1.655, 0.2, 0.215, 1), W(1.662, 0.203, 0.218, 1), W(1.668, 0.13, 0.14, 0)], { ...felt([0, 0, 0]), caps: false });
    b.loft([H(1.655, 0.134, 0.146), H(1.705, 0.13, 0.143), H(1.765, 0.118, 0.138, 0, { pow: 0.9 }), H(1.788, 0.095, 0.12), H(1.776, 0.03, 0.09)], felt([0, 0, 0])); b.loft([H(1.664, 0.137, 0.149), H(1.666, 0.139, 0.151), H(1.694, 0.137, 0.149), H(1.696, 0.13, 0.142)], { ...mat('#2a211c', 0.6)([0, 0, 0]), caps: false });
  }, { group: GROUP.hat, value: HAT.fotr });
  add(BONE.head, SLOT.accent, (b) => {
    b.loft([H(1.645, 0.13, 0.142, -0.004), H(1.69, 0.137, 0.15, -0.006), H(1.735, 0.12, 0.13, -0.012), H(1.77, 0.08, 0.088, -0.018), H(1.785, 0.03, 0.034, -0.02)], white([0, 0, 0]));
    b.loft([H(1.632, 0.128, 0.14, -0.004), H(1.634, 0.142, 0.154, -0.004), H(1.68, 0.145, 0.157, -0.005), H(1.684, 0.134, 0.146, -0.005)], { ...tint(0.78, 0.95)([0, 0, 0]), caps: false }); b.sphere(0.032, tint(1.15, 0.95)([0, 1.803, -0.022], { seg: 7, seg2: 5 }));
  }, { group: GROUP.hat, value: HAT.bere });
  add(BONE.head, SLOT.raw, (b) => {
    const y = mat('#f0b429', 0.35), yd = mat('#d99a1c', 0.4); b.loft([H(1.655, 0.142, 0.154), H(1.7, 0.142, 0.156, 0), H(1.745, 0.122, 0.136), H(1.78, 0.08, 0.092), H(1.794, 0.02, 0.024)], y([0, 0, 0]));
    b.loft([H(1.652, 0.135, 0.146), H(1.65, 0.158, 0.186, 0.016), H(1.659, 0.16, 0.189, 0.016), H(1.668, 0.142, 0.155)], { ...yd([0, 0, 0]), caps: false });
    for (const x of [-0.042, 0, 0.042]) b.tube([[x, 1.68, 0.15], [x, 1.755, 0.115], [x, 1.8 - Math.abs(x) * 0.25, 0], [x, 1.755, -0.115], [x, 1.68, -0.15]], 0.01, yd([0, 0, 0], { seg: 7, seg2: 3 }));
  }, { group: GROUP.hat, value: HAT.baret });

  // ---- Ekler ----
  add(BONE.head, SLOT.hair, (b) => b.mirror(() => b.tube([[0.001, 1.541, 0.137], [0.02, 1.537, 0.134], [0.04, 1.528, 0.121], [0.052, 1.532, 0.108]], 0.0105, hairM([0, 0, 0], { seg: 6, seg2: 5 }))), { group: GROUP.extra, value: EXTRA.biyik });
  add(BONE.head, SLOT.raw, (b) => { const f = mat('#2b1f1a', 0.35); b.mirror(() => { b.torus(0.03, 0.0042, f([0.046, 1.6, 0.139], { r: [0, 0.22, 0], seg: 12, seg2: 3 })); rod(b, [0.074, 1.606, 0.133], [0.118, 1.607, 0.105], 0.003, f, 4); rod(b, [0.118, 1.607, 0.106], [0.127, 1.6, -0.01], 0.003, f, 4); }); b.box(0.026, 0.005, 0.005, f([0, 1.606, 0.146])); }, { group: GROUP.extra, value: EXTRA.gozluk });
  const canvas = mat('#35594d', 0.95), canvasD = mat('#294840', 0.95), strap = mat('#8a5a34', 0.8);
  const front = (y, rx, rz, z, a0, off) => Array.from({ length: 9 }, (_, i) => { const a = -a0 + (i / 8) * a0 * 2; return [sin(a) * (rx + off), y, z + cos(a) * (rz + off)]; });
  const sheet = (b, rows, m) => { // ince önlük kumaşı: ön ve arka yüz
    const f = rows.map((r) => [...r, ...r.slice().reverse().map(([x, y, z]) => [x * 0.985, y, z - 0.006])]); b.loft(f, { ...m([0, 0, 0]), caps: false });
  };
  add(BONE.pelvis, SLOT.raw, (b) => {
    sheet(b, [front(0.885, 0.153, 0.11, 0, 1.35, 0.012), front(0.97, 0.156, 0.113, 0, 1.3, 0.012), front(1.06, 0.153, 0.11, 0, 1.0, 0.012), front(1.15, 0.165, 0.115, 0.002, 0.72, 0.012), front(1.27, 0.18, 0.118, 0.002, 0.62, 0.012)], canvas);
    b.mirror(() => b.tube([[0.1, 1.27, 0.108], [0.09, 1.36, 0.09], [0.066, 1.43, 0.045], [0.05, 1.45, -0.03], [0, 1.448, -0.062]], 0.007, strap([0, 0, 0], { seg: 8, seg2: 3 })));
    b.loft([ringY(0.955, 0.158, 0.115, { n: 14, pow: 0.9 }), ringY(0.957, 0.168, 0.126, { n: 14, pow: 0.9 }), ringY(0.978, 0.168, 0.126, { n: 14, pow: 0.9 }), ringY(0.98, 0.155, 0.112, { n: 14, pow: 0.9 })], { ...strap([0, 0, 0]), caps: false });
  }, { group: GROUP.extra, value: EXTRA.onluk, w: waistW });
  add(BONE.apron, SLOT.raw, (b) => { sheet(b, [front(0.9, 0.152, 0.11, 0, 1.35, 0.013), front(0.8, 0.158, 0.118, 0, 1.3, 0.014), front(0.7, 0.162, 0.122, 0.002, 1.2, 0.016), front(0.6, 0.165, 0.124, 0.004, 1.15, 0.018)], canvas); b.box(0.15, 0.085, 0.006, canvasD([0, 0.79, 0.137], { bevel: 0.003 })); }, { group: GROUP.extra, value: EXTRA.onluk });

  // ---- Birleştir ----
  let nv = 0, ni = 0; for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Uint8Array(nv * 4), part = new Uint8Array(nv * 4), idx = new Uint16Array(ni); let v = 0, k = 0;
  for (const { g, bone, slot, group, value, w } of parts) {
    const P = g.attributes.position.array, c = g.attributes.position.count; pos.set(P, v * 3);
    if (bone === BONE.head) for (let i = v * 3; i < (v + c) * 3; i += 3) { pos[i] *= HEAD_SCALE; pos[i + 1] = 1.43 + (pos[i + 1] - 1.43) * HEAD_SCALE; pos[i + 2] *= HEAD_SCALE; } nor.set(g.attributes.normal.array, v * 3); col.set(g.attributes.color.array, v * 3); pbr.set(g.attributes.aPbr.array, v * 4);
    for (let i = 0; i < c; i++) { const q = (v + i) * 4; part[q] = bone; part[q + 1] = slot; part[q + 2] = group; part[q + 3] = value; pbr[q + 3] = w ? Math.round(255 * w(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])) : 0; }
    for (const i of g.index.array) idx[k++] = i + v; v += c; g.dispose();
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4, true)); out.setAttribute('aPart', new THREE.BufferAttribute(part, 4)); out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
