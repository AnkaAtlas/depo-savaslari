// Kumarhane: ödemeler, sınırlar, yirmi bir masası ve kayıtta iade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BET, RULET, SLOT, elSay, slotPay } from '../shared/casino.js';
import { CASINO, KOLTUKLAR } from '../shared/eglence.js';
import { serialize } from '../server/save.js';
import { createWorld } from './harness.mjs';

const kur = async (seri) => { const w = createWorld({ seed: 2 }), a = await w.join('Ali'); a.p.money = 10000; a.p.p = [CASINO.door[0], 0, CASINO.door[1] + 5]; if (seri) w.g.casinoInt = (n) => seri.length ? seri.shift() % n : 0; const otur = async (tur) => { const i = KOLTUKLAR.findIndex((k) => k.tur === tur); a.p.p = [KOLTUKLAR[i].x, 0, KOLTUKLAR[i].z]; return a.ok('casino.otur', { koltuk: i }); }; return { w, a, otur }; };
test('beklenen dönüş kasadan yana ama makul', () => {
  const T = SLOT.reduce((s, x) => s + x.w, 0); let e = 0; SLOT.forEach((a, i) => SLOT.forEach((b, j) => SLOT.forEach((c, k) => { e += a.w * b.w * c.w / T ** 3 * slotPay([i, j, k]); }))); assert.ok(e > 0.85 && e < 0.97, String(e));
  for (const k in RULET) { let r = 0; for (let n = 0; n < 37; n++) if (RULET[k].tut(n, 7)) r += RULET[k].pay; assert.equal(r, 36, k); }
  assert.deepEqual([[0, 12], [0, 13, 9], [9, 10, 11], [0, 13, 26, 5]].map(elSay), [21, 12, 30, 19]);
});
test('bahis kesilir, kazanç ödenir; uzaktan, parasız ve sınır dışı oynanmaz', async () => {
  const { a, otur } = await kur([14, 14, 14, 7, 0]); assert.match(await a.err('casino.slot', { bet: 10 }), /otur/); await otur('makine'); let r = await a.ok('casino.slot', { bet: 10 }); assert.deepEqual(r.r, [4, 4, 4]); assert.equal(a.p.money, 10000 - 10 + 4000);
  await a.err('casino.rulet', { bet: 100, type: 'cift' }); await otur('rulet'); r = await a.ok('casino.rulet', { bet: 100, type: 'sayi', n: 7 }); assert.equal(r.win, 3600); r = await a.ok('casino.rulet', { bet: 100, type: 'cift' }); assert.equal(r.n, 0); assert.equal(r.win, 0); assert.equal(a.p.money, 13990 + 3500 - 100);
  for (const bet of [BET.min - 1, BET.max + 1, 10.5, '10', undefined]) await a.err('casino.rulet', { bet, type: 'tek' }); await a.err('casino.rulet', { bet: 10, type: 'sayi', n: 37 }); await a.err('casino.rulet', { bet: 10, type: '__proto__' }); a.p.money = 5; await a.err('casino.rulet', { bet: 10, type: 'tek' }); a.p.money = 500; await a.ok('travel', { to: 'banka' }); assert.equal(a.p.koltuk, null); assert.match(await a.err('casino.rulet', { bet: 10, type: 'tek' }), /otur/); assert.equal(a.p.money, 500);
});
test('yirmi bir: para korunur, kasanın kartı gizli, yarım el kayda iade girer', async () => {
  const { w, a, otur } = await kur(); await otur('yirmibir'); for (let i = 0; i < 300; i++) {
    const once = a.p.money = 10000; let { el } = await a.ok('casino.dagit', { bet: 100 }); if (!el.bitti) { assert.equal(el.ev.length, 1); assert.equal(a.p.money, once - 100); assert.equal(JSON.parse(serialize(w.g)).players[0].money, once); await a.err('casino.dagit', { bet: 100 }); }
    if (!el.bitti && i % 5 === 0) el = (await a.ok('casino.cift')).el; while (!el.bitti) el = (await a.ok(elSay(el.me) < 16 ? 'casino.kart' : 'casino.dur')).el; assert.equal(a.p.money, once - el.bet + el.win); assert.ok(el.sonuc === 'yandi' ? el.win === 0 : elSay(el.ev) >= 17); assert.equal(a.p.masa, null);
  }
  await a.err('casino.kart'); await a.err('casino.dur');
});
test('koltuk: tek kişilik, uzaktan oturulmaz, yürüyünce kalkılır, oturma duruşu yayılır', async () => {
  const { w, a, otur } = await kur(), b = await w.join('Veli'), i = KOLTUKLAR.findIndex((k) => k.tur === 'makine'), k = KOLTUKLAR[i]; const r = await otur('makine'); assert.deepEqual(r.pos, [k.x, 0, k.z]); assert.match(await b.err('casino.otur', { koltuk: i }), /yaklaş/); b.p.p = [k.x + 1, 0, k.z]; assert.match(await b.err('casino.otur', { koltuk: i }), /dolu/); w.hub.snap(); assert.equal(b.last('snap').p.find((x) => x[0] === a.id)[5], 9);
  w.clock.t += 2000; a.send('pos', { p: [k.x + 2, 0, k.z], r: 0, a: 1 }); assert.equal(a.p.koltuk, null); await b.ok('casino.otur', { koltuk: i }); for (const koltuk of [-1, 999, 'x']) await a.err('casino.otur', { koltuk });
});
