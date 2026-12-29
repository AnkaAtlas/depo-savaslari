import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, onune } from './harness.mjs';
import { nextMinBid, invCap } from '../shared/economy.js';
import { AUCTION, VIP, nextVip } from '../shared/constants.js';
import { UNITS, depoOnunde, unitTier, unitToWorld } from '../shared/layout.js';
import { openAuction } from '../server/auction.js';
import { ITEM_BY_ID } from '../shared/catalog.js';

const toBidding = (w) => { w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'bidding'); return w.g.auction; };

test('turlar: üç blokta birer depo aynı anda açılır, üçü de bitince 20 sn sonra yenisi gelir', async () => {
  const w = createWorld({ seed: 2, config: { otoMezat: true } }), c = await w.join('Ali'); w.step(300); const t0 = w.clock.t; assert.ok(Math.abs(w.g.turAt - t0 - AUCTION.turMs) <= 400); assert.ok(c.last('clock').clock.tur);
  w.until(() => w.g.auction); assert.ok(Math.abs(w.clock.t - t0 - AUCTION.turMs) <= 500); assert.deepEqual(w.g.lanes.map((a) => a && [a.tier, unitTier(a.unit), a.phase]), [[0, 0, 'preview'], [1, 1, 'preview'], [2, 2, 'preview'], null]);
  w.until(() => w.g.lanes[0].phase === 'bidding'); assert.ok(w.g.lanes.slice(0, 3).every((a) => a.phase === 'bidding' && Math.abs(a.endsAt - w.clock.t - AUCTION.firstBidMs) <= 200)); const eski = w.g.lanes.slice(0, 3).map((a) => a.unit);
  w.until(() => !w.g.auction); const t1 = w.clock.t; w.until(() => w.g.auction); assert.ok(Math.abs(w.clock.t - t1 - AUCTION.turMs) <= 400); w.g.lanes.slice(0, 3).forEach((a, i) => assert.notEqual(a.unit, eski[i], 'aynı depo üst üste açılmaz'));
  c.disconnect(); w.until(() => !w.g.auction); w.step(60000); assert.equal(w.g.auction, null, 'kimse yokken açılmaz');
});

test('aynı anda iki depoya teklif: ayrılan para toplanır, birini kaybedince yalnız o iade olur', async () => {
  const w = createWorld({ seed: 3 }), a = await w.join('Ali'), b = await w.join('Banu'); a.p.money = 3000; b.p.money = 9000; for (const c of [a, b]) await c.ok('travel', { to: 'depo' }); openAuction(w.g, 'normal', 0); openAuction(w.g, 'normal', 1); w.until(() => w.g.lanes[1].phase === 'bidding');
  const [x, y] = w.g.lanes; onune(a, x); await a.ok('bid', { amount: 1000, tier: 0 }); assert.match(await a.err('bid', { amount: 1500, tier: 1 }), /önünde durmalısın/, 'öteki depo uzakta'); onune(a, y); await a.ok('bid', { amount: 1500, tier: 1 }); assert.equal(a.p.reserved, 2500); onune(b, x); await b.ok('bid', { amount: 1100, tier: 0 }); assert.equal(a.p.reserved, 1500); assert.match(await a.err('bid', { amount: 1600, tier: 0 }), /önünde/); onune(a, x); assert.match(await a.err('bid', { amount: 1600, tier: 0 }), /öteki depo/); for (const tier of [-1, 4, 'x']) await a.err('bid', { amount: 5000, tier });
  w.until(() => !w.g.auction); assert.equal(a.p.money, 1500); assert.equal(b.p.money, 7900); assert.equal(a.p.reserved, 0); assert.equal(b.p.reserved, 0);
});

test('teklif: rezerv, geçilince iade, kazanınca ödeme ve ganimet', async () => {
  const w = createWorld({ seed: 4 }), a = await w.join('Ali'), b = await w.join('Banu'); a.p.money = b.p.money = 5000;
  const auc = toBidding(w);
  assert.match(await a.err('bid', { amount: auc.startPrice }), /önünde durmalısın/); a.p.p = [58, 0, 0]; assert.match(await a.err('bid', { amount: auc.startPrice }), /önünde durmalısın/, 'avluda olmak yetmez');
  await a.ok('travel', { to: 'depo' }); await b.ok('travel', { to: 'depo' });
  assert.match(await a.err('bid', { amount: auc.startPrice - 1 }), /en az/); assert.match(await a.err('bid', { amount: 5001 }), /yetmiyor/);
  await a.ok('bid', { amount: 4800 });
  assert.equal(a.p.reserved, 4800); assert.equal(a.last('me').patch.reserved, 4800); assert.equal(a.p.money, 5000);
  assert.match(await a.err('bid', { amount: 4950 }), /zaten senin/); assert.match(await a.err('upgrade', { key: 'raf' }), /ayrıldı/);
  assert.match(await b.err('bid', { amount: 4850 }), /en az/);
  await b.ok('bid', { amount: nextMinBid(auc) }); assert.equal(a.p.reserved, 0); await a.ok('upgrade', { key: 'raf' });
  const price = auc.bid.amount, count = auc.items.length;
  w.until(() => auc.phase === 'sold');
  assert.equal(b.p.money, 5000 - price); assert.equal(b.p.reserved, 0); assert.equal(b.p.inv.length, count); assert.equal(a.p.inv.length, 0);
  assert.deepEqual(auc.result, { kind: 'player', id: b.id, name: 'Banu', amount: price });
  assert.equal(b.all('loot').length, 1); assert.equal(b.last('loot').items.length, count); assert.equal(a.all('loot').length, 0);
  assert.equal(b.p.stats.unitsWon, 1); assert.equal(b.p.history.at(-1).amount, -price);
  w.until(() => w.g.auction === null); w.step(200); assert.equal(a.last('auction').auction, null);
});

test('her teklif sayacı 8 / 6 / 4,5 sn yapar, toplam 90 sn aşılmaz', async () => {
  const w = createWorld({ seed: 5 }), a = await w.join('Ali'), b = await w.join('Banu'); a.p.money = b.p.money = 1e6;
  await a.ok('travel', { to: 'depo' }); await b.ok('travel', { to: 'depo' });
  const auc = toBidding(w), t0 = w.clock.t; onune(a, auc); onune(b, auc);
  for (let i = 1; auc.phase === 'bidding'; i++) {
    await (i % 2 ? a : b).ok('bid', { amount: nextMinBid(auc) });
    const left = auc.endsAt - w.clock.t; if (w.clock.t - t0 < 75000) assert.equal(left, i < 6 ? 8000 : i < 12 ? 6000 : 4500);
    w.step(3000);
  }
  assert.ok(w.clock.t - t0 <= AUCTION.maxBiddingMs + 3500);
});

test('yapay alıcı yok: oyuncu vermezse teklif gelmez, verirse rakipsiz başlangıç fiyatına alır', async () => {
  const w = createWorld({ seed: 6 }), c = await w.join('Ali');
  for (let i = 0; i < 10; i++) { const a = toBidding(w); w.until(() => a.phase === 'sold' || a.phase === 'unsold'); assert.equal(a.phase, 'unsold'); assert.equal(a.bidCount, 0); assert.equal(a.result, null); w.until(() => !w.g.auction); }
  assert.deepEqual([...new Set(c.all('say').map((m) => m.who))], ['auctioneer']); assert.ok(c.all('say').every((m) => !/[{}]|undefined/.test(m.text))); c.p.money = 5000; await c.ok('travel', { to: 'depo' });
  const a = toBidding(w); onune(c, a); await c.ok('bid', { amount: a.startPrice }); w.until(() => a.phase === 'sold'); assert.equal(c.p.money, 5000 - a.startPrice); assert.ok(c.all('say').some((m) => /sattım/i.test(m.text)));
});

test('örtülü eşyanın kimliği mezat boyunca hiçbir mesajla sızmaz', async () => {
  const w = createWorld({ seed: 8 }), c = await w.join('Ali'); let hidden = 0;
  for (let i = 0; i < 12; i++) {
    const auc = toBidding(w); w.until(() => auc.phase === 'unsold'); w.step(1000);
    for (const m of c.all('auction')) if (m.auction) {
      assert.deepEqual(Object.keys(m.auction).sort(), ['bid', 'count', 'endsAt', 'hint', 'history', 'id', 'items', 'kind', 'phase', 'result', 'startPrice', 'tier', 'unit']);
      for (const it of m.auction.items) { assert.deepEqual(Object.keys(it), ['i', 'def', 'cond', 'cover', 'pos', 'r', 'dims']); if (it.cover) { hidden++; assert.ok(it.def === null && it.cond === null); } }
    }
    const sent = JSON.stringify(c.inbox); for (const it of auc.items) assert.ok(!sent.includes(`"${it.uid}"`), 'uid sızdı');
    c.clear(); w.until(() => !w.g.auction);
  }
  assert.ok(hidden > 50);
});

test('gece turunda pahalı depo gece mezadıdır', async () => {
  const w = createWorld({ seed: 9, config: { otoMezat: true } }); await w.join('Ali'); w.g.minute = 23 * 60 + 1; w.until(() => w.g.auction, 60000); assert.deepEqual(w.g.lanes.slice(0, 3).map((a) => a.kind), ['normal', 'normal', 'gece']);
});

test('kopan oyuncu kazanırsa yine alır, taşma kaybolmaz ama alım/indirme engellenir', async () => {
  const w = createWorld({ seed: 10 }), a = await w.join('Ali'), adm = await w.admin(); a.p.money = 9000;
  await a.ok('travel', { to: 'depo' }); await adm.ok('admin.do', { op: 'give', id: a.id, def: 'komodin', cond: 80, count: invCap(a.p.upgrades) });
  await a.ok('place', { uid: a.p.inv[0].uid, slot: 0, price: 100 });
  const auc = toBidding(w); onune(a, auc); await a.ok('bid', { amount: 900 });
  assert.match(a.last('toast').text, /taşacak/); a.disconnect(); w.until(() => auc.phase === 'sold');
  assert.equal(a.p.money, 8100); assert.equal(a.p.inv.length, invCap(a.p.upgrades) - 1 + auc.items.length);
  const again = w.client(); await again.ok('hello', { token: a.token }); assert.equal(again.last('welcome').me.inv.length, a.p.inv.length);
  assert.match(await again.err('unplace', { slot: 0 }), /dolu/);
});

test('lider hesap silinirse teklif düşer, arttırma sürer', async () => {
  const w = createWorld({ seed: 12 }), a = await w.join('Ali'), adm = await w.admin(); await a.ok('travel', { to: 'depo' });
  const auc = toBidding(w); onune(a, auc); await a.ok('bid', { amount: 900 }); await adm.ok('admin.do', { op: 'delete', id: a.id });
  assert.equal(auc.bid, null); assert.equal(a.closed, 4001); w.until(() => auc.phase === 'unsold');
});



test('VIP depo çift günlerin 21.00\'inde açılır; sahte oranı doğrudur, iyi ve kötü mal bir aradadır', async () => {
  assert.equal(nextVip(0), 1440 + 21 * 60); assert.equal(nextVip(1440 + 21 * 60), 3 * 1440 + 21 * 60); const w = createWorld({ seed: 15 }), a = await w.join('Ali'); w.g.minute = 1435; w.step(5000); assert.ok(a.all('chat').some((m) => /VIP depo açılıyor/.test(m.text))); w.g.minute = 1440 + 21 * 60 - 1; w.until(() => w.g.lanes[3], 20000); assert.equal(w.g.lanes[3].unit, UNITS.length - 1); w.g.lanes[3] = null;
  let araba = 0, enAz = 1e9, enCok = 0; for (let i = 0; i < 300; i++) { const x = openAuction(w.g, 'normal', VIP.tier), deger = x.items.filter((it) => ITEM_BY_ID[it.def].base >= 600 && ITEM_BY_ID[it.def].cat !== 'hurda'), sahte = deger.filter((it) => it.mult < 0.5).length; assert.ok(Math.abs(sahte - deger.length * x.sahte / 100) <= 1, `${sahte}/${deger.length} %${x.sahte}`); assert.ok(x.items.some((it) => ITEM_BY_ID[it.def].vip) && x.items.some((it) => ITEM_BY_ID[it.def].base < 60)); araba += !!x.araba; enAz = Math.min(enAz, x.trueValue); enCok = Math.max(enCok, x.trueValue); }
  assert.ok(araba > 60 && araba < 120, String(araba)); assert.ok(enAz < 15000 && enCok > 90000, `${enAz} ${enCok}`); for (let t = 0; t < 3; t++) for (let i = 0; i < 100; i++) assert.ok(!openAuction(w.g, 'gece', t).items.some((it) => ITEM_BY_ID[it.def].vip), 'VIP eşyası başka depodan çıkmaz');
});

test('VIP arabası kazanana gider; galeride satılmaz, galeriye verilmez, denenmez', async () => {
  const w = createWorld({ seed: 16 }), a = await w.join('Ali'); a.p.money = 1e7; await a.ok('travel', { to: 'depo:3' }); for (const op of ['car.buy', 'car.test']) await a.err(op, { model: 'sultan', color: 0 }); let x; do { w.g.lanes[3] = null; x = openAuction(w.g, 'normal', 3); } while (!x.araba);
  w.until(() => x.phase === 'bidding'); await a.ok('bid', { amount: x.startPrice }); w.until(() => x.phase === 'sold'); const c = a.p.cars[0]; assert.equal(c.model, 'sultan'); assert.match(await a.err('car.sell', { id: c.id }), /biçemiyor/);
});

test('her deponun önü kendine ait: bütün geliş noktaları içeride, karşı ve yan blok dışarıda', () => {
  UNITS.forEach((u, i) => {
    for (const x of [-2.8, 0, 2.8]) for (const z of [0, 5, 9.6]) { const p = unitToWorld(i, [x, 0, z]); assert.ok(depoOnunde(i, p[0], p[2])); }
    for (const l of [[0, 0, -4], [0, 0, 14], [9, 0, 5]]) { const p = unitToWorld(i, l); assert.ok(!depoOnunde(i, p[0], p[2], 1), `${i} ${l}`); }
    UNITS.forEach((_, j) => { if (j !== i) { const p = unitToWorld(j, [0, 0, 5]); assert.ok(!depoOnunde(i, p[0], p[2], 1)); } });
  });
});
