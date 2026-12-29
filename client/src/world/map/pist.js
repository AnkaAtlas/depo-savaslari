// Yarış pisti çevresi: start takı, tribünler, padok, tur tablosu, dış kenar bariyerleri, reklam panoları, ışık direkleri.
import { PAT } from '../materials.js';
import { TRACK, TRACK_LINE, PIT, trackAt } from '../../../../shared/map.js';
import { propNote } from './kit.js';
import { shed, plate, TRIM } from './bina.js';
import { curve } from './ground.js';
import { SANS, fit } from '../text.js';

const N = TRACK_LINE.length, H = TRACK.half, out = (i, u) => { const p = TRACK_LINE[(i + N) % N]; return [p.x - p.tz * u, p.z + p.tx * u]; };
// Dış kenardaki bariyer: pistin başka bir kesimine taşmayan noktalar
const clear = (x, z, d) => trackAt(x, z).d >= d - 0.6;
// Kırmızı-beyaz beton bariyer parçası (ucuz, uzaktan da görünür)
function wall(R, x0, z0, x1, z1, k) { const l = Math.hypot(x1 - x0, z1 - z0); R.b.box((x0 + x1) / 2, 0, (z0 + z1) / 2, l + 0.02, 0.85, 0.42, { c: k % 2 ? '#c8372c' : '#efe9dc', ry: Math.atan2(-(z1 - z0), x1 - x0), taper: 0.75, rough: 0.8, skip: 8 }); }

function* track(R) {
  const { b, d, ctx } = R, g = TRACK_LINE[0], gr = Math.atan2(g.tx, g.tz);
  // Start takı
  R.put('startGantry', g.x, g.z, gr, { hit: 0, mass: true }); for (const s of [-1, 1]) R.col(g.x + Math.cos(gr) * 8 * s - 0.75, g.z - Math.sin(gr) * 8 * s - 0.75, g.x + Math.cos(gr) * 8 * s + 0.75, g.z - Math.sin(gr) * 8 * s + 0.75, 0, 6, { cam: false });
  const sg = propNote('startGantry').sign, uv = plate(ctx, 1024, 108, 'ÇARŞI PİSTİ', { bg: '#1b1d22', fg: '#f6f2e6', weight: 900 }); for (const q of [0, Math.PI]) R.sign(uv, g.x + Math.sin(gr + q) * (sg[2] + 0.01), sg[1], g.z + Math.cos(gr + q) * (sg[2] + 0.01), gr + q, sg[3], sg[4], 0.4);
  for (const s of [-1, 1]) { const [x, z] = out(0, s * 9.6); ctx.lamp('floodlight', x, z, s > 0 ? Math.PI : 0); }
  yield;
  // Dış bariyer: virajların dışında lastik duvarı, düzlüklerde seyrek beton blok
  let run = [], k = 0; const flush = () => { if (run.length > 1) { for (let i = 1; i < run.length; i++) if (i % 2 || i === run.length - 1) { const a = run[Math.max(0, i - (i % 2 ? 1 : 1))], c = run[i]; ctx.colliders.addSeg(a[0], a[1], c[0], c[1], 0.45, 1); } } run = []; };
  for (let i = 0; i < N; i++) { const c = (curve[i] + curve[(i + 4) % N] + curve[(i + N - 4) % N]) / 3; if (Math.abs(c) < 0.017) { flush(); continue; } const s = c > 0 ? -1 : 1, [x, z] = out(i, s * (H + 5.2)); if (!clear(x, z, H + 5.2) || ctx.mask.at(x, z) & 1) { flush(); continue; } if (run.length && Math.hypot(run[run.length - 1][0] - x, run[run.length - 1][1] - z) > 6) flush(); const l = run[run.length - 1]; if (l) { const L = Math.hypot(x - l[0], z - l[1]), m = Math.max(1, Math.round(L / 0.72)); for (let q = 0; q < m; q++) ctx.scatter.add('tireStack', l[0] + (x - l[0]) * (q + 0.5) / m, 0, l[1] + (z - l[1]) * (q + 0.5) / m, k++ * 1.7, 1, k % 4 === 0 ? [2.6, 0.5, 0.45] : k % 4 === 2 ? [3.4, 3.3, 3.1] : null); } run.push([x, z]); if (i % 60 === 0) yield; } flush(); yield;
  // Ana düzlük: seyirci tarafında bariyer (pist yolunun ağzı açık)
  for (let i = 0, q = 0; i < N; i++) { const a = TRACK_LINE[i]; if (a.z < -98 || Math.abs(curve[i]) > 0.012) continue; const [x0, z0] = out(i, H + 2.4), [x1, z1] = out(i + 1, H + 2.4); if (x0 > 2 && x0 < 27 || x1 < -44 || x0 > 84) continue; wall(R, x0, z0, x1, z1, q++); ctx.colliders.addSeg(x0, z0, x1, z1, 0.25, 0.9); }
  yield;
  // Reklam panoları, viraj okları ve ışık direkleri
  const ads = ['DEPO SAVAŞLARI', 'HURDACI DAYI', 'GÖLGE OSMAN', 'ÇARŞI BANKASI', 'OTO GALERİ', 'SİMİT SARAYI', 'BALIKÇI İSKELE', 'YENİ MAHALLE'].map((t, i) => plate(ctx, 512, 80, t, { bg: ['#a3262b', '#1f4f7a', '#2f5d50', '#22282c', '#c98a1e', '#7b3f6d', '#1f6f68', '#8d3b26'][i], fg: '#fbf3df', weight: 900 }));
  const arrow = ctx.signs.alloc(128, 96); ctx.signs.draw(arrow, (g2, w, h) => { g2.fillStyle = '#f4f1e8'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#c8372c'; for (let i = 0; i < 3; i++) { g2.beginPath(); const x = 12 + i * 38; g2.moveTo(x, 10); g2.lineTo(x + 18, 10); g2.lineTo(x + 40, h / 2); g2.lineTo(x + 18, h - 10); g2.lineTo(x, h - 10); g2.lineTo(x + 22, h / 2); g2.fill(); } });
  const flip = [arrow.uv[2], arrow.uv[1], arrow.uv[0], arrow.uv[3]]; let ad = 0, lamp = 0, ar = 0;
  for (let i = 0; i < N; i++) { const p = TRACK_LINE[i], c = curve[i], s = c > 0 ? -1 : 1;
    if (p.s - ar > 13 && Math.abs(c) > 0.028) { const [x, z] = out(i, s * (H + 6.6)); if (clear(x, z, H + 6.4)) { ar = p.s; const ry = Math.atan2(p.x - x, p.z - z) - s * 0.5; for (const q of [-0.7, 0.7]) d.box(x + Math.cos(ry) * q, 0, z - Math.sin(ry) * q, 0.08, 1.1, 0.08, { c: '#6b7478' }); d.push(x, 1.0, z, ry).box(0, 0, -0.04, 1.75, 1.3, 0.06, { c: '#8e979a' }).pop(); R.sign(s > 0 ? flip : arrow.uv, x, 1.65, z, ry, 1.7, 1.25, 0.3); } }
    if (p.s - lamp > 52) { const s2 = Math.abs(c) > 0.008 ? s : 1, [x, z] = out(i, s2 * (H + 8)); if (clear(x, z, H + 7.8) && !(ctx.mask.at(x, z) & 1)) { lamp = p.s; ctx.lamp('floodlight', x, z, Math.atan2(p.x - x, p.z - z)); } }
    if (p.s - ad > 34 && Math.abs(c) < 0.02) { const s2 = clear(...out(i, H + 4), H + 3.8) && p.z < -98 ? 1 : -1, [x, z] = out(i, s2 * (H + 4)); if (clear(x, z, H + 3.6)) { const uvA = ads[Math.floor(p.s / 34) % ads.length], ry = Math.atan2(p.x - x, p.z - z); ad = p.s; d.push(x, 0, z, ry).box(0, 0.15, -0.06, 6.2, 1.05, 0.08, { c: '#5b6468' }); for (const q of [-2.6, 0, 2.6]) d.box(q, 0, -0.35, 0.08, 1.1, 0.08, { c: '#6b7478', rx: 0.35 }); d.pop(); R.sign(uvA, x, 0.67, z, ry, 6.0, 0.94, 0.25); ctx.colliders.addSeg(x + Math.cos(ry) * 3, z - Math.sin(ry) * 3, x - Math.cos(ry) * 3, z + Math.sin(ry) * 3, 0.12, 1.1); } } }
  void b;
}
function* paddock(R) {
  const { b, d, ctx } = R, r = ctx.rand;
  for (let i = 0; i < 4; i++) { shed(R, -43 + i * 9.2, -73.4, -34.2 + i * 9.2, -65.4, 4.4, ['#b9c0c0', '#a8b4ba', '#c2bba9', '#aab5a8'][i], { front: 'n', door: 5.4, name: 'PADOK ' + (i + 1), roof: ['#a3262b', '#8b9296', '#1f4f7a', '#8b9296'][i] }); if (i % 2) yield; }
  for (let i = 0; i < 6; i++) R.inst('flagPole', -45 + i * 7.6, -81.6, 0, { hit: 0.15, tint: [[1, 1, 1], [1.2, 0.9, 0.8], [0.8, 1, 1.3]][i % 3] }); R.inst('tireStack', -26, -75.2, 0, { hit: 0.36 }); R.inst('tireStack', -25.2, -75.3, 1, { hit: 0.36 }); R.inst('barrel', -16.6, -75, 0, { hit: 0.3 }); R.inst('car1', -31, -77.6, Math.PI / 2, { hit: 'oto' }); R.inst('van', -39.5, -77.8, Math.PI / 2 + 0.05, { hit: 'oto' });
  // Pit gişesi ve tur tablosu: pist yolunun doğusunda, yola bakar
  const px = PIT.x + 7.3; R.put('pitBooth', px, PIT.z, -Math.PI / 2, { mass: true, h: 3.2 }); const ps = propNote('pitBooth').sign; R.sign(plate(ctx, 384, 60, 'TUR GİŞESİ', { bg: '#22282c', fg: '#f0c566' }), px - ps[2] - 0.01, ps[1], PIT.z, -Math.PI / 2, ps[3], ps[4], 0.4);
  const bz = PIT.z + 5.6, bx = px + 0.3; for (const q of [-2.1, 2.1]) b.box(bx, 0, bz + q, 0.18, 4.4, 0.18, { c: '#3a4248', metal: 0.4, rough: 0.5 }); b.box(bx - 0.02, 1.2, bz, 0.16, 3.3, 4.6, { c: '#1b1d22' }); b.box(bx - 0.02, 4.5, bz, 0.9, 0.12, 4.9, { c: '#a3262b' }); R.col(bx - 0.2, bz - 2.3, bx + 0.2, bz + 2.3, 0, 4.5, { cam: false });
  const rec = ctx.signs.alloc(512, 360); let sig = null; const drawLaps = () => { const L = ctx.store.laps ?? [], k = JSON.stringify(L.slice(0, 7)); if (k === sig) return; sig = k; ctx.signs.draw(rec, (g, w, h) => { g.fillStyle = '#14171b'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8372c'; g.fillRect(0, 0, w, 52); g.fillStyle = '#fff6e0'; g.font = `900 34px ${SANS}`; g.fillText('TUR REKORLARI', w / 2, 28); for (let i = 0; i < 7; i++) { const e = L[i], y = 78 + i * 42; g.fillStyle = i % 2 ? '#1b2026' : '#20262d'; g.fillRect(8, y - 19, w - 16, 38); g.fillStyle = ['#f3c84a', '#cfd6db', '#d08a4e'][i] ?? '#8f9aa3'; g.textAlign = 'left'; g.font = `800 26px ${SANS}`; g.fillText(String(i + 1), 24, y + 1); g.fillStyle = e ? '#f1ece0' : '#5b656e'; fit(g, e?.name ?? 'Boş', `700 $px ${SANS}`, 26, 260); g.fillText(e?.name ?? 'Boş', 60, y + 1); g.textAlign = 'right'; g.font = `800 26px ${SANS}`; g.fillText(e ? `${Math.floor(e.ms / 60000)}:${(e.ms % 60000 / 1000).toFixed(2).padStart(5, '0')}` : '-:--.--', w - 24, y + 1); g.textAlign = 'center'; } }); };
  drawLaps(); ctx.onSync.push(drawLaps); ctx.store.on?.('laps', drawLaps); R.sign(rec.uv, bx - 0.115, 2.85, bz, -Math.PI / 2, 4.4, 3.1, 0.5); ctx.town.halos.push([bx - 0.7, 4.3, bz, 1.4, '#ffe0a8']);
  yield;
  // Tribünler ve arkasındaki büfe binası (levha arka duvarında)
  for (let i = 0; i < 4; i++) { const x = 34.6 + i * 12.1; R.put('grandstand', x, -78.4, Math.PI, { mass: true, h: 5 }); if (i % 2) yield; }
  const P = [76, 0, -69.6], z1 = P[2] - 0.1, x0 = P[0] - 8, x1 = P[0] + 8, z0 = z1 - 4.6, c = '#d5c9ae'; b.box(P[0], 0, (z0 + z1) / 2, 16, 3.6, z1 - z0, { c, pat: PAT.brick, skip: 12 }); b.box(P[0], 3.6, (z0 + z1) / 2, 16.6, 0.3, z1 - z0 + 0.6, { c: TRIM, top: '#8f8a84' }); R.col(x0, z0, x1, z1, 0, 3.9);
  for (const s of [-1, 1]) { d.box(P[0] + s * 5, 1, z1 + 0.05, 3.2, 1.5, 0.1, { c: '#35505a', pat: PAT.window + 64, rough: 0.12 }); d.box(P[0] + s * 5, 0.9, z1 + 0.18, 3.5, 0.1, 0.4, { c: '#6b4630' }); for (let q = 0; q < 6; q++) { const a = P[0] + s * 5 - 1.9 + q * 0.633, e = a + 0.633, cc = q % 2 ? TRIM : '#a3262b'; d.quad([a, 2.5, z1 + 1.2], [e, 2.5, z1 + 1.2], [e, 3, z1], [a, 3, z1], { c: cc }); d.quad([e, 2.48, z1 + 1.2], [a, 2.48, z1 + 1.2], [a, 2.98, z1], [e, 2.98, z1], { c: cc }); } }
  R.sign(plate(ctx, 512, 72, 'TRİBÜN BÜFE', { bg: '#a3262b', fg: '#fbf3df' }), P[0], 3.25, z1 + 0.03, 0, 4, 0.56, 0.3); ctx.town.halos.push([P[0], 2.6, z1 + 0.5, 0.9, '#ffd9a0']);
  for (let i = 0; i < 4; i++) { R.inst('parkBench', 62 + i * 9.5, -61, 0, { hit: 0 }); } R.inst('trashBin', 68.6, -61, 0, { hit: 0.27 }); void r;
}
function workshop(R) { // arka viraj: tamircinin barakası
  const { d } = R; shed(R, 95, -211, 106, -202.5, 3.8, '#a08a72', { front: 's', door: 3.8, name: 'VİRAJ TAMİR', roof: '#8d5a44' }); R.put('tirePile', 92.4, -205.4, 0.5); R.inst('barrel', 107.4, -201.8, 0, { hit: 0.3 }); R.inst('barrel', 107.9, -202.6, 1, { hit: 0.3 }); R.inst('car3', 102, -196.5, 2.2, { hit: 'oto', tint: [0.75, 0.6, 0.5] }); R.inst('trafficCone', 88.4, -198.4); R.inst('trafficCone', 96.2, -193.2); d.box(97, 0, -200.6, 1.6, 0.8, 0.8, { c: '#a3262b', metal: 0.3, rough: 0.5 }); R.col(96.2, -201, 97.8, -200.2, 0, 0.8, { cam: false }); R.ctx.lamp('streetLamp', 90.2, -200.5, 0);
}
const yard = { c: '#8f8d88', pat: PAT.concrete, rough: 0.95 };
export const PIST = [
  { name: 'pist', box: [-104, -209, 116, -84], build: track, det: 130, floor(G) { G.patch(95, -199, 11, 8); G.patch(20, -148, 9, 7, '#a08a60'); } },
  { name: 'padok', box: [-46, -84, 88, -60], build: paddock, floor(G) { G.floor('kaldirim', -46, -83.4, 9, -64.6, yard); G.floor('kaldirim', 19, -83, 24, -63, yard); G.floor('kaldirim', 27, -76, 80, -73.6, yard); G.floor('kaldirim', 58, -69.6, 90, -59, { c: '#ab9d86', pat: PAT.paving, rough: 0.9 }); } },
  { name: 'virajtamir', box: [88, -212, 108, -194], build: workshop },
];
