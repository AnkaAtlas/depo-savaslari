import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, PASSWORD } from './harness.mjs';
import { createRng } from '../server/rng.js';
import { ITEMS } from '../shared/catalog.js';

const TYPES = ['hello', 'ping', 'pos', 'chat', 'emote', 'look', 'travel', 'bid', 'bank.loan', 'bank.pay', 'bank.deposit', 'bank.break', 'bank.buy', 'bank.sell', 'car.buy', 'car.sell', 'car.list', 'car.unlist', 'used.buy', 'car.call', 'car.enter', 'car.exit', 'car.hit', 'car.test', 'car.testEnd', 'car.repair', 'car.paint', 'car.store', 'lot.buy', 'lot.sell', 'biz.open', 'biz.upgrade', 'biz.rename', 'biz.close', 'place', 'unplace', 'price', 'move', 'shopName', 'upgrade', 'buy', 'autoPct', 'appraise', 'repair', 'scrap', 'haggle', 'admin.login', 'admin.do', 'yok', '__proto__', 'constructor', 'toString', ''];
const FIELDS = ['p', 'r', 'a', 'text', 'e', 'look', 'to', 'amount', 'uid', 'uids', 'slot', 'price', 'from', 'name', 'key', 'shop', 'pct', 'id', 'action', 'password', 'token', 'op', 'delta', 'value', 'def', 'cond', 'mult', 'count', 'level', 'hour', 'hot', 'cold', 'pin', 'v', 'c'];

function invariants(g) {
  const seen = new Set();
  for (const p of g.players.values()) {
    assert.ok(Number.isSafeInteger(p.money) && p.money >= 0, 'para ' + p.money); assert.ok(p.reserved >= 0 && p.reserved <= p.money, 'rezerv'); assert.ok(Number.isInteger(p.rep) && p.rep >= 0 && p.rep <= 1000);
    assert.ok(p.p.every(Number.isFinite) && Number.isFinite(p.r)); assert.equal(g.shops[p.shopId], p);
    for (const it of [...p.inv, ...Object.values(p.slots).map((s) => s.item)]) { assert.ok(!seen.has(it.uid), 'eşya kopyalandı ' + it.uid); seen.add(it.uid); }
    for (const s of Object.values(p.slots)) assert.ok(Number.isInteger(s.price) && s.price > 0);
  }
  assert.equal({}.polluted, undefined);
}

test('rastgele bozuk ve yarı geçerli mesajlar durumu bozmaz, beklenmeyen hata üretmez', async () => {
  const rng = createRng(99), w = createWorld({ seed: 77 }), g = w.g; const cs = []; for (const n of ['Ali', 'Banu', 'Can']) cs.push(await w.join(n)); cs.push(w.client());
  const adm = await w.admin(); for (const c of cs.slice(0, 3)) await adm.ok('admin.do', { op: 'give', id: c.id, def: 'radyo', count: 12 });
  await adm.ok('admin.do', { op: 'bailoutAll', amount: 20000 });
  const items = () => [...g.players.values()].flatMap((p) => [...p.inv, ...Object.values(p.slots).map((s) => s.item)].map((i) => i.uid));
  const value = (d = 0) => rng.pick([() => rng.int(-3, 30), () => rng.int(1, 5000), () => rng.next() * 100, () => null, () => 'x'.repeat(rng.int(0, 300)), () => rng.pick(items().concat('i1')), () => (d > 2 ? 1 : [value(d + 1), value(d + 1), value(d + 1)]), () => (d > 2 ? {} : { [rng.pick(FIELDS)]: value(d + 1) }), () => true, () => 1e308, () => -0, () => rng.pick(['depo', 'hurda', 'shop:1', 'accept', 'reject', 'counter', 'raf', 'atolye', 'depo', 'eksper', 'wave', '__proto__', 'constructor']), () => rng.pick([...g.haggles.keys(), 'h1']), () => rng.pick(ITEMS).id])();
  for (let i = 0; i < 25000; i++) {
    const c = rng.pick(cs); if (c.closed) continue; const m = { t: rng.pick(TYPES), rid: i };
    if (m.t === 'hello' && rng.chance(0.98)) continue;
    for (let k = rng.int(0, 5); k > 0; k--) m[rng.pick(FIELDS)] = value();
    if (rng.chance(0.4)) Object.assign(m, { slot: rng.int(0, 9), from: rng.int(0, 9), to: rng.pick([rng.int(0, 9), 'depo', 'hurda']), price: rng.int(1, 900), uid: rng.pick(items().concat('i1')), uids: [rng.pick(items().concat('i1'))], amount: rng.int(100, 4000), shop: rng.int(0, 7), key: rng.pick(['raf', 'depo', 'atolye', 'eksper', 'tezgahtar']) });
    c.raw(JSON.stringify(m).replace('"polluted"', '"__proto__"')); if (rng.chance(0.02)) c.raw('{"t":"look","look":{"__proto__":{"polluted":1}},"__proto__":{"polluted":1}}');
    if (i % 4 === 0) w.step(100); if (i % 50 === 0) { invariants(g); cs.forEach((x) => x.clear()); if (!g.auction) g.queue.push('normal'); }
  }
  for (const junk of ['', '{', 'null', '[]', '5', '"x"', '{"t":5}', '{"t":{}}', '\u0000', '{"t":"bid","rid":{}}', '[[[[[[']) for (const c of cs) c.raw(junk);
  w.step(60000); invariants(g); assert.ok(g.players.size >= 3); await adm.ok('admin.do', { op: 'inv', id: cs[0].id });
});

test('yönetici mesajlarında da rastgele değerler durumu bozmaz', async () => {
  const rng = createRng(5), w = createWorld({ seed: 78 }); const a = await w.join('Ali'), b = await w.join('Banu'), adm = await w.admin(); let ok = 0;
  const OPS = ['money', 'setMoney', 'rep', 'give', 'takeItem', 'upgrade', 'auctionNow', 'skipTo', 'speed', 'customer', 'announce', 'reset', 'bailoutAll', 'trend', 'inv', 'x'];
  const v = () => rng.pick([rng.int(-5, 30), rng.int(-9e8, 9e8), rng.next() * 10, null, 'raf', 'muzik', 'spor', 'radyo', a.id, b.id, '*', NaN, {}, []]);
  for (let i = 0; i < 6000; i++) { adm.clear(); const m = { op: rng.pick(OPS) }; for (const f of ['id', 'delta', 'value', 'def', 'cond', 'mult', 'count', 'key', 'level', 'kind', 'hour', 'shop', 'text', 'amount', 'hot', 'cold', 'uid']) if (rng.chance(0.75)) m[f] = v(); if (rng.chance(0.6)) m.id = a.id; if ((await adm.req('admin.do', m)).ok) ok++; w.step(100); if (i % 100 === 0) { invariants(w.g); a.clear(); b.clear(); } }
  assert.ok(ok > 300, 'geçerli işlem ' + ok); invariants(w.g);
});

test('hız sınırı: taşkın bağlantı önce reddedilir, sürerse kesilir; diğerleri etkilenmez', async () => {
  const w = createWorld(), a = await w.join('Ali'), b = await w.join('Banu'); for (let i = 0; i < 150; i++) a.send('autoPct', { pct: 60, rid: 1000 + i }); assert.ok(a.all('res').some((r) => /hızlı/.test(r.err || ''))); assert.equal(a.closed, null);
  for (let i = 0; i < 600; i++) a.send('ping', {}); assert.equal(a.closed, 4008); assert.equal(a.p.online, false); await b.ok('autoPct', { pct: 60 }); a.send('chat', { text: 'x' });
});
