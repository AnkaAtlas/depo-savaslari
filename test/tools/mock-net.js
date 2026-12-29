// Sunucusuz geliştirme için sahte net: net.js ile aynı arayüz, sözleşmeye uygun örnek durum.
import { createBus } from '../../client/src/bus.js';
import { ITEMS } from '../../shared/catalog.js';
import { emptyUpgrades, UPGRADE_KEYS, UPGRADES, DAY_SPEED, lookFromSeed, DEFAULT_LOOK } from '../../shared/constants.js';
import { customersPerMinute, slotCount, itemValue, roundPrice } from '../../shared/economy.js';
import { SHOP_SLOTS, pathToShop, CUSTOMER_SPAWNS, shopToWorld, SHOPS } from '../../shared/layout.js';

export function createMockNet({ hour = 11, phase = 'preview', shopLevel = 3, autoWelcome = true } = {}) {
  const bus = createBus(); const now = () => Date.now(); let uid = 1;
  const mk = (def, cond = 80, appraised = false) => { const it = { uid: 'i' + uid++, def: def.id, cond, appraised, mult: appraised ? 1.1 : null, repairEnd: null }; const v = itemValue({ def: def.id, cond, mult: appraised ? 1.1 : 1 }); it.est = appraised ? [v, v] : [v * .7, v * 1.35]; return it; };
  const shops = SHOPS.map((_, id) => {
    const up = emptyUpgrades(); for (const k of UPGRADE_KEYS) up[k] = Math.min(UPGRADES[k].max, id === 0 ? shopLevel : id % 6); const own = id < 4; const slots = {};
    if (own) SHOP_SLOTS.slice(0, slotCount(up)).forEach((s, i) => { if (i % 4 === 3) return; const pool = ITEMS.filter((d) => s.kind === 'floor' || d.shelf); const d = pool[(i * 7 + id * 13) % pool.length]; const it = mk(d); slots[s.id] = { item: it, price: roundPrice(itemValue(it)) }; });
    return { id, ownerId: own ? 'p' + id : null, ownerName: own ? ['Deniz', 'Elif', 'Mert', 'Zeynep'][id] : null, name: own ? ['Çınaraltı Eskici', 'Elif Antik', 'Mert Spot', 'Zeynep Vintage'][id] : 'Kiralık', open: own, upgrades: up, rep: 250 + id * 150, rate: customersPerMinute(up, 250 + id * 150), slots };
  });
  const pub = (id) => ({ id: 'p' + id, name: shops[id].ownerName, look: id ? lookFromSeed(id * 77) : DEFAULT_LOOK, shopId: id, online: true, p: shopToWorld(id, [1.5, 0, 3]), r: 0, a: 0 });
  const me = { id: 'p0', name: 'Deniz', look: DEFAULT_LOOK, shopId: 0, money: 4350, rep: 250, inv: ITEMS.filter((_, i) => i % 6 === 0).map((d, i) => mk(d, 35 + i * 5, i % 3 === 0)), upgrades: shops[0].upgrades, autoPct: 85, stats: { sales: 12, revenue: 5400, unitsWon: 3, spent: 2700, bestSale: 1400 }, history: [], admin: false };
  let z = -0.9, x = -2, rowH = 0; const items = ITEMS.filter((_, i) => i % 5 === 1).slice(0, 13).map((d, i) => { x += d.dims[0] / 2 + .1; if (x > 2.2) { x = -2.4 + d.dims[0] / 2; z -= rowH + .3; rowH = 0; } rowH = Math.max(rowH, d.dims[2]); const o = { i, def: i < 6 ? d.id : null, cond: i < 6 ? 60 : null, cover: i < 6 ? null : ['box', 'crate', 'tarp'][i % 3], pos: [x, 0, z - d.dims[2] / 2], r: 0, dims: d.dims }; x += d.dims[0] / 2; return o; });
  const auction = { id: 'a1', unit: 4, tier: 1, kind: 'normal', phase, endsAt: now() + 60000, hint: 'Emekli bir müzisyenin deposu', count: 13, items, startPrice: 250, bid: phase === 'bidding' ? { amount: 650, by: { kind: 'player', id: 'p1', name: 'Oyuncu 1' } } : null, history: [{ name: 'Oyuncu 2', amount: 500, kind: 'player' }, { name: 'Oyuncu 1', amount: 650, kind: 'player' }], result: null, queue: 0 };
  const customers = []; for (let i = 0; i < 24; i++) customers.push({ id: 'c' + i, shop: i % 4, seed: 1000 + i * 37, path: pathToShop(CUSTOMER_SPAWNS[i % CUSTOMER_SPAWNS.length], i % 4), t0: now() - i * 1500, speed: 1.4, anim: 6, face: null });
  const clock = { now: hour * 60, speed: DAY_SPEED, s: now(), day: 1, next: { hour: 21, at: 45 * 60, kind: 'normal', tier: 0 }, trend: { hot: 'muzik', cold: 'giyim' }, tur: null };
  const welcome = () => ({ t: 'welcome', v: 1, s: now(), me, players: [0, 1, 2, 3].map(pub), shops, auctions: [null, auction, null, null], clock, customers, haggles: [{ id: 'h1', custId: 'c0', seed: 1000, shop: 0, slot: 0, item: shops[0].slots[0].item, price: shops[0].slots[0].price, offer: Math.round(shops[0].slots[0].price * .82), endsAt: now() + 20000, round: 1 }], board: [0, 1, 2, 3].map((i) => ({ id: 'p' + i, name: shops[i].ownerName, shop: shops[i].name, worth: 9000 - i * 1500, rep: 250 + i * 150, online: true })), chat: [{ id: null, name: '', text: 'Hakan çarşıya geldi.', kind: 'system', ts: now() }] });
  const net = { on: bus.on, log: [], send(t, d) { net.log.push([t, d]); }, async request(t, d) { net.log.push([t, d]); if (t === 'hello') setTimeout(() => bus.emit('welcome', welcome()), 30); if (t === 'travel') { const { travelPoint } = await import('../../shared/layout.js'); return { ok: true, ...travelPoint(d.to) }; } return { ok: true, token: 'mock', id: 'p0', total: 100 }; }, serverNow: now, rtt: 5, connected: true, close() {}, emit: bus.emit, welcome };
  setTimeout(() => { bus.emit('$open'); if (autoWelcome) bus.emit('welcome', welcome()); }, 30);
  return net;
}
