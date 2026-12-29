// NPC müşteriler: Poisson varış (yalnız geliştirme + saygınlık), dükkan içi davranış, satış.
import { ANIM } from '../shared/constants.js';
import { CATEGORIES, ITEM_BY_ID } from '../shared/catalog.js';
import { customersPerMinute, fmtMoney, itemValue, slotCount, trendMult } from '../shared/economy.js';
import { SHOPS, SHOP_FIXTURES, SHOP_SLOTS, pathFromShop, pathInShop, pathToShop, shopToWorld, spawnsFor } from '../shared/layout.js';
import { addRep, apparentValue, isFake, itemName, note, setMoney, toast, touch, touchShop } from './core.js';
import { openHaggle } from './haggle.js';
import { CUSTOMER, say } from './lines.js';

export const MAX_PER_SHOP = 14;
const HAGGLE_LIMIT = 1.35;      // etiket, ödeme isteğinin en çok bu katıysa pazarlık açılır
const RIPOFF = 1.8;             // görünen değerin bu katı üstü saygınlığı zedeler
const DOOR = [0, -1.2];
const CATS = Object.keys(CATEGORIES).filter((c) => c !== 'hurda');

const dist = (path) => { let d = 0; for (let i = 1; i < path.length; i++) d += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); return d; };
const r2 = (v) => Math.round(v * 100) / 100;
// Her dükkanın en yakın dört giriş/çıkış noktası: müşteri sokakta gereksiz uzun yürümez
const NEAR = SHOPS.map((_, i) => spawnsFor(i));

export const customerView = (c) => ({ id: c.id, shop: c.shop, seed: c.seed, path: c.path, t0: c.t0, speed: c.speed, anim: c.anim, face: c.face });
export const custSay = (g, c, icon, lines, vars) => g.net.broadcast({ t: 'custSay', id: c.id, icon, ...(lines && { text: say(g.rng, lines, vars) }) });

function walk(g, c, path, state, anim = ANIM.idle, face = null) {
  c.path = path.map(([x, z]) => [r2(x), r2(z)]); c.t0 = g.now(); c.anim = anim; c.face = face === null ? null : r2(face);
  c.state = state; c.wakeAt = c.t0 + dist(c.path) / c.speed * 1000;
  g.net.broadcast({ t: 'cust', c: customerView(c) });
}
const wait = (g, c, state, ms) => { c.state = state; c.wakeAt = g.now() + ms; };
// Yerel iki nokta arasında koridordan yürür, varınca `look` noktasına döner
function walkInside(g, c, to, state, anim, look) {
  const path = pathInShop(c.shop, c.at, to); c.at = to;
  const w = look && shopToWorld(c.shop, [look[0], 0, look[1]]), e = path[path.length - 1];
  walk(g, c, path, state, anim, w ? Math.atan2(w[0] - e[0], w[2] - e[1]) : null);
}

export const holdItem = (g, c, uid) => g.holds.set(uid, c.id);
export function releaseHold(g, c) { if (c.uid && g.holds.get(c.uid) === c.id) g.holds.delete(c.uid); }

export function leave(g, c) {
  releaseHold(g, c); c.uid = null;
  const door = c.at === DOOR ? [] : pathInShop(c.shop, c.at, DOOR).slice(0, -1);
  walk(g, c, [...door, ...pathFromShop(c.shop, g.rng.pick(NEAR[c.shop]))], 'leaving');
}

export function spawnCustomer(g, shop) {
  const { rng } = g;
  const c = {
    id: 'c' + g.seq.cust++, shop, seed: rng.int(1, 2 ** 31 - 2), speed: r2(rng.range(1.5, 2.1)), at: DOOR, uid: null, deal: 0,
    looks: rng.weighted([1, 2, 3], (n) => [0, 25, 45, 30][n]), seen: new Set(), likes: [rng.pick(CATS), rng.pick(CATS)],
    taste: rng.range(0.88, 1.18), expert: rng.chance(0.25), complained: false,
  };
  g.customers.set(c.id, c); g.arrivals[shop].count++;
  walk(g, c, pathToShop(rng.pick(NEAR[shop]), shop), 'coming');
  return c;
}
// Çıkıp uzaklaşanlar tavana sayılmaz; yoksa en üst seviyede tavan gelme oranını kısardı
export function activeIn(g, shop) { let n = 0; for (const c of g.customers.values()) if (c.shop === shop && c.state !== 'leaving') n++; return n; }

// Birim oranlı üstel eşik yöntemi: oran değişse de varışlar tam Poisson kalır
export function arrive(g, dt) {
  g.shops.forEach((p, i) => {
    if (!p?.online) return;
    const a = g.arrivals[i]; a.acc += customersPerMinute(p.upgrades, p.rep) * dt / 60;
    while (a.acc >= a.need) { a.acc -= a.need; a.need = g.rng.exp(); if (activeIn(g, i) < MAX_PER_SHOP) spawnCustomer(g, i); }
  });
}

export function slotOf(p, uid) { for (const k in p.slots) if (p.slots[k].item.uid === uid) return +k; return -1; }

// Müşterinin gözündeki değer. Ekspertizsiz sahteyi yalnız uzman müşteri tanır.
const spotted = (c, item) => !item.appraised && c.expert && isFake(item);
export const marketValue = (g, item) => apparentValue(item, g.trend);
export function willingness(g, c, p, item) {
  const liked = c.likes.includes(ITEM_BY_ID[item.def].cat) ? 1.08 : 1;
  return marketValue(g, item) * c.taste * liked * (1 + 0.025 * p.upgrades.dekor);
}

function nextTarget(g, c, p) {
  const open = slotCount(p.upgrades);
  const options = Object.keys(p.slots).map(Number).filter((k) => k < open && !c.seen.has(p.slots[k].item.uid) && !g.holds.has(p.slots[k].item.uid));
  if (!options.length || c.looks <= 0) return false;
  const k = g.rng.weighted(options, (s) => {
    const { item, price } = p.slots[s], cat = ITEM_BY_ID[item.def].cat;
    return (c.likes.includes(cat) ? 2.5 : 1) * trendMult(cat, g.trend) * (SHOP_SLOTS[s].vitrin ? 1.4 : 1) * Math.max(0.25, Math.min(1.5, marketValue(g, item) / price));
  });
  const slot = SHOP_SLOTS[k]; c.looks--; c.uid = p.slots[k].item.uid; c.seen.add(c.uid);
  walkInside(g, c, [slot.stand[0] + g.rng.range(-0.15, 0.15), slot.stand[1] + g.rng.range(-0.3, 0.3)], 'toSlot', ANIM.think, [slot.pos[0], slot.pos[2]]);
  return true;
}
const moveOn = (g, c, p) => { if (!nextTarget(g, c, p)) leave(g, c); };

function consider(g, c, p) {
  const k = slotOf(p, c.uid);
  if (k < 0 || g.holds.has(c.uid)) { custSay(g, c, 'kizgin', CUSTOMER.gone); moveOn(g, c, p); return; }
  const { item, price } = p.slots[k], liked = c.likes.includes(ITEM_BY_ID[item.def].cat);
  if (spotted(c, item)) { custSay(g, c, 'kizgin', CUSTOMER.sahte); moveOn(g, c, p); return; }
  const ratio = price / willingness(g, c, p, item);
  if (ratio > HAGGLE_LIMIT) {
    custSay(g, c, 'pahali', CUSTOMER.pahali);
    if (!c.complained && price > marketValue(g, item) * RIPOFF) { c.complained = true; addRep(g, p, -1); }
    if (g.rng.chance(0.5)) moveOn(g, c, p); else leave(g, c);
    return;
  }
  if (!g.rng.chance(liked ? 0.95 : 0.72)) { if (g.rng.chance(0.4)) custSay(g, c, 'dusunuyor', CUSTOMER.gec); moveOn(g, c, p); return; }
  holdItem(g, c, c.uid);
  if (ratio <= 1) { custSay(g, c, 'mutlu', CUSTOMER.mutlu); toCounter(g, c, price); } else openHaggle(g, c, p, k);
}
export function toCounter(g, c, deal) {
  const { stand, pos } = SHOP_FIXTURES.counter; c.deal = deal;
  walkInside(g, c, [stand[0] + g.rng.range(-0.9, 0.5), stand[1] + g.rng.range(-0.1, 0.5)], 'toCounter', ANIM.idle, [pos[0], pos[2]]);
}

// Saygınlık etkisi: adil fiyat, iyi durum ve makul pazarlık +1..+4; sahteyi ya da haraptı pahalıya satmak eksi
export function repForSale(g, item, price, haggled) {
  if (isFake(item) && price > itemValue(item, g.trend) * 1.6) return -4;
  const ratio = price / marketValue(g, item);
  if (item.cond < 35 && ratio > 1.15) return -2;
  return 1 + (ratio <= 1.03 ? 1 : 0) + (item.cond >= 70 ? 1 : 0) + (haggled || ratio <= 0.85 ? 1 : 0);
}
export function sellToNpc(g, c, p, k, price, haggled) {
  const { item } = p.slots[k]; delete p.slots[k]; g.holds.delete(item.uid);
  setMoney(g, p, p.money + price);
  const s = p.stats; s.sales++; s.revenue += price; s.bestSale = Math.max(s.bestSale, price);
  touch(g, p, 'stats'); touchShop(g, p); note(g, p, 'sale', `${itemName(item)} satıldı`, price);
  const delta = repForSale(g, item, price, haggled), repDelta = addRep(g, p, delta);
  if (delta === -4) toast(g, p, 'bad', `${itemName(item)} sahte çıktı! Müşteri çarşıda anlatıyor.`);
  g.net.broadcast({ t: 'sale', shop: p.shopId, slot: k, def: item.def, price, custId: c.id, buyer: 'npc', repDelta });
}

function step(g, c) {
  const p = g.shops[c.shop];
  if (c.state === 'leaving') { g.customers.delete(c.id); g.net.broadcast({ t: 'custDel', id: c.id }); return; }
  if (c.state === 'thanks') return leave(g, c);
  // Kasaya yönelmiş müşteri alışverişini bitirir; diğerleri dükkan kapanınca çıkar
  if (!p || (!p.online && c.state !== 'toCounter' && c.state !== 'pay')) return leave(g, c);
  switch (c.state) {
    case 'coming':
      if (nextTarget(g, c, p)) return;
      return walkInside(g, c, [g.rng.range(-0.5, 0.5), g.rng.range(-5.5, -3)], 'empty', ANIM.think, null);
    case 'empty': custSay(g, c, 'bos', CUSTOMER.bos); return wait(g, c, 'thanks', 1800);
    case 'toSlot': if (g.rng.chance(0.45)) custSay(g, c, 'dusunuyor', CUSTOMER.think); return wait(g, c, 'look', g.rng.range(2200, 4200));
    case 'look': return consider(g, c, p);
    case 'toCounter': return wait(g, c, 'pay', 1100);
    case 'pay': {
      const k = slotOf(p, c.uid);
      if (k < 0) custSay(g, c, 'kizgin', CUSTOMER.gone);
      else { sellToNpc(g, c, p, k, c.deal, false); custSay(g, c, 'mutlu', CUSTOMER.tesekkur); }
      return leave(g, c);
    }
  }
}
export function tickCustomers(g, dt) {
  arrive(g, dt);
  const now = g.now();
  for (const c of [...g.customers.values()]) if (now >= c.wakeAt) step(g, c);
}
