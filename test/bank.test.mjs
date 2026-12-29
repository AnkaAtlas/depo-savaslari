// Banka: kredi, vadeli hesap, yatırım, piyasa ve kayıt.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';
import { createGame, netWorth } from '../server/core.js';
import { debtOf, marketHour } from '../server/bank.js';
import { restore, serialize } from '../server/save.js';
import { createRng } from '../server/rng.js';
import { ASSETS, DAY_MINS, HIST, LOAN, LOAN_TERMS, TRADE_FEE, depositReturn, loanDaily, loanPayoff, loanTotal } from '../shared/bank.js';
import { BANK, inBranch, shopAt, travelPoint } from '../shared/layout.js';

// Oyun süresini hızla ilerletir: bir tick'te `mins` dakika
const pass = (w, mins) => { for (let left = mins; left > 0; left -= 60) { w.g.minute += Math.min(60, left); w.step(100); } };
const rich = async (w, name = 'Ali', money = 100000) => { const a = await w.join(name); a.p.money = money; w.step(100); return a; };

test('kredi: para gelir, taksit her gün ödenir, borç biter', async () => {
  const w = createWorld({ seed: 1 }), a = await rich(w); const m0 = a.p.money;
  const r = await a.ok('bank.loan', { amount: 10000, term: 0 }); assert.equal(a.p.money, m0 + 10000); assert.equal(r.daily, loanDaily(10000, LOAN_TERMS[0])); assert.equal(debtOf(a.p), 10800);
  assert.equal(a.last('me').patch.bank.loans.length, 1);
  pass(w, DAY_MINS + 5); assert.equal(a.p.bank.loans[0].paid, 1); assert.equal(a.p.bank.loans[0].left, 7200);
  pass(w, DAY_MINS * 2); assert.equal(a.p.bank.loans.length, 0); assert.equal(m0 + 10000 - 10800, a.p.money);
});
test('kredi: sınır, en az tutar, en çok üç kredi, geçersiz istekler', async () => {
  const w = createWorld({ seed: 2 }), a = await w.join('Ali'); // 2.500 TL, saygınlık 100
  assert.match(await a.err('bank.loan', { amount: 999, term: 0 }), /En az/); assert.match(await a.err('bank.loan', { amount: 4000, term: 0 }), /sınırın/);
  for (const bad of [{ amount: 1000, term: 3 }, { amount: 1000, term: -1 }, { amount: 1000.5, term: 0 }, { amount: -5, term: 0 }, { amount: '1000', term: 0 }, { term: 0 }, {}]) await a.err('bank.loan', bad);
  a.p.money = 500000; for (let i = 0; i < 3; i++) await a.ok('bank.loan', { amount: 1000, term: 2 }); assert.match(await a.err('bank.loan', { amount: 1000, term: 2 }), /en çok 3/);
});
test('kredi zinciri para basmaz: borç çekmek net varlığı artırmaz, sınırı düşürür', async () => {
  const w = createWorld({ seed: 3 }), a = await rich(w, 'Ali', 20000); const n0 = netWorth(w.g, a.p); let lim = Infinity;
  for (let i = 0; i < 3; i++) { w.step(6000); const now = a.last('me') && a.all('me').findLast((m) => m.patch.bank).patch.bank.limit; assert.ok(now < lim); lim = now; if (now >= 1000) await a.ok('bank.loan', { amount: 1000, term: 0 }); }
  assert.ok(netWorth(w.g, a.p) < n0);
});
test('taksit ödenemezse ceza ve saygınlık kaybı; mezatta ayrılan para taksite gitmez', async () => {
  const w = createWorld({ seed: 4 }), a = await rich(w); await a.ok('bank.loan', { amount: 10000, term: 0 }); const rep = a.p.rep;
  a.p.reserved = a.p.money - 100; pass(w, DAY_MINS + 5);
  assert.equal(a.p.rep, rep - LOAN.lateRep); assert.equal(a.p.bank.loans[0].left, 10800 + 540); assert.equal(a.p.bank.loans[0].late, 1); assert.equal(a.p.bank.loans[0].paid, 0);
  assert.ok(a.all('toast').some((t) => t.kind === 'bad' && /taksit/i.test(t.text)));
});
test('kredi erken kapanır: anaparadan az, kalan borçtan çok değil', async () => {
  const w = createWorld({ seed: 5 }), a = await rich(w); const { id } = await a.ok('bank.loan', { amount: 20000, term: 1 }); const m = a.p.money;
  const r = await a.ok('bank.pay', { id }); assert.equal(r.total, 21050); assert.equal(a.p.money, m - 21050); assert.equal(a.p.bank.loans.length, 0); assert.match(await a.err('bank.pay', { id }), /kapanmış/);
  for (const t of LOAN_TERMS) { const l = { amount: 1000, rate: t.rate, left: loanTotal(1000, t) }; assert.ok(loanPayoff(l) > 1000 && loanPayoff(l) < l.left); l.left = 1; assert.equal(loanPayoff(l), 1); }
});
test('vadeli hesap: dolunca faiziyle döner, erken bozulursa faizsiz', async () => {
  const w = createWorld({ seed: 6 }), a = await rich(w); const m = a.p.money;
  assert.match(await a.err('bank.deposit', { amount: 499, term: 0 }), /En az/); assert.match(await a.err('bank.deposit', { amount: 200000, term: 0 }), /yetmiyor/);
  const d = await a.ok('bank.deposit', { amount: 10000, term: 1 }); await a.ok('bank.deposit', { amount: 5000, term: 0 }); assert.equal(a.p.money, m - 15000);
  assert.equal((await a.ok('bank.break', { id: d.id })).total, 10000); assert.equal(a.p.money, m - 5000);
  pass(w, DAY_MINS + 5); assert.equal(a.p.money, m + depositReturn({ amount: 5000, rate: 0.005 }) - 5000); assert.equal(a.p.bank.deposits.length, 0);
});
test('süre yalnız oyundayken işler', async () => {
  const w = createWorld({ seed: 7 }), a = await rich(w), b = await w.join('Banu'); await a.ok('bank.loan', { amount: 10000, term: 0 }); const mins = a.p.mins;
  a.disconnect(); pass(w, DAY_MINS * 5); assert.equal(a.p.mins, mins); assert.equal(debtOf(a.p), 10800); assert.ok(b.p.mins > DAY_MINS * 5 - 1);
});
test('yatırım: alış satış, komisyon yalnız şube dışında', async () => {
  const w = createWorld({ seed: 8 }), a = await rich(w); const m = a.p.money, price = w.g.market.p.altin;
  const r = await a.ok('bank.buy', { asset: 'altin', spend: 10000 }); assert.equal(r.fee, 10000 * TRADE_FEE); assert.ok(Math.abs(a.p.bank.hold.altin.qty - 9950 / price) < 1e-9);
  const half = await a.ok('bank.sell', { asset: 'altin', pct: 50 }); assert.ok(half.fee > 0); assert.equal(a.p.bank.hold.altin.cost, 5000);
  const at = await a.ok('travel', { to: 'banka' }); assert.ok(inBranch(at.pos[0], at.pos[2])); const rest = await a.ok('bank.sell', { asset: 'altin', pct: 100 }); assert.equal(rest.fee, 0); assert.equal(a.p.bank.hold.altin, undefined);
  assert.ok(a.p.money < m && a.p.money > m * 0.99); assert.equal((await a.ok('bank.buy', { asset: 'coin', spend: 100 })).fee, 0);
  for (const bad of [{ asset: 'yok', spend: 500 }, { asset: '__proto__', spend: 500 }, { asset: 'altin', spend: 99 }, { asset: 'altin', spend: 1e9 }, { asset: 'altin' }]) await a.err('bank.buy', bad);
  for (const bad of [{ asset: 'altin', pct: 50 }, { asset: 'coin', pct: 0 }, { asset: 'coin', pct: 101 }]) await a.err('bank.sell', bad);
});
test('aynı anda al-sat yapmak kazandırmaz', async () => {
  const w = createWorld({ seed: 9 }), a = await rich(w); await a.ok('travel', { to: 'banka' }); const m = a.p.money;
  for (let i = 0; i < 40; i++) { const x = ASSETS[i % 6].id; await a.ok('bank.buy', { asset: x, spend: 137 + i * 31 }); await a.ok('bank.sell', { asset: x, pct: 33 }); await a.ok('bank.sell', { asset: x, pct: 100 }); w.clock.t += 500; }
  assert.ok(a.p.money <= m, `${a.p.money} > ${m}`);
});
test('piyasa: saat başı tek fiyat gider, sınırlar aşılmaz, uzun vadede bedava para yok', () => {
  const ret = Object.fromEntries(ASSETS.map((a) => [a.id, []])), after = [];
  for (let s = 0; s < 60; s++) {
    const g = createGame({ rng: createRng(s), config: { marketSeed: s + 1 } }); const p0 = { ...g.market.raw };
    for (let h = 1; h <= 24 * 14; h++) { const n0 = g.market.news[0]; marketHour(g, h + 7); const n1 = g.market.news[0]; if (n1 !== n0 && n1.up) { const q = g.market.raw[n1.asset]; g.__w = (g.__w || []).concat([[h + 6, n1.asset, q]]); } for (const x of g.__w || []) if (x[0] === h) after.push(g.market.raw[x[1]] / x[2] - 1); for (const a of ASSETS) assert.ok(g.market.p[a.id] >= a.base / 4.01 && g.market.p[a.id] <= a.base * 4.01); }
    for (const a of ASSETS) { ret[a.id].push(g.market.raw[a.id] / p0[a.id] - 1); assert.equal(g.market.h[a.id].length, HIST); }
  }
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length; for (const a of ASSETS) assert.ok(Math.abs(mean(ret[a.id])) < 0.35, a.id + ' ' + mean(ret[a.id])); assert.ok(mean(after) < 0.025, 'haberden sonra almak ' + mean(after));
});
test('piyasa yayını: bir saatte son fiyat, çok saat atlanınca bütün grafik', async () => {
  const w = createWorld({ seed: 11 }), a = await w.join('Ali'); const wel = a.last('welcome'); assert.equal(wel.assets.h.altin.length, HIST); assert.equal(wel.assets.h.altin.at(-1), wel.assets.p.altin); assert.equal(typeof wel.me.mins, 'number');
  a.clear(); w.g.minute += 60; w.step(100); assert.equal(a.all('assets').length, 1); assert.equal(a.last('assets').h, undefined);
  a.clear(); w.g.minute += 600; w.step(100); assert.equal(a.last('assets').h.coin.length, HIST);
});
test('kayıt: banka ve piyasa geri gelir, eski ve bozuk kayıt açılır', async () => {
  const w = createWorld({ seed: 12 }), a = await rich(w); await a.ok('bank.loan', { amount: 10000, term: 2 }); await a.ok('bank.deposit', { amount: 3000, term: 2 }); await a.ok('bank.buy', { asset: 'tekno', spend: 5000 }); pass(w, 200);
  const json = serialize(w.g), g2 = createGame({ rng: createRng(99) }); restore(g2, json); const p = g2.players.get(a.id);
  assert.deepEqual(p.bank, a.p.bank); assert.equal(p.mins, a.p.mins); assert.deepEqual(g2.market.p, w.g.market.p); assert.deepEqual(g2.market.h, w.g.market.h); assert.equal(netWorth(g2, p), netWorth(w.g, a.p));
  const old = JSON.parse(json); delete old.market; for (const x of old.players) { delete x.bank; delete x.mins; } const g3 = createGame(); restore(g3, JSON.stringify(old)); assert.deepEqual(g3.players.get(a.id).bank, { loans: [], deposits: [], hold: {} }); assert.equal(g3.market.h.altin.length, HIST);
  const bad = JSON.parse(json); bad.market = { hour: 'x', raw: { altin: -5 } }; bad.players[0].bank = { loans: [null, { id: 5 }, { id: 'k', amount: 'çok' }], deposits: 'yok', hold: { altin: { qty: NaN }, __proto__: 1 } }; const g4 = createGame(); restore(g4, JSON.stringify(bad)); assert.equal(g4.players.get(a.id).bank.loans.length, 0);
});
test('kefalet: parası bankada olan destek almaz, borçlu batmış olan alır', async () => {
  const w = createWorld({ seed: 13 }), a = await rich(w, 'Ali', 5000); await a.ok('bank.deposit', { amount: 4900, term: 2 }); w.step(5000); assert.equal(a.p.money, 100);
  const b = await rich(w, 'Banu', 30000); await b.ok('bank.loan', { amount: 1000, term: 2 }); b.p.money = 50; w.step(5000); assert.equal(b.p.money, 550);
});
test('yönetici sıfırlaması bankayı da sıfırlar', async () => {
  const w = createWorld({ seed: 14 }), a = await rich(w), adm = await w.admin(); await a.ok('bank.loan', { amount: 10000, term: 2 }); await adm.ok('admin.do', { op: 'reset', id: a.id }); assert.deepEqual(a.p.bank, { loans: [], deposits: [], hold: {} });
});
test('şube yeri: dükkanlarla çakışmaz, yolculuk kapısına çıkar', () => {
  assert.equal(shopAt(BANK.x, BANK.z - 5), -1); assert.ok(inBranch(BANK.x, BANK.z - 5)); assert.ok(!inBranch(0, 0)); const t = travelPoint('banka'); assert.ok(inBranch(t.pos[0], t.pos[2]) && t.pos[2] > BANK.z);
});
