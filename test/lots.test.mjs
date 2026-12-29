// Arsa ve işletmeler: parseller, alım satım, günlük hesap, geliştirme, kayıt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';
import { createGame, netWorth } from '../server/core.js';
import { restore, serialize } from '../server/save.js';
import { createRng } from '../server/rng.js';
import { BIZ_BY_ID, BUSINESSES, DAY_SWING, MAX_LEVEL, MAX_LOTS, bizDaily, crewDaily, fits, invested, levelCost } from '../shared/business.js';
import { BOUNDS, LOTS, LOT_SIZES, ROADS, TRACK, lotAt, lotToWorld, nearestRoad, regionAt, trackAt } from '../shared/map.js';
import { DAY_MINS } from '../shared/bank.js';
import { travelPoint } from '../shared/layout.js';

const rich = async (w, name = 'Ali', money = 5e6) => { const a = await w.join(name); a.p.money = money; return a; };
const day = (w, a) => { a.p.mins = a.p.payAt; w.step(100, 100); };
const openBiz = async (a, lot, type, name = 'Deneme') => { await a.ok('lot.buy', { lot }); await a.ok('biz.open', { lot, type, name }); };

test('parseller çakışmaz, yola taşmaz, mahallenin içinde ve yola bakar', () => {
  assert.equal(LOTS.length, 26); const box = (l) => { const a = lotToWorld(l.id, [-l.w / 2, 0, 0]), b = lotToWorld(l.id, [l.w / 2, 0, -l.d]); return [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; };
  for (const l of LOTS) {
    const [x0, z0, x1, z1] = box(l); assert.equal(l.no, l.id + 1); assert.ok(x0 > BOUNDS.minX && x1 < BOUNDS.maxX && z1 < BOUNDS.maxZ); assert.equal(regionAt(l.x, (z0 + z1) / 2).id, 'mahalle');
    for (const k of LOTS) if (k.id > l.id) { const [a0, b0, a1, b1] = box(k); assert.ok(a0 >= x1 || a1 <= x0 || b0 >= z1 || b1 <= z0, `${l.no} ile ${k.no}`); }
    for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) { const x = x0 + (x1 - x0) * i / 10, z = z0 + (z1 - z0) * j / 10, q = nearestRoad(x, z); assert.ok(q.d >= q.road.half + q.road.walk - 1e-6, `${l.no} yola taşıyor: ${q.road.id}`); }
    const f = lotToWorld(l.id, [0, 0, 3]); assert.ok(nearestRoad(f[0], f[2]).d < 6); assert.equal(lotAt(f[0], f[2], 4), l.id); assert.equal(lotAt(...lotToWorld(l.id, [0, 0, -3]).filter((_, i) => i !== 1)), l.id); assert.ok(trackAt(l.x, l.z).d > TRACK.half + 20);
    const t = travelPoint('lot:' + l.id); const ahead = [t.pos[0] + Math.sin(t.r) * 5, t.pos[2] + Math.cos(t.r) * 5]; assert.equal(lotAt(...ahead), l.id);
  }
  assert.equal(travelPoint('lot:26'), null); assert.equal(travelPoint('lot:-1'), null); assert.ok(ROADS[0].id === 'carsi');
});
test('kâr tablosu: özgün rakamlar, büyük işletme daha çok kazandırır, hiçbiri günlerce batık kalmaz', () => {
  assert.deepEqual(['simit', 'berber', 'cicek', 'kafe', 'market', 'eczane', 'restoran', 'teknoloji'].map((t) => Math.round(crewDaily(t, 1))), [3196, 4136, 5076, 8460, 22936, 28952, 39010, 54050]);
  let last = 0; for (const b of BUSINESSES) {
    const d = bizDaily({ type: b.id, level: 1 }); assert.ok(d > last, b.id); last = d; assert.equal(b.names.length, 5); for (const n of b.names) assert.ok(n.length <= 24, n);
    const lot = LOTS.filter((l) => l.size === b.size).reduce((s, l) => Math.min(s, l.price), 1e9), days = (b.cost + lot) / d; assert.ok(days > 5 && days < 14, `${b.id} ${days.toFixed(1)}`);
    for (let l = 1; l < MAX_LEVEL; l++) { const gain = bizDaily({ type: b.id, level: l + 1 }) - bizDaily({ type: b.id, level: l }); assert.ok(gain > 0 && levelCost(b.id, l) / gain < 17, b.id); }
  }
  assert.equal(fits('simit', 'L'), true); assert.equal(fits('otel', 'M'), false);
});
test('arsa: tek sahibi olur, sınır ve para denetlenir, satınca %80 döner', async () => {
  const w = createWorld({ seed: 1 }), a = await rich(w), b = await rich(w, 'Banu'); const n0 = netWorth(w.g, a.p); await a.ok('lot.buy', { lot: 3 }); w.step(100, 100); assert.equal(a.p.money, 5e6 - 82000); assert.equal(netWorth(w.g, a.p), n0 - 16400);
  assert.deepEqual(b.last('lot').lot, { id: 3, ownerId: a.p.id, ownerName: 'Ali', biz: null }); assert.match(await b.err('lot.buy', { lot: 3 }), /Ali aldı/); assert.match(await a.err('lot.buy', { lot: 3 }), /zaten senin/); await b.err('lot.sell', { lot: 3 });
  assert.equal((await a.ok('lot.sell', { lot: 3 })).total, 65600); await b.ok('lot.buy', { lot: 3 }); for (const lot of [-1, 26, 1.5, '3', null, undefined]) await a.err('lot.buy', { lot });
  for (let i = 0; i < MAX_LOTS; i++) await a.ok('lot.buy', { lot: 6 + i }); assert.match(await a.err('lot.buy', { lot: 20 }), /En çok/); const c = await w.join('Can'); assert.match(await c.err('lot.buy', { lot: 20 }), /yetmiyor/); assert.equal(w.g.lots[20], null);
});
test('işletme: aç, geliştir, adlandır, kapat; boy ve sahiplik kuralları', async () => {
  const w = createWorld({ seed: 2 }), a = await rich(w), b = await rich(w, 'Banu'); await a.ok('lot.buy', { lot: 6 }); await a.err('biz.open', { lot: 6, type: 'market', name: 'Büyük' }); for (const x of [{ type: '__proto__', name: 'Ad' }, { type: 'simit' }, { type: 'simit', name: 'x' }, { type: 'simit', name: 'y'.repeat(25) }]) await a.err('biz.open', { lot: 6, ...x }); await b.err('biz.open', { lot: 6, type: 'simit', name: 'Kaçak' });
  await a.ok('biz.open', { lot: 6, type: 'simit', name: '  Çıtır   Fırın ' }); w.step(100, 100); assert.deepEqual(b.last('lot').lot.biz, { type: 'simit', name: 'Çıtır Fırın', level: 1 }); await a.err('biz.open', { lot: 6, type: 'berber', name: 'İkinci' }); assert.match(await a.err('lot.sell', { lot: 6 }), /kapat/);
  const m0 = a.p.money; assert.equal((await a.ok('biz.upgrade', { lot: 6 })).level, 2); await a.ok('biz.upgrade', { lot: 6 }); assert.equal(m0 - a.p.money, invested({ type: 'simit', level: 3 }) - 9000); await a.err('biz.upgrade', { lot: 6 }); await b.err('biz.rename', { lot: 6, name: 'Banu' }); await a.ok('biz.rename', { lot: 6, name: 'Gevrek' }); assert.equal(a.p.lots[0].biz.name, 'Gevrek');
  assert.equal((await a.ok('biz.close', { lot: 6 })).total, invested({ type: 'simit', level: 3 }) / 2); assert.equal(a.p.payAt, null); await a.err('biz.close', { lot: 6 });
});
test('günlük hesap: oyun gününde bir, beklenen aralıkta, yalnız sahibi oyundayken', async () => {
  const w = createWorld({ seed: 3 }), a = await rich(w); await openBiz(a, 0, 'market'); await openBiz(a, 1, 'simit'); assert.equal(a.p.payAt, a.p.mins + DAY_MINS); const want = bizDaily({ type: 'market', level: 1 }) + bizDaily({ type: 'simit', level: 1 }); w.step(1000, 100); let sum = 0;
  for (let i = 0; i < 20; i++) { const m = a.p.money; day(w, a); const got = a.p.money - m; assert.ok(got >= want * (1 - DAY_SWING) - 2 && got <= want * (1 + DAY_SWING) + 2, String(got)); assert.equal(a.p.lots.reduce((s, l) => s + l.biz.last, 0), got); sum += got; } assert.ok(Math.abs(sum / 20 / want - 1) < 0.06); assert.equal(a.p.lots[0].biz.total + a.p.lots[1].biz.total, sum); assert.equal(a.p.history.at(-1).kind, 'biz');
  const m = a.p.money, at = a.p.payAt; a.p.online = false; w.step(5000, 100); assert.equal(a.p.money, m); assert.equal(a.p.payAt, at);
});
test('kayıt: arsa ve işletme geri gelir, bozuk kayıt süzülür, bir arsa iki kişide kalmaz', async () => {
  const w = createWorld({ seed: 4 }), a = await rich(w), b = await rich(w, 'Banu'); await openBiz(a, 22, 'otel', 'Yakamoz Otel'); await b.ok('lot.buy', { lot: 5 }); day(w, a); const json = serialize(w.g), g = createGame({ rng: createRng(1) }); restore(g, json);
  const p = g.players.get(a.p.id); assert.deepEqual(p.lots, a.p.lots); assert.equal(p.payAt, a.p.payAt); assert.equal(g.lots[22], p); assert.equal(g.lots[5].name, 'Banu');
  const d = JSON.parse(json); d.players[0].lots = [{ lot: 5, biz: { type: 'otel', name: 'x', level: 9 } }, { lot: 5 }, { lot: 99 }, null, { lot: 0, biz: { type: 'market', name: 7, level: 9, last: 'a' } }]; d.players[0].payAt = 1e12; const h = createGame({ rng: createRng(1) }); restore(h, JSON.stringify(d)); const q = h.players.get(d.players[0].id);
  assert.deepEqual(q.lots, [{ lot: 5, biz: null }, { lot: 0, biz: { type: 'market', name: BIZ_BY_ID.market.name, level: 3, last: 0, total: 0 } }]); assert.ok(q.payAt <= q.mins + DAY_MINS); assert.equal(h.lots[5], q); assert.deepEqual(h.players.get(b.p.id).lots, []);
  const old = JSON.parse(json); for (const x of old.players) { delete x.lots; delete x.payAt; } const o = createGame({ rng: createRng(1) }); restore(o, JSON.stringify(old)); assert.deepEqual([...o.players.values()].map((x) => [x.lots.length, x.payAt]), [[0, null], [0, null]]);
});
test('yönetici sıfırlayınca ya da silince arsalar boşa çıkar', async () => {
  const w = createWorld({ seed: 5 }), a = await rich(w), b = await rich(w, 'Banu'), y = await rich(w, 'Yön'); await openBiz(a, 2, 'kafe'); await openBiz(b, 4, 'kafe'); const adm = await import('../server/admin.js');
  assert.ok(adm.adminDo(w.g, { op: 'payNow', id: a.p.id }).total > 0); adm.adminDo(w.g, { op: 'reset', id: a.p.id }); adm.adminDo(w.g, { op: 'delete', id: b.p.id }); assert.equal(w.g.lots[2], null); assert.equal(w.g.lots[4], null); assert.equal(a.p.lots.length, 0); assert.equal(y.last('lot').lot.ownerId, null); assert.ok(LOT_SIZES.S);
});
