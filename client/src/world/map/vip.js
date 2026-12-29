// VIP alanı: neon kemer, halılı yol, ışık kuleleri, cam vitrinlerde VIP parçaları, dönen podyum üstünde özel araba. Deponun kendisi storage.js'te (birim 16).
import { PAT } from '../materials.js';
import { UNITS } from '../../../../shared/layout.js';
import { VIP_ALAN as V } from '../../../../shared/eglence.js';
import { CAR_COLORS, VIP_ARABA } from '../../../../shared/cars.js';
import { getCarGeometry } from '../../models/index.js';
import { itemGeo } from '../models.js';
import { plate } from './bina.js';

const GOLD = '#d9ae45', KOYU = '#17121f', G = { c: GOLD, metal: 0.55, rough: 0.3 }, MOR = '#b06bff', MAVI = '#57d8ff';
function* build(R) {
  const { b, d, g, ctx } = R, U = UNITS[UNITS.length - 1], x = U.x, zk = U.z, { x0, z0, x1, z1 } = V, isik = (X, Y, Z, s, c) => ctx.town.halos.push([X, Y, Z, s, c]), havuz = (X, Z, r, c) => ctx.town.pools.push([X, 0.016, Z, r, c]);
  // ---- Kapı kemeri ----
  for (const s of [-1, 1]) { b.box(x + s * 4, 0, z0 + 0.6, 1.1, 6, 1.1, { c: KOYU }); b.box(x + s * 4, 0, z0 + 0.6, 1.3, 0.4, 1.3, G); b.box(x + s * 4, 6, z0 + 0.6, 1.3, 0.3, 1.3, G); for (const k of [-0.56, 0.56]) d.box(x + s * 4 + k, 0.5, z0 + 0.03, 0.06, 5.4, 0.06, { c: MOR, glow: 1 }); R.col(x + s * 4 - 0.65, z0 - 0.05, x + s * 4 + 0.65, z0 + 1.25, 0, 6.3, { cam: false }); isik(x + s * 4, 3.4, z0 - 0.3, 3, '#a060ff'); }
  b.box(x, 6.3, z0 + 0.6, 10.2, 1.7, 0.8, { c: KOYU }); b.box(x, 8, z0 + 0.6, 10.6, 0.2, 1.1, G); R.sign(plate(ctx, 1024, 190, 'VIP DEPO', { bg: '#120d1a', fg: '#ffd76a', border: '#b06bff', weight: 900 }), x, 7.15, z0 + 0.18, Math.PI, 8.4, 1.5, 1); isik(x, 7.2, z0 - 0.4, 6, '#ffcf70'); yield;
  // ---- Çevre: alçak duvar, ışık şeridi, altın direkler ----
  const duvar = (a, c, e, f) => { b.box((a + e) / 2, 0, (c + f) / 2, Math.max(0.35, e - a), 0.9, Math.max(0.35, f - c), { c: '#2a2233', pat: PAT.stucco }); b.box((a + e) / 2, 0.9, (c + f) / 2, Math.max(0.5, e - a), 0.1, Math.max(0.5, f - c), G); R.col(Math.min(a, e) - 0.18, Math.min(c, f) - 0.18, Math.max(a, e) + 0.18, Math.max(c, f) + 0.18, 0, 1, { cam: false }); };
  duvar(x0, z0 + 0.6, x - 4.6, z0 + 0.6); duvar(x + 4.6, z0 + 0.6, x1, z0 + 0.6); duvar(x0, z0 + 0.6, x0, z1); duvar(x1, z0 + 0.6, x1, z1); duvar(x0, z1, x1, z1); for (const X of [x0 + 0.25, x1 - 0.25]) d.box(X, 0.7, (z0 + z1) / 2, 0.05, 0.08, z1 - z0 - 1, { c: MOR, glow: 1 }); yield;
  // ---- Halı ve yol ışıkları ----
  b.box(x, 0, (z0 + zk) / 2, 4.6, 0.012, zk - z0 - 0.5, { c: '#6a1530', rough: 1 }); for (const s of [-1, 1]) { b.box(x + s * 2.4, 0, (z0 + zk) / 2, 0.16, 0.016, zk - z0 - 0.5, G); for (let Z = z0 + 4; Z < zk - 4; Z += 3.4) { R.put('ropePost', x + s * 3, Z, 0, { hit: 0.15, h: 1 }); d.box(x + s * 2.4, 0.016, Z, 0.24, 0.04, 0.24, { c: '#ffe2a0', glow: 1 }); } }
  // Işık kuleleri: üst üste halkalar ve göğe uzanan hüzme
  for (const [X, Z, c] of [[x0 + 4, z0 + 5, MOR], [x1 - 4, z0 + 5, MAVI], [x0 + 4, z1 - 5, MAVI], [x1 - 4, z1 - 5, MOR], [x - 9, zk - 3, '#ffcf70'], [x + 9, zk - 3, '#ffcf70']]) {
    b.cyl(X, 0, Z, 0.55, 0.45, 0.5, { c: KOYU, seg: 16 }); b.cyl(X, 0.5, Z, 0.12, 0.09, 5, { ...G, seg: 10 }); for (let k = 0; k < 4; k++) d.cyl(X, 1.4 + k * 1.1, Z, 0.42 - k * 0.05, 0.42 - k * 0.05, 0.12, { c, glow: 1, seg: 18 }); d.cyl(X, 5.5, Z, 0.24, 0.05, 0.5, { c: '#ffffff', glow: 1, seg: 12 }); R.col(X - 0.5, Z - 0.5, X + 0.5, Z + 0.5, 0, 3, { cam: false });
    isik(X, 5.8, Z, 4.5, c); isik(X, 9, Z, 3.2, c); isik(X, 12.5, Z, 2.4, c); havuz(X, Z, 6, c); ctx.lights.add({ x: X, y: 4.4, z: Z, range: 15, power: 34, color: c, inside: false });
  } yield;
  // ---- Cam vitrinler ----
  [['vip_tac', 1.7], ['vip_yumurta', 1.6], ['vip_maske', 1.4], ['vip_kurukafa', 1.7], ['vip_ejder', 1.3], ['vip_kulce', 1.4]].forEach(([id, s], i) => { const X = x + (i % 2 ? 1 : -1) * 7.5, Z = z0 + 6.5 + (i >> 1) * 5.2; b.box(X, 0, Z, 1.2, 1, 1.2, { c: KOYU }); b.box(X, 1, Z, 1.3, 0.08, 1.3, G); d.geom(itemGeo(id), X, 1.08, Z, i % 2 ? -Math.PI / 2 : Math.PI / 2, s); g.box(X, 1.08, Z, 1.1, 1.15, 1.1, { c: '#ffffff' }); b.box(X, 2.23, Z, 1.2, 0.06, 1.2, G); d.box(X, 2.18, Z, 0.7, 0.04, 0.7, { c: '#fff4d0', glow: 1 }); R.col(X - 0.65, Z - 0.65, X + 0.65, Z + 0.65, 0, 2.3, { cam: false }); havuz(X, Z, 2.4, '#ffe2a0'); });
  yield;
  // ---- Özel araba podyumu ----
  { const X = x0 + 9, Z = zk - 11, c = getCarGeometry(VIP_ARABA, CAR_COLORS[1].hex); b.cyl(X, 0, Z, 3.3, 3.2, 0.3, { c: KOYU, seg: 36 }); d.cyl(X, 0.28, Z, 3.24, 3.24, 0.05, { c: '#ffcf70', glow: 1, seg: 36 }); b.cyl(X, 0.33, Z, 3.0, 3.0, 0.03, { c: '#2a2233', rough: 0.25, metal: 0.3, seg: 36 }); const gv = c.body ?? c.geometry ?? c.near; const a = Math.PI + 0.6, ca = Math.cos(a), sa = Math.sin(a); if (gv) d.geom(gv, X, 0.36, Z, a, 1); for (const w of c.wheels ?? []) if (c.wheel) d.geom(c.wheel, X + ca * w[0] + sa * w[2], 0.36 + w[1], Z - sa * w[0] + ca * w[2], a + (w[0] > 0 ? 0 : Math.PI), 1);
    R.col(X - 2.9, Z - 2.9, X + 2.9, Z + 2.9, 0, 1.5, { cam: false }); havuz(X, Z, 6, '#ffd890'); isik(X, 1.2, Z, 5, '#ffcf70'); ctx.lights.add({ x: X, y: 4.5, z: Z, range: 11, power: 40, color: '#ffe2b0', inside: false }); R.sign(plate(ctx, 1024, 130, 'ALTIN SULTAN: YALNIZ VIP DEPODAN', { bg: '#120d1a', fg: '#ffd76a' }), X, 0.95, Z - 3.75, Math.PI, 5.4, 0.68, 0.8); b.box(X, 0, Z - 3.65, 5.6, 1.35, 0.12, { c: KOYU }); }
  // ---- Deponun kabuğu ----
  b.box(x, 0, zk + 3.6, 7.6, 4, 6.8, { c: '#241c30', pat: PAT.stucco, skip: 32 | 8 }); b.box(x, 4, zk + 3.4, 8.6, 0.5, 7.9, G); ctx.colliders.add(x - 3.8, zk, x + 3.8, zk + 7.1, 0, 4.5); for (const s of [-1, 1]) { b.cyl(x + s * 4.2, 0, zk - 0.7, 0.3, 0.26, 4, { ...G, seg: 16 }); d.cyl(x + s * 4.2, 1.9, zk - 0.7, 0.36, 0.36, 0.1, { c: MOR, glow: 1, seg: 16 }); R.col(x + s * 4.2 - 0.3, zk - 1, x + s * 4.2 + 0.3, zk - 0.4, 0, 4, { cam: false }); } for (const s of [-1, 1]) R.inst('tree2', x + s * 16, z1 - 4, s, { hit: 0.3 }); isik(x, 4.6, zk - 1, 6, '#ffcf70'); havuz(x, zk - 3, 7, '#ffd890');
}
export const VIP_BOLGE = [{ name: 'vip', box: [V.x0, V.z0, V.x1, V.z1], build, det: 110, floor(F) { F.floor('kaldirim', V.x0 - 0.4, 68, V.x1 + 0.4, V.z1 + 0.5, { c: '#4d4758', pat: PAT.tile, rough: 0.45 }); } }];
