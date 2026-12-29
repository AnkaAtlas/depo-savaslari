// Dükkan sahibinin işlemleri: raf, geliştirme, ekspertiz, onarım, hurda, oyuncudan alışveriş, kefalet.
import { BAILOUT, SCRAP_RATE, UPGRADES } from '../shared/constants.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { appraiseCost, fmtMoney, invCap, itemValue, repairInfo, slotCount } from '../shared/economy.js';
import { SCRAP, SHOP_SLOTS } from '../shared/layout.js';
import { fail, id, int, key, MAX_PRICE } from './check.js';
import { isFake, isSpecial, itemName, itemView, note, requireMoney, scrapValue, setMoney, toast, touch, touchShop } from './core.js';
import { savingsOf } from './bank.js';
import { carsWorth } from './cars.js';
import { lotsWorth } from './lots.js';
import { dayOf } from './clock.js';
import { slotOf } from './customers.js';

const invIndex = (p, uid) => { const i = p.inv.findIndex((it) => it.uid === uid); return i >= 0 ? i : fail('Eşya stokta bulunamadı'); };
const notBusy = (item) => { if (item.repairEnd) fail(`${itemName(item)} atölyede, onarım bitmeli`); return item; };
const ownSlot = (p, v) => int(v, 0, slotCount(p.upgrades) - 1, 'Yuva');
const filled = (p, slot) => p.slots[slot] || fail('Bu yuva boş');
const priceOf = (v) => int(v, 1, MAX_PRICE, 'Fiyat');
const checkFit = (item, slot) => { if (SHOP_SLOTS[slot].kind === 'shelf' && !ITEM_BY_ID[item.def].shelf) fail(`${itemName(item)} rafa sığmaz, zemin yuvası seç`); };
export const stockFull = (p) => p.inv.length >= invCap(p.upgrades);

export function place(g, p, m) {
  const slot = ownSlot(p, m.slot), price = priceOf(m.price), i = invIndex(p, id(m.uid, 'Eşya')), item = notBusy(p.inv[i]);
  if (p.slots[slot]) fail('Bu yuva dolu');
  checkFit(item, slot);
  p.inv.splice(i, 1); p.slots[slot] = { item, price }; delete item.keep;
  touch(g, p, 'inv'); touchShop(g, p);
}
export function unplace(g, p, m) {
  const slot = ownSlot(p, m.slot), { item } = filled(p, slot);
  if (stockFull(p)) fail('Stok odan dolu, önce yer aç');
  delete p.slots[slot]; p.inv.push(item); item.keep = true; // elle indirileni raf işçisi geri dizmez
  touch(g, p, 'inv'); touchShop(g, p);
}
export function setPrice(g, p, m) {
  const slot = ownSlot(p, m.slot), price = priceOf(m.price); filled(p, slot).price = price; touchShop(g, p);
}
export function move(g, p, m) {
  const from = ownSlot(p, m.from), to = ownSlot(p, m.to); if (from === to) return;
  const a = filled(p, from), b = p.slots[to];
  checkFit(a.item, to); if (b) checkFit(b.item, from);
  p.slots[to] = a; if (b) p.slots[from] = b; else delete p.slots[from];
  touchShop(g, p);
}

export function upgrade(g, p, m) {
  const k = key(UPGRADES, m.key, 'Geliştirme'), def = UPGRADES[k], level = p.upgrades[k];
  if (level >= def.max) fail(`${def.name} zaten en üst seviyede`);
  const cost = def.costs[level]; requireMoney(p, cost);
  setMoney(g, p, p.money - cost); p.upgrades[k] = level + 1;
  note(g, p, 'upgrade', `${def.name} ${level + 1}. seviye`, -cost);
  touch(g, p, 'upgrades', ...(k === 'eksper' ? ['inv'] : [])); touchShop(g, p);
  return { level: level + 1 };
}

export function buy(g, p, m) {
  const shop = int(m.shop, 0, g.shops.length - 1, 'Dükkan'), seller = g.shops[shop];
  if (!seller) fail('Bu dükkan boş');
  if (seller === p) fail('Kendi dükkanından alamazsın');
  if (!seller.online) fail('Dükkan kapalı');
  const slot = int(m.slot, 0, SHOP_SLOTS.length - 1, 'Yuva'), s = seller.slots[slot] || fail('Bu ürün az önce satıldı');
  if (m.price !== s.price) fail(`Fiyat değişti: ${fmtMoney(s.price)}`);
  if (stockFull(p)) fail('Stok odan dolu, önce yer aç');
  requireMoney(p, s.price);
  const { item, price } = s, name = itemName(item);
  delete seller.slots[slot]; g.holds.delete(item.uid); p.inv.push(item);
  setMoney(g, p, p.money - price); setMoney(g, seller, seller.money + price);
  const st = seller.stats; st.sales++; st.revenue += price; st.bestSale = Math.max(st.bestSale, price);
  note(g, p, 'buy', `${seller.name} dükkanından ${name}`, -price); note(g, seller, 'sale', `${name}, ${p.name} aldı`, price);
  touch(g, p, 'inv'); touch(g, seller, 'stats'); touchShop(g, seller);
  toast(g, seller, 'money', `${p.name}, ${name} için ${fmtMoney(price)} ödedi`);
  g.net.broadcast({ t: 'sale', shop, slot, def: item.def, price, custId: null, buyer: p.name, repDelta: 0 });
}

export function appraise(g, p, m) {
  const uid = id(m.uid, 'Eşya'), slot = slotOf(p, uid), item = slot >= 0 ? p.slots[slot].item : notBusy(p.inv[invIndex(p, uid)]);
  if (item.appraised) fail('Bu eşyanın ekspertizi zaten yapılmış');
  const cost = appraiseCost(item, p.upgrades); requireMoney(p, cost);
  setMoney(g, p, p.money - cost); item.appraised = true;
  const kind = isFake(item) ? 'sahte' : isSpecial(item) ? 'ozel' : 'normal', name = itemName(item);
  note(g, p, 'appraise', `${name} ekspertizi${kind === 'sahte' ? ': sahte' : kind === 'ozel' ? ': özel parça' : ''}`, -cost);
  if (slot >= 0) touchShop(g, p); else touch(g, p, 'inv');
  return { item: itemView(item, p.upgrades), kind };
}

export function repair(g, p, m) {
  const item = notBusy(p.inv[invIndex(p, id(m.uid, 'Eşya'))]);
  if (!p.upgrades.atolye) fail('Önce atölye kurmalısın');
  const info = repairInfo(item, p.upgrades) || fail('Atölyen bu eşyayı daha iyi hâle getiremez');
  requireMoney(p, info.cost); setMoney(g, p, p.money - info.cost);
  item.repairTo = info.to; item.repairEnd = g.now() + info.ms;
  note(g, p, 'repair', `${itemName(item)} onarımı`, -info.cost); touch(g, p, 'inv');
  return { endsAt: item.repairEnd };
}
export function tickRepairs(g) {
  const now = g.now();
  for (const p of g.players.values()) for (const it of p.inv) if (it.repairEnd && now >= it.repairEnd) {
    it.cond = Math.max(it.cond, it.repairTo); it.repairEnd = it.repairTo = null;
    touch(g, p, 'inv'); toast(g, p, 'good', `${itemName(it)} onarıldı (durum ${it.cond})`);
  }
}

export function scrap(g, p, m) {
  if (Math.hypot(p.p[0] - SCRAP.counter[0], p.p[2] - SCRAP.counter[1]) > 10) fail('Hurdacıya yaklaşmalısın');
  if (!Array.isArray(m.uids) || !m.uids.length || m.uids.length > 300) fail('Eşya seçmedin');
  const uids = new Set(m.uids.map((u) => id(u, 'Eşya')));
  const items = [...uids].map((u) => notBusy(p.inv[invIndex(p, u)]));
  const total = items.reduce((s, it) => s + scrapValue(it, g.trend), 0);
  p.inv = p.inv.filter((it) => !uids.has(it.uid));
  setMoney(g, p, p.money + total); touch(g, p, 'inv');
  note(g, p, 'scrap', items.length === 1 ? `${itemName(items[0])} hurdaya` : `${items.length} eşya hurdaya`, total);
  return { total };
}

// Esnaf kefalet: para + eşyaların hurda değeri eşiğin altındaysa günde bir kez destek
export function tickBailout(g) {
  const day = dayOf(g.minute);
  for (const p of g.players.values()) {
    if (!p.online || p.bailoutDay === day || p.reserved || p.money >= BAILOUT.below) continue;
    let total = p.money + savingsOf(g, p) + carsWorth(p) + lotsWorth(p); // borç sayılmaz: borçlu da batınca destek alır, parasını bankaya ya da arabaya yatıran almaz
    for (const it of p.inv) total += itemValue(it) * SCRAP_RATE;
    for (const k in p.slots) total += itemValue(p.slots[k].item) * SCRAP_RATE;
    if (total >= BAILOUT.below) continue;
    p.bailoutDay = day; setMoney(g, p, p.money + BAILOUT.amount);
    note(g, p, 'bailout', 'Esnaf kefalet desteği', BAILOUT.amount);
    toast(g, p, 'money', `Esnaf kefalet kooperatifi ${fmtMoney(BAILOUT.amount)} destek verdi. Haydi rastgele!`);
  }
}
