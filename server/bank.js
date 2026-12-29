// Banka: kredi, vadeli hesap, yatırım. Süreler oyuncunun oyunda geçirdiği dakikayla (p.mins) işler; piyasa herkes için ortaktır.
import { ASSETS, ASSET_BY_ID, DAY_MINS, DEPOSIT, DEPOSIT_TERMS, HIST, HOLD_CAP, LOAN, LOAN_TERMS, NEWS, TRADE_FEE, TRADE_MIN, depositReturn, loanDaily, loanLimit, loanPayoff, loanTotal, roundAsset } from '../shared/bank.js';
import { fmtMoney } from '../shared/economy.js';
import { inBranch } from '../shared/layout.js';
import { fail, id, int, key } from './check.js';
import { addRep, available, netWorth, note, requireMoney, setMoney, toast, touch } from './core.js';

const SYNC_MS = 5000, EDGE = Math.log(4);            // fiyat tabanın dörtte biri ile dört katı arasında kalır
const NEWS_CHANCE = 0.03, NEWS_KEEP = 12;
export const freshBank = () => ({ loans: [], deposits: [], hold: {} });
export const debtOf = (p) => p.bank.loans.reduce((s, l) => s + l.left, 0);
// Banka ve yatırımdaki para (borç hariç)
export const savingsOf = (g, p) => { let s = 0; for (const d of p.bank.deposits) s += d.amount; for (const k in p.bank.hold) s += p.bank.hold[k].qty * g.market.p[k]; return s; };
export const limitOf = (g, p) => loanLimit(netWorth(g, p), p.rep, debtOf(p));
export const bankView = (g, p) => ({ ...p.bank, limit: limitOf(g, p) });

// ---- Piyasa ----
const hourOf = (g) => Math.floor(g.minute / 60);
// Bir saat: küçük rastgele yürüyüş, tabana hafif çekim, haberin etkisi. Etkinin çoğu haberle aynı anda fiyata girer.
export function marketHour(g, hour) {
  const m = g.market, r = m.rng; m.hour = hour;
  for (const a of ASSETS) {
    const x = Math.log(m.raw[a.id] / a.base); let d = r.normal(a.drift / 24 - a.vol * a.vol / 2, a.vol) - x * 0.004;
    const push = m.push[a.id];
    if (push) { d += push.step; if (--push.left <= 0) delete m.push[a.id]; }
    else if (r.chance(NEWS_CHANCE)) {
      const up = r.chance(x > 0.7 ? 0.3 : x < -0.7 ? 0.7 : 0.5), size = a.vol * r.range(3, 6) * (up ? 1 : -1);
      d += size * 0.9; m.push[a.id] = { left: r.int(2, 4), step: size * 0.1 / 3 };
      m.news.unshift({ asset: a.id, up, text: r.pick(NEWS[a.id][up ? 'up' : 'down']), h: hour }); m.news.length = Math.min(m.news.length, NEWS_KEEP);
    }
    m.raw[a.id] = a.base * Math.exp(Math.max(-EDGE, Math.min(EDGE, x + d))); m.p[a.id] = roundAsset(m.raw[a.id]);
    const h = m.h[a.id]; h.push(m.p[a.id]); if (h.length > HIST) h.shift();
  }
}
export function initMarket(g, rng) {
  const by = (fn) => Object.fromEntries(ASSETS.map((a) => [a.id, fn(a)]));
  g.market = { rng, hour: 0, raw: by((a) => a.base * rng.range(0.9, 1.1)), p: {}, h: by(() => []), push: {}, news: [] };
  const now = hourOf(g); for (let h = now - HIST + 1; h <= now; h++) marketHour(g, h);
}
export const assetsView = (g) => ({ p: g.market.p, h: g.market.h, news: g.market.news });
function tickMarket(g) {
  const now = hourOf(g), m = g.market; let n = now - m.hour; if (n < 0) { m.hour = now; return; } if (!n) return;
  if (n > HIST) { m.hour = now - HIST; n = HIST; }
  for (let i = 0; i < n; i++) marketHour(g, m.hour + 1);
  g.net.broadcast(n === 1 ? { t: 'assets', p: m.p, news: m.news } : { t: 'assets', ...assetsView(g) }); // çok saat atlanınca grafiğin tamamı gider
}

// ---- Süreler ----
const changed = (g, p) => touch(g, p, 'bank', 'mins', 'net');
function settle(g, p) {
  const b = p.bank;
  for (const d of [...b.deposits]) if (d.endsAt <= p.mins) {
    const back = depositReturn(d); b.deposits.splice(b.deposits.indexOf(d), 1); setMoney(g, p, p.money + back); changed(g, p);
    note(g, p, 'bank', `Vadeli hesap doldu (${d.days} gün)`, back); toast(g, p, 'money', `Vadeli hesabın doldu: ${fmtMoney(back)} hesabına geçti`);
  }
  for (const l of [...b.loans]) while (l.left > 0 && l.nextAt <= p.mins) {
    const due = Math.min(l.daily, l.left); l.nextAt += DAY_MINS; changed(g, p);
    if (available(p) >= due) {
      l.left -= due; l.paid++; setMoney(g, p, p.money - due); note(g, p, 'bank', 'Kredi taksiti', -due);
      if (l.left > 0) toast(g, p, 'info', `Kredi taksiti ödendi: ${fmtMoney(due)}, kalan ${fmtMoney(l.left)}`);
      else { b.loans.splice(b.loans.indexOf(l), 1); toast(g, p, 'good', `Son taksit ödendi, ${fmtMoney(l.amount)} kredin bitti`); }
    } else {
      const fee = Math.ceil(l.left * LOAN.lateFee); l.left += fee; l.late++; addRep(g, p, -LOAN.lateRep);
      note(g, p, 'bank', `Taksit gecikti, ${fmtMoney(fee)} ceza eklendi`); toast(g, p, 'bad', `Kredi taksitini ödeyemedin: borcuna ${fmtMoney(fee)} ceza eklendi, saygınlığın düştü`);
    }
  }
}
export function tickBank(g) {
  const dm = Math.max(0, g.minute - (g.bankMinute ?? g.minute)); g.bankMinute = g.minute;
  tickMarket(g);
  const sync = g.now() - (g.bankSyncAt ?? 0) >= SYNC_MS; if (sync) g.bankSyncAt = g.now();
  for (const p of g.players.values()) {
    if (!p.online) continue;
    p.mins += dm; settle(g, p);
    if (sync) { touch(g, p, 'mins', 'net'); const lim = limitOf(g, p); if (lim !== p.limitSent) { p.limitSent = lim; touch(g, p, 'bank'); } }
  }
}

// ---- İstekler ----
const nextId = (g, k) => k + g.seq.bank++;
const feeOf = (p, sum) => inBranch(p.p[0], p.p[2]) ? 0 : Math.ceil(sum * TRADE_FEE);
export const bankHandlers = {
  'bank.loan'(g, p, m) {
    const amount = int(m.amount, 1, LOAN.cap, 'Tutar'), term = LOAN_TERMS[int(m.term, 0, LOAN_TERMS.length - 1, 'Vade')];
    if (amount < LOAN.min) fail(`En az ${fmtMoney(LOAN.min)} kredi çekilir`);
    if (p.bank.loans.length >= LOAN.maxOpen) fail(`Aynı anda en çok ${LOAN.maxOpen} kredin olabilir`);
    const lim = limitOf(g, p); if (amount > lim) fail(`Kredi sınırın ${fmtMoney(lim)}`);
    const l = { id: nextId(g, 'k'), amount, rate: term.rate, days: term.days, paid: 0, daily: loanDaily(amount, term), left: loanTotal(amount, term), nextAt: p.mins + DAY_MINS, late: 0 };
    p.bank.loans.push(l); setMoney(g, p, p.money + amount); note(g, p, 'bank', `Kredi çekildi (${term.days} gün)`, amount); changed(g, p);
    return { id: l.id, daily: l.daily };
  },
  // Krediyi erken kapatır: kalan faizin bir kısmı silinir
  'bank.pay'(g, p, m) {
    const l = p.bank.loans.find((x) => x.id === id(m.id, 'Kredi')) || fail('Bu kredi kapanmış'), total = loanPayoff(l);
    requireMoney(p, total); p.bank.loans.splice(p.bank.loans.indexOf(l), 1); setMoney(g, p, p.money - total); note(g, p, 'bank', 'Kredi kapatıldı', -total); changed(g, p);
    return { total };
  },
  'bank.deposit'(g, p, m) {
    const amount = int(m.amount, 1, DEPOSIT.cap, 'Tutar'), term = DEPOSIT_TERMS[int(m.term, 0, DEPOSIT_TERMS.length - 1, 'Vade')];
    if (amount < DEPOSIT.min) fail(`En az ${fmtMoney(DEPOSIT.min)} yatırılır`);
    if (p.bank.deposits.length >= DEPOSIT.maxOpen) fail(`Aynı anda en çok ${DEPOSIT.maxOpen} vadeli hesabın olabilir`);
    requireMoney(p, amount);
    const d = { id: nextId(g, 'v'), amount, rate: term.rate, days: term.days, endsAt: p.mins + term.days * DAY_MINS };
    p.bank.deposits.push(d); setMoney(g, p, p.money - amount); note(g, p, 'bank', `Vadeli hesaba yatırıldı (${term.days} gün)`, -amount); changed(g, p);
    return { id: d.id };
  },
  'bank.break'(g, p, m) {
    const d = p.bank.deposits.find((x) => x.id === id(m.id, 'Hesap')) || fail('Bu hesap kapanmış');
    p.bank.deposits.splice(p.bank.deposits.indexOf(d), 1); setMoney(g, p, p.money + d.amount); note(g, p, 'bank', 'Vadeli hesap bozuldu', d.amount); changed(g, p);
    return { total: d.amount };
  },
  'bank.buy'(g, p, m) {
    const a = ASSET_BY_ID[key(ASSET_BY_ID, m.asset, 'Yatırım aracı')], spend = int(m.spend, 1, HOLD_CAP, 'Tutar');
    if (spend < TRADE_MIN) fail(`En az ${fmtMoney(TRADE_MIN)} yatırılır`); requireMoney(p, spend);
    const own = p.bank.hold[a.id]; if ((own?.cost || 0) + spend > HOLD_CAP) fail(`Bir araca en çok ${fmtMoney(HOLD_CAP)} yatırılır`);
    const fee = feeOf(p, spend), qty = (spend - fee) / g.market.p[a.id];
    p.bank.hold[a.id] = { qty: (own?.qty || 0) + qty, cost: (own?.cost || 0) + spend };
    setMoney(g, p, p.money - spend); note(g, p, 'bank', `${a.name} alındı`, -spend); changed(g, p);
    return { qty, fee };
  },
  'bank.sell'(g, p, m) {
    const a = ASSET_BY_ID[key(ASSET_BY_ID, m.asset, 'Yatırım aracı')], pct = int(m.pct, 1, 100, 'Pay'), own = p.bank.hold[a.id] || fail(`Elinde ${a.name} yok`);
    const gross = Math.floor(own.qty * pct / 100 * g.market.p[a.id] + 1e-6), fee = feeOf(p, gross), total = gross - fee;
    if (total < 1 && pct < 100) fail('Bu pay satılamayacak kadar küçük');
    if (pct === 100) delete p.bank.hold[a.id]; else p.bank.hold[a.id] = { qty: own.qty * (1 - pct / 100), cost: Math.round(own.cost * (1 - pct / 100)) };
    setMoney(g, p, p.money + total); note(g, p, 'bank', `${a.name} satıldı`, total); changed(g, p);
    return { total, fee };
  },
};

// ---- Kayıt ----
const n = (v, min, max, def) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
const rows = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object' && typeof x.id === 'string');
export function readBank(o, mins) {
  const b = freshBank();
  for (const l of rows(o?.loans)) { const amount = Math.round(n(l.amount, 0, LOAN.cap, 0)), left = Math.round(n(l.left, 0, 1e9, 0)); if (amount > 0 && left > 0) b.loans.push({ id: l.id, amount, rate: n(l.rate, 0, 1, 0), days: Math.round(n(l.days, 1, 60, 1)), paid: Math.round(n(l.paid, 0, 1e6, 0)), daily: Math.round(n(l.daily, 1, 1e9, left)), left, nextAt: n(l.nextAt, 0, mins + DAY_MINS, mins + DAY_MINS), late: Math.round(n(l.late, 0, 1e6, 0)) }); }
  for (const d of rows(o?.deposits)) { const amount = Math.round(n(d.amount, 0, DEPOSIT.cap, 0)); if (amount > 0) b.deposits.push({ id: d.id, amount, rate: n(d.rate, 0, 1, 0), days: Math.round(n(d.days, 1, 60, 1)), endsAt: n(d.endsAt, 0, 1e9, mins) }); }
  for (const a of ASSETS) { const h = o?.hold?.[a.id], qty = n(h?.qty, 0, 1e9, 0); if (qty > 0) b.hold[a.id] = { qty, cost: Math.round(n(h.cost, 0, HOLD_CAP, 0)) }; }
  return b;
}
export const saveMarket = (g) => ({ hour: g.market.hour, raw: g.market.raw, h: g.market.h, push: g.market.push, news: g.market.news });
// Eksik ya da bozuk piyasa kaydı oyunu durdurmaz: yeni fiyatlarla başlar
export function restoreMarket(g, o) {
  initMarket(g, g.market.rng); if (!o || typeof o !== 'object') return;
  const m = g.market, hour = n(o.hour, 0, 1e9, null);
  if (hour === null || !ASSETS.every((a) => n(o.raw?.[a.id], a.base / 4.01, a.base * 4.01, null) === o.raw?.[a.id] && Array.isArray(o.h?.[a.id]) && o.h[a.id].length === HIST && o.h[a.id].every((v) => typeof v === 'number' && v > 0 && Number.isFinite(v)))) return;
  m.hour = Math.min(hour, hourOf(g)); m.push = {}; m.news = (Array.isArray(o.news) ? o.news : []).filter((x) => x && Object.hasOwn(ASSET_BY_ID, x.asset) && typeof x.text === 'string' && Number.isFinite(x.h)).slice(0, NEWS_KEEP).map((x) => ({ asset: x.asset, up: x.up === true, text: x.text, h: x.h }));
  for (const a of ASSETS) { m.raw[a.id] = o.raw[a.id]; m.p[a.id] = roundAsset(o.raw[a.id]); m.h[a.id] = [...o.h[a.id]]; const q = o.push?.[a.id]; if (q && Number.isInteger(q.left) && q.left > 0 && q.left < 10 && Math.abs(q.step) < 0.1) m.push[a.id] = { left: q.left, step: q.step }; }
}
