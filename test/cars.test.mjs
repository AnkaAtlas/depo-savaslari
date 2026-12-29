// Arabalar: galeri, garaj, sokak, ikinci el, deneme, pist turu, kayıt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';
import { createGame, netWorth } from '../server/core.js';
import { restore, serialize } from '../server/save.js';
import { createRng } from '../server/rng.js';
import { CARS, CAR_BY_ID, MAX_CARS, MEDALS, buyerChance, carValue, dealerOffer, repairCarCost } from '../shared/cars.js';
import { CARLOT, DEALER, PLACES, TRACK, TRACK_GATES, TRACK_LINE, crossGate, nearestRoad, regionAt, trackAt, trackGrid } from '../shared/map.js';
import { SKILLS, autoDrive, createDrive, groundAt, shore, step } from '../shared/drive.js';
import { travelPoint } from '../shared/layout.js';

const rich = async (w, name = 'Ali', money = 5e6) => { const a = await w.join(name); a.p.money = money; return a; };
const pos = (a, p, r = 0) => a.send('pos', { p, r, a: 8 });
// Sanal sürücüyle gerçek zamanlı sürer: 12 Hz konum yollar
function drive(w, a, model, secs, until) {
  const v = w.g.veh.get(a.p.veh), s = createDrive(v.p[0], v.p[2], v.r), spec = CAR_BY_ID[model]; for (let t = 0; t < secs * 12; t++) { for (let k = 0; k < 5; k++) step(s, autoDrive(s, spec, SKILLS.iyi), spec, 1 / 60); w.step(1000 / 12, 1000 / 12); pos(a, [s.px, 0, s.pz], s.pr); if (until?.()) break; } return s;
}

test('galeriden alma, galeriye satma, garaj sınırı, geçersiz istek', async () => {
  const w = createWorld({ seed: 1 }), a = await rich(w), n0 = netWorth(w.g, a.p); const { id } = await a.ok('car.buy', { model: 'arazi', color: 2 }); assert.equal(n0 - netWorth(w.g, a.p), 110000 - 93500); assert.equal(a.last('me').patch.cars[0].id, id);
  assert.equal((await a.ok('car.sell', { id })).price, 93500); assert.equal(a.p.cars.length, 0); for (const bad of [{ model: 'yok' }, { model: '__proto__' }, { model: 'minik', color: 99 }, {}]) await a.err('car.buy', bad); await a.err('car.sell', { id });
  for (let i = 0; i < MAX_CARS; i++) await a.ok('car.buy', { model: 'minik', color: i }); assert.match(await a.err('car.buy', { model: 'minik', color: 0 }), /dolu/); const b = await w.join('Banu'); assert.match(await b.err('car.buy', { model: 'super', color: 0 }), /yetmiyor/); await b.err('car.sell', { id: a.p.cars[0].id });
});
test('al-onar-sat döngüsü galeriye satarak kazandırmaz', () => {
  for (const c of CARS) for (const cond of [0, 20, 55, 90]) for (const km of [0, 60000, 200000]) { const x = { model: c.id, cond, km }, buy = carValue(x) * 0.9; assert.ok(dealerOffer(x) <= buy * 1.001, c.id); assert.ok(dealerOffer({ ...x, cond: 100 }) <= buy + repairCarCost(x) + CAR_BY_ID[c.id].price * 0.004, `${c.id} ${cond} ${km}`); }
  assert.ok(buyerChance(0.9) > buyerChance(1) && buyerChance(1) > buyerChance(1.3));
});
test('çağır, bin, in, garaja kaldır; başkasının arabasına binilmez', async () => {
  const w = createWorld({ seed: 2 }), a = await rich(w), b = await w.join('Banu'); const { id } = await a.ok('car.buy', { model: 'aile', color: 1 }), c = await a.ok('car.call', { id }); assert.ok(groundAt(c.pos[0], c.pos[2]) >= 0.9); assert.equal(b.last('veh').v.id, c.veh); assert.ok(nearestRoad(c.pos[0], c.pos[2]).d < 4);
  a.p.p = [...c.pos]; b.p.p = [...c.pos]; assert.match(await b.err('car.enter', { veh: c.veh }), /senin değil/); await a.ok('car.enter', { veh: c.veh }); assert.equal(a.p.veh, c.veh); assert.equal(b.last('player').p.veh, c.veh); assert.match(await a.err('car.sell', { id }), /in/); assert.match(await a.err('car.call', { id }), /in/); await a.err('car.store');
  await a.ok('car.exit', { p: [c.pos[0] + 1.8, 0, c.pos[2]], r: c.r }); assert.equal(a.p.veh, null); assert.equal(w.g.veh.get(c.veh).driver, null); a.p.p = [c.pos[0] + 50, 0, 0]; assert.match(await a.err('car.enter', { veh: c.veh }), /yaklaş/); await a.ok('car.store'); assert.equal(b.last('vehDel').id, c.veh); assert.equal(w.g.veh.size, 0);
});
test('sürerken hız sınırı arabaya göre; yaya ışınlanamaz; kilometre ve aşınma işler', async () => {
  const w = createWorld({ seed: 3 }), a = await rich(w); const { id } = await a.ok('car.buy', { model: 'super', color: 0 }), c = await a.ok('car.call', { id }); a.p.p = [...c.pos]; await a.ok('car.enter', { veh: c.veh }); const [x, , z] = a.p.p;
  w.step(1000); pos(a, [x + 60, 0, z]); assert.equal(Math.round(a.p.p[0] - x), 60); w.step(100); pos(a, [x + 260, 0, z]); assert.equal(Math.round(a.p.p[0] - x), 60); assert.ok(a.p.cars[0].km > 0.4 && a.p.cars[0].cond < 100); assert.equal(a.p.a, 8); assert.deepEqual(w.g.veh.get(c.veh).p, a.p.p);
  await a.ok('car.hit', { v: 20 }); const cond = a.p.cars[0].cond; assert.ok(cond < 94); await a.ok('car.hit', { v: 20 }); assert.equal(a.p.cars[0].cond, cond, 'art arda çarpma tek sayılır'); await a.err('car.hit', { v: 'x' });
  await a.ok('travel', { to: 'depo' }); assert.equal(a.p.veh, null); assert.equal(w.g.veh.get(c.veh).driver, null); const m = a.p.money; const r = await a.ok('car.repair', { id }); assert.equal(m - a.p.money, r.cost); assert.equal(a.p.cars[0].cond, 100); await a.err('car.repair', { id }); await a.ok('car.paint', { id, color: 5 }); assert.equal(w.g.veh.get(c.veh).color, 5); await a.err('car.paint', { id, color: 5 });
});
test('deneme sürüşü: pistte başlar, süre bitince gişeye döner, garaja girmez', async () => {
  const w = createWorld({ seed: 4 }), a = await w.join('Ali'), t = await a.ok('car.test', { model: 'hiper', color: 3 }); assert.equal(a.p.cars.length, 0); assert.ok(trackAt(a.p.p[0], a.p.p[2]).d < TRACK.half); w.step(100000, 1000); assert.equal(a.p.veh, t.veh); w.step(51000, 1000); assert.equal(a.p.veh, null); assert.equal(w.g.veh.size, 0); assert.equal(regionAt(a.p.p[0], a.p.p[2]).id, 'pist');
  await a.ok('car.test', { model: 'minik', color: 3 }); await a.ok('car.testEnd', {}); assert.equal(a.p.veh, null); await a.ok('car.test', { model: 'minik', color: 3 }); await a.ok('travel', { to: 'depo' }); assert.equal(w.g.veh.size, 0);
});
test('pist turu: kapılar, süre, madalya ve ödül, rekor tablosu', async () => {
  const w = createWorld({ seed: 5 }), a = await rich(w), b = await w.join('Banu'); await a.ok('car.buy', { model: 'super', color: 0 }); const v = { id: 'v99', car: a.p.cars[0].id, owner: a.id, model: 'super', color: 0, p: trackGrid(0).pos, r: trackGrid(0).r, driver: null, kind: 'own', until: null, syncAt: 0 }; w.g.veh.set(v.id, v); a.p.p = [...v.p]; await a.ok('car.enter', { veh: 'v99' }); const m = a.p.money;
  drive(w, a, 'super', 75, () => a.all('lap').filter((x) => x.ev === 'lap').length === 2); const laps = a.all('lap'), L = laps.filter((x) => x.ev === 'lap'); assert.equal(laps[0].ev, 'start'); assert.deepEqual(laps.slice(1, TRACK.gates).map((x) => x.gate), Array.from({ length: 11 }, (_, i) => i + 1)); assert.equal(L.length, 2); assert.ok(L[1].ms < 20500 && L[1].ms > 17000, L[1].ms);
  assert.deepEqual([...a.p.medals].sort(), ['altin', 'bronz', 'gumus']); assert.equal(a.p.money - m, 23000); assert.equal(a.p.best.super, Math.min(L[0].ms, L[1].ms)); assert.equal(b.last('laps').rows[0].name, 'Ali'); assert.equal(L[1].rank, 1);
  const [x, , z] = a.p.p, t = trackAt(x, z), p = TRACK_LINE[t.i]; assert.ok(a.p.lap); for (let k = 1; k <= 5; k++) { w.step(200); pos(a, [x - p.tz * k * 4, 0, z + p.tx * k * 4]); } assert.equal(a.last('lap').ev, 'cancel'); assert.equal(a.p.lap, null);
});
test('ters yönde ya da kapı atlayarak tur sayılmaz', () => {
  for (let i = 0; i < TRACK.gates; i++) { const g = TRACK_GATES[i]; assert.ok(crossGate(i, g.x - g.tx, g.z - g.tz, g.x + g.tx, g.z + g.tz) >= 0); assert.equal(crossGate(i, g.x + g.tx, g.z + g.tz, g.x - g.tx, g.z - g.tz), -1); assert.equal(crossGate(i, g.x - g.tx + g.tz * 20, g.z - g.tz - g.tx * 20, g.x + g.tx + g.tz * 20, g.z + g.tz - g.tx * 20), -1); }
});
test('ikinci el: NPC ilanı alma, oyuncu ilanı, fiyat sınırı, alıcı çıkması', async () => {
  const w = createWorld({ seed: 6, config: { marketSeed: 5 } }), a = await rich(w), b = await rich(w, 'Banu'); assert.ok(w.g.used.length >= 5); const r = a.last('welcome').used[0]; assert.match(await a.err('used.buy', { id: r.id, price: r.price - 1 }), /Fiyat/); const m = a.p.money, got = await a.ok('used.buy', { id: r.id, price: r.price }); assert.equal(m - a.p.money, r.price); assert.equal(a.p.cars[0].id, got.id); assert.match(await b.err('used.buy', { id: r.id, price: r.price }), /satıldı/);
  const c = a.p.cars[0], val = carValue({ ...c, cond: Math.round(c.cond * 10) / 10, km: Math.round(c.km) }); assert.match(await a.err('car.list', { id: c.id, price: Math.round(val * 3) }), /arasında/); await a.ok('car.list', { id: c.id, price: Math.round(val) }); await a.err('car.call', { id: c.id }); await a.err('car.repair', { id: c.id }); assert.match(await a.err('used.buy', { id: c.id, price: Math.round(val) }), /senin/);
  const am = a.p.money; await b.ok('used.buy', { id: c.id, price: Math.round(val) }); assert.equal(a.p.money - am, Math.round(val)); assert.equal(a.p.cars.length, 0); assert.equal(b.p.cars[0].id, c.id); assert.equal(b.p.cars[0].listed, null);
  await b.ok('car.list', { id: c.id, price: Math.ceil(val * 0.7) }); const bm = b.p.money; for (let i = 0; i < 80 && b.p.cars.length; i++) { w.g.minute += 60; w.step(100); } assert.equal(b.p.cars.length, 0); assert.equal(b.p.money - bm, Math.ceil(val * 0.7)); assert.ok(new Set(w.g.used.map((x) => x.spot)).size === w.g.used.length && w.g.used.length <= CARLOT.spots.length);
});
test('çevrimdışı satıcı parasını alır, dönünce haberi olur; sıfırdan pahalı ilana NPC gelmez', async () => {
  const w = createWorld({ seed: 7 }), a = await rich(w), b = await rich(w, 'Banu'); const { id } = await a.ok('car.buy', { model: 'minik', color: 0 }); const r = await a.ok('car.list', { id, price: 9000 }); assert.equal(r.chance, 0); a.disconnect(); await b.ok('used.buy', { id, price: 9000 }); const c = w.client(); await c.ok('hello', { token: a.token }); assert.ok(c.all('toast').some((t) => /Sen yokken/.test(t.text)));
});
test('kayıt: garaj, ilan, tur ve madalya geri gelir; eski kayıt açılır', async () => {
  const w = createWorld({ seed: 8 }), a = await rich(w); const { id } = await a.ok('car.buy', { model: 'klasik', color: 7 }), y = await a.ok('car.buy', { model: 'minik', color: 1 }); await a.ok('car.list', { id: y.id, price: 8000 }); a.p.best.klasik = 41000; a.p.medals.push('bronz'); w.g.laps.push({ id: a.id, name: 'Ali', model: 'klasik', ms: 41000 });
  const json = serialize(w.g), g2 = createGame({ rng: createRng(1) }); restore(g2, json); const p = g2.players.get(a.id); assert.deepEqual(p.cars, a.p.cars); assert.deepEqual(p.best, { klasik: 41000 }); assert.deepEqual(p.medals, ['bronz']); assert.deepEqual(g2.laps, w.g.laps); assert.deepEqual(g2.used.map((r) => [r.id, r.spot, r.price]), w.g.used.map((r) => [r.id, r.spot, r.price])); assert.ok(id);
  const old = JSON.parse(json); delete old.garage; for (const q of old.players) { delete q.cars; delete q.best; delete q.medals; } const g3 = createGame(); restore(g3, JSON.stringify(old)); assert.deepEqual(g3.players.get(a.id).cars, []); assert.ok(g3.used.length > 0);
  const adm = await w.admin(); await adm.ok('admin.do', { op: 'giveCar', id: a.id, model: 'kas', color: 1 }); assert.equal(a.p.cars.length, 3); await adm.ok('admin.do', { op: 'reset', id: a.id }); assert.deepEqual(a.p.cars, []); assert.ok(!w.g.used.some((r) => r.seller)); assert.equal(w.g.laps.length, 0);
});
test('harita: yolculuk noktaları karada ve bölgesinde, galeri ve pazar yola bakar', async () => {
  for (const k in PLACES) { const t = travelPoint(k); assert.equal(shore(t.pos[0], t.pos[2], 0.5), null, k); assert.equal(regionAt(t.pos[0], t.pos[2])?.id, k); assert.ok(nearestRoad(t.pos[0], t.pos[2]).d < 12, k); } assert.ok(regionAt(DEALER.door[0], DEALER.door[1]).id === 'galeri'); for (const [x, z] of CARLOT.spots) assert.equal(regionAt(x, z).id, 'pazar');
  const w = createWorld({ seed: 9 }), a = await w.join('Ali'); for (const k in PLACES) { const r = await a.ok('travel', { to: k }); assert.ok(Math.hypot(r.pos[0] - PLACES[k].pos[0], r.pos[2] - PLACES[k].pos[2]) < 3, k); }
  assert.deepEqual(MEDALS.map((m) => m.id), ['altin', 'gumus', 'bronz']);
});
