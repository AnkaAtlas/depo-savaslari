// Ekonomi formülleri. Sunucu karar verir, istemci aynı formülle gösterir.
import { ITEM_BY_ID } from './catalog.js';
import { START_REP, MAX_REP } from './constants.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const roundPrice = (v) => { v = Math.max(1, v); const s = v < 100 ? 1 : v < 1000 ? 5 : v < 10000 ? 25 : 100; return Math.max(1, Math.round(v / s) * s); };

// --- Müşteri gelme oranı: YALNIZCA geliştirmeler + saygınlık ---
export const RATE_BASE = 2.4;
export const RATE_BONUS = { vitrin: 0.07, tabela: 0.06, reklam: 0.08, dekor: 0.03, raf: 0.02 };
export function rateBreakdown(upgrades, rep) {
  const parts = {}; let up = 1;
  for (const k in RATE_BONUS) { parts[k] = RATE_BONUS[k] * (upgrades[k] || 0); up += parts[k]; }
  const repMult = 0.6 + 1.2 * clamp(rep, 0, MAX_REP) / MAX_REP;
  return { base: RATE_BASE, parts, upgradeMult: up, repMult, perMinute: RATE_BASE * up * repMult };
}
export const customersPerMinute = (upgrades, rep = START_REP) => rateBreakdown(upgrades, rep).perMinute;

// --- Kapasiteler ---
export const RAF_SLOTS = [8, 12, 16, 20, 23, 26];
export const slotCount = (u) => RAF_SLOTS[u.raf || 0];
export const invCap = (u) => 30 + 15 * (u.depo || 0);

// --- Eşya değeri ---
// item: { uid, def, cond:0-100, mult?:gizli çarpan (yalnız sunucu ya da ekspertizden sonra) }
export const condMult = (cond) => 0.35 + 0.65 * clamp(cond, 0, 100) / 100;
export const trendMult = (cat, trend) => !trend ? 1 : trend.hot === cat ? 1.25 : trend.cold === cat ? 0.8 : 1;
export const itemValue = (item, trend) => ITEM_BY_ID[item.def].base * condMult(item.cond) * (item.mult ?? 1) * trendMult(ITEM_BY_ID[item.def].cat, trend);
export const condLabel = (c) => c >= 90 ? 'Kusursuz' : c >= 70 ? 'İyi' : c >= 45 ? 'Kullanılmış' : c >= 20 ? 'Yıpranmış' : 'Harap';

// Ekspertiz ücreti ve onarım
export const appraiseCost = (item, u) => roundPrice(Math.max(5, ITEM_BY_ID[item.def].base * [0.08, 0.05, 0.03, 0.01][u.eksper || 0]));
export const estimateSpread = (u) => [0.45, 0.32, 0.2, 0.1][u.eksper || 0];
export const repairMax = (u) => [0, 60, 75, 90, 100][u.atolye || 0];
export function repairInfo(item, u) {
  const max = repairMax(u); if (item.cond >= max) return null;
  const gain = max - item.cond; const lvl = u.atolye || 0;
  const cost = roundPrice(Math.max(5, ITEM_BY_ID[item.def].base * 0.65 * gain / 100 * [0, 0.55, 0.48, 0.42, 0.35][lvl]));
  return { to: max, cost, ms: Math.round(8000 + gain * 350 / lvl) };
}

// --- Mezat ---
export function minIncrement(cur) { return cur < 200 ? 10 : cur < 1000 ? 25 : cur < 3000 ? 50 : cur < 10000 ? 100 : 250; }
export const nextMinBid = (auction) => auction.bid ? auction.bid.amount + minIncrement(auction.bid.amount) : auction.startPrice;

const TR = new Intl.NumberFormat('tr-TR'); // her çağrıda yeniden kurmak pahalı
export const fmtMoney = (n) => '₺' + TR.format(Math.round(n));
export const fmtClock = (min) => { const m = Math.floor(((min % 1440) + 1440) % 1440); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
