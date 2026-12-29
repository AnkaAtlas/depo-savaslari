// Biçimleme ve eşya bilgisi (yalnız gösterim; karar sunucuda).
import { ITEM_BY_ID, RARITIES, CATEGORIES } from '../../../shared/catalog.js';
import { fmtMoney, condLabel, trendMult, roundPrice, nextMinBid, minIncrement } from '../../../shared/economy.js';
import { SHOP_SLOTS } from '../../../shared/layout.js';
import { DEPO_SINIF, SCRAP_RATE, NIGHT_START, NIGHT_END, NIGHT_MULT } from '../../../shared/constants.js';

export { fmtMoney };
export const defOf = (it) => ITEM_BY_ID[it.def] || { id: it.def, name: it.def, cat: 'hurda', rarity: 0, dims: [1, 1, 1], desc: '', base: 0 };
export const rarityOf = (it) => RARITIES[defOf(it).rarity] || RARITIES[0];
export const catOf = (it) => CATEGORIES[defOf(it).cat] || CATEGORIES.hurda;
export const num = (v, d = 0) => Number(v || 0).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (v) => '%' + num(Math.round(v * 100));
export const signed = (n) => (n < 0 ? '−' : '+') + fmtMoney(Math.abs(n));
export const sinifAdi = (tier) => `${DEPO_SINIF[tier ?? 1].ad} depo`;
export const secs = (ms) => Math.max(0, Math.ceil(ms / 1000));
export function dur(ms) { const s = secs(ms); if (s < 60) return s + ' sn'; const m = Math.floor(s / 60); return m < 60 ? `${m} dk ${s % 60} sn` : `${Math.floor(m / 60)} sa ${m % 60} dk`; }
export const mmss = (ms) => { const s = secs(ms); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// Tur süresi: 0:31.45
export const turSure = (ms) => { const c = Math.max(0, Math.floor(ms / 10)); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}`; };
export const condText = (c) => `${condLabel(c)}, ${pct(c / 100)}`;

// Modaya göre düzeltilmiş tahmini piyasa değeri
export const estRange = (it, trend) => { const m = trendMult(defOf(it).cat, trend); return [it.est[0] * m, it.est[1] * m]; };
export const estMid = (it, trend) => { const [a, b] = estRange(it, trend); return (a + b) / 2; };
export const estText = (it, trend) => { const [a, b] = estRange(it, trend); return Math.abs(a - b) < 1 ? fmtMoney(roundPrice(a)) : `${fmtMoney(roundPrice(a))} – ${fmtMoney(roundPrice(b))}`; };
export const suggest = (it, trend) => roundPrice(estMid(it, trend));
export const scrapGuess = (it) => Math.round((it.est[0] + it.est[1]) / 2 * SCRAP_RATE);

// Fiyatın tahmini değere göre yorumu
export function priceNote(price, it, trend) {
  if (!(price > 0)) return { tone: 'bad', text: 'Bir fiyat yaz.' };
  const r = price / Math.max(1, estMid(it, trend)); const d = Math.round(Math.abs(r - 1) * 100);
  if (r < 0.85) return { tone: 'info', text: `Tahmini değerin %${d} altında. Çabuk satılır, az kazandırır.` };
  if (r <= 1.12) return { tone: 'good', text: 'Tahmini değere yakın, adil fiyat.' };
  if (r <= 1.35) return { tone: 'warn', text: `Tahmini değerin %${d} üstünde. Müşteri pazarlık ister.` };
  return { tone: 'bad', text: `Tahmini değerin %${num(d)} üstünde. Müşteri kaçar, saygınlık düşebilir.` };
}

// Yuva adları: oyuncunun dükkanda gördüğü yere göre
const names = (() => { const n = {}; const c = {}; for (const s of SHOP_SLOTS) { const side = s.pos[0] < 0 ? 'Sol' : 'Sağ'; if (s.vitrin) { n[s.id] = `${side} vitrin`; continue; } const k = side + s.kind + (s.tier ?? ''); c[k] = (c[k] || 0) + 1; n[s.id] = s.kind === 'floor' ? `${side} zemin ${c[k]}` : `${side} raf ${c[k]}, ${s.tier ? 'üst' : 'alt'}`; } return n; })();
export const slotName = (id) => names[id] || 'Yuva';
export const slotFits = (slot, it) => slot.kind === 'floor' || defOf(it).shelf;

// Teklif seçenekleri: en az, +2 adım, +5 adım
export function bidOptions(a) { const min = nextMinBid(a); const cur = a.bid ? a.bid.amount : a.startPrice; const inc = minIncrement(cur); return [min, cur + inc * 2, cur + inc * 5]; }

// Oyun dakikası farkını gerçek ms'ye çevirir; gece hızını hesaba katar.
const isNight = (m) => { const hr = (((m % 1440) + 1440) % 1440) / 60; return hr >= NIGHT_START && hr < NIGHT_END; };
export function realMsUntil(now, at, speed) {
  const day = speed / (isNight(now) ? NIGHT_MULT : 1); let ms = 0, t = now, guard = 0;
  while (t < at && guard++ < 12) {
    const d = Math.floor(t / 1440) * 1440; const night = isNight(t);
    const edge = night ? d + NIGHT_END * 60 : d + 1440 + NIGHT_START * 60; const end = Math.min(at, edge);
    ms += (end - t) / (day * (night ? NIGHT_MULT : 1)) * 1000; t = end;
  }
  return ms;
}
// Kısa para: dar yerler için (₺76 bin, ₺1,2 mn)
export const kisaPara = (n) => { const a = Math.abs(n), e = n < 0 ? '−' : ''; return e + (a >= 1e6 ? `₺${num(a / 1e6, a % 1e6 >= 5e4 && a < 1e8 ? 1 : 0)} mn` : a >= 1e4 ? `₺${num(a / 1e3, a % 1e3 >= 50 && a < 1e5 ? 1 : 0)} bin` : fmtMoney(a)); };
// Oyun süresi: gün, saat, dakika
export function oyunSure(min) { min = Math.max(0, Math.ceil(min)); if (min < 1440) return gameSpan(min); const g = Math.floor(min / 1440), sa = Math.floor(min % 1440 / 60); return sa ? `${g} gün ${sa} sa` : `${g} gün`; }
export function gameSpan(min) { min = Math.max(0, Math.ceil(min)); const hr = Math.floor(min / 60); return hr ? `${hr} sa ${min % 60} dk` : `${min} dk`; }
