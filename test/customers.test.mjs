import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';
import { createItem } from '../server/core.js';
import { arrive, marketValue, spawnCustomer } from '../server/customers.js';
import { customersPerMinute, slotCount, roundPrice } from '../shared/economy.js';
import { ITEMS } from '../shared/catalog.js';
import { SHOP_SLOTS, shopAt } from '../shared/layout.js';

const stock = (w, p, factor = 1, mk = (d) => createItem(w.g, d.id, 80, 1)) => {
  p.slots = {}; SHOP_SLOTS.slice(0, slotCount(p.upgrades)).forEach((s, i) => { const pool = ITEMS.filter((d) => d.base < 2000 && d.rarity < 2 && (s.kind === 'floor' || d.shelf)); const item = mk(pool[(i * 7) % pool.length]); p.slots[s.id] = { item, price: Math.max(1, roundPrice(marketValue(w.g, item) * factor)) }; });
};

test('gelme oranı yalnız geliştirme + saygınlık: saat, stok, fiyat, oyuncu sayısı, gün hızı etkilemez (Poisson)', async () => {
  const MIN = 240;
  const cases = [
    { name: 'yeni dükkan, sabah, boş', up: 0, rep: 100 }, { name: 'gece 03, dolu', up: 0, rep: 100, minute: 1440 + 180, stock: 1 },
    { name: 'gün hızı 10x, pahalı', up: 0, rep: 100, dayMult: 10, stock: 5 }, { name: '4 oyuncu, bedava', up: 0, rep: 100, others: 3, stock: 0.1 },
    { name: 'orta seviye', up: 3, rep: 500, stock: 1 }, { name: 'en üst seviye', up: 5, rep: 1000, stock: 1, others: 2 },
  ];
  for (const [seed, k] of cases.entries()) {
    const w = createWorld({ seed: seed + 20 }), c = await w.join('Ali'), p = c.p;
    for (let i = 0; i < (k.others || 0); i++) await w.join('Komşu' + i);
    for (const u of ['vitrin', 'tabela', 'reklam', 'dekor', 'raf']) p.upgrades[u] = k.up; if (k.minute) w.g.minute = k.minute; if (k.dayMult) w.g.dayMult = k.dayMult;
    const rate = customersPerMinute(p.upgrades, k.rep); const perMin = [];
    for (let m = 0; m < MIN; m++) { const n0 = w.g.arrivals[p.shopId].count; for (let s = 0; s < 60; s++) { p.rep = k.rep; if (k.stock && s % 20 === 0) stock(w, p, k.stock); w.step(1000, 200); } perMin.push(w.g.arrivals[p.shopId].count - n0); c.clear(); }
    const mean = perMin.reduce((a, b) => a + b) / MIN, varc = perMin.reduce((a, b) => a + (b - mean) ** 2, 0) / (MIN - 1);
    assert.ok(Math.abs(mean - rate) < 4 * Math.sqrt(rate / MIN), `${k.name}: ölçülen ${mean.toFixed(2)}/dk, formül ${rate.toFixed(2)}/dk`);
    assert.ok(varc / mean > 0.65 && varc / mean < 1.4, `${k.name}: varyans/ortalama ${(varc / mean).toFixed(2)} (Poisson'da 1)`);
  }
});

test('çevrimdışı dükkana müşteri gelmez, içerideki çıkar, saygınlık düşmez', async () => {
  const w = createWorld({ seed: 2 }), a = await w.join('Ali'), b = await w.join('Banu'); stock(w, a.p, 1.2); a.p.upgrades.reklam = 5;
  w.step(60000); const rep = a.p.rep; a.disconnect(); const n = w.g.arrivals[a.p.shopId].count; w.step(120000);
  assert.equal(w.g.arrivals[a.p.shopId].count, n); assert.ok(a.p.rep >= rep); assert.ok(![...w.g.customers.values()].some((c) => c.shop === a.p.shopId));
  assert.equal(b.all('shop').findLast((m) => m.shop.id === a.p.shopId).shop.open, false);
});

test('müşteri yaşam döngüsü: gelir, bakar, alır, gider; bacaklar kesintisiz', async () => {
  const w = createWorld({ seed: 3 }), a = await w.join('Ali'); stock(w, a.p, 0.8); const before = a.p.money;
  for (let i = 0; i < 12; i++) { spawnCustomer(w.g, a.p.shopId); w.step(4000); } w.step(150000);
  const sales = a.all('sale'); assert.ok(sales.length >= 6, 'satış ' + sales.length);
  assert.equal(a.p.money - before, sales.reduce((s, m) => s + m.price, 0)); assert.equal(a.p.stats.sales, sales.length);
  assert.ok(sales.every((m) => m.repDelta >= 1 && m.repDelta <= 4 && m.buyer === 'npc')); assert.ok(a.p.rep > 100);
  const byId = Map.groupBy(a.all('cust').map((m) => m.c), (c) => c.id); let entered = 0;
  for (const legs of byId.values()) for (let i = 0; i < legs.length; i++) {
    const c = legs[i]; assert.deepEqual(Object.keys(c), ['id', 'shop', 'seed', 'path', 't0', 'speed', 'anim', 'face']); assert.ok(c.path.length >= 2 && c.path.flat().every(Number.isFinite));
    if (i) { const e = legs[i - 1].path.at(-1), s = c.path[0]; assert.ok(Math.hypot(e[0] - s[0], e[1] - s[1]) < 0.02, 'bacak kopuk'); const len = legs[i - 1].path.reduce((d, q, k, l) => k ? d + Math.hypot(q[0] - l[k - 1][0], q[1] - l[k - 1][1]) : 0, 0); assert.ok(c.t0 >= legs[i - 1].t0 + len / legs[i - 1].speed * 1000 - 1, 'yarım yolda yön değişti'); }
    if (shopAt(...c.path.at(-1)) === a.p.shopId) entered++;
  }
  assert.ok(entered >= 12); assert.ok(a.all('custDel').length >= 10); assert.equal(w.g.holds.size, [...w.g.customers.values()].filter((c) => c.uid && w.g.holds.get(c.uid) === c.id).length);
});

test('aynı ürünü iki müşteri alamaz; ürün kalkarsa, taşınırsa, oyuncuya satılırsa toparlanır', async () => {
  const w = createWorld({ seed: 14 }), a = await w.join('Ali'), b = await w.join('Banu'); b.p.money = 1e6; let sold = 0, given = 0;
  for (let round = 0; round < 60; round++) {
    const item = createItem(w.g, 'radyo', 80, 1); a.p.slots = { 4: { item, price: 40 } }; given++;
    for (let i = 0; i < 4; i++) spawnCustomer(w.g, a.p.shopId);
    const n0 = a.p.stats.sales, wait = w.g.rng.range(8000, 45000); w.step(wait);
    const k = round % 4; if (a.p.slots[4]) { if (k === 1) await a.ok('unplace', { slot: 4 }); if (k === 2) await a.ok('move', { from: 4, to: 0 }); if (k === 3) await b.ok('buy', { shop: a.p.shopId, slot: 4, price: 40 }); }
    w.step(120000); assert.ok(a.p.stats.sales - n0 <= 1, 'ürün iki kez satıldı'); sold += a.p.stats.sales - n0; a.p.inv = []; b.p.inv = []; w.g.customers.clear(); w.g.holds.clear(); w.g.haggles.clear();
  }
  assert.ok(sold > 25 && sold <= given);
});

test('fiyat davranışı: fahiş fiyat satmaz ve saygınlığı yumuşak düşürür, sahte satışı eksi yazar', async () => {
  const w = createWorld({ seed: 15 }), a = await w.join('Ali'); a.p.rep = 300; stock(w, a.p, 3);
  for (let i = 0; i < 20; i++) { spawnCustomer(w.g, a.p.shopId); w.step(3000); a.p.online = true; } w.step(60000);
  assert.equal(a.p.stats.sales, 0); assert.ok(a.p.rep < 300 && a.p.rep > 250, 'saygınlık ' + a.p.rep); assert.ok(a.all('custSay').some((m) => m.icon === 'pahali'));
  a.clear(); stock(w, a.p, 0.9, (d) => createItem(w.g, d.id, 80, 0.25)); for (let i = 0; i < 14; i++) { spawnCustomer(w.g, a.p.shopId); w.step(4000); } w.step(90000);
  const bad = a.all('sale').filter((m) => m.repDelta === -4); assert.ok(bad.length >= 3); assert.ok(a.all('toast').some((m) => /sahte/.test(m.text)));
});

// Bir pazarlık açılana dek müşteri yollar. Fiyat, isteğin biraz üstünde.
async function haggling(w, c, factor = 1.25) {
  stock(w, c.p, factor); c.p.upgrades.reklam = 0;
  return w.until(() => { const h = [...w.g.haggles.values()].find((x) => x.shop === c.p.shopId); if (!h && w.g.customers.size < 6) spawnCustomer(w.g, c.p.shopId); return h; });
}
test('pazarlık: kabul, karşı teklif, en çok iki tur, zaman aşımı', async () => {
  const w = createWorld({ seed: 16 }), a = await w.join('Ali'), b = await w.join('Banu');
  let h = await haggling(w, a); w.step(100); const view = a.last('haggle').h; assert.equal(b.all('haggle').length, 0);
  assert.deepEqual(Object.keys(view), ['id', 'custId', 'seed', 'shop', 'slot', 'item', 'price', 'offer', 'endsAt', 'round']); assert.ok(view.offer < view.price && view.item.mult === null);
  assert.match(await b.err('haggle', { id: h.id, action: 'accept' }), /bitmiş/);
  let money = a.p.money; await a.ok('haggle', { id: h.id, action: 'accept' }); assert.equal(a.p.money, money + h.offer); assert.deepEqual({ r: a.last('haggleEnd').result, p: a.last('haggleEnd').price }, { r: 'sold', p: h.offer });
  assert.match(await a.err('haggle', { id: h.id, action: 'accept' }), /bitmiş/);

  h = await haggling(w, a); assert.match(await a.err('haggle', { id: h.id, action: 'counter', price: h.price + 1 }), /aşamaz/); money = a.p.money;
  const fair = Math.floor(h.limit); await a.ok('haggle', { id: h.id, action: 'counter', price: fair }); assert.equal(a.p.money, money + Math.max(fair, h.offer));

  h = await haggling(w, a); const first = h.offer; await a.ok('haggle', { id: h.id, action: 'counter', price: h.price }); assert.equal(h.round, 2); assert.ok(h.offer >= first && h.offer <= h.limit * 1.03);
  assert.equal(a.last('haggle').h.round, 2); await a.ok('haggle', { id: h.id, action: 'counter', price: h.price }); assert.equal(a.last('haggleEnd').result, 'left');

  h = await haggling(w, a); a.p.slots[h.slot] && w.step(500); let rep = a.p.rep; const id = h.id; w.g.customers.forEach((c) => { if (c.id !== h.custId) w.g.customers.delete(c.id); });
  w.until(() => !w.g.haggles.has(id)); assert.equal(a.last('haggleEnd').result, 'timeout'); assert.ok(a.p.rep < rep);

  h = await haggling(w, a); await a.ok('travel', { to: 'depo' }); w.g.customers.forEach((c) => { if (c.id !== h.custId) w.g.customers.delete(c.id); }); rep = a.p.rep; const id2 = h.id;
  a.p.slots = { [h.slot]: a.p.slots[h.slot] }; w.until(() => !w.g.haggles.has(id2)); assert.ok(a.p.rep >= rep, 'mezattayken cevapsız pazarlık saygınlık düşürmemeli');
});

test('pazarlık sürerken ürün taşınır ya da kalkarsa düzgün biter', async () => {
  const w = createWorld({ seed: 17 }), a = await w.join('Ali'); let h = await haggling(w, a);
  const free = [0, 1, 2, 3].find((s) => s !== h.slot); const other = a.p.slots[free]; delete a.p.slots[free]; await a.ok('move', { from: h.slot, to: free }); w.step(200);
  assert.equal(a.last('haggle').h.slot, free); await a.ok('haggle', { id: h.id, action: 'accept' }); assert.ok(other);
  h = await haggling(w, a); await a.ok('unplace', { slot: h.slot }); w.step(200); assert.equal(a.last('haggleEnd').result, 'left'); w.step(60000);
});

test('pazarlık sürerken dükkan sahibinin hesabı silinirse müşteri takılı kalmaz', async () => {
  const w = createWorld({ seed: 21 }), a = await w.join('Ali'), b = await w.join('Banu'), adm = await w.admin(); await haggling(w, a); await adm.ok('admin.do', { op: 'delete', id: a.id });
  w.step(120000); assert.equal(w.g.haggles.size, 0); assert.ok(![...w.g.customers.values()].some((c) => c.shop === 0)); assert.equal(b.p.online, true);
});

test('tezgahtar eşiğe göre yanıtlar', async () => {
  const w = createWorld({ seed: 18 }), a = await w.join('Ali'); await a.ok('travel', { to: 'depo' }); a.p.upgrades.tezgahtar = 3; a.p.autoPct = 50; stock(w, a.p, 1.2);
  w.step(240000); const ends = a.all('haggleEnd'); assert.ok(ends.length >= 2 && ends.every((e) => e.result === 'sold')); assert.ok(!ends.some((e) => e.result === 'timeout'));
  a.clear(); a.p.autoPct = 100; stock(w, a.p, 1.3); w.step(240000); for (const e of a.all('haggleEnd')) if (e.result === 'sold') assert.ok(e.price >= 1); assert.ok(!a.all('haggleEnd').some((e) => e.result === 'timeout'));
});

test('dükkan başına 14 etkin müşteri tavanı', async () => {
  const w = createWorld({ seed: 19 }), a = await w.join('Ali'); w.g.arrivals[a.p.shopId].acc = 0;
  for (let i = 0; i < 400; i++) { w.g.arrivals[a.p.shopId].acc += 2; arrive(w.g, 0.01); } assert.equal(w.g.customers.size, 14);
});

test('müşteri kendi sokağından gelir: yol dükkana yakın başlar, çarşılar arasında yürünmez', async () => {
  const { SHOPS, spawnsFor } = await import('../shared/layout.js');
  SHOPS.forEach((s, i) => { const l = spawnsFor(i); assert.ok(l.length >= 2, String(i)); for (const [x] of l) assert.ok(Math.abs(x - s.x) < 60, `dükkan ${i}: ${x}`); });
});
