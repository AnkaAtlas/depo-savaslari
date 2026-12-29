// Yeni Mahalle: arsaların zemini, giriş tabelası, küçük park. Arsaların kendisi ve işletmeler arsa.js'te.
import { PAT } from '../materials.js';
import { LOTS } from '../../../../shared/map.js';
import { lotSoil } from './arsa.js';
import { plate } from './bina.js';

function* mahalle(R) {
  const { b, d, ctx } = R, Q = Math.PI / 2, kare = { c: '#a89c88', pat: PAT.brick }, wood = { c: '#6b4630', pat: PAT.planksV };
  // Giriş tabelası: yolun iki yanında ayaklar, üstte levha
  for (const s of [-1, 1]) { b.box(14 + s * 7, 0, 61, 0.7, 1, 0.7, kare); b.box(14 + s * 7, 1, 61, 0.32, 4.9, 0.32, wood); R.col(14 + s * 7 - 0.4, 60.6, 14 + s * 7 + 0.4, 61.4, 0, 5, { cam: false }); } b.box(14, 5.1, 61, 14.6, 1.3, 0.26, { c: '#2f5d50' }); b.box(14, 6.4, 61, 15.2, 0.16, 0.6, { c: '#b5573a' });
  const uv = plate(ctx, 768, 92, 'YENİ MAHALLE', { bg: '#2f5d50', fg: '#f6eeda', weight: 900 }), arka = plate(ctx, 768, 92, 'YOLUN AÇIK OLSUN', { bg: '#2f5d50', fg: '#f6eeda' }); R.sign(uv, 14, 5.75, 60.86, Math.PI, 9.2, 1.1, 0.4); R.sign(arka, 14, 5.75, 61.14, 0, 9.2, 1.1, 0.3); yield;
  // Cadde arasındaki bahçe: banklar, çardak
  for (const x of [-37, -9, 51]) { R.inst('parkBench', x, 121, 0, { hit: 'oto' }); R.inst('parkBench', x + 5, 127, Math.PI, { hit: 'oto' }); ctx.lamp('streetLamp', x + 2.5, 124, 0); R.inst('trashBin', x + 7.4, 126.6, 0, { hit: 0.27 }); }
  b.push(72, 0, 124); for (const x of [-2, 2]) for (const z of [-2, 2]) b.box(x, 0, z, 0.18, 2.6, 0.18, wood); b.box(0, 2.6, 0, 5, 0.14, 5, { c: '#8a5a38' }); b.gable(0, 2.74, 0, 5.2, 5.2, 1.2, { c: '#b5573a', pat: PAT.roof }, { c: '#e8dcc0' }); b.pop(); for (const x of [70, 74]) for (const z of [122, 126]) R.col(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 0, 2.6, { cam: false }); d.box(72, 0.42, 124, 2.2, 0.1, 1, { c: '#b98a5a', pat: PAT.planksH }); d.box(72, 0, 124, 0.3, 0.42, 0.6, { c: '#6b4630' }); R.col(70.9, 123.5, 73.1, 124.5, 0, 0.6, { cam: false }); yield;
  // Boş sokak uçlarına babalar: yol burada biter
  for (const z of [94, 150]) for (let i = -2; i <= 2; i++) R.inst('bollard', 90.6, z + i * 1.5, 0, { hit: 0.2 }); for (let i = -2; i <= 2; i++) R.inst('bollard', -62.6, 94 + i * 1.5, 0, { hit: 0.2 }); R.put('mailbox', 20.6, 87.6, Q); void d;
}
export const MAHALLE = [{ name: 'mahalle', box: [-64, 58, 92, 188], build: mahalle, mass: 420, floor(G) {
  for (const l of LOTS) { const f = l.rot === 0 ? -1 : 1, i = 0.12; G.floor('toprak', l.x - l.w / 2 + i, l.z + f * i, l.x + l.w / 2 - i, l.z + f * (l.d - i), lotSoil); }
  G.floor('kaldirim', 69.4, 121.4, 74.6, 126.6, { c: '#ab9d86', pat: PAT.paving, rough: 0.9 }); for (const x of [-37, -9, 51]) G.floor('kaldirim', x - 1.6, 119.6, x + 8.6, 128.4, { c: '#ab9d86', pat: PAT.paving, rough: 0.9 });
} }];
