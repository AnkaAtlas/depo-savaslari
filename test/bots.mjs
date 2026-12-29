// Yük aracı: N bot bağlanır, yürür, teklif verir, ürün koyar, pazarlık yanıtlar.
//   node test/bots.mjs --n 8 --url http://localhost:3000 --secs 30 [--admin PAROLA] [--prefix Bot]
// Yönetici parolası verilirse sık mezat açtırır ve sunucunun tick ölçümlerini okur.
import { WebSocket } from 'ws';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { ANIM, MOVE, lookFromSeed } from '../shared/constants.js';
import { nextMinBid, roundPrice, slotCount } from '../shared/economy.js';
import { SHOP_SLOTS, SHOPS } from '../shared/layout.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = +arg('n', 8), SECS = +arg('secs', 30), URL_ = arg('url', 'http://localhost:3000').replace(/^http/, 'ws').replace(/\/$/, '') + '/ws', ADMIN = arg('admin', ''), PREFIX = arg('prefix', 'Bot');
const stat = { in: 0, bytes: 0, res: 0, errors: new Map(), closed: 0, bids: 0, placed: 0, sales: 0, won: 0, haggles: 0, rtt: [], gaps: [], types: new Map() };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a);

function link() {
  const ws = new WebSocket(URL_, { perMessageDeflate: false }), wait = new Map(), on = {}; let rid = 0;
  ws.on('message', (d) => {
    stat.in++; stat.bytes += d.length; const m = JSON.parse(d); stat.types.set(m.t, (stat.types.get(m.t) || 0) + d.length);
    if (m.t === 'res') { const p = wait.get(m.rid); wait.delete(m.rid); stat.res++; if (!m.ok) stat.errors.set(m.err, (stat.errors.get(m.err) || 0) + 1); p?.(m); } else on[m.t]?.(m);
  });
  const l = { ws, on, send: (t, d) => { if (ws.readyState === 1) ws.send(JSON.stringify({ ...d, t })); }, req: (t, d) => new Promise((ok) => { const id = ++rid; wait.set(id, ok); l.send(t, { ...d, rid: id }); setTimeout(() => { if (wait.delete(id)) { stat.errors.set('yanıt yok: ' + t, (stat.errors.get('yanıt yok: ' + t) || 0) + 1); ok({ ok: false }); } }, 8000); }) };
  return new Promise((ok, no) => { ws.on('open', () => ok(l)); ws.on('error', no); ws.on('close', (c) => { if (!l.done) { stat.closed++; console.error('bağlantı kapandı', c); } }); });
}

async function bot(i, until) {
  const l = await link(), s = { me: null, shops: [], auction: null }; let lastSnap = 0, target = null, pos = [0, 0, 0], thinking = false;
  Object.assign(l.on, {
    welcome(m) { Object.assign(s, m); pos = [...m.players.find((p) => p.id === m.me.id).p]; }, me(m) { Object.assign(s.me, m.patch); }, shop(m) { s.shops[m.shop.id] = m.shop; },
    auction(m) { (s.lanes ??= [])[m.tier] = m.auction; if (m.auction?.phase === 'bidding') { s.auction = m.auction; tryBid(m.auction); } }, loot() { stat.won++; }, sale(m) { if (m.shop === s.me.shopId) stat.sales++; },
    haggle(m) { stat.haggles++; setTimeout(() => l.req('haggle', { id: m.h.id, action: Math.random() < 0.6 ? 'accept' : 'counter', price: m.h.price - 1 }), rnd(300, 2500)); },
    snap() { const n = performance.now(); if (lastSnap) stat.gaps.push(n - lastSnap); lastSnap = n; }, pong(m) { stat.rtt.push(performance.now() - m.c); },
    kicked(m) { console.error('atıldı:', m.reason); },
  });
  async function tryBid(a) {
    if (thinking || a.bid?.by.id === s.me.id) return; thinking = true; await sleep(rnd(200, 2500)); thinking = false;
    const now = s.lanes?.[a.tier]; if (now?.phase !== 'bidding' || now.bid?.by.id === s.me.id) return; const amount = nextMinBid(now);
    if (amount <= Math.min(s.me.money, 420 * now.count) && pos[0] > 54) { const y = await l.req('travel', { to: 'depo:' + now.tier }); if (!y.ok) return; pos = [...y.pos]; target = null; stat.bids++; await l.req('bid', { amount, tier: now.tier }); }
  }
  const name = `${PREFIX} ${i + 1}`, r = await l.req('hello', { name, pin: '1111', look: lookFromSeed(i + 1), v: 1 }); if (!r.ok) { console.error(name, r.err); l.done = true; l.ws.close(); return; }
  await sleep(50); const t = await l.req('travel', { to: i % 3 === 2 ? 'shop:' + s.me.shopId : 'depo' }); if (t.ok) pos = [...t.pos];
  let nextShelf = Date.now() + rnd(200, 1500), last = Date.now();
  while (Date.now() < until) {
    await sleep(83); const now = Date.now(), dt = (now - last) / 1000; last = now;
    if (!target || Math.hypot(target[0] - pos[0], target[1] - pos[2]) < 0.4) target = pos[0] > 54 ? [rnd(57, 95), rnd(-9, 9)] : [SHOPS[s.me.shopId].x + rnd(-4, 4), rnd(-8, 8)];
    const dx = target[0] - pos[0], dz = target[1] - pos[2], d = Math.hypot(dx, dz) || 1, step = Math.min(d, MOVE.walk * dt); pos[0] += dx / d * step; pos[2] += dz / d * step;
    l.send('pos', { p: pos.map((v) => Math.round(v * 100) / 100), r: Math.round(Math.atan2(dx, dz) * 100) / 100, a: ANIM.walk });
    if (Math.random() < 0.02) l.send('ping', { c: performance.now() }); if (Math.random() < 0.002) l.send('chat', { text: 'Hayırlı işler!' });
    if (now > nextShelf) {
      nextShelf = now + rnd(300, 1200); const mine = s.shops[s.me.shopId], free = SHOP_SLOTS.slice(0, slotCount(s.me.upgrades)).find((x) => !mine.slots[x.id]);
      const it = free && s.me.inv.find((x) => !x.repairEnd && (free.kind === 'floor' || ITEM_BY_ID[x.def].shelf));
      if (it) { const p = await l.req('place', { uid: it.uid, slot: free.id, price: roundPrice((it.est[0] + it.est[1]) / 2 * rnd(0.85, 1.3)) }); if (p.ok) stat.placed++; }
    }
  }
  l.done = true; l.ws.close();
}

const until = Date.now() + SECS * 1000; let admin = null, state = null;
if (ADMIN) {
  admin = await link(); admin.on['admin.state'] = (m) => { state = m; if (!m.auction) admin.req('admin.do', { op: 'auctionNow', kind: Math.random() < 0.3 ? 'gece' : 'normal' }); };
  const r = await admin.req('admin.login', { password: ADMIN }); if (!r.ok) console.error('yönetici girişi:', r.err);
}
const bots = Array.from({ length: N }, (_, i) => bot(i, until));
if (admin) { await sleep(1500); await admin.req('admin.do', { op: 'give', id: '*', def: 'radyo', cond: 80, count: 10 }); await admin.req('admin.do', { op: 'give', id: '*', def: 'berjer', cond: 75, count: 5 }); for (const p of state?.players || []) await admin.req('admin.do', { op: 'customer', shop: p.shopId, count: 8 }).catch(() => {}); }
await Promise.all(bots); if (admin) { await sleep(1100); admin.done = true; admin.ws.close(); }

const q = (a, p) => a.length ? a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1) : '-';
console.log(`${N} bot, ${SECS} sn: ${stat.in} mesaj, bot başına ${(stat.bytes / N / SECS / 1024).toFixed(1)} KB/sn; ${stat.bids} teklif, ${stat.won} depo, ${stat.placed} ürün, ${stat.sales} satış, ${stat.haggles} pazarlık`);
console.log(`gidiş-dönüş ms p50 ${q(stat.rtt, 0.5)} p99 ${q(stat.rtt, 0.99)}; snap aralığı ms p50 ${q(stat.gaps, 0.5)} p99 ${q(stat.gaps, 0.99)}; kopan ${stat.closed}`);
console.log('bayt dağılımı:', [...stat.types].sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} %${(v / stat.bytes * 100).toFixed(0)}`).join(', '));
if (state) console.log(`sunucu tick ms: ortalama ${state.tick.avgMs}, en kötü ${state.tick.maxMs}; müşteri ${state.customers}`);
console.log('reddedilen istekler:', stat.errors.size ? Object.fromEntries(stat.errors) : 'yok');
process.exit(stat.closed ? 1 : 0);
