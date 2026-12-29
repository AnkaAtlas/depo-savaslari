// Bina parçaları: apartman (prosedürel pencereli gövde + yakında görünen ayrıntı), atölye, tabela, küçük yardımcılar.
import * as THREE from 'three';
import { PAT } from '../materials.js';
import { prop } from './kit.js';
import { SANS, SERIF, fit } from '../text.js';

export const TRIM = '#f3ead6', ROOF = '#b5573a', ROOF2 = '#a04a34', PC = ['#d9b98a', '#c7a58d', '#b9c4b4', '#d5c9ae', '#c08a72', '#a9b5ba', '#dcc7a0', '#b3937a', '#cdb3a4', '#c9d0b8', '#d8a48c'];
export const AW = ['#a3262b', '#2f5d50', '#1f4f7a', '#8d3b26', '#7b3f6d', '#3f7030', '#c98a1e'];
export const DOME = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
// Levha: atlasta yer ayırır, çizer, uv döndürür
export function plate(ctx, w, h, text, { bg = '#22302f', fg = '#f0c566', border = null, font = SANS, weight = 800, size, sub } = {}) {
  const r = ctx.signs.alloc(w, h); ctx.signs.draw(r, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); if (border) { g.strokeStyle = border; g.lineWidth = Math.max(3, H * 0.05); g.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16); } g.fillStyle = fg; const s = size ?? H * (sub ? 0.46 : 0.62); fit(g, text, `${weight} $px ${font}`, Math.round(s), W - H * 0.5); g.fillText(text, W / 2, H * (sub ? 0.36 : 0.53)); if (sub) { fit(g, sub, `700 $px ${SANS}`, Math.round(H * 0.26), W - H * 0.4); g.fillText(sub, W / 2, H * 0.74); } }); return r.uv;
}
const SIDES = { s: [0, 1], n: [Math.PI, 1], e: [Math.PI / 2, 0], w: [-Math.PI / 2, 0] };
// Pencere ızgarası 2,4 x 3 m ve dünya koordinatına bağlı: x/z sınırları 2,4'ün katı olmalı.
export function apartment(R, x0, z0, x1, z1, floors, c, { front = 's', roof = 'kiremit', shop = 0, name = null, balcony = 0.4 } = {}) {
  const { b, d, ctx } = R, r = ctx.rand, w = x1 - x0, dd = z1 - z0, h = floors * 3, x = (x0 + x1) / 2, z = (z0 + z1) / 2; b.box(x, 0, z, w, h, dd, { c, pat: PAT.facade, skip: 12 }); b.box(x, h, z, w + 0.4, 0.3, dd + 0.4, { c: TRIM, top: ['#a3978a', '#8f8a84', '#a8705a'][floors % 3] });
  const rc = r() < 0.5 ? ROOF : ROOF2; if (roof === 'kiremit') { if (w >= dd) b.gable(x, h + 0.3, z, w, dd, Math.min(3, dd * 0.28), { c: rc, pat: PAT.roof }, { c }); else { b.push(x, h + 0.3, z, Math.PI / 2); b.gable(0, 0, 0, dd, w, Math.min(3, w * 0.28), { c: rc, pat: PAT.roof }, { c }); b.pop(); } }
  else { for (const s of [-1, 1]) { b.box(x, h + 0.3, z + s * (dd / 2 - 0.1), w, 0.6, 0.2, { c }); b.box(x + s * (w / 2 - 0.1), h + 0.3, z, 0.2, 0.6, dd, { c }); } b.box(x + w * 0.22, h + 0.3, z, 2.2, 2.2, 2.6, { c: '#cfc3ad', top: '#9a9084' }); d.push(x - w * 0.2, h + 0.3, z, r()); d.box(0, 0.5, 0.2, 1.5, 0.07, 1.6, { c: '#1f3344', rough: 0.15, metal: 0.4, rx: 0.6 }); d.cyl(-0.8, 1.15, -0.75, 0.3, 0.3, 1.6, { c: '#e6e8e8', metal: 0.3, rough: 0.35, rz: -Math.PI / 2 }); d.pop(); }
  R.col(x0, z0, x1, z1, 0, h + 1);
  // Cephe yereli: ön kenar z=0, +z dışarı
  const [ry, along] = SIDES[front], W = along ? w : dd, D = along ? dd : w; const put = (B) => B.push(x, 0, z, ry).push(0, 0, D / 2); const end = (B) => B.pop().pop(); const n = Math.round(W / 2.4);
  put(b); b.box(0, 0, 0.06, W + 0.12, shop ? 3.1 : 0.55, 0.14, { c: shop ? '#cfc3ad' : '#80766a', pat: shop ? PAT.stucco : PAT.brick }); if (shop) b.box(0, 3.05, 0.12, W + 0.2, 0.2, 0.3, { c: TRIM }); end(b);
  put(d); if (shop) {
    const m = Math.max(1, Math.round(W / 4.8)), sw = W / m; for (let i = 0; i < m; i++) { const X = -W / 2 + (i + 0.5) * sw, ac = AW[Math.floor(r() * AW.length)]; if (r() < 0.72) { d.box(X, 0.45, 0.15, sw - 1.9, 2.0, 0.06, { c: '#35505a', rough: 0.1, metal: 0.2, pat: PAT.window + 32 * Math.floor(r() * 5) }); d.box(X + sw / 2 - 0.62, 0, 0.15, 0.9, 2.45, 0.07, { c: '#2b4048', rough: 0.12, metal: 0.2, pat: PAT.window + 32 }); d.box(X, 0.36, 0.19, sw - 1.7, 0.1, 0.16, { c: TRIM }); const k = 6, aw = sw - 0.4; for (let q = 0; q < k; q++) { const a = X - aw / 2 + q * aw / k, e = a + aw / k; d.quad([a, 2.4, 1.15], [e, 2.4, 1.15], [e, 2.9, 0.14], [a, 2.9, 0.14], { c: q % 2 ? TRIM : ac, rough: 0.95 }); d.quad([e, 2.38, 1.15], [a, 2.38, 1.15], [a, 2.88, 0.14], [e, 2.88, 0.14], { c: q % 2 ? TRIM : ac, rough: 0.95 }); } } else { d.box(X, 0, 0.14, sw - 0.6, 2.6, 0.06, { c: '#8e979a', pat: PAT.corrugH, metal: 0.35, rough: 0.5 }); d.box(X, 2.55, 0.2, sw - 0.5, 0.26, 0.26, { c: '#6b7478', metal: 0.4, rough: 0.5 }); } }
  } else { const X = n % 2 ? 0 : 1.2; d.box(X, 0, 0.1, 1.5, 2.6, 0.14, { c: TRIM }); d.box(X, 0, 0.16, 1.1, 2.3, 0.08, { c: '#5a3a28', pat: PAT.planksV, rough: 0.6 }); d.box(X, 2.7, 0.55, 2.0, 0.12, 1.1, { c: '#d9ceb8' }); d.box(X, 0, 0.6, 1.7, 0.16, 1.0, { c: '#cfc4ac' }); }
  for (let f = 1; f < floors; f++) for (let i = 0; i < n; i++) { const X = -W / 2 + (i + 0.5) * 2.4, y = f * 3 + 0.75; if (r() < balcony && i % 2 === f % 2) { d.box(X, y - 0.14, 0.5, 2.1, 0.14, 1, { c: '#d9ceb8' }); d.box(X, y + 0.86, 0.97, 2.1, 0.05, 0.05, { c: '#3a4248' }); for (let q = 0; q <= 8; q++) d.box(X - 1.03 + q * 0.2575, y, 0.97, 0.03, 0.88, 0.03, { c: '#3a4248', skip: 12 }); for (const s of [-1, 1]) { d.box(X + s * 1.03, y + 0.86, 0.5, 0.05, 0.05, 0.95, { c: '#3a4248' }); for (const q of [0.25, 0.5, 0.75]) d.box(X + s * 1.03, y, q, 0.03, 0.88, 0.03, { c: '#3a4248', skip: 12 }); } if (r() < 0.5) d.box(X - 0.5, y, 0.75, 0.5, 0.35, 0.25, { c: ['#4f7d3a', '#c8433c', '#e0a32e'][Math.floor(r() * 3)] }); } else if (r() < 0.16) d.geom(prop('acUnit'), X + 1.1, y - 0.4, 0.02); else if (r() < 0.4) d.box(X, y - 0.02, 0.08, 1.4, 0.09, 0.26, { c: '#d9ceb8' }); }
  end(d); if (name) { const uv = plate(ctx, 512, 72, name, { bg: AW[Math.floor(r() * AW.length)], fg: '#f8edd2', font: r() < 0.5 ? SERIF : SANS }); const s = Math.sin(ry), k = Math.cos(ry); R.sign(uv, x + s * (D / 2 + 0.29), 2.98 + 0.2, z + k * (D / 2 + 0.29), ry, 4.6, 0.65, 0.25); }
  return h;
}
// Sanayi atölyesi / hangar: oluklu gövde, sundurma, büyük kapı
export function shed(R, x0, z0, x1, z1, h, c, { front = 's', roof = '#8b9296', door = 4, open = false, name = null } = {}) {
  const { b, d, ctx } = R, x = (x0 + x1) / 2, z = (z0 + z1) / 2, [ry, along] = SIDES[front], W = along ? x1 - x0 : z1 - z0, D = along ? z1 - z0 : x1 - x0; b.push(x, 0, z, ry); b.box(0, 0, 0, W, h, D, { c, pat: PAT.corrug, skip: 12, metal: 0.15, rough: 0.7 }); b.box(0, 0, 0, W + 0.12, 0.6, D + 0.12, { c: '#8f8474', pat: PAT.brick, skip: 12 }); b.gable(0, h, 0, W, D, Math.min(2.4, D * 0.2), { c: roof, pat: PAT.corrug, metal: 0.2, rough: 0.6 }, { c, pat: PAT.corrug }); b.box(0, 0, D / 2 + 0.04, door, Math.min(h - 1.25, 3.4), 0.1, { c: '#5b6468', pat: PAT.corrugH, metal: 0.3, rough: 0.5 }); b.pop();
  d.push(x, 0, z, ry); for (const s of [-1, 1]) d.box(s * (door / 2 + 0.1), 0, D / 2 + 0.08, 0.2, Math.min(h - 1.2, 3.5), 0.2, { c: '#e0a32e' }); d.box(W / 2 - 1.1, 1.3, D / 2 + 0.05, 1.1, 0.8, 0.08, { c: '#2f4650', pat: PAT.window + 64, rough: 0.15 }); d.geom(prop('acUnit'), -W / 2 + 1, h - 1.1, D / 2 + 0.02); d.pop(); R.col(x0, z0, x1, z1, 0, h + 1);
  if (name) { const uv = plate(ctx, 512, 72, name, { bg: '#e8b130', fg: '#22282c', weight: 900 }), s = Math.sin(ry), k = Math.cos(ry); R.sign(uv, x + s * (D / 2 + 0.12), h - 0.68, z + k * (D / 2 + 0.12), ry, Math.min(6, W - 1), 0.72, 0.2); } void open;
}
