// Arsa ve işletmeler. Oyuncuda {lot, biz: {type, name, level, last, total} | null}; g.lots arsanın sahibini tutar.
// Günlük hesap oyuncunun oyunda geçirdiği dakikayla (p.mins) işler: sen yokken işletme kazandırmaz, kimse geride kalmaz.
import { BIZ_BY_ID, BIZ_NAME_MAX, DAY_SWING, MAX_LEVEL, MAX_LOTS, bizDaily, bizRefund, fits, levelCost, lotRefund } from '../shared/business.js';
import { DAY_MINS } from '../shared/bank.js';
import { LOTS, LOT_SIZES, lotName } from '../shared/map.js';
import { fmtMoney } from '../shared/economy.js';
import { cleanText, fail, int, key, text } from './check.js';
import { note, requireMoney, setMoney, toast, touch } from './core.js';

export const freshLots = () => ({ lots: [], payAt: null }); // payAt: sıradaki hesap (p.mins); işletme yoksa null
export const lotsView = (p) => p.lots.map((l) => ({ lot: l.lot, biz: l.biz && { ...l.biz } }));
export const lotsWorth = (p) => p.lots.reduce((s, l) => s + lotRefund(LOTS[l.lot].price) + (l.biz ? bizRefund(l.biz) : 0), 0);
// Herkesin gördüğü: sahibi, işletmenin türü, adı ve seviyesi. Kâr yalnız sahibine gider
export function lotView(g, i) { const p = g.lots[i], b = p?.lots.find((l) => l.lot === i)?.biz; return { id: i, ownerId: p?.id ?? null, ownerName: p?.name ?? null, biz: b ? { type: b.type, name: b.name, level: b.level } : null }; }
export const lotViews = (g) => LOTS.map((_, i) => lotView(g, i));
const send = (g, i) => g.net.broadcast({ t: 'lot', lot: lotView(g, i) });
const changed = (g, p) => touch(g, p, 'lots', 'payAt', 'net');

// ---- Günlük hesap ----
export function payLots(g, p) {
  const open = p.lots.filter((l) => l.biz); let total = 0;
  for (const { biz } of open) { biz.last = Math.round(bizDaily(biz) * g.market.rng.range(1 - DAY_SWING, 1 + DAY_SWING)); biz.total += biz.last; total += biz.last; } // piyasanın rastgeleliği: mezat akışını etkilemez
  if (!total) return 0;
  setMoney(g, p, p.money + total); note(g, p, 'biz', open.length > 1 ? `${open.length} işletmenin günlük kârı` : `${open[0].biz.name} günlük kârı`, total); changed(g, p);
  toast(g, p, 'money', open.length > 1 ? `İşletmelerin günlük hesabı kapandı: ${fmtMoney(total)}` : `${open[0].biz.name} bugün ${fmtMoney(total)} kazandırdı`); return total;
}
export function tickLots(g) { for (const p of g.players.values()) if (p.online && p.payAt !== null) while (p.payAt !== null && p.payAt <= p.mins) { p.payAt += DAY_MINS; payLots(g, p); } }

// ---- İstekler ----
const lotId = (m) => int(m.lot, 0, LOTS.length - 1, 'Arsa');
const mine = (p, m) => { const i = lotId(m); return p.lots.find((l) => l.lot === i) || fail('Bu arsa senin değil'); };
const running = (p, m) => { const l = mine(p, m); if (!l.biz) fail('Bu arsada işletme yok'); return l; };
const nameOf = (v) => text(v, 2, BIZ_NAME_MAX, 'İşletme adı');
const spend = (g, p, cost, why) => { requireMoney(p, cost); setMoney(g, p, p.money - cost); note(g, p, 'biz', why, -cost); };
const gain = (g, p, sum, why) => { setMoney(g, p, p.money + sum); note(g, p, 'biz', why, sum); };
export const lotHandlers = {
  'lot.buy'(g, p, m) {
    const i = lotId(m), l = LOTS[i]; if (g.lots[i]) fail(g.lots[i] === p ? 'Bu arsa zaten senin' : `Bu arsayı ${g.lots[i].name} aldı`);
    if (p.lots.length >= MAX_LOTS) fail(`En çok ${MAX_LOTS} arsan olabilir`);
    spend(g, p, l.price, `${lotName(l)} alındı`); p.lots.push({ lot: i, biz: null }); g.lots[i] = p; changed(g, p); send(g, i); return { lot: i };
  },
  'lot.sell'(g, p, m) {
    const l = mine(p, m), L = LOTS[l.lot], sum = lotRefund(L.price); if (l.biz) fail('Önce üstündeki işletmeyi kapat');
    p.lots.splice(p.lots.indexOf(l), 1); g.lots[l.lot] = null; gain(g, p, sum, `${lotName(L)} satıldı`); changed(g, p); send(g, l.lot); return { total: sum };
  },
  'biz.open'(g, p, m) {
    const l = mine(p, m), type = key(BIZ_BY_ID, m.type, 'İşletme türü'), b = BIZ_BY_ID[type], L = LOTS[l.lot], name = nameOf(m.name); if (l.biz) fail('Bu arsada zaten işletme var');
    if (!fits(type, L.size)) fail(`${b.name} en az ${LOT_SIZES[b.size].name.toLocaleLowerCase('tr')} arsa ister`);
    spend(g, p, b.cost, `${name} açıldı (${b.name})`); if (p.payAt === null) p.payAt = p.mins + DAY_MINS; // ilk işletme günü başlatır
    l.biz = { type, name, level: 1, last: 0, total: 0 }; changed(g, p); send(g, l.lot); return { lot: l.lot };
  },
  'biz.upgrade'(g, p, m) {
    const l = running(p, m), b = l.biz; if (b.level >= MAX_LEVEL) fail('İşletme en üst seviyede');
    spend(g, p, levelCost(b.type, b.level), `${b.name} geliştirildi`); b.level++; changed(g, p); send(g, l.lot); return { level: b.level };
  },
  'biz.rename'(g, p, m) { const l = running(p, m), name = nameOf(m.name); if (l.biz.name === name) return; l.biz.name = name; changed(g, p); send(g, l.lot); },
  'biz.close'(g, p, m) {
    const l = running(p, m), sum = bizRefund(l.biz); gain(g, p, sum, `${l.biz.name} kapatıldı`); l.biz = null; if (!p.lots.some((x) => x.biz)) p.payAt = null; changed(g, p); send(g, l.lot); return { total: sum };
  },
};
export function lotsReset(g, p) { const was = p.lots.map((l) => l.lot); p.lots = []; p.payAt = null; for (const i of was) { g.lots[i] = null; send(g, i); } }

// ---- Kayıt ----
const n = (v, min, max, def) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
export function readLots(o, mins) {
  const seen = new Set(), lots = [];
  for (const l of Array.isArray(o?.lots) ? o.lots : []) {
    if (!Number.isInteger(l?.lot) || !LOTS[l.lot] || seen.has(l.lot)) continue; seen.add(l.lot); const b = l.biz; let biz = null;
    if (b && typeof b.type === 'string' && Object.hasOwn(BIZ_BY_ID, b.type) && fits(b.type, LOTS[l.lot].size)) biz = { type: b.type, name: (typeof b.name === 'string' && cleanText(b.name).slice(0, BIZ_NAME_MAX)) || BIZ_BY_ID[b.type].name, level: Math.round(n(b.level, 1, MAX_LEVEL, 1)), last: Math.round(n(b.last, 0, 1e9, 0)), total: Math.round(n(b.total, 0, 1e12, 0)) };
    lots.push({ lot: l.lot, biz });
  }
  return { lots, payAt: lots.some((l) => l.biz) ? n(o.payAt, mins, mins + DAY_MINS, mins + DAY_MINS) : null };
}
