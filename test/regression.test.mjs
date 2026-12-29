// Kontrol aşamasında bulunan hatalar geri gelmesin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, onune } from './harness.mjs';
import { inYard, UNITS } from '../shared/layout.js';

test('paralel PIN denemeleri kilidi aşamaz', async () => {
  const w = createWorld(); await w.join('Kurban');
  const errs = await Promise.all(Array.from({ length: 40 }, (_, i) => w.client('10.0.0.99').err('hello', { name: 'Kurban', pin: String(5000 + i) })));
  // Sahte saat istek başına 30 ms ilerler: 1,2 sn içinde 1 sn'lik ilk kilit bir kez dolabilir
  const tried = errs.filter((e) => /PIN yanlış/.test(e)).length; assert.ok(tried <= 4, `${tried} deneme değerlendirildi`); assert.equal(errs.filter((e) => /bekle/.test(e)).length, 40 - tried);
  // Doğru PIN'i bilen, başka makineden etkilenmez; doğru giriş sayacı sıfırlar
  const c = w.client('10.0.0.5'); await c.err('hello', { name: 'Kurban', pin: '0000' }); await c.err('hello', { name: 'Kurban', pin: '0001' }); await c.ok('hello', { name: 'Kurban', pin: '1234' });
  const d = w.client('10.0.0.5'); assert.match(await d.err('hello', { name: 'Kurban', pin: '0002' }), /PIN yanlış/); await d.ok('hello', { name: 'Kurban', pin: '1234' });
});

test('yönetici parayı açık teklifin altına indirirse teklif düşer, depo bedavaya gitmez', async () => {
  for (const op of [(id) => ({ op: 'setMoney', id, value: 100 }), (id) => ({ op: 'money', id, delta: -2400 })]) {
    const w = createWorld({ seed: 7 }), a = await w.join('Ali'), adm = await w.admin(); await a.ok('travel', { to: 'depo' });
    w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'bidding');
    onune(a, w.g.auction); await a.ok('bid', { amount: 2000 }); assert.equal(a.p.reserved, 2000); await adm.ok('admin.do', op(a.id));
    assert.equal(a.p.reserved, 0); assert.notEqual(w.g.auction.bid?.by.id, a.id); w.until(() => !w.g.auction || w.g.auction.phase !== 'bidding'); assert.equal(a.p.inv.length, 0);
  }
  // Teklifi karşılayan bir düşüş teklife dokunmaz
  const w = createWorld({ seed: 7 }), a = await w.join('Ali'), adm = await w.admin(); await a.ok('travel', { to: 'depo' }); w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'bidding');
  onune(a, w.g.auction); await a.ok('bid', { amount: 1000 }); await adm.ok('admin.do', { op: 'setMoney', id: a.id, value: 1000 }); assert.equal(w.g.auction.bid.by.id, a.id);
});

test('dükkan adı hızla değiştirilemez, normal değişiklik geçer', async () => {
  const w = createWorld(), a = await w.join('Ali'); let ok = 0;
  for (let i = 0; i < 20; i++) if ((await a.req('shopName', { name: 'Ad ' + i })).ok) ok++; assert.ok(ok <= 3, `${ok} kabul edildi`);
  w.step(10000, 1000); await a.ok('shopName', { name: 'Yeni Ad' }); assert.equal(a.p.shopName, 'Yeni Ad'); assert.match(await a.err('shopName', { name: 'x' }), /./);
});

test('kopukken kazanılan deponun ganimeti dönünce bir kez gösterilir', async () => {
  const w = createWorld({ seed: 7 }), a = await w.join('Ali'); await a.ok('travel', { to: 'depo' }); w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'bidding');
  onune(a, w.g.auction); await a.ok('bid', { amount: 1500 }); a.disconnect(); w.until(() => w.g.auction?.phase === 'sold'); const n = a.p.inv.length; assert.ok(n > 0);
  const b = w.client(); await b.ok('hello', { token: a.token }); assert.equal(b.all('loot').length, 1); assert.equal(b.last('loot').items.length, n); assert.ok(b.inbox.findIndex((m) => m.t === 'loot') > b.inbox.findIndex((m) => m.t === 'welcome'));
  b.disconnect(); const c = w.client(); await c.ok('hello', { token: a.token }); assert.equal(c.all('loot').length, 0);
});

test('yönetici olandan fazlasını alamaz, gerçek tutar bildirilir', async () => {
  const w = createWorld(), a = await w.join('Ali'), adm = await w.admin(); const r = await adm.ok('admin.do', { op: 'money', id: a.id, delta: -5000 });
  assert.equal(r.changed, -2500); assert.equal(a.p.money, 0); assert.match(a.last('toast').text, /2\.500/); assert.equal((await adm.ok('admin.do', { op: 'money', id: a.id, delta: -10 })).changed, 0);
});

test('depolara gelenler iç içe durmaz; mezat sürerken açık deponun önüne iner', async () => {
  const w = createWorld(), ps = []; for (let i = 0; i < 8; i++) ps.push(await w.join('Oyuncu ' + i));
  const far = (list) => { for (let i = 0; i < 8; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(list[i][0] - list[j][0], list[i][2] - list[j][2]) > 0.64, 'iç içe'); };
  const go = () => Promise.all(ps.map(async (p) => (await p.ok('travel', { to: 'depo' })).pos)); far(await go());
  w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'preview'); const pos = await go(); far(pos); const u = UNITS[w.g.auction.unit]; for (const p of pos) { assert.ok(Math.abs(p[0] - u.x) < 3.5); assert.ok(inYard(p[0], p[2])); }
});
