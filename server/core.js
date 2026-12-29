// Oyunun ortak durumu, istemciye giden görünümler ve küçük yardımcılar.
import { START_HOUR, START_MONEY, START_REP, MAX_REP, SCRAP_RATE, UPGRADES, emptyUpgrades, MAX_PLAYERS } from '../shared/constants.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { customersPerMinute, estimateSpread, itemValue, roundPrice, fmtMoney } from '../shared/economy.js';
import { SHOPS, travelPoint } from '../shared/layout.js';
import { LOTS } from '../shared/map.js';
import { createRng } from './rng.js';
import { fail, MAX_MONEY } from './check.js';
import { initLanes } from './auction.js';
import { nextAuctionAfter, rollTrend } from './clock.js';
import { carsView, carsWorth, freshCars, initCars } from './cars.js';
import { freshLots, lotsView, lotsWorth } from './lots.js';
import { initSellers } from './sellers.js';
import { freshArms, initOlay } from './olay.js';
import { arenaView, freshArena, initArena } from './arena.js';
import { bankView, debtOf, freshBank, initMarket, savingsOf } from './bank.js';

const nullNet = { broadcast() {}, toPlayer() {}, toAdmins() {}, hasAdmins: () => false, drop() {}, clients: () => 0 };

export function createGame({ now = Date.now, rng = createRng(), config = {}, onError = (where, e) => console.error(`[${where}]`, e) } = {}) {
  const g = {
    now, rng, onError, net: nullNet,
    config: { name: 'Depo Savaşları', otoMezat: true, maxPlayers: MAX_PLAYERS, dayMult: 1, olaylar: true, adminPassword: '', ...config },
    players: new Map(), shops: SHOPS.map(() => null), lots: LOTS.map(() => null), // arsa -> sahibi
    customers: new Map(), haggles: new Map(),
    holds: new Map(),            // uid -> müşteri id (kasaya giden ya da pazarlık eden)
    arrivals: SHOPS.map((_, i) => ({ acc: 0, need: i < 8 ? rng.exp() : 1, count: 0 })),
    jobs: new Map(), // oyuncu id -> raf işçisinin süren işi
    queue: [], gapUntil: 0,
    minute: START_HOUR * 60, dayMult: 1, paused: false, trend: null, nextAuction: null, sentSpeed: null,
    chat: [], board: [], boardJson: '', seq: { player: 1, item: 1, cust: 1, haggle: 1, auction: 1, bank: 1, car: 1, veh: 1 },
    dirty: false, dirtyMe: new Map(), dirtyShops: new Set(),
    startedAt: now(), lastTick: now(), clockAt: 0, boardAt: 0, bailoutAt: 0, adminAt: 0,
    perf: { samples: new Float64Array(600), n: 0 },
  };
  initLanes(g); g.dayMult = g.config.dayMult;
  g.trend = rollTrend(g);
  g.nextAuction = nextAuctionAfter(g.minute - 1e-6);
  initMarket(g, createRng(g.config.marketSeed)); // kendi rastgeleliği: mezat ve müşteri akışını etkilemez
  initCars(g); initSellers(g); initOlay(g); initArena(g);
  return g;
}

// ---- Eşya ----
const range = (rng, a, b) => Math.round(rng.range(a, b) * 1000) / 1000;
export const isFake = (item) => item.mult < 0.5;
export const isSpecial = (item) => item.mult > 1.15;
// guise: ekspertizsiz bakan herkesin gördüğü "olağan" çarpan. Sahte ve özel parçayı ele vermez.
export function createItem(g, def, cond, mult) {
  const normal = range(g.rng, 0.85, 1.15); const m = mult ?? normal;
  return { uid: 'i' + g.seq.item++, def, cond: Math.round(cond), mult: m, guise: m >= 0.85 && m <= 1.15 ? m : normal, skew: range(g.rng, -1, 1), appraised: false, repairEnd: null, repairTo: null };
}
// Tahmin aralığı olağan parçada gerçeği daima içerir; sahte/özel parça ancak ekspertizle anlaşılır
export function estimate(item, upgrades) {
  if (item.appraised) { const v = roundPrice(itemValue(item)); return [v, v]; }
  const s = estimateSpread(upgrades), mid = itemValue({ def: item.def, cond: item.cond, mult: item.guise }) * (1 + 0.6 * s * item.skew);
  return [roundPrice(mid * (1 - s)), roundPrice(mid * (1 + s))];
}
export const itemView = (item, upgrades) => ({ uid: item.uid, def: item.def, cond: item.cond, appraised: item.appraised, mult: item.appraised ? Math.round(item.mult * 100) / 100 : null, est: estimate(item, upgrades), repairEnd: item.repairEnd, ...(item.keep && { keep: true }) });
export const scrapValue = (item, trend) => Math.max(1, Math.round(itemValue(item, trend) * SCRAP_RATE));
export const apparentValue = (item, trend) => itemValue({ def: item.def, cond: item.cond, mult: item.appraised ? item.mult : item.guise }, trend);
export const itemName = (item) => ITEM_BY_ID[item.def].name;

// ---- Görünümler ----
const mapSlots = (p, fn) => Object.fromEntries(Object.entries(p.slots).map(([k, s]) => [k, { item: fn(s.item), price: s.price }]));
export function shopView(g, i) {
  const p = g.shops[i];
  if (!p) return { id: i, ownerId: null, ownerName: null, name: 'Kiralık Dükkan', open: false, worker: false, koruma: false, upgrades: emptyUpgrades(), rep: START_REP, rate: 0, slots: {} };
  return { id: i, ownerId: p.id, ownerName: p.name, name: p.shopName, open: p.online, worker: !!p.worker, koruma: !!p.koruma, upgrades: p.upgrades, rep: p.rep, rate: customersPerMinute(p.upgrades, p.rep), slots: mapSlots(p, (it) => itemView(it, p.upgrades)) };
}
export const playerPub = (p) => ({ id: p.id, name: p.name, look: p.look, shopId: p.shopId, online: p.online, p: p.p, r: p.r, a: p.a, veh: p.veh, hasar: p.hasar });
const ME = {
  id: (p) => p.id, name: (p) => p.name, look: (p) => p.look, shopId: (p) => p.shopId, money: (p) => p.money, reserved: (p) => p.reserved, rep: (p) => p.rep,
  inv: (p) => p.inv.map((it) => itemView(it, p.upgrades)), upgrades: (p) => p.upgrades, autoPct: (p) => p.autoPct, stats: (p) => p.stats,
  history: (p) => p.history, admin: (p) => p.admin, mins: (p) => Math.floor(p.mins), net: (p, g) => netWorth(g, p), bank: (p, g) => bankView(g, p), cars: carsView, best: (p) => p.best, medals: (p) => p.medals,
  silah: (p) => p.silah, hasar: (p) => p.hasar, arena: arenaView, atis: (p) => p.atis, koruma: (p) => p.koruma && { ...p.koruma }, worker: (p) => p.worker && { ...p.worker }, lots: lotsView, payAt: (p) => p.payAt,
};
export const meView = (g, p, keys = Object.keys(ME)) => { const o = {}; for (const k of keys) o[k] = ME[k](p, g); return o; };
export const adminSlots = (p) => mapSlots(p, (it) => ({ ...itemView(it, p.upgrades), mult: it.mult }));

// ---- Değişiklik işaretleri: `me` işlem bitince, `shop` tick sonunda bir kez gider ----
export function touch(g, p, ...keys) {
  let s = g.dirtyMe.get(p.id); if (!s) g.dirtyMe.set(p.id, (s = new Set()));
  for (const k of keys) s.add(k);
  g.dirty = true;
}
export const touchShop = (g, p) => { g.dirtyShops.add(p.shopId); g.dirty = true; };
export function flushMe(g) {
  for (const [id, keys] of g.dirtyMe) { const p = g.players.get(id); if (p?.online) g.net.toPlayer(id, { t: 'me', patch: meView(g, p, [...keys]) }); }
  g.dirtyMe.clear();
}
export function flush(g) {
  flushMe(g);
  for (const i of g.dirtyShops) g.net.broadcast({ t: 'shop', shop: shopView(g, i) });
  g.dirtyShops.clear();
}

// ---- İletiler ----
export const toast = (g, p, kind, text) => g.net.toPlayer(p.id, { t: 'toast', kind, text });
export function pushChat(g, msg) {
  const m = { t: 'chat', ts: g.now(), ...msg };
  const { t, ...row } = m; g.chat.push(row); if (g.chat.length > 30) g.chat.shift();
  g.net.broadcast(m);
}
export const systemChat = (g, text, kind = 'system') => pushChat(g, { id: null, name: '', text, kind });

// ---- Para, saygınlık, defter ----
export const available = (p) => p.money - p.reserved;
export function requireMoney(p, amount) {
  if (available(p) >= amount) return;
  fail(p.money >= amount ? `Paran mezat teklifine ayrıldı (${fmtMoney(p.reserved)})` : `Paran yetmiyor (${fmtMoney(amount)} gerekli)`);
}
export function setMoney(g, p, value) { p.money = Math.max(0, Math.min(MAX_MONEY, Math.round(value))); touch(g, p, 'money'); }
export function setReserved(g, p, amount) { if (p.reserved !== amount) { p.reserved = amount; touch(g, p, 'reserved'); } }
export function note(g, p, kind, text, amount = 0) {
  p.history.push({ ts: g.now(), kind, text, amount }); if (p.history.length > 40) p.history.splice(0, p.history.length - 40);
  touch(g, p, 'history');
}
// Saygınlık yükseldikçe artış yavaşlar; dönüş: gerçekten uygulanan fark
export function addRep(g, p, delta) {
  if (delta > 0) delta = Math.max(1, Math.round(delta * (p.rep >= 850 ? 0.5 : p.rep >= 600 ? 0.75 : 1)));
  const next = Math.max(0, Math.min(MAX_REP, p.rep + delta)), d = next - p.rep;
  if (d) { p.rep = next; touch(g, p, 'rep'); touchShop(g, p); }
  return d;
}

// ---- Oyuncu kaydı ----
export function freshState() {
  return { money: START_MONEY, rep: START_REP, inv: [], slots: {}, upgrades: emptyUpgrades(), autoPct: 85, stats: { sales: 0, revenue: 0, unitsWon: 0, spent: 0, bestSale: 0 }, history: [], bailoutDay: 0, mins: 0, ...freshArms(), ...freshArena(), worker: null, koruma: null, bank: freshBank(), ...freshCars(), ...freshLots() };
}
export function addPlayer(g, data) {
  const at = travelPoint('shop:' + data.shopId);
  const p = { ...freshState(), pin: null, tokens: [], ...data, online: false, admin: false, reserved: 0, p: at.pos, r: at.r, a: 0, moved: false, posT: 0, posBudget: 0, posLost: false, leftAt: 0, masa: null, koltuk: null, arena: null, veh: null, lap: null };
  g.players.set(p.id, p); g.shops[p.shopId] = p; for (const l of p.lots) g.lots[l.lot] = p; g.dirty = true;
  return p;
}
export const onlineCount = (g) => { let n = 0; for (const p of g.players.values()) if (p.online) n++; return n; };

const upgradeWorth = (u) => { let s = 0; for (const k in UPGRADES) for (let i = 0; i < u[k]; i++) s += UPGRADES[k].costs[i]; return s; };
// Net varlık: para, geliştirme, eşya, araba (galeri fiyatı), arsa ve işletme (bozulursa eline geçecek), banka ve yatırım; borç düşülür
export function netWorth(g, p) {
  let worth = p.money + upgradeWorth(p.upgrades) + savingsOf(g, p) + carsWorth(p) + lotsWorth(p) - debtOf(p);
  for (const it of p.inv) worth += apparentValue(it); for (const k in p.slots) worth += apparentValue(p.slots[k].item);
  return Math.round(worth);
}
export function boardRows(g) {
  return [...g.players.values()].map((p) => ({ id: p.id, name: p.name, shop: p.shopName, worth: netWorth(g, p), rep: p.rep, online: p.online })).sort((a, b) => b.worth - a.worth);
}
