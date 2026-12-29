// Bağlantılar ve mesaj yönlendirme. Taşımadan (ws) bağımsızdır: bağlantı = {send(str), close(kod, neden), ip}.
import { randomBytes } from 'node:crypto';
import { EMOTES, PROTOCOL_VERSION } from '../shared/constants.js';
import { travelPoint, unitToWorld, UNITS } from '../shared/layout.js';
import { adminDo, adminState } from './admin.js';
import { auctionViews, playerBid } from './auction.js';
import { lotHandlers, lotViews } from './lots.js';
import { sellerHandlers, sellersView } from './sellers.js';
import { workerHandlers } from './worker.js';
import { adamlar, olayHandlers, olayView } from './olay.js';
import { casinoHandlers, kalk } from './casino.js';
import { arenaHandlers } from './arena.js';
import { hediyeHandlers } from './hediye.js';
import { assetsView, bankHandlers } from './bank.js';
import { carHandlers, carsEnter, leaveCar, usedView, vehView } from './cars.js';
import { fail, GameError, id, int, key, look, text } from './check.js';
import { clockView } from './clock.js';
import { flushMe, meView, playerPub, pushChat, shopView, systemChat, touch, touchShop, toast } from './core.js';
import { customerView } from './customers.js';
import { answerHaggle, haggleView } from './haggle.js';
import { authenticate, createThrottle, movePlayer, safeEqual, teleport } from './players.js';
import * as shops from './shops.js';
import { sendBoard } from './tick.js';

const RATE = 40, BURST = 100, ABUSE = -400;
const KEEP_POS_MS = 120000;

export function createHub(g, { pauseWhenEmpty = true } = {}) {
  const conns = new Set(), adminTokens = new Set();
  const pinThrottle = createThrottle(g.now), adKilidi = createThrottle(g.now, { free: 15, baseMs: 1000, maxMs: 30000 }), adminThrottle = createThrottle(g.now, { free: 2, baseMs: 1000, maxMs: 120000 });
  const connOf = (playerId) => { for (const c of conns) if (c.player?.id === playerId) return c; return null; };

  g.net = {
    broadcast(msg) { let s; for (const c of conns) if (c.player) c.send(s ??= JSON.stringify(msg)); },
    toPlayer(playerId, msg) { connOf(playerId)?.send(JSON.stringify(msg)); },
    toAdmins(msg) { let s; for (const c of conns) if (c.admin) c.send(s ??= JSON.stringify(msg)); },
    hasAdmins() { for (const c of conns) if (c.admin) return true; return false; },
    drop(playerId, reason) { const c = connOf(playerId); if (c) kick(c, reason); },
    clients: () => conns.size,
  };

  function kick(conn, reason) { conn.send(JSON.stringify({ t: 'kicked', reason })); leave(conn); conns.delete(conn); conn.close(4001, 'kicked'); }
  function leave(conn) {
    const p = conn.player; if (!p) return;
    kalk(g, p); leaveCar(g, p); conn.player = null; p.online = false; p.admin = false; p.leftAt = g.now(); p.a = 0;
    g.net.broadcast({ t: 'left', id: p.id });
    if (g.players.has(p.id)) touchShop(g, p);
  }
  function enter(conn, p) {
    const old = connOf(p.id); if (old) kick(old, 'Hesabına başka bir yerden girildi');
    const now = g.now();
    if (!p.leftAt || now - p.leftAt > KEEP_POS_MS) { const at = travelPoint('shop:' + p.shopId); p.p = at.pos; p.r = at.r; }
    teleport(g, p, p.p, p.r); p.moved = false;
    conn.player = p; p.online = true; p.admin = conn.admin; p.ip = conn.ip; g.dirtyMe.delete(p.id);
    conn.send(JSON.stringify({
      t: 'welcome', v: PROTOCOL_VERSION, s: now, me: meView(g, p), players: [...g.players.values()].filter((x) => x.online).map(playerPub),
      shops: g.shops.map((_, i) => shopView(g, i)), auctions: auctionViews(g), clock: clockView(g), customers: [...[...g.customers.values()].map(customerView), ...adamlar(g)],
      haggles: [...g.haggles.values()].filter((h) => h.shop === p.shopId && p.slots[h.slot]).map((h) => haggleView(g, h)), board: g.board, chat: g.chat, assets: assetsView(g),
      vehs: [...g.veh.values()].map(vehView), used: usedView(g), laps: g.laps, lots: lotViews(g), sellers: sellersView(g), olay: olayView(g),
    }));
    g.net.broadcast({ t: 'player', p: playerPub(p) }); touchShop(g, p);
    if (!p.here) { p.here = true; systemChat(g, `${p.name} çarşıya geldi.`); }
    sendBoard(g); carsEnter(g, p);
    if (p.missedLoot) { const loot = p.missedLoot; p.missedLoot = null; if (loot.items.some((it) => p.inv.some((x) => x.uid === it.uid))) { conn.send(JSON.stringify(loot)); toast(g, p, 'good', `Sen yokken depo ${loot.unit + 1} sana kaldı: ${loot.items.length} eşya stokta`); } }
  }

  // travelPoint yönü hedefe sırtı dönüktür; istemci yalnız şeritsiz noktayı kendisi çevirir, kaydırılanları burada çeviririz
  const back = (r) => (r > 0 ? r - Math.PI : r + Math.PI);
  // Herkes kendi şeridine iner; mezat sürüyorsa açık deponun önüne, yüzü kapıya dönük
  function arrival(g, p, to) {
    const lane = p.shopId % 8 - 3.5, row = Math.floor(p.shopId / 8) * 1.4, acik = g.lanes.filter((x) => x && (x.phase === 'preview' || x.phase === 'bidding')), blok = /^depo:([0-3])$/.exec(to), at = travelPoint(to);
    // depo:N o bloğun açık deposunun önüne; düz 'depo' tek mezat varsa ona, birden çoksa ortadaki avluya
    const a = blok ? acik.find((x) => x.tier === +blok[1]) : acik.length === 1 ? acik[0] : null;
    if (blok && !a) { const u = UNITS[blok[1] * 5 + (blok[1] === '3' ? 0 : 2)], w = unitToWorld(UNITS.indexOf(u), [lane * 0.8, 0, 9 + row]); return { pos: w, r: u.rot === 0 ? Math.PI : 0 }; }
    if (to === 'depo' || blok) return a ? { pos: unitToWorld(a.unit, [lane * 0.8, 0, 8.2 + row]), r: UNITS[a.unit].rot === 0 ? Math.PI : 0 } : { pos: [58 + row, 0, lane * 1.1], r: back(at.r) };
    if (to === 'hurda') return { pos: [-48 + row, 0, lane * 0.9], r: back(at.r) };
    if (to === 'banka') return { pos: [at.pos[0] + lane * 0.3, 0, at.pos[2] + row], r: back(at.r) }; // hepsi 2,4 m'lik kapının önüne sığar
    if (at && to !== 'shop:' + p.shopId) { if (!/^shop/.test(to)) return { pos: [at.pos[0] - Math.cos(at.r) * lane * 0.7 - Math.sin(at.r) * row, 0, at.pos[2] + Math.sin(at.r) * lane * 0.7 - Math.cos(at.r) * row], r: at.r }; /* map.js yerleri: yön zaten hedefe bakar, şeritler bakışa dik */ return { pos: [at.pos[0] + lane * 0.7, 0, at.pos[2] + Math.cos(at.r) * row], r: back(at.r) }; }
    return at;
  }
  const cool = (conn, k, everyMs, burst) => { const now = g.now(), t = Math.max(conn.cool[k] || 0, now - everyMs * burst); if (t + everyMs > now) fail('Biraz yavaş'); conn.cool[k] = t + everyMs; };
  const handlers = new Map(Object.entries({
    async hello(conn, _, m) {
      if (conn.player) fail('Zaten giriş yaptın'); if (conn.busy) fail('Giriş sürüyor');
      conn.busy = true;
      try { const { p, token } = await authenticate(g, pinThrottle, conn.ip, m, adKilidi); return { id: p.id, token, $after: () => { if (conns.has(conn) && g.players.has(p.id)) enter(conn, p); } }; } finally { conn.busy = false; }
    },
    ping(conn, _, m) { conn.send(JSON.stringify({ t: 'pong', c: Number.isFinite(m.c) ? m.c : 0, s: g.now() })); },
    'admin.login'(conn, _, m) {
      const byToken = typeof m.token === 'string' && adminTokens.has(m.token);
      if (!byToken) {
        adminThrottle.check(conn.ip);
        if (typeof m.password !== 'string' || !g.config.adminPassword || !safeEqual(m.password, g.config.adminPassword)) {
          if (m.password !== undefined) adminThrottle.miss(conn.ip);
          fail(m.password === undefined ? 'Yönetici oturumu sona ermiş, parolayla gir' : 'Parola yanlış');
        }
        adminThrottle.hit(conn.ip);
      }
      const token = byToken ? m.token : randomBytes(24).toString('base64url'); adminTokens.add(token);
      conn.admin = true; if (conn.player) { conn.player.admin = true; touch(g, conn.player, 'admin'); }
      return { token, $after: () => conn.send(JSON.stringify(adminState(g))) };
    },
    'admin.do'(conn, _, m) { if (!conn.admin) fail('Yönetici yetkin yok'); return adminDo(g, m); },
  }));
  // Buradan sonrası giriş ister
  const game = new Map(Object.entries({
    pos(_, p, m) { movePlayer(g, p, m); },
    chat(conn, p, m) { const t = text(m.text, 1, 200, 'Mesaj'); cool(conn, 'chat', 1200, 5); pushChat(g, { id: p.id, name: p.name, text: t, kind: 'player' }); },
    emote(conn, p, m) { const e = key(EMOTES, m.e, 'Hareket'); cool(conn, 'emote', 500, 3); g.net.broadcast({ t: 'emote', id: p.id, e }); },
    look(_, p, m) { p.look = look(m.look, true); touch(g, p, 'look'); g.net.broadcast({ t: 'player', p: playerPub(p) }); },
    travel(_, p, m) { const at = (typeof m.to === 'string' && arrival(g, p, m.to)) || fail('Oraya gidilemez'); kalk(g, p); leaveCar(g, p); teleport(g, p, at.pos, at.r); return at; },
    bid(_, p, m) { playerBid(g, p, m.amount, m.tier); },
    shopName(conn, p, m) { const name = text(m.name, 2, 24, 'Dükkan adı'); cool(conn, 'shopName', 3000, 2); p.shopName = name; touchShop(g, p); },
    autoPct(_, p, m) { p.autoPct = int(m.pct, 50, 100, 'Oran'); touch(g, p, 'autoPct'); },
    haggle(_, p, m) { answerHaggle(g, p, id(m.id, 'Pazarlık'), m.action, m.price); },
    price: (_, p, m) => shops.setPrice(g, p, m),
    ...Object.fromEntries(Object.entries({ ...bankHandlers, ...carHandlers, ...lotHandlers, ...sellerHandlers, ...workerHandlers, ...casinoHandlers, ...olayHandlers, ...arenaHandlers, ...hediyeHandlers }).map(([k, fn]) => [k, (_, p, m) => fn(g, p, m)])),
    ...Object.fromEntries(['place', 'unplace', 'move', 'upgrade', 'buy', 'appraise', 'repair', 'scrap'].map((k) => [k, (_, p, m) => shops[k](g, p, m)])),
  }));

  function handle(conn, raw) {
    const now = g.now(); conn.seen = now;
    conn.tokens = Math.min(BURST, conn.tokens + (now - conn.tokenT) * RATE / 1000) - 1; conn.tokenT = now;
    if (conn.tokens < ABUSE) { leave(conn); conns.delete(conn); conn.close(4008, 'flood'); return; }
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return;
    const rid = Number.isFinite(m.rid) || (typeof m.rid === 'string' && m.rid.length <= 64) ? m.rid : undefined;
    const bad = (e) => {
      if (!(e instanceof GameError)) g.onError('mesaj ' + m.t.slice(0, 20), e);
      flushMe(g);
      if (rid !== undefined) conn.send(JSON.stringify({ t: 'res', rid, ok: false, err: e instanceof GameError ? e.message : 'Sunucuda beklenmeyen bir hata oldu' }));
    };
    const done = (r) => {
      const { $after, ...data } = r || {};
      flushMe(g); if (rid !== undefined) conn.send(JSON.stringify({ t: 'res', rid, ok: true, ...data }));
      $after?.();
    };
    try {
      if (conn.tokens < 0) fail('Çok hızlısın, biraz yavaşla');
      let fn = handlers.get(m.t);
      if (!fn) { fn = game.get(m.t) || fail('Bilinmeyen istek'); if (!conn.player) fail('Önce giriş yapmalısın'); }
      const r = fn(conn, conn.player, m);
      if (r instanceof Promise) r.then(done).catch(bad); else done(r);
    } catch (e) { bad(e); }
  }

  const pause = () => { if (pauseWhenEmpty) g.paused = conns.size === 0; };
  return {
    conns, handle,
    open(conn) { Object.assign(conn, { player: null, admin: false, busy: false, tokens: BURST, tokenT: g.now(), seen: g.now(), cool: {} }); conns.add(conn); pause(); return conn; },
    closed(conn) { leave(conn); conns.delete(conn); pause(); },
    // Yalnız hareket edenler, tek dizge
    snap() {
      const moved = []; for (const p of g.players.values()) if (p.moved) { p.moved = false; if (p.online) moved.push([p.id, r2(p.p[0]), r2(p.p[1]), r2(p.p[2]), r2(p.r), p.a]); }
      if (!moved.length) return;
      const s = JSON.stringify({ t: 'snap', s: g.now(), p: moved }); for (const c of conns) if (c.player) c.send(s, true);
    },
  };
}
const r2 = (v) => Math.round(v * 100) / 100;
