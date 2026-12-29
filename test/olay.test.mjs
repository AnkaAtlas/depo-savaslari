// Dükkan olayları: haraç, hırsızlar, savunma ve silahçı.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOPS, shopToWorld } from '../shared/layout.js';
import { OLAY, SILAHCI } from '../shared/olay.js';
import { createItem } from '../server/core.js';
import { baslat } from '../server/olay.js';
import { serialize } from '../server/save.js';
import { createWorld } from './harness.mjs';

const kur = async (n = 6, seed = 3) => { const w = createWorld({ seed }), a = await w.join('Ali'), b = await w.join('Veli'); w.g.arrivals.forEach((x) => { x.need = 1e9; }); a.p.money = 10000; for (let i = 0; i < n; i++) a.p.slots[i] = { item: createItem(w.g, 'radyo', 60, 1), price: 100 }; return { w, a, b, raf: () => Object.keys(a.p.slots).length }; };
const icte = (p, dukkan = p.shopId) => { const c = shopToWorld(dukkan, [0, 0, -5]); p.p = [c[0], 0, c[2]]; };

test('haraç: iki adam gelir, ödenince para kesilir ve giderler', async () => {
  const { w, a, b, raf } = await kur(); baslat(w.g, a.p, 'harac'); assert.equal(w.g.olay.men.length, 2); await a.err('olay.cevap', { ode: true }); w.until(() => w.g.olay.faz === 'istiyor', 90000); const t = w.g.olay.tutar; assert.ok(t >= 100 && t <= 4000);
  assert.ok(a.all('custSay').some((m) => m.uzun)); await b.err('olay.cevap', { ode: true }); await a.err('olay.cevap', { ode: 1 }); await a.ok('olay.cevap', { ode: true }); assert.equal(a.p.money, 10000 - t); w.until(() => !w.g.olay, 90000); assert.equal(raf(), 6); assert.equal(w.g.tehdit.size, 0); assert.ok(a.all('custDel').length >= 2); w.step(OLAY.donus[1] + 5000, 500); assert.equal(w.g.olay, null);
});
test('haraç verilmezse ya da yanıtsız kalırsa "yine geliriz" derler ve gerçekten gelirler', async () => {
  for (const sus of [false, true]) { const { w, a } = await kur(); baslat(w.g, a.p, 'harac'); w.until(() => w.g.olay.faz === 'istiyor', 90000); if (!sus) await a.ok('olay.cevap', { ode: false }); else w.step(OLAY.cevapMs + 200); assert.equal(a.p.money, 10000); assert.match(a.all('custSay').at(-1).text, /yine gel/); w.until(() => !w.g.olay, 90000); assert.equal(w.g.olay, null); w.until(() => w.g.olay?.tur === 'baskin', OLAY.donus[1] + 5000); }
});
test('hırsızlar: savunulmazsa en çok üç eşya gider, defter yazar', async () => {
  const { w, a, raf } = await kur(); baslat(w.g, a.p, 'baskin'); w.until(() => w.g.olay.men.some((m) => m.item), 120000); assert.equal(JSON.parse(serialize(w.g)).players[0].inv.length, w.g.olay.men.filter((m) => m.item).length, 'eldeki eşya kayda girer'); w.until(() => !w.g.olay, 120000); assert.equal(raf(), 3); assert.equal(a.p.inv.length, 0); assert.equal(a.p.money, 10000); assert.equal(a.p.history.filter((h) => /çalındı/.test(h.text)).length, 3);
});
test('savunma: yakındaki hırsız kaçar, eşya geri gelir, ödül verilir; oyuncuya etkisi yoktur', async () => {
  const { w, a, b, raf } = await kur(); assert.equal((await a.ok('olay.vur')).vurdu, false); const once = { ...b.p }; baslat(w.g, a.p, 'baskin'); w.step(1200); b.p.p = [...a.p.p]; assert.equal((await a.ok('olay.vur')).vurdu, false, 'uzaktan olmaz');
  w.until(() => w.g.olay.men.every((m) => m.st !== 'gel'), 120000); a.p.silah = { var: ['tuz'], elde: 'tuz' }; icte(a.p); for (let i = 0; i < 8 && w.g.olay; i++) { await a.ok('olay.vur'); w.step(1200); } if (w.g.olay) w.until(() => !w.g.olay, 90000);
  assert.equal(raf() + a.p.inv.length, 6); assert.equal(a.p.money, 10000 + OLAY.odul); assert.equal(b.p.money, once.money); assert.equal(b.p.rep, once.rep); assert.ok(a.all('vurus').length >= 3 && a.all('vurus').every((m) => m.id.startsWith('h')));
});
test('arkadaş da savunabilir, bekleme süresi aşılamaz; sahibi çıkarsa hiçbir şey kaybolmaz', async () => {
  const { w, a, b, raf } = await kur(); baslat(w.g, a.p, 'baskin'); w.until(() => w.g.olay.men.every((m) => m.st !== 'gel'), 120000); icte(b.p, a.p.shopId); b.p.silah = { var: ['tuz'], elde: 'tuz' }; assert.equal((await b.ok('olay.vur')).vurdu, true); assert.equal((await b.ok('olay.vur')).vurdu, false); w.step(5500); a.disconnect(); w.step(300); assert.equal(w.g.olay, null); assert.equal(raf() + a.p.inv.length, 6);
});
test('silahçı: yakından alınır, bir kez alınır, seçilir; boş raf ve her dükkan sorunsuz', async () => {
  const { w, a } = await kur(0); assert.match(await a.err('silah.al', { id: 'sopa' }), /yaklaş/); a.p.p = [SILAHCI[0], 0, SILAHCI[1] - 1]; await a.ok('silah.al', { id: 'sopa' }); assert.equal(a.p.money, 9400); assert.equal(a.p.silah.elde, 'sopa'); await a.err('silah.al', { id: 'sopa' }); await a.err('silah.sec', { id: 'tuz' }); await a.ok('silah.sec', { id: 'supurge' }); await a.err('silah.al', { id: '__proto__' });
  for (let i = 0; i < SHOPS.length; i++) { a.p.shopId = i; w.g.shops.fill(null); w.g.shops[i] = a.p; baslat(w.g, a.p, i % 2 ? 'baskin' : 'harac'); assert.ok(w.g.olay.men.every((m) => m.path.flat().every(Number.isFinite))); w.until(() => !w.g.olay, 300000); w.g.tehdit.clear(); }
});
test('kendiliğinden: yeni başlayana dokunmaz, sonra arada bir olur', async () => {
  const w = createWorld({ seed: 5, config: { olaylar: true } }), a = await w.join('Ali'); a.p.mins = 0; w.step(OLAY.ara[1] * 0.6, 500); assert.equal(a.all('olay').length, 0); a.p.mins = 5000; w.until(() => w.g.olay, OLAY.ara[1] * 2 + 1000);
});
