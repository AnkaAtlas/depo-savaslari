// Raf işçisi: stoktaki eşyayı boş yuvalara taşır, fiyatını sahibinin seçtiği orandan yazar. Yevmiyesi oyunda geçen güne göre kesilir.
// Oyuncuda worker: null | {pct, on, payAt (p.mins)}. Süren iş g.jobs'tadır, kayda girmez.
import { ANIM, KORUMA, WORKER } from '../shared/constants.js';
import { DAY_MINS } from '../shared/bank.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { fmtMoney, roundPrice, slotCount, trendMult } from '../shared/economy.js';
import { SHOP_SLOTS, pathInShop, shopRot } from '../shared/layout.js';
import { fail, int } from './check.js';
import { available, estimate, note, requireMoney, setMoney, toast, touch, touchShop } from './core.js';

const HOME = [0, -13.9], PUT_MS = 700;
const len = (path) => { let d = 0; for (let i = 1; i < path.length; i++) d += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); return d; };
const r2 = (v) => Math.round(v * 100) / 100;
const value = (g, p, item) => { const [a, b] = estimate(item, p.upgrades); return (a + b) / 2 * trendMult(ITEM_BY_ID[item.def].cat, g.trend); }; // oyuncunun gördüğü tahmin: gizli çarpanı ele vermez
export const workerPrice = (g, p, item) => roundPrice(value(g, p, item) * p.worker.pct / 100);

function walk(g, p, path, face, anim = ANIM.idle) {
  const pts = path.map(([x, z]) => [r2(x), r2(z)]); g.net.broadcast({ t: 'worker', shop: p.shopId, path: pts, t0: g.now(), speed: WORKER.speed, face: r2(face), anim });
  return len(pts) / WORKER.speed * 1000;
}
// En değerli eşya önce. Rafa sığan rafa gider; zemini, yalnız zemine sığan eşya beklemiyorsa alır
export function pickJob(g, p) {
  const free = SHOP_SLOTS.slice(0, slotCount(p.upgrades)).filter((s) => !p.slots[s.id]); if (!free.length) return null;
  const shelf = free.find((s) => s.kind === 'shelf'), floor = free.find((s) => s.kind === 'floor'), items = p.inv.filter((it) => !it.repairEnd && !it.keep), big = items.some((it) => !ITEM_BY_ID[it.def].shelf); let best = null, bv = -1;
  for (const it of items) { const small = ITEM_BY_ID[it.def].shelf, slot = small ? shelf || (!big && floor) : floor; if (!slot) continue; const v = value(g, p, it); if (v > bv) { bv = v; best = { uid: it.uid, slot: slot.id }; } }
  return best;
}
function payday(g, p) {
  while (p.worker && p.worker.payAt <= p.mins) {
    if (available(p) < WORKER.wage) { p.worker = null; g.jobs.delete(p.id); touch(g, p, 'worker'); touchShop(g, p); toast(g, p, 'bad', `İşçinin ${fmtMoney(WORKER.wage)} yevmiyesini ödeyemedin, işi bıraktı`); return; }
    p.worker.payAt += DAY_MINS; setMoney(g, p, p.money - WORKER.wage); note(g, p, 'biz', 'Raf işçisinin yevmiyesi', -WORKER.wage); touch(g, p, 'worker');
  }
}
function korumaGunu(g, p) {
  while (p.koruma && p.koruma.payAt <= p.mins) {
    if (available(p) < KORUMA.wage) { p.koruma = null; touch(g, p, 'koruma'); touchShop(g, p); toast(g, p, 'bad', `Korumanın ${fmtMoney(KORUMA.wage)} yevmiyesini ödeyemedin, işi bıraktı`); return; }
    p.koruma.payAt += DAY_MINS; setMoney(g, p, p.money - KORUMA.wage); note(g, p, 'biz', 'Korumanın yevmiyesi', -KORUMA.wage); touch(g, p, 'koruma');
  }
}
export function tickWorkers(g) {
  const now = g.now();
  for (const p of g.players.values()) {
    if (p.koruma && p.online) korumaGunu(g, p);
    if (!p.worker || !p.online) { g.jobs.delete(p.id); continue; }
    payday(g, p); if (!p.worker) continue; const j = g.jobs.get(p.id);
    if (!j) {
      if (!p.worker.on) continue; const job = pickJob(g, p); if (!job) continue;
      const s = SHOP_SLOTS[job.slot], path = pathInShop(p.shopId, HOME, s.stand); g.jobs.set(p.id, { ...job, path, state: 'go', at: now + walk(g, p, path, shopRot(p.shopId, Math.atan2(s.pos[0] - s.stand[0], s.pos[2] - s.stand[1])), ANIM.bid) + PUT_MS });
    } else if (now >= j.at) {
      if (j.state === 'back') { g.jobs.delete(p.id); continue; }
      // Yoldayken eşya satılmış, onarıma girmiş ya da yuva dolmuş olabilir
      const i = p.inv.findIndex((it) => it.uid === j.uid), item = p.inv[i];
      if (item && !item.repairEnd && !item.keep && !p.slots[j.slot] && j.slot < slotCount(p.upgrades)) { p.inv.splice(i, 1); p.slots[j.slot] = { item, price: workerPrice(g, p, item) }; touch(g, p, 'inv'); touchShop(g, p); }
      j.state = 'back'; j.at = now + walk(g, p, [...j.path].reverse(), shopRot(p.shopId)) + 200;
    }
  }
}
export const workerHandlers = {
  'koruma.hire'(g, p) { if (p.koruma) fail('Zaten bir koruman var'); requireMoney(p, KORUMA.wage); setMoney(g, p, p.money - KORUMA.wage); note(g, p, 'biz', 'Koruma tutuldu, ilk yevmiye', -KORUMA.wage); p.koruma = { payAt: p.mins + DAY_MINS }; touch(g, p, 'koruma'); touchShop(g, p); },
  'koruma.fire'(g, p) { if (!p.koruma) fail('Koruman yok'); p.koruma = null; touch(g, p, 'koruma'); touchShop(g, p); },
  'worker.hire'(g, p) {
    if (p.worker) fail('Zaten bir işçin var'); requireMoney(p, WORKER.wage); setMoney(g, p, p.money - WORKER.wage); note(g, p, 'biz', 'Raf işçisi tutuldu, ilk yevmiye', -WORKER.wage);
    p.worker = { pct: 100, on: true, payAt: p.mins + DAY_MINS }; touch(g, p, 'worker'); touchShop(g, p);
  },
  'worker.set'(g, p, m) {
    if (!p.worker) fail('İşçin yok'); const pct = m.pct === undefined ? p.worker.pct : int(m.pct, ...WORKER.pct, 'Oran'); if (m.on !== undefined && typeof m.on !== 'boolean') fail('Seçim geçersiz');
    p.worker.pct = pct; if (m.on !== undefined) p.worker.on = m.on; touch(g, p, 'worker');
  },
  'worker.fire'(g, p) { if (!p.worker) fail('İşçin yok'); p.worker = null; g.jobs.delete(p.id); touch(g, p, 'worker'); touchShop(g, p); },
};
const n = (v, min, max, def) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
export const readWorker = (o, mins) => ({ koruma: o?.koruma && typeof o.koruma === 'object' ? { payAt: n(o.koruma.payAt, mins, mins + DAY_MINS, mins + DAY_MINS) } : null, worker: o?.worker && typeof o.worker === 'object' ? { pct: Math.round(n(o.worker.pct, ...WORKER.pct, 100)), on: o.worker.on !== false, payAt: n(o.worker.payAt, mins, mins + DAY_MINS, mins + DAY_MINS) } : null });
