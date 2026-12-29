// Banka şubesi: çarşıda içine girilen gerçek bina. Sütunlu cephe, gişe bankosu, kasa kapısı, bekleme bankları.
import { PAT, INSIDE } from './materials.js';
import { SKIP } from './batch.js';
import { BANK } from '../../../shared/layout.js';
import { prop, propSize } from './models.js';
import { SERIF, SANS, fit } from './text.js';

const STONE = '#e4dbc6', DARK = '#234b44', GOLD = '#c9a04a';
export function buildBank({ b, signB, signs, colliders, lights, halos, pools, r }) {
  const { x, z, w: W, d: D } = BANK, H = 4.6, T = 8.4, I = INSIDE, hw = W / 2; b.push(x, 0, z, BANK.rot);
  // ---- Kabuk ----
  b.box(0, H, -D / 2, W, T - H, D, { c: STONE, pat: PAT.stucco, skip: SKIP.py | SKIP.ny }); b.box(0, T, -D / 2, W + 0.5, 0.35, D + 0.5, { c: '#f3ead6', top: '#9a9084' }); b.box(0, T + 0.35, -0.1, W, 0.5, 0.3, { c: STONE });
  for (const s of [-1, 1]) { const X = s * hw, q = s > 0 ? [[X, 0, 0], [X, 0, -D], [X, H, -D], [X, H, 0]] : [[X, 0, -D], [X, 0, 0], [X, H, 0], [X, H, -D]]; b.quad(...q, { c: STONE, pat: PAT.stucco }); }
  b.quad([hw, 0, -D], [-hw, 0, -D], [-hw, H, -D], [hw, H, -D], { c: STONE, pat: PAT.stucco });
  // Cephe duvarı: ortada 2,4 m kapı, iki yanda pencere
  for (const s of [-1, 1]) {
    b.box(s * 3.75, 0, -0.15, 0.5, H, 0.3, { c: STONE, pat: PAT.stucco }); b.box(s * 1.5, 0, -0.15, 0.6, H, 0.3, { c: STONE, pat: PAT.stucco }); b.box(s * 2.65, 0, -0.15, 1.7, 0.9, 0.3, { c: '#b9ad98', pat: PAT.brick }); b.box(s * 2.65, 3.0, -0.15, 1.7, H - 3.0, 0.3, { c: STONE, pat: PAT.stucco });
    b.box(s * 2.65, 0.9, -0.13, 1.7, 2.1, 0.06, { c: '#4d6f74', rough: 0.1, metal: 0.25, pat: PAT.window + 64 }); for (const k of [-0.42, 0, 0.42]) b.box(s * 2.65 + k, 0.9, -0.08, 0.04, 2.1, 0.04, { c: GOLD, metal: 0.6, rough: 0.35 }); b.box(s * 2.65, 0.84, 0.02, 1.9, 0.1, 0.24, { c: '#f3ead6' });
    b.cyl(s * 1.55, 0, 0.42, 0.3, 0.3, 0.22, { c: '#cfc4ac', seg: 14 }); b.cyl(s * 1.55, 0.22, 0.42, 0.23, 0.19, 3.1, { c: '#f1e8d4', seg: 14 }); b.box(s * 1.55, 3.32, 0.42, 0.56, 0.18, 0.56, { c: '#f1e8d4' }); // sütunlar
    b.cyl(s * 3.7, 0, 0.42, 0.3, 0.3, 0.22, { c: '#cfc4ac', seg: 14 }); b.cyl(s * 3.7, 0.22, 0.42, 0.23, 0.19, 3.1, { c: '#f1e8d4', seg: 14 }); b.box(s * 3.7, 3.32, 0.42, 0.56, 0.18, 0.56, { c: '#f1e8d4' });
    for (const sx of [1.55, 3.7]) colliders.add(x + s * sx - 0.26, z + 0.16, x + s * sx + 0.26, z + 0.68, 0, 3.4, { cam: false });
    b.box(s * 1.17, 0, -0.75, 0.05, 2.7, 1.1, { c: DARK, rough: 0.4 }); b.box(s * 1.13, 0.5, -0.75, 0.03, 1.9, 0.8, { c: '#86a5a6', rough: 0.1, metal: 0.2 }); b.box(s * 1.08, 1.05, -1.18, 0.05, 0.4, 0.05, { c: GOLD, metal: 0.7, rough: 0.3 }); // açık kapı kanatları
  }
  b.box(0, 2.75, -0.15, 2.4, H - 2.75, 0.3, { c: STONE, pat: PAT.stucco }); b.box(0, 2.7, -0.15, 2.5, 0.1, 0.36, { c: GOLD, metal: 0.5, rough: 0.4 });
  b.box(0, 3.5, 0.32, 8.4, 0.85, 1.0, { c: '#efe6d0' }); b.box(0, 4.35, 0.36, 8.7, 0.16, 1.14, { c: '#f7f0de' }); // saçaklık
  b.tri3([-4.3, 4.51, 0.88], [4.3, 4.51, 0.88], [0, 5.9, 0.88], { c: '#efe6d0' }); b.quad([-4.35, 4.5, 0.92], [0, 5.95, 0.92], [0, 5.95, -0.02], [-4.35, 4.5, -0.02], { c: '#d9ceb4' }); b.quad([0, 5.95, 0.92], [4.35, 4.5, 0.92], [4.35, 4.5, -0.02], [0, 5.95, -0.02], { c: '#d9ceb4' }); b.cyl(0, 4.98, 0.86, 0.3, 0.3, 0.06, { c: GOLD, rx: Math.PI / 2, metal: 0.6, rough: 0.35, seg: 20 });
  const rc = signs.draw(signs.alloc(512, 104), (g, w, h) => { g.fillStyle = '#173a34'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9b45c'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.font = `700 70px ${SERIF}`; g.fillStyle = '#f2d892'; g.letterSpacing = '14px'; g.fillText('BANKA', w / 2 + 6, h / 2 + 5); g.letterSpacing = '0px'; });
  signB.push(x, 0, z, 0).quad([-1.9, 3.56, 0.835], [1.9, 3.56, 0.835], [1.9, 4.3, 0.835], [-1.9, 4.3, 0.835], { c: '#ffffff', uv: rc.uv, rough: 0.5, glow: 0.45 }).pop();
  // Üst kat pencereleri ve yan yüzler
  for (const k of [-2.6, 0, 2.6]) { b.box(k, 6.2, 0.02, 1.35, 1.75, 0.1, { c: '#f3ead6' }); b.box(k, 6.3, 0.05, 1.1, 1.5, 0.08, { c: '#2f4650', rough: 0.12, metal: 0.25, pat: PAT.window + 32 * Math.floor(r() * 8) }); b.box(k, 6.3, 0.1, 0.05, 1.5, 0.03, { c: '#f3ead6' }); b.box(k, 6.12, 0.12, 1.6, 0.1, 0.24, { c: '#d9ceb8' }); }
  // ---- İç mekân ----
  const g = 0.012, zi = -D + 0.15, x0 = -hw + 0.15, wall = { c: '#d8d2bd', pat: PAT.stucco + I }; b.floor(x0, zi, -x0, 0.3, g, { c: '#d9cdb2', pat: PAT.tile + I, rough: 0.35 }); b.floor(-0.8, -7.2, 0.8, -0.4, g + 0.004, { c: '#7e2b2b', rough: 1, pat: I });
  b.quad([x0, 0, -0.3], [x0, 0, zi], [x0, H, zi], [x0, H, -0.3], wall); b.quad([-x0, 0, zi], [-x0, 0, -0.3], [-x0, H, -0.3], [-x0, H, zi], wall); b.quad([x0, 0, zi], [-x0, 0, zi], [-x0, H, zi], [x0, H, zi], wall); b.quad([x0, H, zi], [-x0, H, zi], [-x0, H, -0.3], [x0, H, -0.3], { c: '#e9e0cb', pat: PAT.stucco + I }); b.quad([-x0, 0, -0.31], [x0, 0, -0.31], [x0, H, -0.31], [-x0, H, -0.31], { ...wall, c: '#c9c2ac' });
  for (const s of [-1, 1]) { b.box(s * (hw - 0.17), 0, -D / 2, 0.05, 1.1, D - 0.6, { c: '#6b4630', pat: PAT.planksV + I, rough: 0.6 }); b.box(s * (hw - 0.19), 1.1, -D / 2, 0.09, 0.08, D - 0.6, { c: GOLD, metal: 0.4, rough: 0.45, pat: I }); }
  // Gişe bankosu + cam bölme; sağda personel geçişi
  const cw = propSize('bankCounter')[0], gz = -8.6; b.geom(prop('bankCounter'), -1.75, 0, gz, 0, [3.6 / cw, 1, 1]); b.geom(prop('bankCounter'), 1.65, 0, gz, 0, [3.2 / cw, 1, 1]); for (const k of [-2.6, -0.9, 0.9, 2.4]) { b.box(k, 1.15, gz - 0.1, 0.05, 1.0, 0.05, { c: GOLD, metal: 0.6, rough: 0.35, pat: I }); }
  b.box(0, 2.15, gz - 0.1, 7.2, 0.08, 0.1, { c: GOLD, metal: 0.6, rough: 0.35, pat: I }); b.box(0, 2.6, gz - 0.12, 7.3, 0.5, 0.08, { c: DARK, pat: I }); colliders.add(x - 3.85, z + gz - 0.5, x + 3.85, z + gz + 0.5, 0, 1.2, { cam: false });
  const wr = signs.draw(signs.alloc(512, 60), (c, w, h) => { c.fillStyle = '#173a34'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2d892'; fit(c, 'GİŞE     KREDİ     MEVDUAT', `800 $px ${SANS}`, 34, w - 30); c.fillText('GİŞE     KREDİ     MEVDUAT', w / 2, h / 2 + 2); }); signB.push(x, 0, z, 0).quad([-3.4, 2.66, gz - 0.07], [3.4, 2.66, gz - 0.07], [3.4, 3.06, gz - 0.07], [-3.4, 3.06, gz - 0.07], { c: '#fff', uv: wr.uv, rough: 0.6, glow: 0.45 }).pop();
  const v = propSize('vaultDoor'); b.geom(prop('vaultDoor'), 1.3, 0, zi + v[2] / 2, 0); b.box(-2.0, 0, zi + 0.35, 2.2, 2.2, 0.6, { c: '#6f7c80', metal: 0.3, rough: 0.5, pat: I }); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.box(-2.7 + i * 0.7, 0.15 + j * 0.5, zi + 0.66, 0.6, 0.42, 0.03, { c: '#8d999c', metal: 0.4, rough: 0.4, pat: I }); // kiralık kasalar
  b.box(-1.7, 0, gz - 1.5, 0.5, 0.5, 0.5, { c: '#2f3438', pat: I }); b.box(1.6, 0, gz - 1.5, 0.5, 0.5, 0.5, { c: '#2f3438', pat: I });
  for (const [s, bz] of [[-1, -3.2], [-1, -5.6], [1, -4.4]]) { b.geom(prop('parkBench'), s * 3.35, 0, bz, s < 0 ? Math.PI / 2 : -Math.PI / 2); colliders.add(x + s * 3.35 - 0.35, z + bz - 0.8, x + s * 3.35 + 0.35, z + bz + 0.8, 0, 0.9, { cam: false }); }
  for (const s of [-1, 1]) for (const pz of [-5.4, -7.0]) { b.geom(prop('ropePost'), s * 1.1, 0, pz); } b.geom(prop('plant'), 3.4, 0, -1.2, 1); b.geom(prop('plant'), -3.4, 0, -1.2, 2); b.geom(prop('plant'), 3.4, 0, -7.4, 3, 0.9);
  b.cyl(0, 3.55, gz - 0.06, 0.34, 0.34, 0.05, { c: '#f7f2e4', rx: Math.PI / 2, seg: 22, pat: I }); b.box(0, 3.55, gz, 0.025, 0.27, 0.01, { c: '#222' }); b.box(0.09, 3.535, gz, 0.2, 0.03, 0.01, { c: '#222' }); // saat üç
  for (const lz of [-3.2, -7.0, -11.8]) { b.box(0, H - 0.1, lz, 2.6, 0.07, 0.3, { c: '#fff1cf', glow: 0.9 }); b.box(0, H - 0.05, lz, 2.8, 0.05, 0.5, { c: GOLD, metal: 0.4, rough: 0.4, pat: I }); } b.pop();
  // ---- Çarpışma ve ışık ----
  for (const s of [-1, 1]) { colliders.add(x + s * hw, z - D, x + s * (hw - 0.2), z, 0, H); colliders.add(x + s * 1.2, z - 0.3, x + s * hw, z, 0, H); } colliders.add(x - hw, z - D, x + hw, z - D + 0.2, 0, H); colliders.add(x - 1.2, z - 0.3, x + 1.2, z, 2.75, H); colliders.add(x - hw, z - D, x + hw, z, H, T + 0.5);
  colliders.add(x - 0.2, z - D, x + 2.8, z - D + 0.95, 0, 2.8, { cam: false }); colliders.add(x - 3.2, z - D, x - 0.8, z - D + 0.8, 0, 2.2, { cam: false });
  lights.add({ x, y: 3.6, z: z - 4.4, range: 12, power: 16, color: '#ffe2b4', inside: true, bias: 2 }); lights.add({ x, y: 3.6, z: z - 11.4, range: 11, power: 13, color: '#ffe2b4', inside: true, bias: 2 }); pools.push([x, 0.02, z + 1.6, 3.4, '#ffd9a0']); halos.push([x, 3.2, z + 0.9, 1.6, '#ffd9a0']);
}
