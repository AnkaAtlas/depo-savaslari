// Raf işçisi, kuytu satıcılar ve depo sınıfları.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPO_SINIF, WORKER } from '../shared/constants.js';
import { DAY_MINS } from '../shared/bank.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { SHOP_SLOTS, unitTier } from '../shared/layout.js';
import { SELLER, SELLER_SPOTS } from '../shared/sellers.js';
import { createItem, estimate } from '../server/core.js';
import { openAuction } from '../server/auction.js';
import { restore, serialize } from '../server/save.js';
import { createWorld } from './harness.mjs';

const give = (w, p, ...defs) => { const its = defs.map((d) => createItem(w.g, d, 60, 1)); p.inv.push(...its); return its; };

test('işçi: rafları doldurur, fiyatı orandan yazar, sığmayanı rafa koymaz', async () => {
  const w = createWorld({ seed: 3 }), a = await w.join('Ali'); a.p.money = 1000; give(w, a.p, 'radyo', 'buzdolabi', 'hali', 'bronz_heykel', 'mermer_bust'); a.p.inv[0].repairEnd = w.clock.t + 1e9; a.p.inv[0].repairTo = 80;
  w.step(30000); assert.equal(Object.keys(a.p.slots).length, 0, 'işçi yokken raf boş kalır'); await a.err('worker.set', { pct: 100 }); await a.ok('worker.hire'); assert.equal(a.p.money, 1000 - WORKER.wage); await a.err('worker.hire'); await a.ok('worker.set', { pct: 120 });
  for (const pct of [59, 151, 100.5, 'x']) await a.err('worker.set', { pct }); await a.err('worker.set', { on: 1 });
  w.g.arrivals.forEach((x) => { x.need = 1e9; }); w.step(60000); const s = Object.entries(a.p.slots); assert.equal(s.length, 4); assert.deepEqual(a.p.inv.map((i) => i.def), ['radyo'], 'atölyedeki eşyaya dokunmaz');
  for (const [k, { item, price }] of s) { if (SHOP_SLOTS[k].kind === 'shelf') assert.ok(ITEM_BY_ID[item.def].shelf); const [lo, hi] = estimate(item, a.p.upgrades), r = price / ((lo + hi) / 2); assert.ok(r > 0.9 && r < 1.6, String(r)); }
  const m = a.all('worker'); assert.ok(m.length >= 8 && m.every((x) => x.shop === a.p.shopId && x.path.flat().every(Number.isFinite))); assert.equal(a.last('me') && w.g.shops[a.p.shopId], a.p);
});

test('işçi: elle indirilene dokunmaz, molada durur, yoldayken kaybolan eşyada bozulmaz', async () => {
  const w = createWorld({ seed: 4 }), a = await w.join('Ali'); w.g.arrivals.forEach((x) => { x.need = 1e9; }); const [r] = give(w, a.p, 'radyo'); await a.ok('place', { uid: r.uid, slot: 4, price: 50 }); await a.ok('unplace', { slot: 4 }); await a.ok('worker.hire'); w.step(20000); assert.equal(a.p.inv.length, 1);
  await a.ok('place', { uid: r.uid, slot: 4, price: 50 }); assert.equal(r.keep, undefined); const [b] = give(w, a.p, 'mermer_bust'); w.step(500); assert.equal(w.g.jobs.get(a.id).uid, b.uid); a.p.inv = []; w.step(20000); assert.equal(Object.keys(a.p.slots).length, 1);
  await a.ok('worker.set', { on: false }); give(w, a.p, 'mermer_bust'); w.step(20000); assert.equal(a.p.inv.length, 1); await a.ok('worker.fire'); assert.equal(w.g.jobs.size, 0); await a.err('worker.fire');
});

test('işçi: yevmiye her oyun günü kesilir, ödenmezse işi bırakır; kayıtta korunur', async () => {
  const w = createWorld({ seed: 5 }), a = await w.join('Ali'); a.p.money = WORKER.wage * 2; await a.ok('worker.hire'); await a.ok('worker.set', { pct: 90 }); give(w, a.p, 'radyo')[0].keep = true;
  const v = createWorld(); restore(v.g, serialize(w.g)); const q = v.g.players.get(a.id); assert.deepEqual(q.worker, a.p.worker); assert.equal(q.inv[0].keep, true);
  a.p.bailoutDay = 1; // kefalet desteği karışmasın
  const until = (n) => { a.p.mins = a.p.worker.payAt; w.step(200); return n; }; until(); assert.equal(a.p.money, 0); assert.ok(a.p.worker.payAt > a.p.mins && a.p.worker.payAt <= a.p.mins + DAY_MINS); until(); assert.equal(a.p.worker, null); assert.equal(a.p.money, 0); assert.match(a.last('toast').text, /işi bıraktı/);
});

test('satıcılar: farklı yerlerde, tahminin altında, yakından alınır, bir eşya bir kez satılır', async () => {
  const w = createWorld({ seed: 6 }), a = await w.join('Ali'), b = await w.join('Veli'); w.step(200); const rows = a.last('sellers').rows; assert.equal(rows.length, SELLER.count); assert.equal(new Set(rows.map((r) => r.spot)).size, SELLER.count);
  for (const r of rows) for (const it of r.items) { const k = it.price / ((it.est[0] + it.est[1]) / 2); assert.ok(k > 0.5 && k < 0.85, String(k)); assert.equal(it.mult, null); }
  const s = rows[0], it = s.items[0], buy = { id: s.id, uid: it.uid, price: it.price }, [x, z] = SELLER_SPOTS[s.spot]; for (const c of [a, b]) c.p.money = 1e5; assert.match(await a.err('seller.buy', buy), /yaklaş/); for (const c of [a, b]) c.p.p = [x, 0, z + 1];
  await a.err('seller.buy', { ...buy, price: 1 }); await a.ok('seller.buy', buy); assert.equal(a.p.money, 1e5 - it.price); assert.equal(a.p.inv[0].uid, it.uid); assert.match(await b.err('seller.buy', buy), /satıldı/);
  for (const r of s.items.slice(1)) await b.ok('seller.buy', { id: s.id, uid: r.uid, price: r.price }); w.step(15000); assert.ok(!w.g.sellers.some((r) => r.id === s.id)); assert.equal(w.g.sellers.length, SELLER.count);
  const ids = w.g.sellers.map((r) => r.id); w.step(SELLER.stayMs[1] + 1000, 1000); assert.ok(!w.g.sellers.some((r) => ids.includes(r.id)));
});

test('satıcı eşyaları kayıttan gelen eşyalarla aynı kimliği almaz', async () => {
  const w = createWorld({ seed: 7 }), a = await w.join('Ali'); give(w, a.p, 'radyo', 'hali'); const v = createWorld(); restore(v.g, serialize(w.g)); v.step(200);
  const ids = [...v.g.players.get(a.id).inv.map((i) => i.uid), ...v.g.sellers.flatMap((s) => s.items.map((r) => r.item.uid))]; assert.equal(new Set(ids).size, ids.length);
});

test('depo sınıfları: birim, saat ve değer sınıfa göre', () => {
  const w = createWorld({ seed: 8 }), avg = DEPO_SINIF.map((_, t) => { let v = 0, s = 0; for (let i = 0; i < 200; i++) { const x = openAuction(w.g, 'normal', t); assert.equal(unitTier(x.unit), t); v += x.trueValue; s += x.startPrice; } assert.ok(s < v, 'başlangıç fiyatı ortalama değerin altında'); return v / 200; });
  assert.ok(avg[1] > avg[0] * 1.6 && avg[2] > avg[1] * 1.6, avg.join()); assert.ok(avg[3] > avg[2] * 2, 'VIP en değerlisi');
});
