// Pazarlık: 20 sn'lik pencere, en çok iki karşı teklif, tezgahtarın otomatik yanıtı.
import { fmtMoney, roundPrice } from '../shared/economy.js';
import { inYard, shopAt } from '../shared/layout.js';
import { fail, int, MAX_PRICE } from './check.js';
import { addRep, itemView } from './core.js';
import { custSay, leave, sellToNpc, slotOf, toCounter, willingness } from './customers.js';
import { CUSTOMER } from './lines.js';

const HAGGLE_MS = 20000, MAX_ROUND = 2;
const CLERK_WAIT = [0, 11000, 6000, 3000];   // tezgahtar seviyesine göre yanıt süresi (dükkandaysan son 4 sn'ye kadar bekler)

export const haggleView = (g, h) => {
  const p = g.shops[h.shop];
  return { id: h.id, custId: h.custId, seed: h.seed, shop: h.shop, slot: h.slot, item: itemView(p.slots[h.slot].item, p.upgrades), price: h.price, offer: h.offer, endsAt: h.endsAt, round: h.round };
};
const send = (g, p, h) => g.net.toPlayer(p.id, { t: 'haggle', h: haggleView(g, h) });

export function openHaggle(g, c, p, slot) {
  const { item, price } = p.slots[slot], limit = Math.min(price - 1, willingness(g, c, p, item));
  const h = {
    id: 'h' + g.seq.haggle++, custId: c.id, seed: c.seed, shop: c.shop, slot, uid: item.uid, price, limit,
    offer: Math.max(1, Math.min(price - 1, roundPrice(limit * g.rng.range(0.82, 0.94)))), round: 1, startedAt: g.now(), endsAt: g.now() + HAGGLE_MS,
  };
  c.state = 'haggling'; c.wakeAt = Infinity; g.haggles.set(h.id, h);
  custSay(g, c, 'pazarlik', CUSTOMER.pazarlik, { tutar: fmtMoney(h.offer) });
  send(g, p, h);
}

function close(g, h, result, price) {
  g.haggles.delete(h.id);
  const p = g.shops[h.shop]; if (p) g.net.toPlayer(p.id, { t: 'haggleEnd', id: h.id, result, ...(price && { price }) });
}
function walkAway(g, h, result, icon, lines) {
  close(g, h, result);
  const c = g.customers.get(h.custId); if (c) { custSay(g, c, icon, lines); leave(g, c); }
}
function deal(g, h, p, price) {
  const c = g.customers.get(h.custId), slot = slotOf(p, h.uid);
  close(g, h, 'sold', price);
  sellToNpc(g, c, p, slot, price, price < h.price);
  // Ödeme anında geçer; müşteri paketini almak için kasaya uğrar
  c.uid = null; custSay(g, c, 'mutlu', CUSTOMER.tesekkur); toCounter(g, c, 0); c.state = 'thanks'; c.wakeAt += 900;
}

export function answerHaggle(g, p, id, action, price, clerk = 0) {
  const h = g.haggles.get(id);
  if (!h || h.shop !== p.shopId) fail('Bu pazarlık bitmiş');
  const slot = slotOf(p, h.uid);
  if (slot < 0) { walkAway(g, h, 'left', 'kizgin', CUSTOMER.gone); fail('Ürün artık yuvada değil'); }
  h.slot = slot;
  if (action === 'accept') return deal(g, h, p, h.offer);
  if (action === 'reject') {
    // Farkı az olan müşteri bazen etiket fiyatına razı olur
    if (h.price <= h.limit * 1.06 && g.rng.chance(0.4)) { custSay(g, g.customers.get(h.custId), 'mutlu', CUSTOMER.ikna); return deal(g, h, p, h.price); }
    return walkAway(g, h, 'left', 'dusunuyor', CUSTOMER.red);
  }
  if (action !== 'counter') fail('Yanıt geçersiz');
  int(price, 1, MAX_PRICE, 'Karşı teklif');
  if (price <= h.offer) return deal(g, h, p, h.offer);
  if (price > h.price) fail('Karşı teklif etiket fiyatını aşamaz');
  if (price <= h.limit * (1 + 0.03 * clerk)) return deal(g, h, p, price);
  if (h.round >= MAX_ROUND) return walkAway(g, h, 'left', 'pahali', CUSTOMER.red);
  h.round++; h.offer = Math.max(h.offer, Math.min(price - 1, roundPrice(h.offer + (h.limit - h.offer) * g.rng.range(0.45, 0.85))));
  h.startedAt = g.now(); h.endsAt = h.startedAt + HAGGLE_MS;
  custSay(g, g.customers.get(h.custId), 'pazarlik', CUSTOMER.pazarlik2, { tutar: fmtMoney(h.offer) });
  send(g, p, h);
}

function clerkAnswers(g, h, p) {
  const level = p.upgrades.tezgahtar, now = g.now(); if (!level) return;
  const present = p.online && shopAt(p.p[0], p.p[2]) === p.shopId;
  if (present ? h.endsAt - now > 4000 : now - h.startedAt < CLERK_WAIT[level]) return;
  const floor = Math.max(1, Math.ceil(h.price * p.autoPct / 100));
  if (h.offer >= floor) answerHaggle(g, p, h.id, 'accept');
  else if (level >= 2) answerHaggle(g, p, h.id, 'counter', Math.max(floor, h.offer + 1), level - 1);
  else answerHaggle(g, p, h.id, 'reject');
}

export function tickHaggles(g) {
  const now = g.now();
  for (const h of [...g.haggles.values()]) {
    const p = g.shops[h.shop];
    if (!p || !g.customers.has(h.custId)) { walkAway(g, h, 'left', 'dusunuyor', CUSTOMER.red); continue; }
    const slot = slotOf(p, h.uid);
    if (slot < 0) { walkAway(g, h, 'left', 'kizgin', CUSTOMER.gone); continue; }
    if (slot !== h.slot) { h.slot = slot; send(g, p, h); }
    if (now >= h.endsAt) {
      // Mezattaki ya da çevrim dışı esnafın saygınlığı cevapsız pazarlıktan etkilenmez
      if (p.online && !inYard(p.p[0], p.p[2])) addRep(g, p, -2);
      walkAway(g, h, 'timeout', 'kizgin', CUSTOMER.beklemek);
    } else clerkAnswers(g, h, p);
  }
}
