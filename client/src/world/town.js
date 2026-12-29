// Durağan kasaba: yol, kaldırım, dolgu binalar, üst katlar, ara sokaklar, ağaç, lamba, araç, arka plan ve tepeler.
import * as THREE from 'three';
import { Batch, SKIP } from './batch.js';
import { PAT } from './materials.js';
import { SHOPS, SHOP } from '../../../shared/layout.js';
import { prop, propFoot, propSize } from './models.js';
import { SERIF, SANS, fit } from './text.js';
import { BANK } from '../../../shared/layout.js';
import { buildBank } from './banka.js';

export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const ROAD_Y = -0.1, X0 = -50, X1 = 54;
export function groundY(x, z) {
  if (x <= X0 || x >= X1) return 0; const a = Math.abs(z); if (a >= 5.12) return 0;
  const e = Math.min(1, (5.12 - a) / 0.24, (x - X0) / 1.2, (X1 - x) / 1.2); return ROAD_Y * e;
}
const WALLS = ['#e0b06c', '#bccbaa', '#d3866a', '#e8d8b4', '#9fbcc2', '#d9a39a', '#d8bf8c', '#86ab9c'];
const TRIM = '#f3ead6', ROOF = '#b5573a', ROOF2 = '#a04a34';

// Pencere: kasa, cam (gece rastgele yanar), kayıtlar, denizlik; isteğe bağlı panjur ve çiçeklik
export function windowAt(b, x, y, z, w, h, r, o = {}) {
  const fr = o.frame ?? TRIM, k = SKIP.nz;
  b.box(x, y - 0.09, z + 0.03, w + 0.2, h + 0.18, 0.1, { c: fr, rough: 0.6, skip: k });
  b.box(x, y, z + 0.055, w, h, 0.06, { c: o.glass ?? '#2f4650', rough: 0.12, metal: 0.25, pat: PAT.window + 32 * Math.floor(r() * 8), skip: k | 15 });
  b.box(x, y, z + 0.1, 0.05, h, 0.03, { c: fr, skip: k | 12 }); if (h > 1.1) b.box(x, y + h * 0.62, z + 0.1, w, 0.05, 0.03, { c: fr, skip: k | 3 });
  b.box(x, y - 0.14, z + 0.1, w + 0.34, 0.07, 0.26, { c: o.sill ?? '#d9ceb8', skip: k });
  if (o.shutter) for (const s of [-1, 1]) b.box(x + s * (w / 2 + 0.1 + w * 0.22), y - 0.04, z + 0.04, w * 0.42, h + 0.08, 0.06, { c: o.shutter, pat: PAT.planksH, rough: 0.7, skip: k });
  if (o.flowers) { b.box(x, y - 0.1, z + 0.3, w + 0.1, 0.17, 0.2, { c: '#9a5a3a', skip: k }); for (let i = 0; i < 5; i++) b.box(x - w / 2 + (i + 0.5) * w / 5, y + 0.05, z + 0.3, 0.2, 0.13 + r() * 0.1, 0.2, { c: ['#4f7d3a', '#5b8a42', '#c8433c', '#e07a9a', '#4f7d3a'][Math.floor(r() * 5)], ry: r(), taper: 0.7 }); }
}
function balcony(b, x, y, z, w, r) {
  b.box(x, y - 0.14, z + 0.5, w, 0.14, 1.0, { c: '#d9ceb8' }); const c = '#3a4248';
  b.box(x, y + 0.86, z + 0.97, w, 0.05, 0.05, { c }); for (const s of [-1, 1]) { b.box(x + s * (w / 2 - 0.02), y + 0.86, z + 0.5, 0.05, 0.05, 0.95, { c }); b.box(x + s * (w / 2 - 0.02), y, z + 0.97, 0.05, 0.9, 0.05, { c }); }
  const n = Math.round(w / 0.17); for (let i = 1; i < n; i++) b.box(x - w / 2 + i * w / n, y, z + 0.97, 0.025, 0.88, 0.025, { c, skip: 12 });
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) b.box(x + s * (w / 2 - 0.02), y, z + i * 0.17, 0.025, 0.88, 0.025, { c, skip: 12 });
  if (r() < 0.7) { b.cyl(x - w / 2 + 0.3, y, z + 0.7, 0.13, 0.17, 0.26, { c: '#b2623c', seg: 8 }); b.geom(prop('bush'), x - w / 2 + 0.3, y + 0.22, z + 0.7, r() * 6, 0.4); }
}
function rooftop(b, x, y, z, r) { // güneş enerjisi: panel + bidon; çanak; baca
  const k = r();
  if (k < 0.6) { b.push(x, y, z, 0); b.box(0, 0.5, 0.2, 1.5, 0.07, 1.6, { c: '#1f3344', rough: 0.15, metal: 0.4, rx: 0.6 }); b.cyl(-0.8, 1.15, -0.75, 0.3, 0.3, 1.6, { c: '#e6e8e8', metal: 0.3, rough: 0.35, rz: -Math.PI / 2 }); for (const s of [-0.6, 0.6]) b.box(s, 0, -0.7, 0.05, 1.1, 0.05, { c: '#777' }); b.pop(); }
  b.push(x + 2, y, z - 0.6, r() * 1.2 - 0.6); b.cyl(0, 0, 0, 0.03, 0.03, 0.8, { c: '#888', seg: 6 }); b.cyl(0, 0.85, 0, 0.05, 0.42, 0.14, { c: '#d9dad6', rx: 1.1, seg: 14 }); b.pop();
}
export function pickX(n, w) { const a = []; for (let i = 0; i < n; i++) a.push(-w / 2 + (i + 0.5) * w / n); return a; }

export function createTown({ colliders, signs, lights }) {
  const chunks = new Map(); const K = (x) => x < -33.5 ? 'bati' : x < 0 ? 'ortaB' : x < 33.5 ? 'ortaD' : x < 53 ? 'dogu' : 'depo';
  const B = (x, key) => { const k = key ?? K(x); let b = chunks.get(k); if (!b) { chunks.set(k, (b = new Batch(32768))); b.ince = new Batch(16384); } return b; };
  const ground = new Batch(4096), signB = new Batch(256).withUv(), halos = [], pools = []; const r = rng(4711);

  // ---- Zemin ----
  for (const s of [-1, 1]) ground.floor(X0, Math.min(s * 11, s * 31), X1, Math.max(s * 11, s * 31), -0.03, { c: '#857a66', pat: PAT.soil, rough: 1 });
  const road = { c: '#83786a', pat: PAT.cobble, rough: 0.82 }; ground.floor(X0 + 1.2, -5, X1 - 1.2, 5, ROAD_Y, road);
  ground.quad([X0, 0.001, 5], [X0 + 1.2, ROAD_Y, 5], [X0 + 1.2, ROAD_Y, -5], [X0, 0.001, -5], road).quad([X1 - 1.2, ROAD_Y, 5], [X1, 0.001, 5], [X1, 0.001, -5], [X1 - 1.2, ROAD_Y, -5], road);
  for (const s of [-1, 1]) {
    ground.floor(X0, Math.min(s * 5, s * 11), X1, Math.max(s * 5, s * 11), 0, { c: '#ab9d86', pat: PAT.paving, rough: 0.88 });
    ground.box((X0 + X1) / 2, ROAD_Y, s * 5.0, X1 - X0, 0.112, 0.24, { c: '#d3cab8', rough: 0.8 });
    ground.floor(X0, Math.min(s * 4.45, s * 4.88), X1, Math.max(s * 4.45, s * 4.88), ROAD_Y + 0.004, { c: '#6f675b', pat: PAT.concrete, rough: 0.75 });
    for (const ax of [-18, 0, 18]) ground.floor(ax - 3, Math.min(s * 11, s * 26), ax + 3, Math.max(s * 11, s * 26), 0, { c: '#93877a', pat: PAT.cobble, rough: 0.9 });
    ground.floor(-50, Math.min(s * 26, s * 31), 54, Math.max(s * 26, s * 31), 0, { c: '#857c70', pat: PAT.cobble, rough: 0.92 });
  }
  for (const cx of [0, 45]) for (let i = 0; i < 9; i++) ground.floor(cx - 1.6, -4.3 + i * 1, cx + 1.6, -4.3 + i * 1 + 0.52, ROAD_Y + 0.006, { c: '#e9e4d6', pat: PAT.concrete, rough: 0.7 });
  for (const [mx, mz] of [[-20, 1.6], [12, -1.4], [31, 1.2]]) ground.cyl(mx, ROAD_Y - 0.05, mz, 0.42, 0.42, 0.058, { c: '#4d4a45', metal: 0.5, rough: 0.55, seg: 16 });

  // ---- Dükkanların üst katı ve dış kabuğu ----
  const eski = r, yeni = rng(90210); // yeni sokakların rastgeleliği ayrı: eski çarşının görünümü değişmesin
  SHOPS.forEach((s, no) => {
    const i = no % 8, r = no < 8 ? eski : yeni, b = B(s.x, no < 8 ? undefined : s.x < 0 ? 'gol' : 'liman'), w = WALLS[i], H = 3.5, y0 = SHOP.height; b.push(s.x, 0, s.z, s.rot);
    for (const sd of [-1, 1]) { // yan dış yüzler
      const X = sd * 6; const q = sd > 0 ? [[X, 0, 0], [X, 0, -15], [X, y0, -15], [X, y0, 0]] : [[X, 0, -15], [X, 0, 0], [X, y0, 0], [X, y0, -15]]; b.quad(...q, { c: w, pat: PAT.stucco });
      b.box(sd * 6.03, 0, -7.5, 0.08, 0.7, 15, { c: '#8f8474', pat: PAT.brick });
    }
    b.quad([6, 0, -15], [-6, 0, -15], [-6, y0, -15], [6, y0, -15], { c: w, pat: PAT.stucco });
    b.box(0, y0, -7.5, 12, H, 15, { c: w, pat: PAT.stucco, skip: SKIP.py }); b.box(0, y0 - 0.06, 0.06, 12.24, 0.22, 0.42, { c: TRIM }); b.box(0, y0 + H - 0.12, -7.5, 12.3, 0.2, 15.3, { c: TRIM });
    const sh = [null, '#5c7a5a', '#456b78', '#8a4b35', '#3f5a72', '#6b7f52', null, '#7a4738'][i];
    if (i % 3 === 0) { // cumba
      b.box(0, y0 + 0.12, 0.55, 4.6, H - 0.3, 1.1, { c: w, pat: PAT.stucco }); b.box(0, y0 + 0.06, 0.58, 4.8, 0.14, 1.22, { c: '#7a5236' }); b.box(0, y0 + H - 0.24, 0.58, 4.9, 0.16, 1.3, { c: '#7a5236' });
      for (const x of [-1.8, -0.6, 0.6, 1.8]) b.box(x, y0 - 0.1, 0.36, 0.14, 0.2, 0.7, { c: '#7a5236' });
      for (const x of [-1.45, 0, 1.45]) windowAt(b, x, y0 + 1.05, 1.1, 1.0, 1.6, r, { frame: '#6b4630' });
      for (const x of [-4.2, 4.2]) windowAt(b, x, y0 + 1.0, 0, 1.15, 1.65, r, { shutter: sh, flowers: x < 0 });
    } else if (i % 3 === 1) { windowAt(b, 0, y0 + 0.35, 0, 1.4, 2.3, r); balcony(b, 0, y0 + 0.2, 0, 3.4, r); for (const x of [-4.3, -2.6, 2.6, 4.3]) windowAt(b, x, y0 + 1.0, 0, 0.95, 1.6, r, { shutter: i === 1 ? sh : null }); }
    else for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) windowAt(b, x, y0 + 0.95, 0, 1.05, 1.7, r, { flowers: r() < 0.5, shutter: null });
    for (const z of [-4, -8.5, -12.5]) for (const sd of [-1, 1]) { b.push(sd * 6, 0, z, sd * Math.PI / 2); if (r() < 0.8) windowAt(b, 0, y0 + 0.95, 0, 0.95, 1.4, r); if (r() < 0.35) b.geom(prop('acUnit'), 1.4, y0 + 0.5, 0.02); b.pop(); }
    if (i % 2 === 0 || i === 5) b.gable(0, y0 + H, -7.5, 12, 15, 2.5, { c: i % 4 ? ROOF2 : ROOF, pat: PAT.roof, rough: 0.8 }, { c: w, pat: PAT.stucco });
    else { b.quad([-6, y0 + H + 0.12, 0], [6, y0 + H + 0.12, 0], [6, y0 + H + 0.12, -15], [-6, y0 + H + 0.12, -15], { c: '#9a8f80', pat: PAT.concrete }); for (const [x, z, ww, d] of [[0, 0, 12.2, 0.2], [0, -15, 12.2, 0.2], [-6, -7.5, 0.2, 15], [6, -7.5, 0.2, 15]]) b.box(x, y0 + H, z, ww, 0.6, d, { c: w, pat: PAT.stucco, top: TRIM }); rooftop(b, -2.5, y0 + H + 0.08, -5, r); b.box(3.5, y0 + H, -10, 0.8, 1.5, 0.8, { c: '#a8634a', pat: PAT.brick }); }
    b.pop();
  });

  // ---- Dolgu dükkanlar ----
  const FILL = [
    [-37, -11, 0, 'KIRAATHANE', '#d8a35c', '#2f5d50', 2], [-45, -11, 0, 'FIRIN', '#c9785a', '#8d3b26', 1], [-37, 11, Math.PI, 'BERBER', '#a8bfc0', '#1f4f7a', 1], [-45, 11, Math.PI, 'SİLAHÇI', '#dfcfa8', '#3d4a3a', 2],
    null /* banka şubesi: banka.js */, [45, -11, 0, 'MANAV', '#a9bd92', '#3f7030', 1], [37, 11, Math.PI, 'KİTABEVİ', '#cf8f72', '#3a3f6b', 1], [45, 11, Math.PI, 'ÇAY BAHÇESİ', '#cfc08f', '#35684f', 2],
  ];
  FILL.forEach((row, i) => {
    if (!row) return; const [x, z, rot, name, wall, acc, floors] = row;
    const b = B(x), W = 8, D = 15, G = 3.6, F = 3.1, H = G + floors * F; b.push(x, 0, z, rot);
    b.box(0, 0, -D / 2, W, H, D, { c: wall, pat: i % 3 === 1 ? PAT.brick : PAT.stucco, skip: 12 }); b.box(0, 0, 0.04, W, 0.5, 0.1, { c: '#80766a', pat: PAT.brick });
    b.box(0, 0, 0.05, W - 0.8, 2.9, 0.14, { c: acc, rough: 0.55 }); const dx = i % 2 ? 2.2 : -2.2;
    b.box(dx, 0.05, 0.1, 1.15, 2.4, 0.1, { c: '#2b4048', rough: 0.12, metal: 0.2, pat: PAT.window + 32 * 1 }); b.box(-dx * 0.55, 0.7, 0.1, 4.0, 1.75, 0.1, { c: '#35505a', rough: 0.1, metal: 0.2, pat: PAT.window + 32 * 2 }); b.box(-dx * 0.55, 0.7, 0.16, 0.07, 1.75, 0.05, { c: acc }); b.box(-dx * 0.55, 0.6, 0.18, 4.2, 0.1, 0.2, { c: TRIM });
    // tente
    const n = 13, aw = W - 0.7; for (let k = 0; k < n; k++) { const x0 = -aw / 2 + k * aw / n, x1 = x0 + aw / n, c = k % 2 ? '#f1e8d2' : acc; b.quad([x0, 2.42, 1.35], [x1, 2.42, 1.35], [x1, 2.95, 0.1], [x0, 2.95, 0.1], { c, rough: 0.95 }); b.quad([x1, 2.4, 1.35], [x0, 2.4, 1.35], [x0, 2.93, 0.1], [x1, 2.93, 0.1], { c, rough: 0.95 }); b.quad([x0, 2.22, 1.355], [x1, 2.22, 1.355], [x1, 2.42, 1.355], [x0, 2.42, 1.355], { c, rough: 0.95 }); }
    const rc = signs.draw(signs.alloc(512, 104), (g, w, h) => { g.fillStyle = acc; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0dfb4'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); fit(g, name, `700 $px ${i % 2 ? SERIF : SANS}`, 60, w - 50); g.fillStyle = '#f8edd2'; g.fillText(name, w / 2, h / 2 + 3); });
    signB.push(x, 0, z, rot).quad([-1.9, 2.98, 0.2], [1.9, 2.98, 0.2], [1.9, 3.68, 0.2], [-1.9, 3.68, 0.2], { c: '#ffffff', uv: rc.uv, rough: 0.6, glow: 0.22 }).pop(); b.box(0, 2.94, 0.09, 3.9, 0.78, 0.18, { c: '#4b3a2c' });
    for (let f = 0; f < floors; f++) { const y = G + f * F; b.box(0, y - 0.02, 0.04, W + 0.1, 0.16, 0.2, { c: TRIM }); for (const wx of pickX(3, W - 0.6)) { if (f === 0 && wx === 0 && i % 2 === 0) { windowAt(b, 0, y + 0.3, 0, 1.2, 2.2, r); balcony(b, 0, y + 0.16, 0, 2.6, r); } else windowAt(b, wx, y + 0.85, 0, 1.1, 1.55, r, { shutter: i % 4 === 3 ? '#5f7f74' : null, flowers: r() < 0.3 }); } if (r() < 0.8) b.geom(prop('acUnit'), 1.35, y + 0.35, 0.02); }
    if (i % 2) b.gable(0, H, -D / 2, W, D, 2.0, { c: ROOF, pat: PAT.roof }, { c: wall, pat: PAT.stucco }); else { b.box(0, H, -D / 2, W + 0.3, 0.25, D + 0.3, { c: TRIM, top: '#9a9084' }); b.box(0, H + 0.25, 0, W, 0.5, 0.2, { c: wall }); rooftop(b, -1.5, H + 0.25, -5, r); }
    b.pop(); const s = Math.sign(z); colliders.add(x - 4, z, x + 4, z + s * 15, 0, H);
  });
  buildBank({ b: B(BANK.x), signB, signs, colliders, lights, halos, pools, r: rng(37) });
  // manav ve kitabevi önü tezgahları, kahve masaları
  { const b = B(45); for (let i = 0; i < 4; i++) { const x = 42.6 + i * 1.15; b.box(x, 0, -10.2, 1.05, 0.55, 0.8, { c: '#b98a55', pat: PAT.planksH }); b.box(x, 0.55, -10.2, 0.98, 0.12, 0.72, { c: ['#c9402f', '#e09a2c', '#6e9a3a', '#7b3f6d'][i] }); for (let k = 0; k < 14; k++) b.geom(FRUIT, x - 0.4 + r() * 0.8, 0.68, -10.5 + r() * 0.6, 0, 1, { c: ['#d2452f', '#eba02f', '#7fae3f', '#8a4a80'][i], rough: 0.5 }); } colliders.add(42, -10.7, 46.7, -9.8, 0, 0.8, { cam: false }); }
  { const b = B(-37); for (const tx of [-39.2, -36.6]) { b.cyl(tx, 0, -9.7, 0.05, 0.05, 0.7, { c: '#3a3a3a', seg: 6 }); b.cyl(tx, 0.7, -9.7, 0.42, 0.42, 0.04, { c: '#8a5a34', seg: 14 }); for (const s of [-1, 1]) { b.box(tx + s * 0.62, 0.4, -9.7, 0.36, 0.05, 0.36, { c: '#a86f3c' }); for (const k of [-1, 1]) for (const j of [-1, 1]) b.box(tx + s * 0.62 + k * 0.14, 0, -9.7 + j * 0.14, 0.04, 0.4, 0.04, { c: '#7c4f2b' }); b.cyl(tx + s * 0.14, 0.74, -9.65, 0.028, 0.035, 0.08, { c: '#b5461f', rough: 0.2, seg: 8 }); } colliders.add(tx - 0.8, -10.1, tx + 0.8, -9.3, 0, 0.7, { cam: false }); } }

  // ---- Ara sokaklar ve arka hat ----
  for (const s of [-1, 1]) for (const ax of [-18, 0, 18]) {
    const b = B(ax < 0 ? -1 : 1, ax === 0 ? (s < 0 ? 'ortaB' : 'ortaD') : undefined); const z = (d) => s * (11 + d);
    // çamaşır ipi
    const zl = z(6.5); b.box(ax, 5.6, zl, 6, 0.02, 0.02, { c: '#ddd' }); for (let i = 0; i < 6; i++) if (r() < 0.8) { const c = ['#d8efe9', '#f2e6cf', '#c4554a', '#7aa0bd', '#e9b84d', '#f4f4ee'][Math.floor(r() * 6)]; const h = 0.55 + r() * 0.5; b.box(ax - 2.3 + i * 0.9, 5.6 - h, zl, 0.55, h, 0.03, { c, rough: 1, rx: (r() - 0.5) * 0.2 }); }
    b.geom(prop('trashBin'), ax - 2.5, 0, z(4), Math.PI / 2); b.geom(prop(r() < 0.5 ? 'cratePile' : 'pallet'), ax + 2.3, 0, z(9.5), r() * 0.5); colliders.add(ax + 1.75, z(9.0), ax + 3, z(10.1), 0, 1, { cam: false });
    for (const d of [2.2, 12.5]) { b.geom(prop('plant'), ax + (d < 5 ? 2.55 : -2.55), 0, z(d), r() * 6); }
    const lamp = { x: ax + 2.6, y: 3.2, z: z(7), range: 9, power: 22, color: '#ffc37a', bias: 0 }; lights.add(lamp); b.box(ax + 2.9, 3.25, z(7), 0.3, 0.05, 0.05, { c: '#333' }); b.cyl(ax + 2.65, 3.0, z(7), 0.14, 0.06, 0.24, { c: '#ffd9a0', glow: 0.9, seg: 8 }); halos.push([ax + 2.6, 3.1, z(7), 1.1, '#ffbe74']); pools.push([ax + 2, 0.015, z(7), 3.2, '#ffb566']);
  }
  { const b = B(-1); b.geom(prop('cat'), -16.2, 0, -14.4, 1.2); B(1).geom(prop('cat'), 19.6, 0, 15.3, -2); }
  // Ara sokakların iki ucundaki duvar (arkadaki apartmanlar map/cevre.js'te)
  for (const s of [-1, 1]) for (const x of [-33.2, 33.2]) { B(x).box(x, 0, s * 28.6, 0.3, 2.6, 5.2, { c: '#a89c88', pat: PAT.brick, top: TRIM }); colliders.add(x - 0.2, s * 26, x + 0.2, s * 31.2, 0, 2.6); }

  // ---- Sokak mobilyası ----
  const lampTop = propSize('streetLamp')[1];
  const addLamp = (x, z) => { const b = B(x); b.geom(prop('streetLamp'), x, 0, z, z > 0 ? Math.PI : 0); colliders.add(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 3, { cam: false }); lights.add({ x, y: lampTop - 0.5, z: z - Math.sign(z) * 0.2, range: 15, power: 46, color: '#ffcb86' }); for (const e of [-0.55, 0.55]) halos.push([x + e, lampTop - 0.72, z, 1.45, '#ffc070']); pools.push([x, 0.012, z, 5.2, '#ffb868']); };
  for (const x of [-46, -30.5, -15.4, 2.8, 20.6, 33.6, 50]) { addLamp(x, -5.75); addLamp(-x + (Math.abs(x) > 40 ? 4 : 0), 5.75); }
  const tree = (x, z, k, s = 1) => { const b = B(x); b.geom(prop('tree' + k), x, 0, z, r() * 6.28, s * (0.92 + r() * 0.2)); b.box(x, 0, z, 1.1, 0.06, 1.1, { c: '#6b5a43', pat: PAT.soil, top: '#5a4a36' }); const tr = k === 2 ? 0.36 : 0.2; colliders.add(x - tr, z - tr, x + tr, z + tr, 0, 3, { cam: false }); };
  for (const [x, z, k] of [[-20.6, -6, 1], [-2.6, -6, 2], [15.4, -6, 1], [-15.5, 6, 2], [2.7, 6, 1], [20.4, 6, 3], [-34.4, -6, 3], [34.6, 6.2, 1], [-33.6, 6, 1], [40.5, -6, 2], [-41, 6, 2], [51, 7.5, 3], [51.5, -8, 1]]) tree(x, z, k);
  const put = (n, x, z, ry = 0, s = 1, h = 0.35, hh = 0.35, cam = false) => { B(x).geom(prop(n), x, 0, z, ry, s); if (h === 'oto') [h, hh] = propFoot(n, ry, s); if (h) colliders.add(x - h, z - hh, x + h, z + hh, 0, 1.2, { cam }); };
  put('parkBench', -24.6, -6, 0, 1, 0.8, 0.35); put('parkBench', 12.2, 6, Math.PI, 1, 0.8, 0.35); put('parkBench', -5.6, 6, Math.PI, 1, 0.8, 0.35); put('parkBench', 24.4, -6, 0, 1, 0.8, 0.35);
  put('mailbox', -4.7, -5.9, 0, 1, 0.3, 0.3); put('hydrant', 16.8, -5.7, 0, 1, 0.2, 0.2); put('hydrant', -23.3, 5.8, 2, 1, 0.2, 0.2); put('trashBin', 5.3, -5.9); put('trashBin', -12.6, 6); put('trashBin', 32, -5.9); put('simitCart', -19.4, 6.7, Math.PI, 1, 'oto'); put('trafficCone', 50.6, -3.9, 0, 1, 0); put('trafficCone', 50.9, 3.9, 0, 1, 0);
  for (const [x, z] of [[-29.6, -10.4], [-24.4, -10.4], [6.2, -10.4], [24, 10.4], [30.2, 10.4], [-11.6, 10.4]]) put('bush', x - 3 + 0, z, r() * 6, 0.55, 0);
  const car = (n, x, z, dir) => { const s = propSize(n), alongX = s[0] > s[2]; B(x).geom(prop(n), x, ROAD_Y, z, (alongX ? 0 : Math.PI / 2) + (dir < 0 ? Math.PI : 0)); const L = Math.max(s[0], s[2]) / 2, Wd = Math.min(s[0], s[2]) / 2; colliders.add(x - L, z - Wd, x + L, z + Wd, 0, s[1] * 0.9); };
  car('car1', -13.6, -3.75, 1); car('car2', 4.6, 3.75, -1); car('car3', 22.4, -3.75, 1); car('van', -22.4, 3.75, -1); car('car1', 33.6, 3.75, -1); car('car2', -39, -3.75, 1);

  // ---- Yol üstü ipli ampuller ve bayraklar ----
  const cord = (x, bulbs) => { const b = B(x), n = 20, zA = -11, zB = 11, y0 = 6.2, sag = 1.25; let px = x, py = y0, pz = zA; for (let i = 1; i <= n; i++) { const t = i / n, z = zA + (zB - zA) * t, y = y0 - sag * 4 * t * (1 - t); const dy = y - py, dz = z - pz, L = Math.hypot(dy, dz); b.box(px, (py + y) / 2, (pz + z) / 2, 0.018, 0.018, L, { c: '#3a3530', rx: -Math.atan2(dy, dz), skip: 48 }); if (bulbs) { b.geom(BULB, x, y - 0.1, z, 0, 1, { c: ['#ffdf9a', '#ffd27a', '#ffe9b8'][i % 3], glow: 0.95 }); } else { const c = ['#c23b2c', '#f2e7cd', '#1f7a70', '#e0a32e'][i % 4]; b.tri3([x, y - 0.02, z - 0.24], [x, y - 0.42, z], [x, y - 0.02, z + 0.24], { c, rough: 1 }); b.tri3([x, y - 0.02, z + 0.24], [x, y - 0.42, z], [x, y - 0.02, z - 0.24], { c, rough: 1 }); } py = y; pz = z; } if (bulbs) for (let i = 1; i < n; i += 2) { const t = i / n; halos.push([x, y0 - sag * 4 * t * (1 - t) - 0.1, zA + (zB - zA) * t, 0.95, '#ffb45e']); } };
  for (const x of [-19.6, 0.6, 17.2]) cord(x, true); for (const x of [-34, -17.2, -1.4, 20.2, 34]) cord(x, false);

  for (const l of lights.lamps) if (l.inside === undefined) l.inside = false;
  return { chunks, B, ground, signB, halos, pools, groundY };
}

const FRUIT = new THREE.IcosahedronGeometry(0.075, 0), BULB = new THREE.IcosahedronGeometry(0.075, 0);
