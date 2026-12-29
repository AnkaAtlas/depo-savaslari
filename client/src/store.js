// Sunucu durumunun istemcideki aynası. Yalnız sunucu mesajlarıyla değişir.
import { createBus } from './bus.js';
import { UNITS } from '../../shared/layout.js';

export function createStore(net) {
  const bus = createBus();
  const store = {
    ready: false, me: null, players: new Map(), shops: [], auctions: [null, null, null, null], clock: null,
    customers: new Map(), haggles: new Map(), board: [], chat: [],
    vehs: new Map(), used: [], laps: [], lots: [], sellers: [], olay: null, atis: null, // dünyadaki arabalar, ikinci el ilanları, tur rekorları, arsalar
    assets: null, minsAt: 0, // yatırım fiyatları {p, h, news}; me.mins'in geldiği oyun dakikası
    on: bus.on,
    gameMinute() { const c = store.clock; return c ? c.now + (net.serverNow() - c.s) / 1000 * c.speed : 0; },
    // Oyuncuya en yakın açık depo: mezat kartı, etkileşim ve teklif bunu kullanır
    get auction() {
      const p = store.me && store.players.get(store.me.id)?.p; let en = null, d = 1e9;
      for (const a of store.auctions) if (a) { const u = UNITS[a.unit], e = p ? Math.hypot(p[0] - u.x, p[2] - u.z) : a.tier; if (e < d) { d = e; en = a; } } return en;
    },
    get canliMezat() { return store.auctions.filter((a) => a && (a.phase === 'preview' || a.phase === 'bidding')); },
    myShop() { return store.me ? store.shops[store.me.shopId] : null; },
  };
  const byId = (arr) => new Map((arr || []).map((x) => [x.id, x]));
  net.on('welcome', (m) => {
    store.me = m.me; store.players = byId(m.players); store.shops = m.shops; store.auctions = m.auctions; store.clock = m.clock;
    store.customers = byId(m.customers); store.haggles = byId(m.haggles); store.board = m.board || []; store.chat = m.chat || [];
    store.assets = m.assets || null; store.minsAt = m.clock?.now ?? 0;
    store.vehs = byId(m.vehs); store.used = m.used || []; store.laps = m.laps || []; store.lots = m.lots || []; store.sellers = m.sellers || []; store.olay = m.olay || null;
    store.ready = true; bus.emit('ready');
  });
  net.on('me', (m) => { if (!store.me) return; Object.assign(store.me, m.patch); if ('mins' in m.patch) store.minsAt = store.gameMinute(); bus.emit('me', m.patch); });
  net.on('player', (m) => { store.players.set(m.p.id, { ...store.players.get(m.p.id), ...m.p }); bus.emit('players'); });
  net.on('left', (m) => { const p = store.players.get(m.id); if (p) p.online = false; store.players.delete(m.id); bus.emit('players'); });
  net.on('snap', (m) => {
    for (const [id, x, y, z, r, a] of m.p) { const p = store.players.get(id); if (p) { p.p = [x, y, z]; p.r = r; p.a = a; } }
    bus.emit('snap', m);
  });
  net.on('shop', (m) => { store.shops[m.shop.id] = m.shop; bus.emit('shop', m.shop); });
  net.on('auction', (m) => { const old = store.auctions[m.tier]; store.auctions[m.tier] = m.auction; bus.emit('auction', m.auction, { old, tier: m.tier }); });
  net.on('clock', (m) => { store.clock = m.clock; bus.emit('clock', m.clock); });
  net.on('cust', (m) => { store.customers.set(m.c.id, m.c); bus.emit('customer', m.c); });
  net.on('custDel', (m) => { store.customers.delete(m.id); bus.emit('customerDel', m.id); });
  net.on('haggle', (m) => { store.haggles.set(m.h.id, m.h); bus.emit('haggles', m.h); });
  net.on('haggleEnd', (m) => { store.haggles.delete(m.id); bus.emit('haggles', null, m); });
  net.on('board', (m) => { store.board = m.rows; bus.emit('board', m.rows); });
  net.on('veh', (m) => { store.vehs.set(m.v.id, m.v); bus.emit('veh', m.v); });
  net.on('vehDel', (m) => { store.vehs.delete(m.id); bus.emit('vehDel', m.id); });
  net.on('used', (m) => { store.used = m.rows; bus.emit('used', m.rows); });
  net.on('lot', (m) => { store.lots[m.lot.id] = m.lot; bus.emit('lot', m.lot); });
  net.on('sellers', (m) => { store.sellers = m.rows; bus.emit('sellers', m.rows); });
  net.on('olay', (m) => { const eski = store.olay; store.olay = m.olay; bus.emit('olay', m.olay, eski); });
  net.on('poligon', (m) => { store.atis = m.tur; bus.emit('poligon', m); });
  net.on('laps', (m) => { store.laps = m.rows; bus.emit('laps', m.rows); });
  net.on('chat', (m) => { store.chat.push(m); if (store.chat.length > 100) store.chat.shift(); bus.emit('chat', m); });
  net.on('assets', (m) => { const a = store.assets; if (!a || m.h) store.assets = { p: m.p, h: m.h, news: m.news }; else { for (const id in m.p) { a.p[id] = m.p[id]; const h = a.h[id]; h.push(m.p[id]); if (h.length > 72) h.shift(); } a.news = m.news ?? a.news; } bus.emit('assets', store.assets); });
  for (const t of ['say', 'loot', 'sale', 'toast', 'emote', 'custSay', 'kicked', 'lap', 'worker', 'vurus', 'atis', 'elendi', 'isinla', 'kutla']) net.on(t, (m) => bus.emit(t, m));
  net.on('$open', () => bus.emit('net', 'open'));
  net.on('$close', () => { store.ready = false; bus.emit('net', 'closed'); });
  return store;
}
