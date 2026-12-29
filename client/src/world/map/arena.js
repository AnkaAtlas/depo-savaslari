// Çatışma alanı (boya izli siperler) ve atış poligonu
import { PAT } from '../materials.js';
import { ARENA as A, HEDEFLER, POLIGON as P, SIPER } from '../../../../shared/eglence.js';
import { plate } from './bina.js';

const BOYA = ['#e0362b', '#2f7de0', '#f0b31e', '#39b56a', '#c04fd0'];
function* arena(R) {
  const { b, d, ctx } = R, r = ctx.rand, H = 3; const duvar = (x0, z0, x1, z1) => { const yan = x1 - x0 > z1 - z0, L = yan ? x1 - x0 : z1 - z0, n = Math.round(L / 2.5); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, X = x0 + (x1 - x0) * t, Z = z0 + (z1 - z0) * t; b.box(X, 0, Z, yan ? L / n - 0.05 : 0.3, H, yan ? 0.3 : L / n - 0.05, { c: i % 2 ? '#59636b' : '#4b545c', pat: PAT.corrug, metal: 0.25, rough: 0.6 }); } R.col(Math.min(x0, x1) - 0.15, Math.min(z0, z1) - 0.15, Math.max(x0, x1) + 0.15, Math.max(z0, z1) + 0.15, 0, H + 1); };
  duvar(A.x0, A.z0, A.x1, A.z0); duvar(A.x0, A.z1, A.x1, A.z1); duvar(A.x0, A.z0, A.x0, A.z1); duvar(A.x1, A.z0, A.x1, A.kapi[1] - A.half); duvar(A.x1, A.kapi[1] + A.half, A.x1, A.z1); yield;
  for (const [i, [x0, z0, x1, z1, h]] of SIPER.entries()) {
    const X = (x0 + x1) / 2, Z = (z0 + z1) / 2, w = x1 - x0, l = z1 - z0; if (h > 1.5) { b.box(X, 0, Z, w, h, l, { c: ['#8f8574', '#7c8a84'][i % 2], pat: PAT.brick }); b.box(X, h, Z, w + 0.12, 0.1, l + 0.12, { c: '#3c4348' }); } else for (let k = 0, n = Math.max(1, Math.round(Math.max(w, l) / 1)); k < n; k++) b.box(w >= l ? x0 + w * (k + 0.5) / n : X, 0, l > w ? z0 + l * (k + 0.5) / n : Z, w >= l ? w / n - 0.04 : w, h, l > w ? l / n - 0.04 : l, { c: ['#b98f5e', '#a57d4e'][(k + i) % 2], pat: PAT.planksH });
    R.col(x0, z0, x1, z1, 0, h, { cam: h > 1.5 }); for (let k = 0; k < 5; k++) { const s = 0.12 + r() * 0.22, yuz = k % 2 ? 1 : -1; d.cyl(x0 + 0.2 + r() * Math.max(0.1, w - 0.4), 0.3 + r() * (h - 0.6), yuz > 0 ? z1 + 0.012 : z0 - 0.012, s, s, 0.012, { c: BOYA[(k + i) % 5], rx: Math.PI / 2, seg: 9, rough: 0.5 }); }
  } yield;
  for (let i = 0; i < 60; i++) { const s = 0.15 + r() * 0.4; d.cyl(A.x0 + 1.5 + r() * (A.x1 - A.x0 - 3), 0.012, A.z0 + 1.5 + r() * (A.z1 - A.z0 - 3), s, s, 0.004, { c: BOYA[i % 5], seg: 9 }); } for (const [x, z] of [[133, 141], [160, 130], [150, 118.5], [140, 153]]) R.put('tirePile', x, z, r() * 6, { h: 1 }); for (const [x, z] of [[155, 132], [139, 138], [150, 142]]) R.inst('barrel', x, z, 0, { hit: 0.3, h: 0.95 });
  for (const [x, z, a] of [[A.x0 + 1, A.z0 + 1, 0.8], [A.x1 - 1, A.z0 + 1, -0.8], [A.x0 + 1, A.z1 - 1, 2.3], [A.x1 - 1, A.z1 - 1, -2.3]]) ctx.lamp('floodlight', x, z, a);
  for (const s of [-1, 1]) { b.box(A.x1, 0, A.kapi[1] + s * (A.half + 0.2), 0.5, 4.4, 0.5, { c: '#e0362b' }); } b.box(A.x1, 4.4, A.kapi[1], 0.5, 1.3, A.half * 2 + 0.9, { c: '#23282c' }); R.sign(plate(ctx, 1024, 190, 'ÇATIŞMA ALANI', { bg: '#23282c', fg: '#ffd257', border: '#e0362b', weight: 900 }), A.x1 + 0.27, 5.05, A.kapi[1], Math.PI / 2, 5.6, 1.05, 0.8); R.sign(plate(ctx, 1024, 120, 'HASARI AÇMAYAN OYUNA KATILMAZ', { bg: '#e0362b', fg: '#fff' }), A.x1 + 0.17, 2.3, A.kapi[1] + 6, Math.PI / 2, 6, 0.7, 0.4);
}
function* poligon(R) {
  const { b, d, ctx } = R, X = (P.x0 + P.x1) / 2; for (const x of [P.x0, P.x1]) { b.box(x, 0, (P.cizgi + P.z1) / 2, 0.4, 3, P.z1 - P.cizgi, { c: '#7d7466', pat: PAT.brick }); R.col(x - 0.2, P.cizgi, x + 0.2, P.z1, 0, 3); } b.box(X, 0, P.z1, P.x1 - P.x0 + 0.4, 4.5, 0.6, { c: '#6a5a44', pat: PAT.planksH }); R.col(P.x0, P.z1 - 0.3, P.x1, P.z1 + 0.3, 0, 4.5); for (let i = 0; i < 7; i++) b.gable(P.x0 + 3 + i * 6, 0, P.z1 - 1.4, 6, 2.4, 1.5, { c: '#8a7350', pat: PAT.soil }, { c: '#8a7350' }); yield;
  // Atış bankosu ve sundurma: bankonun üstünden atılır, geçilmez
  b.box(X, 0, P.cizgi + 1.9, P.x1 - P.x0, 1, 0.5, { c: '#a57d4e', pat: PAT.planksV }); b.box(X, 1, P.cizgi + 1.9, P.x1 - P.x0, 0.06, 0.7, { c: '#6b4630' }); R.col(P.x0, P.cizgi + 1.6, P.x1, P.cizgi + 2.2, 0, 3, { cam: false }); for (let i = 0; i <= 6; i++) { const x = P.x0 + 0.3 + i * (P.x1 - P.x0 - 0.6) / 6; b.box(x, 0, P.cizgi + 1.9, 0.16, 3.2, 0.16, { c: '#6b4630' }); b.box(x, 0, P.z0 + 1.2, 0.16, 3.2, 0.16, { c: '#6b4630' }); ctx.colliders.add(x - 0.1, P.z0 + 1.1, x + 0.1, P.z0 + 1.3, 0, 3.2, { cam: false }); } b.box(X, 3.2, (P.cizgi + P.z0) / 2 + 1.5, P.x1 - P.x0 + 1, 0.16, P.cizgi - P.z0 + 1.6, { c: '#a3423a', pat: PAT.corrug }); for (const x of [189, 202, 215]) d.box(x, 3.1, P.cizgi - 1, 3, 0.08, 0.3, { c: '#fff1cf', glow: 0.9 });
  for (const z of [131, 137, 147]) { d.box(X, 0.01, z + 0.8, P.x1 - P.x0 - 1, 0.012, 0.12, { c: '#f4efe2' }); R.sign(plate(ctx, 256, 100, `${z - P.cizgi - 1} m`, { bg: '#23282c', fg: '#ffd257' }), P.x0 + 0.23, 1.9, z, Math.PI / 2, 1.5, 0.6, 0.4); } for (const [x, z] of HEDEFLER) b.box(x, 0, z + 0.1, 0.1, 0.8, 0.1, { c: '#5a4630' });
  R.put('counter', P.masa[0], P.masa[1] - 1.2, 0); R.sign(plate(ctx, 1024, 170, 'POLİGON', { bg: '#23282c', fg: '#ffd257', border: '#a3423a', weight: 900 }), P.x0 - 0.05, 3.9, P.z0 + 3.6, -Math.PI / 2, 6, 1, 0.8); b.box(P.x0 + 0.1, 3.3, P.z0 + 3.6, 0.2, 1.2, 6.3, { c: '#23282c' }); for (const x of [188, 216]) ctx.lamp('floodlight', x, P.z1 - 3, Math.PI);
}
const beton = { c: '#8b8578', pat: PAT.concrete, rough: 0.95 };
export const ARENALAR = [
  { name: 'arena', box: [A.x0, A.z0, A.x1, A.z1], build: arena, det: 80, floor(G) { G.floor('kaldirim', A.x0 - 0.5, A.z0 - 0.5, 168.6, A.z1 + 0.5, beton); } },
  { name: 'poligon', box: [P.x0, P.z0, P.x1, P.z1], build: poligon, det: 90, floor(G) { G.floor('kaldirim', 179.4, P.z0, P.x1 + 0.3, P.cizgi + 2.4, beton); G.floor('toprak', P.x0, P.cizgi + 2.4, P.x1, P.z1, { c: '#a08a60', pat: PAT.soil, rough: 1 }); } },
];
