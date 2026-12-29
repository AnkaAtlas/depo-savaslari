// Arabalar: galeri, ikinci el pazarı, garaj, sokaktaki araçlar, deneme sürüşü, pist turları ve madalyalar.
import { AD_SELLERS, CAR_ADS, CAR_BY_ID, CAR_COLORS, CAR_LIST, GALERI, KM_PER_M, MAX_CARS, MAX_LISTED, MEDALS, NEW_PRICE, TEST_DRIVE_MS, WEAR_PER_KM, buyerChance, carValue, dealerOffer, paintCost, repairCarCost } from '../shared/cars.js';
import { CARLOT, PIT, TRACK, crossGate, nearestRoad, trackAt, trackGrid } from '../shared/map.js';
import { fmtMoney, roundPrice } from '../shared/economy.js';
import { SHOPS } from '../shared/layout.js';
import { fail, id, int, key, num as numIn } from './check.js';
import { note, playerPub, requireMoney, setMoney, toast, touch } from './core.js';
import { teleport } from './players.js';

const DAY = 1440, SPOTS = CARLOT.spots.length, NPC_ADS = 7, AWAY_MS = 120000, SYNC_MS = 2000, REACH = 6, LAPS_KEEP = 20;
const r1 = (v) => Math.round(v * 10) / 10, num = (v, min, max, def) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
const newId = (g) => 'ar' + g.seq.car++, nameOf = (c) => CAR_BY_ID[c.model].name;
export const freshCars = () => ({ cars: [], best: {}, medals: [] });
// Ekranda görünen (yuvarlanmış) araba: fiyatlar iki yanda da bundan hesaplanır
const shown = (c) => ({ id: c.id, model: c.model, color: c.color, cond: r1(c.cond), km: Math.round(c.km), listed: c.listed });
export const carsView = (p) => p.cars.map(shown);
export const carsWorth = (p) => p.cars.reduce((s, c) => s + dealerOffer(shown(c)), 0);
export const vehView = (v) => ({ id: v.id, car: v.car, owner: v.owner, model: v.model, color: v.color, p: v.p, r: v.r, driver: v.driver, kind: v.kind, until: v.until });
const rowView = (r) => ({ id: r.id, spot: r.spot, model: r.model, color: r.color, cond: r.cond, km: r.km, price: r.price, seller: r.seller, sellerName: r.sellerName, ad: r.ad });
export const usedView = (g) => g.used.map(rowView);
const sendVeh = (g, v) => g.net.broadcast({ t: 'veh', v: vehView(v) }), sendUsed = (g) => { g.dirty = true; g.net.broadcast({ t: 'used', rows: usedView(g) }); }, sendLaps = (g) => { g.dirty = true; g.net.broadcast({ t: 'laps', rows: g.laps }); };
const vehOf = (g, p, kind) => { for (const v of g.veh.values()) if (v.owner === p.id && v.kind === kind) return v; return null; };
const outside = (g, c) => { for (const v of g.veh.values()) if (v.car === c.id) return v; return null; };
const driven = (g, p) => (p.veh ? g.veh.get(p.veh) : null);
const mine = (p, m) => p.cars.find((c) => c.id === id(m.id, 'Araba')) || fail('Bu araba sende değil');
const idle = (c) => (c.listed !== null ? fail('Araba ilanda, önce ilanı kaldır') : c);
function pay(g, p, cost, text) { requireMoney(p, cost); setMoney(g, p, p.money - cost); note(g, p, 'car', text, -cost); }
const room = (p) => { if (p.cars.length >= MAX_CARS) fail(`Garajın dolu (en çok ${MAX_CARS} araba)`); };

// ---- Sokaktaki araçlar ----
function setDriver(g, p, v) { p.veh = v ? v.id : null; p.lap = null; g.net.broadcast({ t: 'player', p: playerPub(p) }); }
function dropVeh(g, v) {
  const p = g.players.get(v.driver); if (p?.veh === v.id) setDriver(g, p, null);
  if (g.veh.delete(v.id)) g.net.broadcast({ t: 'vehDel', id: v.id });
}
function endTest(g, v) {
  const p = g.players.get(v.owner); dropVeh(g, v); if (!p) return;
  teleport(g, p, [PIT.x - 2.8, 0, PIT.z + 4], Math.PI); g.net.broadcast({ t: 'player', p: playerPub(p) });
}
// Hızlı yolculuk, çıkış ve atılma: araba olduğu yerde kalır, deneme biter
export function leaveCar(g, p) {
  const v = driven(g, p); if (!v) { const t = vehOf(g, p, 'test'); if (t) dropVeh(g, t); return; }
  if (v.kind === 'test') return dropVeh(g, v);
  v.p = [...p.p]; v.r = p.r; v.driver = null; setDriver(g, p, null); sendVeh(g, v); touch(g, p, 'cars');
}
// Çağrılan araba: oyuncuya en yakın yolun sağ şeridinde, başka araçlara ve dükkan kapılarına değmeyen ilk yer
function parkSpot(g, p) {
  const q = nearestRoad(p.p[0], p.p[2]), lane = Math.min(3, q.road.half * 0.5), dx = Math.sin(q.r), dz = Math.cos(q.r);
  for (let k = 0; k < 40; k++) {
    const f = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3 + 4, a = nearestRoad(q.x + dx * f, q.z + dz * f), x = a.x - Math.cos(a.r) * lane, z = a.z + Math.sin(a.r) * lane;
    if ([...g.veh.values()].some((v) => Math.hypot(v.p[0] - x, v.p[2] - z) < 6.5) || SHOPS.some((s) => Math.hypot(s.x - x, s.z - z) < 4) || Math.hypot(p.p[0] - x, p.p[2] - z) < 2.6) continue;
    return { pos: [r1(x), 0, r1(z)], r: Math.round(a.r * 1000) / 1000 };
  }
  return { pos: [r1(q.x), 0, r1(q.z)], r: q.r };
}
function call(g, p, m) {
  const c = idle(mine(p, m)); if (p.veh) fail('Önce arabadan in');
  const old = vehOf(g, p, 'own'); if (old) dropVeh(g, old); const at = parkSpot(g, p);
  const v = { id: 'v' + g.seq.veh++, car: c.id, owner: p.id, model: c.model, color: c.color, p: at.pos, r: at.r, driver: null, kind: 'own', until: null, syncAt: 0 };
  g.veh.set(v.id, v); sendVeh(g, v); return { veh: v.id, pos: v.p, r: v.r };
}
function mount(g, p, v) { v.driver = p.id; p.veh = v.id; p.lap = null; teleport(g, p, v.p, v.r); sendVeh(g, v); g.net.broadcast({ t: 'player', p: playerPub(p) }); }
function enter(g, p, m) {
  const v = g.veh.get(id(m.veh, 'Araç')) || fail('Bu araba artık burada değil'); if (v.owner !== p.id) fail('Bu araba senin değil'); if (p.veh) fail('Zaten arabadasın');
  if (Math.hypot(v.p[0] - p.p[0], v.p[2] - p.p[2]) > REACH) fail('Arabaya biraz daha yaklaş'); mount(g, p, v);
}
function exit(g, p, m) {
  const v = driven(g, p) || fail('Arabada değilsin'); if (v.kind === 'test') return endTest(g, v);
  const r = Number.isFinite(m.r) ? Math.atan2(Math.sin(m.r), Math.cos(m.r)) : p.r; let to = [p.p[0] + Math.cos(r) * 1.8, 0, p.p[2] - Math.sin(r) * 1.8];
  if (Array.isArray(m.p) && m.p.length === 3 && m.p.every(Number.isFinite) && Math.hypot(m.p[0] - p.p[0], m.p[2] - p.p[2]) <= REACH + 2) to = [m.p[0], 0, m.p[2]];
  v.p = [...p.p]; v.r = r; v.driver = null; p.veh = null; if (p.lap) lapEnd(g, p); sendVeh(g, v); touch(g, p, 'cars'); teleport(g, p, to, r); g.net.broadcast({ t: 'player', p: playerPub(p) });
}
function hit(g, p, m) {
  const v = driven(g, p) || fail('Arabada değilsin'), speed = numIn(m.v, 0, 200, 'Hız'), c = p.cars.find((x) => x.id === v.car); if (!c || speed < 4) return;
  const now = g.now(); if (now - (v.hitAt || 0) < 600) return; v.hitAt = now; c.cond = Math.max(0, c.cond - Math.min(12, (speed - 3) * 0.4)); touch(g, p, 'cars');
}
// Galeriden pistte ücretsiz deneme
function test(g, p, m) {
  const model = key(CAR_BY_ID, m.model, 'Model'), color = int(m.color ?? 0, 0, CAR_COLORS.length - 1, 'Renk'); if (CAR_BY_ID[model].ozel) fail('Bu araba denenemez, önce VIP depodan çıkarman gerek'); leaveCar(g, p); let at = trackGrid(0);
  for (let i = 0; i < TRACK.grid; i++) { at = trackGrid(i); if (![...g.veh.values()].some((v) => Math.hypot(v.p[0] - at.pos[0], v.p[2] - at.pos[2]) < 5)) break; }
  const v = { id: 'v' + g.seq.veh++, car: null, owner: p.id, model, color, p: at.pos, r: at.r, driver: null, kind: 'test', until: g.now() + TEST_DRIVE_MS, syncAt: 0 };
  g.veh.set(v.id, v); mount(g, p, v); toast(g, p, 'info', `${nameOf(v)} pistte seni bekliyor. İyi sürüşler.`); return { veh: v.id, until: v.until, pos: v.p, r: v.r };
}

// ---- Pist turu ---- kapılar sırayla geçilir; süre, sürücünün iki konumu arasındaki geçiş anından bulunur
const lapSend = (g, p, m) => g.net.toPlayer(p.id, { t: 'lap', ...m });
function lapEnd(g, p) { p.lap = null; lapSend(g, p, { ev: 'cancel' }); }
function finishLap(g, p, v, ms) {
  const own = v.kind === 'own', old = p.best[v.model] ?? null, out = { ev: 'lap', gate: 0, ms, model: v.model, best: own ? Math.min(ms, old ?? Infinity) : old };
  const tier = MEDALS.find((x) => ms <= x.ms); if (!own) { if (tier && !p.medals.includes(tier.id)) out.could = tier.id; return lapSend(g, p, out); }
  if (old === null || ms < old) {
    p.best[v.model] = ms; touch(g, p, 'best'); const rows = g.laps.filter((r) => !(r.id === p.id && r.model === v.model)); rows.push({ id: p.id, name: p.name, model: v.model, ms }); rows.sort((a, b) => a.ms - b.ms); g.laps = rows.slice(0, LAPS_KEEP); sendLaps(g);
  }
  out.rank = g.laps.findIndex((r) => r.id === p.id && r.model === v.model) + 1 || null;
  const won = MEDALS.filter((x) => ms <= x.ms && !p.medals.includes(x.id)); // üst madalya alttakileri de kazandırır
  if (won.length) { const prize = won.reduce((s, x) => s + x.prize, 0); p.medals.push(...won.map((x) => x.id)); setMoney(g, p, p.money + prize); note(g, p, 'car', `${won[0].name} madalya ödülü`, prize); touch(g, p, 'medals'); out.medal = won[0].id; out.prize = prize; }
  lapSend(g, p, out);
}
function lapMove(g, p, v, ax, az, bx, bz, t0, t1) {
  if (bz > -78) { if (p.lap) lapEnd(g, p); return; } const L = p.lap, at = (f) => t0 + (t1 - t0) * f;
  if (L && trackAt(bx, bz).d > TRACK.half + 9) return lapEnd(g, p);
  if (L && L.next > 0) { const f = crossGate(L.next, ax, az, bx, bz); if (f >= 0) { const gate = L.next; L.next = (gate + 1) % TRACK.gates; lapSend(g, p, { ev: 'gate', gate, ms: Math.round(at(f) - L.t), model: v.model }); } if (L.next > 1) return; }
  const f = crossGate(0, ax, az, bx, bz); if (f < 0) return; const t = at(f);
  if (L && L.next === 0) finishLap(g, p, v, Math.round(t - L.t));
  p.lap = { next: 1, t }; lapSend(g, p, { ev: 'start', gate: 0, ms: Math.max(0, Math.round(t1 - t)), model: v.model, best: p.best[v.model] ?? null });
}
// Sürücünün kabul edilen her hareketinde: kilometre, aşınma, tur
export function carMoved(g, p, ax, az, bx, bz, t0, t1) {
  const v = driven(g, p); if (!v) return; v.p = [...p.p]; v.r = p.r; lapMove(g, p, v, ax, az, bx, bz, t0, t1); const c = v.car && p.cars.find((x) => x.id === v.car); if (!c) return;
  const km = Math.hypot(bx - ax, bz - az) * KM_PER_M; c.km += km; c.cond = Math.max(0, c.cond - km * WEAR_PER_KM); g.dirty = true;
  if (t1 - v.syncAt > SYNC_MS) { v.syncAt = t1; touch(g, p, 'cars'); }
}
export const topSpeedOf = (g, p) => { const v = driven(g, p); return v ? CAR_BY_ID[v.model].top : 0; };

// ---- Galeri ve garaj ----
function buyNew(g, p, m) {
  const model = key(CAR_BY_ID, m.model, 'Model'), color = int(m.color ?? 0, 0, CAR_COLORS.length - 1, 'Renk'); if (CAR_BY_ID[model].ozel) fail('Bu araba galeride satılmaz, VIP depodan çıkar'); room(p); pay(g, p, CAR_BY_ID[model].price, `${CAR_BY_ID[model].name} alındı`);
  const c = { id: newId(g), model, color, cond: 100, km: 0, listed: null }; p.cars.push(c); touch(g, p, 'cars'); return { id: c.id };
}
function sell(g, p, m) {
  const c = idle(mine(p, m)), v = outside(g, c); if (v?.driver) fail('Önce arabadan in'); if (CAR_BY_ID[c.model].ozel) fail('Galeri buna fiyat biçemiyor. İlana koy, bir oyuncu alsın'); if (v) dropVeh(g, v); const price = dealerOffer(shown(c));
  p.cars.splice(p.cars.indexOf(c), 1); setMoney(g, p, p.money + price); note(g, p, 'car', `${nameOf(c)} galeriye satıldı`, price); touch(g, p, 'cars'); return { price };
}

// ---- İkinci el pazarı ---- satır: {id, spot, model, color, cond, km, price, seller: oyuncu ya da null, sellerName, ad, until}
const freeRow = (g) => { for (let i = 0; i < SPOTS; i++) if (!g.used.some((r) => r.spot === i)) return i; return -1; };
const adRow = (g, p, c, spot, ad) => ({ ...shown(c), listed: undefined, spot, price: c.listed, seller: p.id, sellerName: p.name, ad: ad ?? CAR_ADS[(c.id.length * 7 + c.model.length + c.color) % CAR_ADS.length] });
const chanceOf = (c) => (c.listed > CAR_BY_ID[c.model].price * NEW_PRICE ? 0 : buyerChance(c.listed / carValue(shown(c))));
function list(g, p, m) {
  const c = mine(p, m), d = carValue(shown(c)), price = int(m.price, 1, 1e8, 'Fiyat'); if (price < Math.ceil(d * CAR_LIST.min) || price > Math.floor(d * CAR_LIST.max)) fail(`Fiyat ${fmtMoney(Math.ceil(d * CAR_LIST.min))} ile ${fmtMoney(Math.floor(d * CAR_LIST.max))} arasında olmalı`);
  let row = g.used.find((r) => r.id === c.id);
  if (!row) {
    if (p.cars.filter((x) => x.listed !== null).length >= MAX_LISTED) fail(`Aynı anda en çok ${MAX_LISTED} ilan verilir`); const v = outside(g, c); if (v?.driver) fail('Önce arabadan in');
    let spot = freeRow(g); if (spot < 0) { const old = g.used.filter((r) => !r.seller).sort((a, b) => a.until - b.until)[0] || fail('Pazarda boş yer yok'); g.used.splice(g.used.indexOf(old), 1); spot = old.spot; } // esnaf ilanı oyuncuya yer açar
    if (v) dropVeh(g, v); c.listed = price; row = adRow(g, p, c, spot); g.used.push(row);
  } else { c.listed = price; row.price = price; }
  touch(g, p, 'cars'); sendUsed(g); return { chance: chanceOf(c) };
}
const unrow = (g, carId) => { const i = g.used.findIndex((r) => r.id === carId); if (i >= 0) g.used.splice(i, 1); sendUsed(g); };
function unlist(g, p, m) { const c = mine(p, m); if (c.listed === null) fail('Bu araba ilanda değil'); c.listed = null; unrow(g, c.id); touch(g, p, 'cars'); }
function sold(g, seller, c, price, who) {
  seller.cars.splice(seller.cars.indexOf(c), 1); unrow(g, c.id); setMoney(g, seller, seller.money + price); note(g, seller, 'car', `${nameOf(c)} satıldı`, price); touch(g, seller, 'cars'); const text = `${nameOf(c)} arabanı ${who} aldı: ${fmtMoney(price)}`;
  if (seller.online) toast(g, seller, 'money', text); else (seller.carNews ??= []).push(text);
}
function buyUsed(g, p, m) {
  const r = g.used.find((x) => x.id === id(m.id, 'İlan')) || fail('Bu araba az önce satıldı'); if (r.seller === p.id) fail('Bu senin ilanın'); if (m.price !== r.price) fail('Fiyat değişti, yeniden bak'); room(p); requireMoney(p, r.price);
  const seller = r.seller && g.players.get(r.seller), c = seller ? seller.cars.find((x) => x.id === r.id) : { id: newId(g), model: r.model, color: r.color, cond: r.cond, km: r.km }; if (!c) fail('Bu araba az önce satıldı');
  pay(g, p, r.price, `${nameOf(c)} alındı (ikinci el)`); if (seller) sold(g, seller, c, r.price, p.name); else unrow(g, r.id);
  c.listed = null; p.cars.push(c); touch(g, p, 'cars'); return { id: c.id };
}
function addAds(g, n) {
  for (let i = 0; i < n; i++) {
    const spot = freeRow(g); if (spot < 0) return; const { rng } = g.market, spec = rng.weighted(GALERI, (c) => 1 / Math.sqrt(c.price)); // piyasanın rastgeleliği: mezat akışını etkilemez
    const c = { model: spec.id, cond: rng.int(28, 94), km: Math.round(rng.range(6000, 210000) / 100) * 100 };
    g.used.push({ id: 'il' + g.seq.car++, spot, ...c, color: rng.int(0, CAR_COLORS.length - 1), price: roundPrice(carValue(c) * rng.range(0.9, 1.16)), seller: null, sellerName: rng.pick(AD_SELLERS), ad: rng.pick(CAR_ADS), until: g.minute + rng.range(0.8, 3) * DAY });
  }
}
function hour(g) {
  const n0 = g.used.length; g.used = g.used.filter((r) => r.seller || r.until > g.minute); let changed = g.used.length !== n0; const npc = g.used.filter((r) => !r.seller).length;
  if (npc < NPC_ADS && g.market.rng.chance(npc < 3 ? 1 : 0.35)) { addAds(g, 1); changed = true; }
  for (const p of g.players.values()) if (p.online) for (const c of [...p.cars]) if (c.listed !== null && g.market.rng.chance(chanceOf(c))) { sold(g, p, c, c.listed, g.market.rng.pick(AD_SELLERS)); changed = false; }
  if (changed) sendUsed(g);
}

// ---- Döngü ve bağlantı ----
export function initCars(g) { g.veh = new Map(); g.used = []; g.laps = []; g.carHour = Math.floor(g.minute / 60); addAds(g, NPC_ADS); }
export function tickCars(g) {
  const now = g.now(), h = Math.floor(g.minute / 60); let n = h - g.carHour; if (n < 0) { g.carHour = h; n = 0; } if (n) { g.carHour = h; for (let i = 0; i < Math.min(n, 72); i++) hour(g); }
  for (const v of [...g.veh.values()]) {
    const p = g.players.get(v.owner);
    if (v.kind === 'test') { if (!p || now >= v.until) { endTest(g, v); if (p) toast(g, p, 'info', `${nameOf(v)} denemesi bitti. Beğendiysen galeriden alabilirsin.`); } }
    else if (!p || (!p.online && now - p.leftAt > AWAY_MS)) dropVeh(g, v); // sahibi giden araba garaja döner
  }
}
export function carsEnter(g, p) { for (const text of p.carNews || []) toast(g, p, 'money', `Sen yokken ${text}`); p.carNews = null; }
export function carsReset(g, p) {
  leaveCar(g, p); const v = vehOf(g, p, 'own'); if (v) dropVeh(g, v); p.carNews = null;
  if (g.used.some((r) => r.seller === p.id)) { g.used = g.used.filter((r) => r.seller !== p.id); sendUsed(g); } if (g.laps.some((r) => r.id === p.id)) { g.laps = g.laps.filter((r) => r.id !== p.id); sendLaps(g); }
}
export function vipCar(g, p, model) { p.cars.push({ id: newId(g), model, color: 1, cond: 100, km: 0, listed: null }); touch(g, p, 'cars', 'net'); note(g, p, 'car', `${CAR_BY_ID[model].name}, VIP depodan`, 0); return CAR_BY_ID[model].name; } // garaj doluysa da verilir
export function giveCar(g, m, p) {
  const model = key(CAR_BY_ID, m.model, 'Model'), color = int(m.color ?? 0, 0, CAR_COLORS.length - 1, 'Renk'); if (p.cars.length >= MAX_CARS) fail(`${p.name} için garaj dolu (en çok ${MAX_CARS})`);
  p.cars.push({ id: newId(g), model, color, cond: 100, km: 0, listed: null }); touch(g, p, 'cars'); toast(g, p, 'good', `Yönetici sana ${CAR_BY_ID[model].name} verdi`);
}
export const carHandlers = {
  'car.buy': buyNew, 'car.sell': sell, 'car.list': list, 'car.unlist': unlist, 'used.buy': buyUsed, 'car.call': call, 'car.enter': enter, 'car.exit': exit, 'car.hit': hit, 'car.test': test,
  'car.repair'(g, p, m) { const c = idle(mine(p, m)), cost = repairCarCost(shown(c)); if (!cost) fail('Arabanın bakıma ihtiyacı yok'); pay(g, p, cost, `${nameOf(c)} onarımı`); c.cond = 100; touch(g, p, 'cars'); return { cost }; },
  'car.paint'(g, p, m) { const c = idle(mine(p, m)), to = int(m.color, 0, CAR_COLORS.length - 1, 'Renk'); if (to === c.color) fail('Araba zaten bu renk'); const cost = paintCost(c); pay(g, p, cost, `${nameOf(c)} boyası`); c.color = to; touch(g, p, 'cars'); const v = outside(g, c); if (v) { v.color = to; sendVeh(g, v); } return { cost }; },
  'car.store'(g, p) { if (p.veh) fail('Önce arabadan in'); dropVeh(g, vehOf(g, p, 'own') || fail('Dışarıda araban yok')); },
  // Süre dolduktan hemen sonra da çağrılabilir: oyuncunun geçerli konumu döner
  'car.testEnd'(g, p) { const v = vehOf(g, p, 'test'); if (v) endTest(g, v); return { pos: p.p, r: p.r }; },
};

// ---- Kayıt ----
function readCar(o) {
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !Object.hasOwn(CAR_BY_ID, o.model)) return null;
  return { id: o.id, model: o.model, color: Math.round(num(o.color, 0, CAR_COLORS.length - 1, 0)), cond: num(o.cond, 0, 100, 50), km: num(o.km, 0, 1e7, 0), listed: Number.isInteger(o.listed) && o.listed > 0 && o.listed < 1e8 ? o.listed : null };
}
export function readCars(o) {
  const out = freshCars(); out.cars = (Array.isArray(o.cars) ? o.cars : []).map(readCar).filter(Boolean).slice(0, MAX_CARS + 8); // VIP arabası dolu garaja da girer
  for (const k in o.best || {}) { const v = num(o.best[k], 1000, 1e7, null); if (Object.hasOwn(CAR_BY_ID, k) && v) out.best[k] = Math.round(v); }
  out.medals = MEDALS.map((m) => m.id).filter((k) => Array.isArray(o.medals) && o.medals.includes(k)); return out;
}
export const saveCars = (g) => ({ used: g.used, laps: g.laps });
export function restoreCars(g, raw) {
  g.carHour = Math.floor(g.minute / 60); const ids = new Set(), spots = new Set(); for (const p of g.players.values()) p.cars = p.cars.filter((c) => !ids.has(c.id) && ids.add(c.id));
  const spotOf = (r) => { const s = num(r?.spot, 0, SPOTS - 1, -1); return Number.isInteger(s) && s >= 0 && !spots.has(s) ? (spots.add(s), s) : -1; }, ad = (r) => typeof r?.ad === 'string' ? r.ad.slice(0, 120) : undefined;
  const rows = Array.isArray(raw?.used) ? raw.used.slice(0, SPOTS) : []; g.used = [];
  for (const r of rows) {
    const owner = [...g.players.values()].find((p) => p.cars.some((c) => c.id === r?.id && c.listed !== null)), c = owner ? owner.cars.find((x) => x.id === r.id) : r?.seller ? null : readCar(r); if (!c || (!owner && ids.has(c.id))) continue;
    const spot = spotOf(r); if (spot < 0) continue; ids.add(c.id);
    g.used.push(owner ? adRow(g, owner, c, spot, ad(r)) : { id: c.id, spot, model: c.model, color: c.color, cond: r1(c.cond), km: Math.round(c.km), price: Math.round(num(r.price, 1, 1e8, 1)), seller: null, sellerName: typeof r.sellerName === 'string' ? r.sellerName.slice(0, 40) : 'Esnaf', ad: ad(r) ?? CAR_ADS[0], until: num(r.until, 0, g.minute + 4 * DAY, 0) });
  }
  for (const p of g.players.values()) for (const c of p.cars) if (c.listed !== null && !g.used.some((r) => r.id === c.id)) { const s = freeRow(g); if (s < 0) c.listed = null; else g.used.push(adRow(g, p, c, s)); }
  if (!raw?.used) addAds(g, NPC_ADS); // arabalardan önceki kayıt
  g.laps = (Array.isArray(raw?.laps) ? raw.laps : []).filter((r) => r && typeof r.id === 'string' && typeof r.name === 'string' && Object.hasOwn(CAR_BY_ID, r.model) && Number.isInteger(r.ms) && r.ms > 0).slice(0, LAPS_KEEP).map(({ id, name, model, ms }) => ({ id, name: name.slice(0, 16), model, ms })).sort((a, b) => a.ms - b.ms);
}
