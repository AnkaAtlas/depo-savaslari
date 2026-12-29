// Depo içeriği üretimi ve birimin içine çakışmasız yerleştirme.
import { THEMES, ITEMS, ITEM_BY_ID, RARITIES } from '../shared/catalog.js';
import { LEGEND } from '../shared/constants.js';
import { UNIT } from '../shared/layout.js';
import { createItem } from './core.js';

const NIGHT_RARITY = [1, 1.35, 2.1, 2.6];

export function rollMult(rng, def) {
  const r = rng.next(), legend = def.rarity === 3;
  if (def.rarity >= 2 && r < 0.12) return rng.range(0.2, 0.35);
  if (r > 0.94) return legend ? rng.range(1.2, LEGEND.maxMult) : rng.range(1.6, 2.5);
  return rng.range(0.85, 1.15);
}

// Sınıfa göre içerik: eşya sayısı, nadirlik ve değer ağırlığı, ortalama durum. Orta sınıf bütün çarpanları 1 bırakır
const SINIF = [
  { count: [5, 9], rarity: [1.2, 0.6, 0.15, 0], value: (b) => b > 500 ? 0.3 : 1, cond: 48 },
  { rarity: [1, 1, 1, 1], value: () => 1, cond: 58 },
  { count: [7, 12], rarity: [0.5, 1.6, 2.6, 2.6], value: (b) => b < 250 ? 0.15 : 1, cond: 70 },
];

// VIP depo: servet, sıradan iyi mal ve düpedüz çöp bir arada. sahte: değerli parçaların yüzde kaçı sahte (kapının üstünde yazar, tam sayı tutar)
const VIP_TEMA = { id: 'vip', hint: 'Adı söylenmeyen birinin kasası', w: {} };
function rollVip(g) {
  const { rng } = g, sahte = rng.int(3, 12) * 5, items = [], ozel = rng.shuffle(ITEMS.filter((d) => d.vip)).slice(0, rng.int(2, 4)), iyi = rng.shuffle(ITEMS.filter((d) => !d.vip && d.rarity >= 2 && d.base >= 600)).slice(0, rng.int(2, 3)), kotu = rng.shuffle(ITEMS.filter((d) => d.cat === 'hurda' || d.base < 60)).slice(0, rng.int(3, 5));
  for (const d of [...ozel, ...iyi]) items.push(createItem(g, d.id, Math.max(55, Math.min(100, rng.normal(85, 12))), Math.round((rng.chance(0.1) ? rng.range(1.2, 1.4) : rng.range(0.85, 1.15)) * 1000) / 1000));
  for (const it of rng.shuffle(items).slice(0, Math.round(items.length * sahte / 100))) it.mult = Math.round(rng.range(0.06, 0.16) * 1000) / 1000, it.guise = Math.round(rng.range(0.9, 1.15) * 1000) / 1000;
  for (const d of kotu) items.push(createItem(g, d.id, rng.int(8, 40)));
  return { theme: VIP_TEMA, items: rng.shuffle(items), sahte };
}
export function rollContents(g, { kind, day, tier = 1 }) {
  if (tier === 3) return rollVip(g);
  const { rng } = g, theme = rng.pick(THEMES), night = kind === 'gece', s = SINIF[tier];
  const count = night ? rng.int(9, 15) : s.count ? rng.int(...s.count) : rng.int(6, day <= 1 ? 11 : 14);
  const pool = ITEMS.filter((d) => !d.vip && (day >= LEGEND.minDay || d.base < LEGEND.base));
  const used = new Map();
  const weight = (d) => (theme.w[d.cat] ?? 0.35) * RARITIES[d.rarity].weight * (night ? NIGHT_RARITY[d.rarity] : 1) * s.rarity[d.rarity] * s.value(d.base) * (0.25 ** (used.get(d.id) || 0));
  const items = [];
  for (let i = 0; i < count; i++) {
    const def = rng.weighted(pool, weight); used.set(def.id, (used.get(def.id) || 0) + 1);
    const cond = Math.max(8, Math.min(100, rng.normal(s.cond + (night ? 8 : 0), 21)));
    items.push(createItem(g, def.id, cond, Math.round(rollMult(rng, def) * 1000) / 1000));
  }
  return { theme, items };
}

// Örtüler standart boydadır: gerçek ölçü gönderilseydi örtünün altındaki eşya ölçüsünden anlaşılırdı.
const COVERS = [
  ['box', [0.4, 0.36, 0.4]], ['box', [0.6, 0.5, 0.5]], ['box', [0.8, 0.65, 0.65]], ['box', [1.05, 0.8, 0.75]],
  ['crate', [0.6, 0.6, 0.6]], ['crate', [0.95, 0.9, 0.85]], ['crate', [1.25, 1.1, 1.0]],
  ['tarp', [0.8, 1.25, 0.8]], ['tarp', [0.8, 2.05, 0.8]], ['tarp', [1.35, 1.1, 1.0]], ['tarp', [1.35, 2.05, 0.9]], ['tarp', [1.8, 1.35, 1.35]], ['tarp', [0.75, 1.2, 1.8]],
].map(([cover, dims]) => ({ cover, dims, vol: dims[0] * dims[1] * dims[2] }));
const fits = (d, c) => d[1] <= c[1] && ((d[0] <= c[0] && d[2] <= c[2]) || (d[0] <= c[2] && d[2] <= c[0]));
function pickCover(rng, dims) {
  const ok = COVERS.filter((c) => fits(dims, c.dims)).sort((a, b) => a.vol - b.vol);
  const c = ok[Math.min(ok.length - 1, rng.weighted([0, 1, 2], (i) => [5, 3, 2][i]))];
  return { cover: c.cover, dims: c.dims };
}

const FLAT_TOP = new Set(['komodin', 'ceyiz_sandigi', 'tuplu_tv', 'gazete_kolisi', 'buzdolabi', 'valiz', 'langirt', 'testere_tezgahi']);
const IN = { x: UNIT.halfW - 0.25, front: -0.75, back: -(UNIT.depth - 0.25), top: 2.5 };
const GAP = 0.06;

// items -> [{i, def, cond, cover, pos, r, dims}] ; sığmazsa null
function tryLayout(rng, items, visibleCount) {
  const order = rng.shuffle(items.map((_, i) => i));
  const boxes = order.map((i, k) => {
    const def = ITEM_BY_ID[items[i].def], open = k < visibleCount;
    const { cover, dims } = open ? { cover: null, dims: def.dims } : pickCover(rng, def.dims);
    return { i, open, cover, dims, vol: dims[0] * dims[2], flat: open ? FLAT_TOP.has(def.id) : cover !== 'tarp', top: null, r: 0 };
  });

  // İstif: küçükler, tabanı kendilerini tümüyle taşıyan düz bir şeyin üstüne konur (aynı açıyla, taşma olmaz)
  const floor = [];
  for (const b of [...boxes].sort((a, c) => c.vol - a.vol)) {
    const small = b.dims[1] <= 0.7 && b.cover !== 'tarp';
    const base = small && rng.chance(0.7) && rng.shuffle(floor).find((f) => (b.open || !f.open) && canCarry(f, b));
    if (base) stack(rng, base, b); else floor.push(b);
  }

  // Zemin: önden arkaya sıralar. Açık eşya önde ve kısa olan daha önde.
  const rowOrder = rng.shuffle(floor).sort((a, b) => (b.open - a.open) || (a.open ? a.dims[1] - b.dims[1] : 0));
  let z = IN.front, row = [], width = 0;
  const flushRow = () => {
    if (!row.length) return true;
    const depth = Math.max(...row.map((b) => b.fd)); if (z - depth < IN.back) return false;
    const free = 2 * IN.x - width, cuts = row.map(() => rng.next()).concat(rng.next()), sum = cuts.reduce((a, b) => a + b, 0);
    let x = -IN.x;
    row.forEach((b, k) => { x += free * cuts[k] / sum; b.x = x + b.fw / 2; b.z = z - b.fd / 2 - (depth - b.fd) * rng.next(); x += b.fw; });
    z -= depth; row = []; width = 0;
    return true;
  };
  for (const b of rowOrder) {
    b.r = rng.range(-0.16, 0.16) + (!b.open && rng.chance(0.3) ? Math.PI / 2 : 0);
    const c = Math.abs(Math.cos(b.r)), s = Math.abs(Math.sin(b.r));
    b.fw = b.dims[0] * c + b.dims[2] * s + GAP; b.fd = b.dims[0] * s + b.dims[2] * c + GAP;
    if (row.length && (width + b.fw > 2 * IN.x || (row.length >= 3 && rng.chance(0.35)) || row[0].open !== b.open)) if (!flushRow()) return null;
    row.push(b); width += b.fw;
  }
  if (!flushRow()) return null;

  const out = []; const round = (v) => Math.round(v * 1000) / 1000;
  const put = (b, x, y, zz, r) => {
    const it = items[b.i];
    out.push({ i: b.i, def: b.open ? it.def : null, cond: b.open ? it.cond : null, cover: b.cover, pos: [round(x), round(y), round(zz)], r: round(r), dims: b.dims });
    for (const { b: t, dx } of b.top || []) put(t, x + dx * Math.cos(r), y + b.dims[1], zz - dx * Math.sin(r), r);
  };
  for (const b of floor) put(b, b.x, 0, b.z, b.r);
  return out.sort((a, b) => a.i - b.i);
}
const totalHeight = (b) => b.dims[1] + Math.max(0, ...(b.top || []).map((t) => totalHeight(t.b)));
function canCarry(f, b) {
  if (!f.flat || b.dims[2] > f.dims[2] - 0.02 || f.dims[1] + b.dims[1] > IN.top) return false;
  if (!f.top) return b.dims[0] <= f.dims[0] - 0.02;
  if (f.top.length === 1 && f.top[0].b.dims[0] + b.dims[0] <= f.dims[0] - 0.04) return true;
  return f.top.length === 1 && f.dims[1] + totalHeight(f.top[0].b) + b.dims[1] <= IN.top && canCarry(f.top[0].b, b);
}
function stack(rng, f, b) {
  if (f.top?.length === 1 && f.top[0].b.dims[0] + b.dims[0] > f.dims[0] - 0.04) return stack(rng, f.top[0].b, b);
  if (!f.top) { const slack = f.dims[0] - b.dims[0] - 0.02; f.top = [{ b, dx: rng.range(-slack / 2, slack / 2) }]; return; }
  // İkisi yan yana: solda ilki, sağda yenisi
  const a = f.top[0], half = f.dims[0] / 2; a.dx = -half + a.b.dims[0] / 2 + 0.01;
  f.top.push({ b, dx: half - b.dims[0] / 2 - 0.01 });
}

// Sığmayan içerik sessizce kaybolmasın: önce yeniden dener, olmazsa mezat başlamadan en iri eşyayı içerikten çıkarır.
export function layoutUnit(rng, items) {
  for (let list = items; ; list = dropLargest(list)) {
    const visible = Math.min(list.length - 1, Math.max(3, Math.round(list.length * rng.range(0.34, 0.5))));
    for (let k = 0; k < 24; k++) { const view = tryLayout(rng, list, visible); if (view) return { items: list, view }; }
  }
}
function dropLargest(list) {
  const area = (it) => { const d = ITEM_BY_ID[it.def].dims; return d[0] * d[2]; };
  const big = list.reduce((a, b) => (area(b) > area(a) ? b : a));
  return list.filter((it) => it !== big);
}
