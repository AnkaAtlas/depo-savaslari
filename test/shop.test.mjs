import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';
import { createItem, estimate } from '../server/core.js';
import { itemValue, invCap, repairInfo, appraiseCost, slotCount } from '../shared/economy.js';
import { UPGRADES, BAILOUT } from '../shared/constants.js';

const give = (w, c, def, cond = 80, mult = 1) => { const it = createItem(w.g, def, cond, mult); c.p.inv.push(it); return it; };

test('raf işlemleri: yerleştir, taşı, değiştir, fiyatla, indir; uygunsuzlar reddedilir', async () => {
  const w = createWorld(), a = await w.join('Ali'); const radio = give(w, a, 'radyo'), sofa = give(w, a, 'kanepe'), bear = give(w, a, 'oyuncak_ayi');
  assert.match(await a.err('place', { uid: sofa.uid, slot: 4, price: 10 }), /sığmaz/);
  for (const price of [0, -5, 1.5, NaN, Infinity, '10', null, 1e12]) await a.err('place', { uid: radio.uid, slot: 4, price });
  for (const slot of [-1, 8, 26, 1.5, '0', null]) await a.err('place', { uid: radio.uid, slot, price: 10 });
  await a.ok('place', { uid: radio.uid, slot: 4, price: 70 }); await a.ok('place', { uid: sofa.uid, slot: 0, price: 450 });
  assert.equal(a.last('me').patch.inv.length, 1); assert.match(await a.err('place', { uid: bear.uid, slot: 4, price: 45 }), /dolu/); assert.match(await a.err('place', { uid: radio.uid, slot: 5, price: 45 }), /bulunamadı/);
  assert.match(await a.err('move', { from: 4, to: 0 }), /sığmaz/); await a.ok('move', { from: 4, to: 1 }); await a.ok('move', { from: 0, to: 1 }); assert.equal(a.p.slots[0].item, radio); assert.equal(a.p.slots[1].item, sofa);
  await a.ok('price', { slot: 0, price: 99 }); await a.err('price', { slot: 3, price: 99 });
  const before = a.all('shop').length; w.step(100); assert.equal(a.all('shop').length, before + 1, 'dükkan yayını birleşmeli'); assert.equal(a.last('shop').shop.slots[0].price, 99);
  while (a.p.inv.length < invCap(a.p.upgrades)) give(w, a, 'radyo'); assert.match(await a.err('unplace', { slot: 0 }), /dolu/); a.p.inv.pop(); await a.ok('unplace', { slot: 0 });
});

test('geliştirme: bedel, üst sınır, yuva sayısı, oran', async () => {
  const w = createWorld(), a = await w.join('Ali'); a.p.money = 13350; let spent = 0;
  for (let i = 0; i < 5; i++) { const { rate } = a.last('shop')?.shop ?? { rate: 0 }; await a.ok('upgrade', { key: 'raf' }); spent += UPGRADES.raf.costs[i]; w.step(100); assert.ok(a.last('shop').shop.rate > rate); }
  assert.equal(a.p.money, 13350 - spent); assert.equal(slotCount(a.p.upgrades), 26); assert.equal(a.p.money, 0); assert.match(await a.err('upgrade', { key: 'raf' }), /en üst/); assert.match(await a.err('upgrade', { key: 'depo' }), /yetmiyor/);
  for (const key of ['yok', '__proto__', 'constructor', null, 5]) await a.err('upgrade', { key });
});

test('oyuncudan satın alma: para el değiştirir, saygınlık değişmez, fiyat uyuşmazsa reddedilir', async () => {
  const w = createWorld(), a = await w.join('Ali'), b = await w.join('Banu'); const it = give(w, a, 'gramofon'); await a.ok('place', { uid: it.uid, slot: 0, price: 1500 });
  const shop = a.p.shopId; assert.match(await b.err('buy', { shop, slot: 0, price: 1400 }), /değişti/); assert.match(await a.err('buy', { shop, slot: 0, price: 1500 }), /Kendi/);
  await b.ok('buy', { shop, slot: 0, price: 1500 }); assert.deepEqual([a.p.money, b.p.money, a.p.rep], [4000, 1000, 100]); assert.equal(b.p.inv[0], it);
  const s = b.last('sale'); assert.deepEqual([s.buyer, s.custId, s.repDelta], ['Banu', null, 0]); assert.match(await b.err('buy', { shop, slot: 0, price: 1500 }), /satıldı/);
  const it2 = give(w, a, 'berjer'); await a.ok('place', { uid: it2.uid, slot: 0, price: 2000 }); assert.match(await b.err('buy', { shop, slot: 0, price: 2000 }), /yetmiyor/);
  while (b.p.inv.length < invCap(b.p.upgrades)) give(w, b, 'radyo'); b.p.money = 9999; assert.match(await b.err('buy', { shop, slot: 0, price: 2000 }), /dolu/);
  b.p.inv = []; a.disconnect(); assert.match(await b.err('buy', { shop, slot: 0, price: 2000 }), /kapalı/);
});

test('ekspertiz: tahmin aralığı olağan parçada gerçeği içerir, sahteyi ele vermez, sonuç kesinleşir', async () => {
  const w = createWorld({ seed: 2 }), a = await w.join('Ali');
  for (let e = 0; e <= 3; e++) for (let i = 0; i < 300; i++) { const it = createItem(w.g, 'gramofon', 80), [lo, hi] = estimate(it, { eksper: e }), v = itemValue(it); assert.ok(lo <= v * 1.02 && hi >= v * 0.98, `${lo} ${v} ${hi}`); }
  for (let i = 0; i < 200; i++) { const [lo] = estimate(createItem(w.g, 'gramofon', 80, 0.25), { eksper: 3 }); assert.ok(lo > itemValue({ def: 'gramofon', cond: 80 }) * 0.7, 'sahte belli oluyor'); }
  const fake = give(w, a, 'gramofon', 80, 0.25), r = await a.ok('appraise', { uid: fake.uid }); assert.equal(r.kind, 'sahte'); assert.equal(r.item.mult, 0.25); assert.equal(r.item.est[0], r.item.est[1]);
  assert.equal(a.p.money, 2500 - appraiseCost(fake, a.p.upgrades)); assert.match(await a.err('appraise', { uid: fake.uid }), /zaten/);
  const hid = give(w, a, 'gramofon', 80, 2); w.g.dirtyMe.set(a.id, new Set(['inv'])); w.step(100); assert.equal(a.last('me').patch.inv.find((x) => x.uid === hid.uid).mult, null); assert.ok(!JSON.stringify(a.last('me')).includes('guise'));
});

test('onarım: süre dolunca biter, sürerken konamaz/hurdalanamaz; hurda uzaktan olmaz', async () => {
  const w = createWorld(), a = await w.join('Ali'); a.p.money = 1000; const it = give(w, a, 'berjer', 20), radio = give(w, a, 'radyo');
  assert.match(await a.err('repair', { uid: it.uid }), /atölye/); a.p.upgrades.atolye = 1; const info = repairInfo(it, a.p.upgrades); const r = await a.ok('repair', { uid: it.uid });
  assert.equal(a.p.money, 1000 - info.cost); assert.equal(r.endsAt, w.clock.t + info.ms); await a.err('place', { uid: it.uid, slot: 0, price: 5 }); await a.err('repair', { uid: it.uid });
  assert.match(await a.err('scrap', { uids: [radio.uid] }), /yaklaş/); await a.ok('travel', { to: 'hurda' }); await a.err('scrap', { uids: [radio.uid, it.uid] }); assert.equal(a.p.inv.length, 2);
  w.step(info.ms + 200); assert.equal(it.cond, 60); assert.equal(it.repairEnd, null);
  const m = a.p.money, value = [it, radio].reduce((s, x) => s + Math.round(itemValue(x, w.g.trend) * 0.4), 0); const res = await a.ok('scrap', { uids: [it.uid, radio.uid, radio.uid] }); assert.equal(res.total, value); assert.equal(a.p.money, m + value); assert.equal(a.p.inv.length, 0);
  for (const uids of [[], null, 'x', [null], [{}], ['yok'], Array(400).fill('a')]) await a.err('scrap', { uids });
});

test('kefalet: varlık 400 altında günde bir kez 500', async () => {
  const w = createWorld(), a = await w.join('Ali'); a.p.money = 10; w.step(2100); assert.equal(a.p.money, 10 + BAILOUT.amount); a.p.money = 0; w.step(10000); assert.equal(a.p.money, 0);
  w.g.minute = 1440 + 400; w.step(2100); assert.equal(a.p.money, 500); w.g.minute += 1440; a.p.money = 0; for (let i = 0; i < 5; i++) give(w, a, 'gramofon'); w.step(2100); assert.equal(a.p.money, 0);
});
