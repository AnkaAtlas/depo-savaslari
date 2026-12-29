// Banka propları: gişe bankosu ve kasa kapısı. Ön yüz +z, taban merkezi orijin.
import { W, K, mat, knob, puck, rod, PI, TAU, sin, cos } from '../kit.js';

const marble = mat('#e6ddcb', 0.25), green = mat('#234b44', 0.45);
export const bankProps = {
  bankCounter(b) { // tabla üstü y=1.12
    b.box(3.4, 0.1, 0.78, W.dark([0, 0.05, 0], { bevel: 0.012 })); b.box(3.42, 0.94, 0.8, W.walnut([0, 0.57, 0], { bevel: 0.012 })); b.box(3.5, 0.08, 0.92, marble([0, 1.08, 0], { bevel: 0.018 }));
    for (let i = 0; i < 4; i++) { const x = -1.275 + i * 0.85; b.box(0.72, 0.7, 0.02, W.oak([x, 0.57, 0.405], { bevel: 0.008 })); b.box(0.6, 0.58, 0.022, green([x, 0.57, 0.41], { bevel: 0.008 })); knob(b, [x, 0.57, 0.42], 0.022, K.brass); }
    b.cyl(0.02, 0.02, 3.3, K.brass([0, 0.16, 0.47], { r: [0, 0, PI / 2], seg: 8 })); for (const x of [-1.4, 0, 1.4]) rod(b, [x, 0.16, 0.47], [x, 0.14, 0.38], 0.012, K.brass);
    for (const x of [-0.85, 0.85]) { b.box(0.42, 0.02, 0.26, K.brass([x, 1.125, 0.24], { bevel: 0.006 })); b.box(0.36, 0.012, 0.2, mat('#3a2f28', 0.6)([x, 1.135, 0.24])); } // para tepsileri
  },
  vaultDoor(b) { // 2,5 m çerçeve içinde yuvarlak çelik kapı
    const y = 1.28, z = 0.14; b.box(2.6, 2.62, 0.22, K.gun([0, 1.31, -0.06], { bevel: 0.03 })); b.cyl(1.2, 1.2, 0.12, K.iron([0, y, 0.09], { r: [PI / 2, 0, 0], seg: 40 })); b.cyl(1.1, 1.14, 0.16, K.steel([0, y, z], { r: [PI / 2, 0, 0], seg: 40 })); b.cyl(0.82, 0.86, 0.05, K.chrome([0, y, z + 0.1], { r: [PI / 2, 0, 0], seg: 36 }));
    b.torus(1.12, 0.035, K.brass([0, y, z + 0.08], { seg: 44, seg2: 8 })); b.torus(0.84, 0.025, K.brass([0, y, z + 0.12], { seg: 40, seg2: 8 }));
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.push([cos(a) * 0.98, y + sin(a) * 0.98, z + 0.08], [PI / 2, 0, 0]); puck(b, 0.055, 0.05, K.tin, [0, 0, 0], { seg: 10 }); b.pop(); }
    // çark
    b.cyl(0.12, 0.14, 0.14, K.brass([0, y, z + 0.18], { r: [PI / 2, 0, 0], seg: 18 })); b.torus(0.4, 0.028, K.brass([0, y, z + 0.24], { seg: 32, seg2: 8 }));
    for (let i = 0; i < 5; i++) { const a = PI / 2 + (i / 5) * TAU; rod(b, [cos(a) * 0.08, y + sin(a) * 0.08, z + 0.24], [cos(a) * 0.52, y + sin(a) * 0.52, z + 0.24], 0.02, K.brass, 8); b.sphere(0.04, K.brass([cos(a) * 0.54, y + sin(a) * 0.54, z + 0.24], { seg: 10 })); }
    for (const k of [-0.62, 0.62]) b.box(0.16, 0.42, 0.24, K.iron([-1.2, y + k, 0.12], { bevel: 0.02 })); // menteşeler
  },
};
