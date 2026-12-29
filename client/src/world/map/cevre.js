// Çarşının arkasındaki apartmanlar ve çevre yolunun lambaları.
import { PAT } from '../materials.js';
import { ROADS, TRACK, trackAt } from '../../../../shared/map.js';
import { apartment, PC } from './bina.js';

const CEP = [[-60, -43.2], [-40.8, -24], [-14.4, -4.8], [4.8, 14.4], [24, 38.4], [40.8, 52.8]]; // ara sokakların arasında kalan parseller
const names = ['ÇINAR APT.', 'BEREKET APT.', 'YILDIZ APT.', 'HUZUR APT.', 'GÜNEŞ APT.', 'LALE APT.'];
function row(s) {
  return function* build(R) {
    const r = R.ctx.rand; for (let i = 0; i < CEP.length; i++) { const [x0, x1] = CEP[i], z0 = s < 0 ? -40.8 : 31.4, z1 = s < 0 ? -31.4 : 40.8; apartment(R, x0, z0, x1, z1, 2 + Math.floor(r() * 3), PC[Math.floor(r() * PC.length)], { front: s < 0 ? 'n' : 's', roof: r() < 0.6 ? 'kiremit' : 'düz', shop: i % 2, name: i % 2 ? null : names[(i + (s > 0 ? 3 : 0)) % 6] }); yield; }
    for (const [x, z] of [[-42, 42.6], [21.4, 42.6], [39.6, 42.6]]) R.inst('trashBin', x, s * z, 0, { hit: 0.27 }); for (const x of [-50, -31, 30, 47]) R.inst('car' + (1 + Math.floor(r() * 3)), x, s < 0 ? -46.4 : 44.4, Math.PI / 2 * (s < 0 ? 1 : -1), { hit: 'oto', tint: [0.7 + r() * 0.5, 0.7 + r() * 0.5, 0.7 + r() * 0.5] });
  };
}
const saha = { c: '#9c917f', pat: PAT.concrete, rough: 0.92 };
export const CEVRE = [
  { name: 'kuzeyApt', box: [-60, -42, 53, -31], build: row(-1), mass: 520, floor(G) { G.floor('kaldirim', -62, -42.4, 54, -31, saha); } },
  { name: 'guneyApt', box: [-60, 31, 53, 41], build: row(1), mass: 520, floor(G) { G.floor('kaldirim', -62, 31, 54, 40.4, saha); } },
];
// Yol lambaları: asfalt yolların iki yanında şaşırtmalı
export function* streets(ctx) {
  for (const r of ROADS) {
    if (r.kind !== 'asfalt') continue; const n = r.pts.length, off = r.half + (r.walk ? 1 : 1.2); let left = 12, side = 1;
    for (let i = 1; i < n + (r.closed ? 1 : 0); i++) {
      const a = r.pts[i - 1], b = r.pts[i % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
      for (; left < L; left += r.id === 'kiyi' ? 34 : 26) { const x = a[0] + ux * left - uz * off * side, z = a[1] + uz * left + ux * off * side; if (!ROADS.some((q) => q !== r && q.kind !== 'toprak' && q.pts.some((p, k) => { if (!k) return false; const o = q.pts[k - 1], ex = p[0] - o[0], ez = p[1] - o[1], t = Math.max(0, Math.min(1, ((x - o[0]) * ex + (z - o[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(x - o[0] - ex * t, z - o[1] - ez * t) < q.half + q.walk + 0.8; })) && trackAt(x, z).d > TRACK.half + 4) ctx.lamp('direk', x, z, Math.atan2(uz * side, -ux * side)); side = -side; } left -= L;
    }
    yield;
  }
}
