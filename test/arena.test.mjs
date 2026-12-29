// Çatışma alanı, poligon, koruma ve para gönderme
import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, ARENA_KORUMA, ATIS, CAN, HEDEFLER, SIPER, arenada, siperli } from '../shared/eglence.js';
import { KORUMA } from '../shared/constants.js';
import { createItem } from '../server/core.js';
import { baslat } from '../server/olay.js';
import { restore, serialize } from '../server/save.js';
import { createWorld } from './harness.mjs';

const yer = (p, x, z) => { p.p = [x, 0, z]; };
test('hasar: iki taraf da açmadıkça ve alanda olmadıkça hiçbir şey olmaz', async () => {
  const w = createWorld({ seed: 3 }), a = await w.join('Ali'), b = await w.join('Veli'); for (const c of [a, b]) c.p.silah = { var: ['tuz'], elde: 'tuz' }; const vur = async () => { w.step(1500); return (await a.ok('arena.vur', { hedef: b.id })).vurdu; };
  assert.match(await a.err('arena.vur', { hedef: b.id }), /alanı değil/); yer(a.p, 130, 117); yer(b.p, 136, 117); assert.match(await a.err('arena.vur', { hedef: b.id }), /hasar/i); await a.ok('hasar.set', { on: true }); assert.equal(await vur(), false, 'karşı taraf kapalı'); await a.err('hasar.set', { on: 1 });
  await b.ok('hasar.set', { on: true }); assert.equal((await a.ok('arena.vur', { hedef: b.id })).vurdu, false, 'yeni açan korunur'); w.step(ARENA_KORUMA); assert.equal(await vur(), true); assert.equal(b.p.arena.can, CAN - 45); assert.equal((await a.ok('arena.vur', { hedef: b.id })).vurdu, false, 'bekleme'); assert.match(await b.err('hasar.set', { on: false }), /bekle/);
  yer(b.p, 60, 0); assert.equal(await vur(), false, 'alan dışı'); w.step(200); assert.equal(b.p.arena.can, CAN); yer(b.p, 136, 117); await vur(); await vur(); assert.equal(await vur(), true); assert.equal(b.p.arena.dus, 1); assert.equal(a.p.arena.vur, 1); assert.ok(arenada(b.p.p[0], b.p.p[2])); assert.ok(b.last('isinla')); assert.equal(b.p.arena.can, CAN); assert.equal(b.p.money, 2500); assert.equal(await vur(), false, 'doğunca korunur');
});
test('siper: yüksek siper kurşunu keser, alçak kesmez; siperler alanın içinde ve kapı açık', () => {
  assert.ok(siperli(140, 135, 155, 135)); assert.ok(!siperli(130, 134.6, 136, 134.6)); for (const [x0, z0, x1, z1] of SIPER) assert.ok(x0 > ARENA.x0 + 1 && x1 < ARENA.x1 - 1 && z0 > ARENA.z0 + 1 && z1 < ARENA.z1 - 1 && !(x1 > ARENA.x1 - 4 && z0 < 137.5 && z1 > 132.5));
});
test('poligon: tur, puan, süre sınırı ve günlük ödül', async () => {
  const w = createWorld({ seed: 4 }), a = await w.join('Ali'); await a.err('poligon.basla'); yer(a.p, 200, 122); await a.ok('poligon.basla'); await a.err('poligon.basla'); let puan = 0; for (let i = 0; i < 200 && w.g.atislar.size; i++) { w.step(ATIS.bekle + 40); const h = w.g.atislar.get(a.id)?.hedefler[0]; if (h) { puan += HEDEFLER[h.i][2]; assert.ok((await a.ok('poligon.vur', { id: h.id })).vurdu); assert.ok(!(await a.ok('poligon.vur', { id: h.id })).vurdu); } }
  assert.ok(puan > 200); assert.equal(a.p.atis.en, puan); assert.equal(a.p.money, 2500 + Math.round(puan / 2)); assert.equal(a.last('poligon').tur, null); await a.err('poligon.vur', { id: 1 }); a.p.atis.n = 3; const m = a.p.money; await a.ok('poligon.basla'); w.step(1500); await a.ok('poligon.vur', { id: w.g.atislar.get(a.id).hedefler[0].id }); w.step(ATIS.sureMs); assert.equal(a.p.money, m, 'ödül günde üç kez');
});
test('koruma: hırsızların çoğunu kendisi kovalar, yevmiye alır, kayda girer', async () => {
  let kalan = 0; for (let s = 0; s < 6; s++) { const w = createWorld({ seed: s + 1 }), a = await w.join('Ali'); w.g.arrivals.forEach((x) => { x.need = 1e9; }); for (let i = 0; i < 6; i++) a.p.slots[i] = { item: createItem(w.g, 'radyo', 60, 1), price: 100 }; a.p.money = 1000; await a.ok('koruma.hire'); assert.equal(a.p.money, 1000 - KORUMA.wage); await a.err('koruma.hire'); baslat(w.g, a.p, 'baskin'); w.until(() => !w.g.olay, 200000); kalan += Object.keys(a.p.slots).length + a.p.inv.length;
    if (!s) { const v = createWorld(); restore(v.g, serialize(w.g)); assert.deepEqual(v.g.players.get(a.id).koruma, a.p.koruma); a.p.money = 0; a.p.bailoutDay = 1; a.p.mins = a.p.koruma.payAt; w.step(200); assert.equal(a.p.koruma, null); } } assert.ok(kalan >= 30, 'altı baskında en çok altı eşya gider: ' + kalan);
});
test('para gönderme: tutar korunur, çevrimdışına gider; kendine, fazlası ve geçersiz olmaz', async () => {
  const w = createWorld(), a = await w.join('Ali'), b = await w.join('Veli'); await a.ok('para.gonder', { to: b.id, amount: 700 }); assert.equal(a.p.money, 1800); assert.equal(b.p.money, 3200); assert.match(b.last('toast').text, /Ali/); w.step(1200); for (const x of [{ to: a.id, amount: 5 }, { to: b.id, amount: 1801 }, { to: b.id, amount: 0 }, { to: b.id, amount: -5 }, { to: b.id, amount: 1.5 }, { to: 'yok', amount: 5 }]) await a.err('para.gonder', x); a.p.reserved = 1500; assert.match(await a.err('para.gonder', { to: b.id, amount: 400 }), /ayrıldı/); a.p.reserved = 0; b.disconnect(); await a.ok('para.gonder', { to: b.id, amount: 300 }); assert.equal(b.p.money, 3500);
});
