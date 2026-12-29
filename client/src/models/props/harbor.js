// Liman: konteyner, rıhtım vinci, baba, deniz feneri, kayık. Uzun eksen z, ön yüz +z.
import { W, K, C, mat, paint, glow, rod, text, circle, PI, TAU, sin, cos, ringZ, ringY } from '../kit.js';

const shade = (c, k) => { const n = parseInt(c.slice(1), 16), f = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k))).toString(16).padStart(2, '0'); return '#' + f(16) + f(8) + f(0); };
// Oluklu yüzey: tek parça zikzak şerit (kutu kutu değil), +z'ye bakar, genişlik w, yükseklik h
function ribs(b, w, h, n, dep, m, p, r) {
  const pts = [[-w / 2, 0]]; const s = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + i * s; pts.push([x + s * 0.28, 0], [x + s * 0.4, dep], [x + s * 0.88, dep], [x + s, 0]); }
  b.loft([-h / 2, h / 2].map((y) => [...pts.map(([x, z]) => [x, y, z]), [w / 2, y, -0.04], [-w / 2, y, -0.04]]), { ...m(p, { r }), flat: true });
}
const container = (c, name) => ({ res: 24, build(b) {
  const m = paint(c, 0.6), d = paint(shade(c, 0.72), 0.6), rust = mat('#7d4a2f', 0.95), w = 2.44, h = 2.6, L = 6.06;
  for (const x of [-1, 1]) { for (const z of [-1, 1]) { b.box(0.16, h, 0.16, d([x * (w / 2 - 0.08), h / 2, z * (L / 2 - 0.08)])); for (const y of [0.07, h - 0.07]) b.box(0.19, 0.14, 0.2, C.grey([x * (w / 2 - 0.09), y, z * (L / 2 - 0.095)])); } for (const y of [0.09, h - 0.07]) b.box(0.1, 0.14, L - 0.3, d([x * (w / 2 - 0.05), y, 0])); }
  for (const z of [-1, 1]) for (const y of [0.09, h - 0.07]) b.box(w - 0.3, 0.14, 0.1, d([0, y, z * (L / 2 - 0.05)]));
  for (const s of [-1, 1]) ribs(b, L - 0.32, h - 0.26, 11, 0.04, m, [s * (w / 2 - 0.09), h / 2, 0], [0, s * PI / 2, 0]); ribs(b, w - 0.32, h - 0.26, 5, 0.04, m, [0, h / 2, -L / 2 + 0.09], [0, PI, 0]);
  b.box(w - 0.2, 0.05, L - 0.2, m([0, h - 0.06, 0])); for (let i = 0; i < 7; i++) b.box(w - 0.36, 0.022, 0.4, m([0, h - 0.03, -2.4 + i * 0.8]));
  b.mirror(() => { b.box(1.04, h - 0.28, 0.05, m([0.535, h / 2, L / 2 - 0.07], { bevel: 0.01 })); for (const y of [0.62, 1.3, 1.98]) b.box(0.94, 0.5, 0.02, d([0.535, y, L / 2 - 0.045], { bevel: 0.008 })); for (const x of [0.2, 0.82]) { rod(b, [x, 0.14, L / 2 - 0.02], [x, h - 0.12, L / 2 - 0.02], 0.02, K.tin, 5); b.box(0.2, 0.035, 0.03, K.tin([x + 0.09, 1.12, L / 2 - 0.005])); for (const y of [0.2, h - 0.2]) b.box(0.08, 0.06, 0.04, K.tin([x, y, L / 2 - 0.02])); } });
  for (const s of [-1, 1]) { b.push([s * (w / 2 - 0.048), 1.95, 0.4], [0, s * PI / 2, 0]); b.box(2.7, 0.5, 0.012, d([0, 0, 0])); text(b, name, [0, 0, 0.008], 0.3, mat('#f3ead6', 0.8)); b.pop(); for (const [z, y, a] of [[-2.2, 0.36, 0.5], [1.7, 0.3, 0.34]]) b.box(0.012, a, 0.34, rust([s * (w / 2 - 0.045), y, z])); }
} });

export const harborProps = {
  container1: container('#b5452c', 'POYRAZ'), container2: container('#2f5f9e', 'LODOS'), container3: container('#3f8a56', 'KARAYEL'), container4: container('#d99a2b', 'MELTEM'),
  craneHarbor: { center: false, ao: 0.3, note: { foot: [4.4, 4.4], text: 'Orijin ayakların ortası; bom +z yönünde 19 m, arka kol -z yönünde 9 m uzar; ayak araları açık' }, build(b) {
    const y1 = paint('#e8a92c', 0.5), k = mat('#3a4248', 0.6, 0.3), r = paint('#c23b2c', 0.5), gl = mat('#33474f', 0.1, 0.3);
    for (const x of [-3.7, 3.7]) { for (const z of [-3.7, 3.7]) { b.box(0.62, 11.2, 0.62, y1([x, 6.2, z], { bevel: 0.05 })); b.box(1.0, 0.7, 1.9, k([x, 0.55, z], { bevel: 0.08 })); for (const q of [-0.55, 0.55]) b.cyl(0.3, 0.3, 0.24, K.iron([x, 0.3, z + q], { r: [0, 0, PI / 2], seg: 12 })); } b.box(0.42, 0.5, 7.4, y1([x, 2.6, 0])); rod(b, [x, 2.8, -3.6], [x, 11.4, 3.6], 0.13, y1, 6); b.box(0.5, 0.7, 7.9, y1([x, 11.9, 0], { bevel: 0.05 })); }
    for (const z of [-3.7, 3.7]) { b.box(7.9, 0.7, 0.5, y1([0, 11.9, z], { bevel: 0.05 })); b.box(7.2, 0.4, 0.34, y1([0, 9.2, z])); } rod(b, [-3.6, 9.2, -3.7], [3.6, 11.6, -3.7], 0.1, y1, 6); rod(b, [3.6, 9.2, 3.7], [-3.6, 11.6, 3.7], 0.1, y1, 6);
    b.box(3.4, 0.3, 4.4, k([0, 12.4, 0])); b.cyl(1.35, 1.5, 0.5, k([0, 12.75, 0], { seg: 18 })); b.box(2.7, 2.5, 4.6, y1([0, 14.2, -1.6], { bevel: 0.08 })); b.box(2.74, 0.36, 4.64, r([0, 13.3, -1.6])); for (let i = 0; i < 4; i++) b.box(2.76, 0.9, 0.5, k([0, 14.5, -3.2 + i * 0.95]));
    b.box(1.7, 1.9, 1.8, y1([1.9, 14.0, 1.7], { bevel: 0.06 })); b.box(1.5, 1.15, 0.05, gl([1.9, 14.2, 2.62])); b.mirror(() => b.box(0.05, 1.1, 1.3, gl([1.9 - 1.0 * 0 + 0.87, 14.2, 1.75])));
    // kafes bom: dört kiriş + çapraz
    const boom = (z0, z1, y, w0, w1) => { const n = Math.round(Math.abs(z1 - z0) / 1.6), at = (i, s, t) => { const f = i / n, w = w0 + (w1 - w0) * f; return [s * w, y + (t ? w * 1.7 : 0), z0 + (z1 - z0) * f]; }; for (const s of [-1, 1]) for (const t of [0, 1]) rod(b, at(0, s, t), at(n, s, t), 0.085, y1, 5); for (let i = 0; i < n; i++) { for (const s of [-1, 1]) rod(b, at(i, s, i % 2), at(i + 1, s, 1 - i % 2), 0.05, y1, 4); rod(b, at(i, i % 2 ? 1 : -1, 1), at(i + 1, i % 2 ? -1 : 1, 1), 0.045, y1, 4); rod(b, at(i, -1, 0), at(i, 1, 0), 0.045, y1, 4); } };
    boom(-9, 19, 15.6, 0.85, 0.5); b.box(2.3, 1.9, 1.9, k([0, 15.7, -8.1], { bevel: 0.06 })); b.box(2.34, 0.3, 1.94, r([0, 15.6, -8.1]));
    for (const s of [-1, 1]) { rod(b, [s * 0.9, 15.6, 0.6], [s * 0.25, 21.6, 0], 0.13, y1, 6); rod(b, [s * 0.9, 15.6, -2.4], [s * 0.25, 21.6, 0], 0.11, y1, 6); rod(b, [s * 0.22, 21.5, 0], [s * 0.42, 16.6, 13.5], 0.035, K.iron, 4); rod(b, [s * 0.22, 21.5, 0], [s * 0.6, 17.1, -8.4], 0.035, K.iron, 4); } b.box(0.9, 0.5, 0.7, k([0, 21.6, 0])); b.sphere(0.16, glow('#ff5a4a', 0.9)([0, 22.0, 0], { seg: 8 }));
    b.box(1.5, 0.35, 1.3, r([0, 15.35, 13])); for (const s of [-1, 1]) rod(b, [s * 0.3, 15.2, 13], [s * 0.3, 7.4, 13], 0.03, K.iron, 4); b.box(2.5, 0.3, 0.7, r([0, 7.3, 13], { bevel: 0.05 })); b.box(0.5, 0.5, 0.5, k([0, 7.65, 13]));
    for (let i = 0; i < 24; i++) b.box(0.5, 0.05, 0.06, k([4.25, 1 + i * 0.44, 3.7])); for (const z of [3.45, 3.95]) b.box(0.05, 10.8, 0.05, k([4.25, 6, z]));
  } },
  bollard(b) { const m = K.gun; b.cyl(0.25, 0.25, 0.06, mat('#2a2e32', 0.7, 0.3)([0, 0.03, 0], { seg: 14 })); b.turn([[0.17, 0.05], [0.13, 0.14], [0.125, 0.36], [0.2, 0.44], [0.235, 0.5], [0.21, 0.57], [0.1, 0.6], [0, 0.6]], m([0, 0, 0], { seg: 14 })); b.cyl(0.131, 0.131, 0.07, C.yellow([0, 0.24, 0], { seg: 14, open: true })); b.torus(0.17, 0.028, mat('#c9b487', 0.95)([0, 0.16, 0], { r: [PI / 2, 0, 0], seg: 14, seg2: 5 })); b.torus(0.165, 0.028, mat('#bba574', 0.95)([0.01, 0.2, 0.01], { r: [PI / 2 + 0.12, 0, 0], seg: 14, seg2: 5 })); },
  lighthouse: { res: 34, note: { light: [0, 20.4, 0], foot: [3.5, 3.5], text: 'Kapı +z yüzünde' }, build(b) {
    const w = mat('#f3ede0', 0.75), r = mat('#c23b2c', 0.65), st = mat('#a89c88', 0.95), k = mat('#33383d', 0.5, 0.4); const R = (y) => 2.75 - y * 0.058;
    b.turn([[3.5, 0], [3.5, 0.5], [3.3, 0.6], [3.3, 0.95], [3.05, 1.05], [2.85, 1.05]], st([0, 0, 0], { seg: 20 })); const S = [1.05, 4.6, 8.1, 11.6, 15.1, 18]; for (let i = 0; i < 5; i++) b.turn([[R(S[i]), S[i]], [R(S[i + 1]), S[i + 1]]], (i % 2 ? r : w)([0, 0, 0], { seg: 24 }));
    b.turn([[R(17.6), 17.6], [2.3, 18.05], [2.35, 18.3], [0, 18.3]], st([0, 0, 0], { seg: 20 })); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, x = sin(a) * 2.2, z = cos(a) * 2.2; rod(b, [x, 18.3, z], [x, 19.35, z], 0.03, k, 4); } for (const y of [18.85, 19.35]) b.torus(2.2, 0.035, k([0, y, 0], { r: [PI / 2, 0, 0], seg: 28, seg2: 4 }));
    b.turn([[1.5, 18.3], [1.5, 19.1], [1.42, 19.2]], w([0, 0, 0], { seg: 16 })); b.turn([[1.34, 19.2], [1.34, 21.5]], mat('#ffe7ad', 0.12, 0.1, 0.55)([0, 0, 0], { seg: 10, crease: 0.1 })); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; rod(b, [sin(a) * 1.36, 19.15, cos(a) * 1.36], [sin(a) * 1.36, 21.5, cos(a) * 1.36], 0.045, k, 4); } b.torus(1.37, 0.03, k([0, 20.35, 0], { r: [PI / 2, 0, 0], seg: 20, seg2: 4 }));
    b.turn([[1.75, 21.45], [1.78, 21.6], [1.2, 22.4], [0.5, 22.95], [0.22, 23.05], [0.24, 23.3], [0.1, 23.45], [0, 23.45]], r([0, 0, 0], { seg: 20 })); rod(b, [0, 23.4, 0], [0, 24.6, 0], 0.035, k, 5);
    b.push([0, 0, 0]); b.box(1.9, 2.9, 0.7, st([0, 1.45, 2.75], { bevel: 0.06 })); b.box(1.2, 2.2, 0.1, mat('#2f5d6e', 0.6)([0, 1.35, 3.1], { bevel: 0.02 })); for (const x of [-0.3, 0, 0.3]) b.box(0.03, 2.1, 0.02, mat('#234653', 0.7)([x, 1.35, 3.155])); b.sphere(0.055, K.brass([0.42, 1.3, 3.18], { seg: 8 })); b.box(2.0, 0.26, 1.0, st([0, 0.13, 3.55 - 0.25], { bevel: 0.03 }));
    for (const [y, a] of [[6.2, 0], [9.8, 0.5], [13.2, 0], [6.2, PI], [11, 2.2]]) { b.push([0, y, 0], [0, a, 0]); b.box(0.75, 1.15, 0.3, st([0, 0, R(y) - 0.06], { bevel: 0.03 })); b.box(0.48, 0.86, 0.1, mat('#33474f', 0.12, 0.3)([0, 0, R(y) + 0.07])); b.box(0.05, 0.86, 0.03, w([0, 0, R(y) + 0.12])); b.pop(); } b.pop();
  } },
  boat(b) { // kıç -z, burun +z
    const hull = paint('#2f6f9e', 0.5), wd = W.honey, wh = mat('#f1ece0', 0.6); const st = [[-2.2, 0.6, 0.2, 0.72], [-1.4, 0.8, 0.06, 0.68], [-0.2, 0.88, 0, 0.66], [0.9, 0.78, 0.03, 0.7], [1.7, 0.48, 0.14, 0.82], [2.25, 0.03, 0.4, 0.98]];
    // Kabuk kesiti: dış yüz, sonra iç yüz; iskeleden sancağa kapanan U halkası
    const U = ([z, w, y0, y1], k, up) => [[-w * k, y1], [-w * 0.93 * k, y0 + (y1 - y0) * 0.42 + up], [-w * 0.5 * k, y0 + up], [w * 0.5 * k, y0 + up], [w * 0.93 * k, y0 + (y1 - y0) * 0.42 + up], [w * k, y1]].map(([x, y]) => [x, y, z]);
    const shell = (k0, u0, k1, u1, m) => b.loft(st.map((q) => [...U(q, k0, u0), ...U(q, k1, u1).reverse()]), { ...m([0, 0, 0]), caps: false }); shell(1, 0, 0.95, 0.04, hull); shell(0.949, 0.041, 0.92, 0.075, wd);
    for (const s of [1, -1]) b.shape(U(st[0], 1, 0).map(([x, y]) => [x, y]), W.oak([0, 0, -2.2], { r: [0, s > 0 ? 0 : PI, 0] }));
    b.mirror(() => { b.tube(st.map(([z, w, , y1]) => [w * 0.98, y1 + 0.02, z]), 0.045, wh([0, 0, 0], { seg: 14, seg2: 5 })); b.tube(st.map(([z, w, y0, y1]) => [w * 0.985, y1 - 0.13, z]), 0.018, wh([0, 0, 0], { seg: 12, seg2: 4 })); }); for (const [z, w] of [[-1.35, 1.46], [-0.1, 1.66], [1.05, 1.3]]) b.box(w, 0.05, 0.3, wd([0, 0.56, z], { bevel: 0.012 })); b.box(1.16, 0.5, 0.06, W.oak([0, 0.48, -2.18], { bevel: 0.01 }));
    b.mirror(() => { rod(b, [0.62, 0.76, -1.2], [0.5, 0.7, 1.0], 0.024, W.pine, 6); b.box(0.13, 0.025, 0.5, W.pine([0.485, 0.7, 1.2], { bevel: 0.008 })); b.cyl(0.03, 0.03, 0.08, K.iron([0.84, 0.74, -0.35], { seg: 6 })); }); b.torus(0.17, 0.03, mat('#c9b487', 0.95)([0, 0.62, 1.05], { r: [PI / 2, 0, 0], seg: 12, seg2: 5 }));
  },
};
