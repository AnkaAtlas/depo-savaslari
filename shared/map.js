// Çarşının dışı (metre, Y yukarı, kuzey -z): yollar, su, galeri, pazar, pist. Çarşının kendisi layout.js'te.
export const BOUNDS = { minX: -264, maxX: 284, minZ: -216, maxZ: 206 };
const r1 = (v) => Math.round(v * 1000) / 1000;

// ---- Yollar ---- kind: asfalt | parke | toprak; half: yarı en, walk: kaldırım eni; ilk kayıt Çarşı Caddesi'dir
export const RING = { x0: -90, z0: -50, x1: 118, z1: 48 };
const road = (id, kind, half, walk, pts, closed = false) => ({ id, kind, half, walk, pts, closed });
export const ROADS = [
  road('carsi', 'parke', 5, 6, [[-50, 0], [54, 0]]),
  road('cevre', 'asfalt', 5, 3, [[RING.x0, RING.z0], [RING.x1, RING.z0], [RING.x1, RING.z1], [RING.x0, RING.z1]], true),
  ...[-18, 0, 18].flatMap((x) => [road('ara-k' + x, 'parke', 3, 0, [[x, -11], [x, RING.z0 + 5]]), road('ara-g' + x, 'parke', 3, 0, [[x, 11], [x, RING.z1 - 5]])]),
  road('arka-k', 'parke', 2.5, 0, [[-49, -28.5], [53, -28.5]]), road('arka-g', 'parke', 2.5, 0, [[-49, 28.5], [53, 28.5]]),
  road('liman', 'asfalt', 5, 2, [[RING.x1, 0], [230, 0]]), road('sahil', 'asfalt', 4, 2, [[230, -76], [230, 92]]),
  road('pist', 'asfalt', 5, 0, [[14, RING.z0], [14, -84]]),
  road('kiyi', 'asfalt', 4, 0, [[RING.x0, 0], [-146, 0], [-159, 14], [-164, 34], [-165, 62], [-160, 94], [-142, 122], [-112, 142], [-78, 150], [-62, 150]]),
  road('mahalle', 'asfalt', 4, 2, [[14, RING.z1], [14, 150]]), road('yeni', 'asfalt', 3.5, 2, [[-62, 94], [90, 94]]), road('bahce', 'asfalt', 4, 2, [[-62, 150], [90, 150]]),
  road('eglence', 'asfalt', 4, 2, [[118, 48], [118, 62], [230, 62]]), road('fuar', 'asfalt', 3.5, 2, [[174, 62], [174, 164]]),
  road('orman', 'toprak', 3, 0, [[-146, 0], [-168, -10], [-190, -24], [-212, -62], [-214, -104], [-196, -142], [-164, -168], [-132, -160], [-122, -128], [-138, -92], [-146, -46], [-146, 0]]),
];
// En yakın yol noktası: {x, z, r (yolun yönü), d, road}. Toprak yol sayılmaz
export function nearestRoad(x, z) {
  let best = null;
  for (const q of ROADS) {
    if (q.kind === 'toprak') continue;
    for (let i = 1; i < q.pts.length + (q.closed ? 1 : 0); i++) {
      const [ax, az] = q.pts[i - 1], [bx, bz] = q.pts[i % q.pts.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { x: px, z: pz, r: Math.atan2(dx, dz), d, road: q };
    }
  }
  return best;
}

// ---- Su ----
export const WATER = { sea: { x0: 246, z0: -110, x1: 700, z1: 130 }, lake: { x: -214, z: 62, rx: 42, rz: 34 } };
export const PIER = { x0: 238, z0: 36, x1: 272, z1: 43 };

// ---- Oto Galeri ve Araba Pazarı ----
export const DEALER = { x0: 138, z0: -43, x1: 174, z1: -16.5, door: [156, -16.5], show: [[142.5, -12.9], [149.4, -12.9], [162.6, -12.9], [169.5, -12.9]] };
export const CARLOT = { x0: 138, z0: 12, x1: 176, z1: 42, desk: [141, 14.2], spots: [21.7, 32.8].flatMap((z) => [145.6, 149.5, 157.2, 161.2, 169, 173].map((x) => [x, z])) };

// ---- Pist ----
export const TRACK = { half: 6.5, start: [32, -92], gates: 12, grid: 6 };
const CTRL = [[14, -92], [36, -92], [64, -92], [86, -94], [101, -104], [106.3, -120.3], [104.2, -134.2], [108.9, -147.9], [106.9, -163.8], [97, -177.6], [79.5, -185.1], [63.6, -179.7], [56.4, -161.7], [44, -149.8], [31.8, -148.7], [22.8, -162.8], [7.4, -178.2], [-10.1, -178], [-16, -167.4], [-21.3, -152.6], [-35.6, -144.2], [-46.2, -149.3], [-47.5, -165.3], [-56.8, -182.2], [-73.3, -188.5], [-85.2, -177.1], [-91.9, -152.9], [-93.4, -129.6], [-86.5, -108.6], [-74, -95.2], [-58, -92], [-30, -92], [-8, -92]];
export const TRACK_LINE = (() => { // {x, z, tx, tz (birim teğet), s (başlangıç çizgisinden metre)}: 2 m aralıklı
  const n = CTRL.length, raw = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [0, 1, 2, 3].map((k) => CTRL[(i + k) % n]); for (let j = 0; j < 40; j++) { const t = j / 40, t2 = t * t, t3 = t2 * t; raw.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); } }
  let s0 = 0; for (let i = 1; i < raw.length; i++) if (Math.hypot(raw[i][0] - TRACK.start[0], raw[i][1] - TRACK.start[1]) < Math.hypot(raw[s0][0] - TRACK.start[0], raw[s0][1] - TRACK.start[1])) s0 = i;
  const R = [...raw.slice(s0), ...raw.slice(0, s0)], cum = [0]; for (let i = 1; i <= R.length; i++) { const a = R[i - 1], b = R[i % R.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[R.length], N = Math.round(L / 2), out = []; let k = 0; for (let i = 0; i < N; i++) { const s = i * L / N; while (cum[k + 1] < s) k++; const f = (s - cum[k]) / (cum[k + 1] - cum[k]), a = R[k], b = R[(k + 1) % R.length]; out.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, s }); }
  for (let i = 0; i < N; i++) { const a = out[(i + N - 1) % N], b = out[(i + 1) % N], d = Math.hypot(b.x - a.x, b.z - a.z); out[i].tx = (b.x - a.x) / d; out[i].tz = (b.z - a.z) / d; }
  out.length_m = L; return out;
})();
export const TRACK_LEN = TRACK_LINE.length_m;
// Pistin en yakın noktası: i örnek sırası, s başlangıçtan metre, d orta çizgiye uzaklık
export function trackAt(x, z) { let b = 0, bd = Infinity; for (let i = 0; i < TRACK_LINE.length; i++) { const p = TRACK_LINE[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } } return { i: b, s: TRACK_LINE[b].s, d: Math.sqrt(bd) }; }
// Tur kapıları: sırayla geçilir, 0 başlangıç çizgisidir
export const TRACK_GATES = Array.from({ length: TRACK.gates }, (_, i) => { const want = i * TRACK_LEN / TRACK.gates; return TRACK_LINE.reduce((a, p) => Math.abs(p.s - want) < Math.abs(a.s - want) ? p : a); });
// (ax,az)->(bx,bz) hareketi kapıyı ileri yönde geçtiyse geçiş anının oranı (0-1), yoksa -1
export function crossGate(i, ax, az, bx, bz) {
  const g = TRACK_GATES[i], da = (ax - g.x) * g.tx + (az - g.z) * g.tz, db = (bx - g.x) * g.tx + (bz - g.z) * g.tz; if (da >= 0 || db < 0) return -1;
  const t = da / (da - db), x = ax + (bx - ax) * t, z = az + (bz - az) * t; return Math.hypot(x - g.x, z - g.z) <= TRACK.half + 3 ? t : -1;
}
export const trackGrid = (i) => { const p = TRACK_LINE[(TRACK_LINE.length - 4 - Math.floor(i / 2) * 5) % TRACK_LINE.length], side = i % 2 ? 2.6 : -2.6; return { pos: [r1(p.x - p.tz * side), 0, r1(p.z + p.tx * side)], r: r1(Math.atan2(p.tx, p.tz)) }; };
export const PIT = { x: 14, z: -74 }; // pist girişindeki tur tablosu ve görevli

// ---- Yeni Mahalle: arsalar ---- (x,z) ön kenarın ortası (yola bakan), rot 0: +z'ye bakar; w x d metre. Yerel z<0 arsanın içi
export const LOT_SIZES = { S: { name: 'Küçük', w: 13, d: 14 }, M: { name: 'Orta', w: 20, d: 24 }, L: { name: 'Büyük', w: 30, d: 30 } };
export const LOTS = (() => {
  const out = [], row = (size, z, rot, street, xs, prices) => xs.forEach((x, i) => { const s = LOT_SIZES[size], id = out.length; out.push({ id, no: id + 1, size, street, x, z, rot, w: s.w, d: s.d, price: prices[i] }); });
  row('M', 88, 0, 'Yeni Cadde', [-48, -27, -6, 34, 55, 76], [69500, 76000, 82000, 82000, 76000, 69500]);
  row('S', 100, Math.PI, 'Yeni Cadde', [-44.5, -30.5, -16.5, -2.5, 30.5, 44.5, 58.5, 72.5], [19500, 21000, 22500, 23500, 23500, 22500, 21000, 19500]);
  row('S', 143, 0, 'Bahçe Sokak', [-44.5, -30.5, -16.5, -2.5, 30.5, 44.5, 58.5, 72.5], [18500, 19500, 21000, 22500, 22500, 21000, 19500, 18500]);
  row('L', 157, Math.PI, 'Bahçe Sokak', [-43, -11, 39, 71], [212000, 244000, 244000, 212000]);
  return out;
})();
export function lotToWorld(id, p) { const l = LOTS[id], f = l.rot === 0 ? 1 : -1; return [l.x + f * p[0], p[1] || 0, l.z + f * p[2]]; }
export const lotName = (l) => `${l.street}, ${l.no} numara`;
// (x,z) hangi arsanın içinde ya da (pay kadar) önünde; yoksa -1
export function lotAt(x, z, pay = 0) { for (const l of LOTS) { const f = l.rot === 0 ? 1 : -1, lz = f * (z - l.z); if (Math.abs(x - l.x) <= l.w / 2 && lz <= pay && lz >= -l.d) return l.id; } return -1; }

// ---- Bölgeler ve hızlı yolculuk noktaları ---- r: varınca bakılan yön
export const REGIONS = [
  { id: 'kumarhane', name: 'Kumarhane', x0: 127, z0: 68, x1: 169, z1: 106 }, { id: 'vip', name: 'VIP Alanı', x0: 179, z0: 69, x1: 225, z1: 112 },
  { id: 'arena', name: 'Çatışma Alanı', x0: 125, z0: 112, x1: 170, z1: 158 }, { id: 'poligon', name: 'Poligon', x0: 178.5, z0: 116, x1: 225, z1: 154 }, { id: 'eglence', name: 'Eğlence Bölgesi', x0: 110, z0: 54, x1: 225, z1: 170 },
  { id: 'galeri', name: 'Oto Galeri', x0: 126, z0: -58, x1: 184, z1: -7 }, { id: 'pazar', name: 'Araba Pazarı', x0: 126, z0: 7, x1: 184, z1: 56 },
  { id: 'pist', name: 'Yarış Pisti', x0: -103, z0: -216, x1: 126, z1: -58 }, { id: 'mahalle', name: 'Yeni Mahalle', x0: -103, z0: 56, x1: 126, z1: 206 },
  { id: 'liman', name: 'Liman', x0: 184, z0: -130, x1: 284, z1: 150 }, { id: 'gol', name: 'Göl Kıyısı', x0: -264, z0: -27, x1: -103, z1: 206 }, { id: 'orman', name: 'Orman', x0: -264, z0: -216, x1: -103, z1: -8 },
];
export const regionAt = (x, z) => REGIONS.find((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) ?? null;
export const PLACES = {
  kumarhane: { name: 'Kumarhane', pos: [148, 0, 69.6], r: 0 },
  vip: { name: 'VIP Alanı', pos: [202, 0, 73], r: 0 },
  arena: { name: 'Çatışma Alanı', pos: [169.4, 0, 135], r: -Math.PI / 2 },
  poligon: { name: 'Poligon', pos: [179.4, 0, 121.5], r: Math.PI / 2 },
  galeri: { name: 'Oto Galeri', pos: [156, 0, -10.2], r: Math.PI },
  pazar: { name: 'Araba Pazarı', pos: [142, 0, 9.6], r: 0 },
  pist: { name: 'Yarış Pisti', pos: [14, 0, -66], r: Math.PI },
  mahalle: { name: 'Yeni Mahalle', pos: [14, 0, 84], r: 0 },
  liman: { name: 'Liman', pos: [192, 0, 0], r: Math.PI / 2 },
  gol: { name: 'Göl Yolu', pos: [-146, 0, 0], r: -Math.PI / 2 },
};
