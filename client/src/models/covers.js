// Kapalı eşya örtüleri: 1x1x1 birim küp, taban merkezli. Dünya tarafı dims ile ölçekler.
import { C, W, K, mat, cloth, rod, text, rnd, PI, TAU, sin, cos } from './kit.js';

export const COVERS = {
  box(b) { // karton koli: bant, kapak aralığı, yön okları, kırılacak eşya etiketi
    const k = mat('#c79c66', 0.93), d = mat('#a97f4e', 0.95), t = mat('#e0c188', 0.5), ink = mat('#6b4a2a', 0.95);
    b.box(0.985, 0.975, 0.985, k([0, 0.4875, 0], { bevel: 0.014 })); for (const s of [-1, 1]) b.box(0.99, 0.016, 0.486, k([0, 0.985, s * 0.248], { r: [s * -0.012, 0, 0], bevel: 0.005 })); b.box(0.992, 0.004, 0.012, d([0, 0.9795, 0]));
    b.box(0.996, 0.0035, 0.1, t([0, 0.9945, 0])); b.mirror(() => b.box(0.003, 0.2, 0.1, t([0.4945, 0.892, 0])));
    for (const z of [1, -1]) { b.push([0, 0, 0], [0, z > 0 ? 0 : PI, 0]); for (const x of [0.24, 0.36]) { b.shape([[-0.016, 0], [0.016, 0], [0.016, 0.09], [0.042, 0.09], [0, 0.15], [-0.042, 0.09], [-0.016, 0.09]], ink([x, 0.14, 0.4945])); } b.plane(0.2, 0.012, ink([0.3, 0.115, 0.4945])); b.plane(0.3, 0.17, C.paper([-0.23, 0.68, 0.4945])); for (let i = 0; i < 4; i++) b.plane(0.22 - (i % 2) * 0.07, 0.014, ink([-0.245 - (i % 2) * 0.03, 0.735 - i * 0.034, 0.4957])); b.plane(0.17, 0.09, C.red([-0.26, 0.2, 0.4945], { r: [0, 0, 0.06] })); b.shape([[-0.02, 0.03], [0.02, 0.03], [0.014, 0], [0.004, -0.006], [0.004, -0.024], [0.016, -0.03], [-0.016, -0.03], [-0.004, -0.024], [-0.004, -0.006], [-0.014, 0]], C.white([-0.26, 0.2, 0.4957], { r: [0, 0, 0.06] })); b.pop(); }
    b.plane(0.06, 0.3, d([-0.44, 0.35, 0.4942], { r: [0, 0, 0.04] })); b.mirror(() => { b.box(0.004, 0.05, 0.17, mat('#5b4025', 1)([0.4935, 0.62, 0])); });
  },
  crate(b) { // ahşap sandık: aralıklı tahtalar, köşe kuşakları, çapraz
    const a = W.pine, c = mat('#c79b60', 0.82), f = W.oak, r = rnd(9); b.box(0.93, 0.96, 0.93, mat('#4a3420', 0.98)([0, 0.485, 0]));
    for (let f2 = 0; f2 < 4; f2++) { b.push([0, 0, 0], [0, (f2 * PI) / 2, 0]); for (let i = 0; i < 5; i++) b.box(0.955, 0.176, 0.022, (r() > 0.5 ? a : c)([0, 0.105 + i * 0.198, 0.472])); b.mirror(() => b.box(0.105, 0.99, 0.026, f([0.445, 0.5, 0.487], { bevel: 0.007 }))); b.box(0.79, 0.1, 0.024, f([0, 0.06, 0.486])); b.box(0.79, 0.1, 0.024, f([0, 0.94, 0.486])); b.box(1.06, 0.095, 0.02, f([0, 0.5, 0.484], { r: [0, 0, f2 % 2 ? -0.785 : 0.785], bevel: 0.006 })); for (const x of [-0.445, 0.445]) for (const y of [0.06, 0.94]) b.plane(0.022, 0.022, K.gun([x, y, 0.5005])); b.pop(); }
    for (let i = 0; i < 5; i++) b.box(0.985, 0.022, 0.18, (i % 2 ? a : c)([0, 0.978, -0.396 + i * 0.198])); b.mirror(() => b.box(0.09, 0.02, 0.99, f([0.4, 0.99, 0], { bevel: 0.006 })));
  },
  tarp(b) { // branda: üstte eşya çıkıntıları, yanlarda dökülen kıvrımlar, halat
    const t = mat('#4d7c86', 0.9), n = 36, R = 9, rings = []; const hill = (x, z) => 0.045 * Math.exp(-((x - 0.17) ** 2 + (z + 0.1) ** 2) * 18) + 0.03 * Math.exp(-((x + 0.22) ** 2 + (z - 0.16) ** 2) * 26);
    const sq = (a, p) => { const c = cos(a), s = sin(a), q = (Math.abs(c) ** p + Math.abs(s) ** p) ** (-1 / p); return [c * q, s * q]; };
    for (let i = 0; i < R; i++) { const u = i / (R - 1); rings.push(Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, [cx, cz] = sq(a, 5); if (u < 0.45) { const k = (u / 0.45) * 0.41 + 0.004, x = cx * k, z = cz * k; return [x, 0.93 + hill(x, z) - 0.05 * (u / 0.45) ** 3, z]; } const v = (u - 0.45) / 0.55, fold = sin(j * 2.095 + 0.4) * 0.5 + sin(j * 1.05 + 1.3) * 0.5; const k = 0.42 + 0.028 * v + 0.034 * v * fold + (v > 0.3 && v < 0.5 ? -0.012 : 0); return [cx * k, Math.max(0, 0.875 * (1 - v ** 1.15) + (v > 0.95 ? 0.014 * (1 + fold) : 0)), cz * k]; })); }
    b.loft(rings, { ...t([0, 0, 0]), caps: false }); b.loft([rings[0], rings[0].map(([x, y, z]) => [x * 0.1, y + 0.0005, z * 0.1])], { ...t([0, 0, 0]), caps: false });
    const rope = mat('#d9c08a', 0.95), loop = (y, k) => Array.from({ length: 28 }, (_, j) => { const [x, z] = sq((j / 28) * TAU, 5); return [x * k, y + 0.012 * sin(j * 1.7), z * k]; }); b.tube(loop(0.5, 0.452), 0.0085, rope([0, 0, 0], { closed: true, seg: 40, seg2: 4 })); b.sphere(0.022, rope([0.08, 0.5, 0.458], { seg: 6, seg2: 4 })); b.tube([[0.08, 0.5, 0.465], [0.1, 0.4, 0.48], [0.085, 0.31, 0.478]], 0.0075, rope([0, 0, 0], { seg: 6, seg2: 4 })); b.tube([[0.08, 0.5, 0.465], [0.045, 0.42, 0.482], [0.05, 0.35, 0.48]], 0.0075, rope([0, 0, 0], { seg: 6, seg2: 4 }));
    b.push([-0.2, 0.68, 0.0]); b.box(0.13, 0.12, 0.004, mat('#5f929c', 0.9)([0, 0, 0.44], { r: [-0.03, 0, 0.12], bevel: 0.0015 })); b.pop();
  },
};
