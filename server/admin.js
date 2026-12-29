// Yönetici işlemleri. Hepsi doğrulanır; etkilenen oyuncuya bildirim gider.
import { DEPO_SINIF } from '../shared/constants.js';
import { MAX_REP, UPGRADES } from '../shared/constants.js';
import { CATEGORIES, ITEM_BY_ID } from '../shared/catalog.js';
import { fmtMoney, slotCount } from '../shared/economy.js';
import { carsReset, giveCar } from './cars.js';
import { baslat } from './olay.js';
import { lotsReset, payLots } from './lots.js';
import { fail, id, int, key, MAX_MONEY, num, text } from './check.js';
import { adminSlots, createItem, freshState, itemName, itemView, meView, note, setMoney, systemChat, toast, touch, touchShop } from './core.js';
import { voidBid } from './auction.js';
import { clockView, sendClock, skipTo } from './clock.js';
import { activeIn, MAX_PER_SHOP, slotOf, spawnCustomer } from './customers.js';
import { checkPin, hashPin } from './players.js';

const HARD_INV = 500;
const one = (g, m) => g.players.get(id(m.id, 'Oyuncu')) || fail('Oyuncu bulunamadı');
const some = (g, m) => { if (m.id !== '*') return [one(g, m)]; return g.players.size ? [...g.players.values()] : fail('Hiç oyuncu yok'); };
const signed = (n) => (n < 0 ? '-' : '+') + fmtMoney(Math.abs(n));

// Para açık teklifin altına inerse teklif düşer, depo karşılıksız kazanılmaz
function checkBid(g, p) { if (p.reserved > p.money) { voidBid(g, p.id); toast(g, p, 'bad', 'Paran yetmediği için mezat teklifin düştü'); } }
function addMoney(g, p, delta) {
  const before = p.money; setMoney(g, p, p.money + delta); const real = p.money - before; if (!real) return 0; note(g, p, 'admin', 'Yönetici işlemi', real);
  toast(g, p, delta < 0 ? 'bad' : 'money', delta < 0 ? `Yönetici ${fmtMoney(-real)} aldı` : `Yönetici sana ${fmtMoney(real)} verdi`); checkBid(g, p); return real;
}
// Raf seviyesi düşerse kapanan yuvalardaki eşyalar stoğa döner
function closeSlots(g, p) { for (const k of Object.keys(p.slots)) if (+k >= slotCount(p.upgrades)) { p.inv.push(p.slots[k].item); delete p.slots[k]; } touch(g, p, 'inv'); }

const OPS = new Map(Object.entries({
  money(g, m) { const d = int(m.delta, -MAX_MONEY, MAX_MONEY, 'Tutar') || fail('Tutar 0 olamaz'); let changed = 0; for (const p of some(g, m)) changed += addMoney(g, p, d); return { changed }; },
  setMoney(g, m) { const p = one(g, m), v = int(m.value, 0, MAX_MONEY, 'Tutar'), d = v - p.money; setMoney(g, p, v); note(g, p, 'admin', 'Yönetici işlemi', d); toast(g, p, d < 0 ? 'bad' : 'money', `Yönetici paranı ${fmtMoney(v)} yaptı (${signed(d)})`); checkBid(g, p); },
  bailoutAll(g, m) { const a = int(m.amount, 1, MAX_MONEY, 'Tutar'); for (const p of some(g, { id: '*' })) addMoney(g, p, a); },
  rep(g, m) { const p = one(g, m); p.rep = int(m.value, 0, MAX_REP, 'Saygınlık'); touch(g, p, 'rep'); touchShop(g, p); toast(g, p, 'info', `Yönetici saygınlığını ${p.rep} yaptı`); },
  giveCar(g, m) { giveCar(g, m, one(g, m)); },
  // İşletme hesabını şimdi kapatır (günün kârı)
  payNow(g, m) { const p = one(g, m); if (!p.lots.some((l) => l.biz)) fail('Oyuncunun işletmesi yok'); return { total: payLots(g, p) }; },
  give(g, m) {
    const def = key(ITEM_BY_ID, m.def, 'Eşya'), cond = Math.round(num(m.cond ?? 100, 0, 100, 'Durum')), count = int(m.count ?? 1, 1, 50, 'Adet');
    const mult = m.mult == null ? undefined : num(m.mult, 0.1, 3, 'Çarpan'), list = some(g, m);
    for (const p of list) if (p.inv.length + count > HARD_INV) fail(`${p.name} için stok çok dolu (en çok ${HARD_INV})`);
    for (const p of list) {
      for (let i = 0; i < count; i++) p.inv.push(createItem(g, def, cond, mult));
      touch(g, p, 'inv'); toast(g, p, 'good', `Yönetici sana ${count > 1 ? count + ' adet ' : ''}${ITEM_BY_ID[def].name} verdi`);
    }
  },
  takeItem(g, m) {
    const p = one(g, m), uid = id(m.uid, 'Eşya'), i = p.inv.findIndex((it) => it.uid === uid), k = slotOf(p, uid);
    if (i < 0 && k < 0) fail('Eşya bulunamadı');
    const item = i >= 0 ? p.inv.splice(i, 1)[0] : p.slots[k].item;
    if (i >= 0) touch(g, p, 'inv'); else { delete p.slots[k]; touchShop(g, p); }
    toast(g, p, 'bad', `Yönetici ${itemName(item)} eşyanı aldı`);
  },
  upgrade(g, m) {
    const p = one(g, m), k = key(UPGRADES, m.key, 'Geliştirme'), level = int(m.level, 0, UPGRADES[k].max, 'Seviye');
    p.upgrades[k] = level; if (k === 'raf') closeSlots(g, p);
    touch(g, p, 'upgrades', 'inv'); touchShop(g, p); toast(g, p, 'info', `Yönetici ${UPGRADES[k].name} seviyeni ${level} yaptı`);
  },
  auctionNow(g, m) {
    const kind = m.kind == null ? 'normal' : ['normal', 'gece'].includes(m.kind) ? m.kind : fail('Mezat türü geçersiz');
    if (g.queue.length >= 5) fail('Sırada yeterince depo var');
    g.queue.unshift({ kind, tier: int(m.tier ?? 1, 0, DEPO_SINIF.length - 1, 'Depo sınıfı') }); g.gapUntil = 0;
    return { queued: !!g.lanes[g.queue[0].tier] };
  },
  olay(g, m) { const p = one(g, m); if (!p.online) fail('Oyuncu oyunda değil'); if (g.olay) fail('Zaten bir olay sürüyor'); baslat(g, p, m.tur === 'baskin' ? 'baskin' : 'harac'); },
  skipTo(g, m) { skipTo(g, int(m.hour, 0, 23, 'Saat')); },
  speed(g, m) { g.dayMult = num(m.mult, 0.25, 10, 'Hız'); sendClock(g); },
  customer(g, m) {
    const shop = int(m.shop, 0, g.shops.length - 1, 'Dükkan'), count = int(m.count ?? 1, 1, 50, 'Sayı');
    if (!g.shops[shop]?.online) fail('Bu dükkan kapalı');
    const n = Math.min(count, MAX_PER_SHOP - activeIn(g, shop)); if (n <= 0) fail('Dükkan zaten tıklım tıklım');
    for (let i = 0; i < n; i++) spawnCustomer(g, shop);
    return { spawned: n };
  },
  announce(g, m) { systemChat(g, text(m.text, 1, 200, 'Duyuru'), 'announce'); },
  kick(g, m) { const p = one(g, m); if (!p.online) fail('Oyuncu zaten çevrim dışı'); g.net.drop(p.id, 'Yönetici seni oyundan çıkardı'); },
  reset(g, m) {
    const p = one(g, m); voidBid(g, p.id); for (const k in p.slots) g.holds.delete(p.slots[k].item.uid);
    carsReset(g, p); lotsReset(g, p); Object.assign(p, freshState()); p.masa = null; touch(g, p, ...Object.keys(meView(g, p))); touchShop(g, p);
    toast(g, p, 'bad', 'Yönetici oyununu sıfırladı');
  },
  delete(g, m) {
    const p = one(g, m); voidBid(g, p.id); g.net.drop(p.id, 'Hesabın yönetici tarafından silindi'); carsReset(g, p); lotsReset(g, p);
    g.players.delete(p.id); g.shops[p.shopId] = null; touchShop(g, p);
    systemChat(g, `${p.name} çarşıdan ayrıldı, dükkanı kiralık.`);
  },
  async save(g) { if (!g.save) fail('Kayıt kapalı'); await g.save(true); },
  trend(g, m) {
    const hot = key(CATEGORIES, m.hot, 'Aranan kategori'), cold = key(CATEGORIES, m.cold, 'Gözden düşen kategori');
    if (hot === cold) fail('İki kategori farklı olmalı');
    g.trend = { hot, cold }; g.dirty = true; sendClock(g);
  },
  async resetPin(g, m) { const p = one(g, m), pin = await hashPin(checkPin(m.pin)); p.pin = pin; p.tokens = []; g.dirty = true; toast(g, p, 'info', 'Yönetici PIN kodunu değiştirdi'); },
  inv(g, m) { const p = one(g, m); return { inv: p.inv.map((it) => ({ ...itemView(it, p.upgrades), mult: it.mult })), slots: adminSlots(p) }; },
}));

export const adminDo = (g, m) => (typeof m.op === 'string' && OPS.get(m.op) || fail('Bilinmeyen yönetici işlemi'))(g, m);

export function adminState(g) {
  const { samples, n } = g.perf, len = Math.min(n, samples.length); let sum = 0, max = 0;
  for (let i = 0; i < len; i++) { sum += samples[i]; if (samples[i] > max) max = samples[i]; }
  const a = g.auction, r = (v) => Math.round(v * 1000) / 1000;
  return {
    t: 'admin.state',
    players: [...g.players.values()].map((p) => ({ id: p.id, name: p.name, online: p.online, money: p.money, rep: p.rep, shopId: p.shopId, shopName: p.shopName, upgrades: p.upgrades, invCount: p.inv.length, slotCount: Object.keys(p.slots).length, ip: p.ip ?? null })),
    clock: clockView(g), speedMult: g.dayMult, auction: a && { phase: a.phase, unit: a.unit, trueValue: a.trueValue },
    uptime: Math.round((g.now() - g.startedAt) / 1000), tick: { avgMs: r(len ? sum / len : 0), maxMs: r(max) }, clients: g.net.clients(), customers: g.customers.size,
  };
}
