// Parçaları birleştirir: http + ws + oyun döngüsü + kayıt. index.js ve testler bunu kullanır.
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { statSync } from 'node:fs';
import { WebSocketServer } from 'ws';
import { NET } from '../shared/constants.js';
import { createGame, onlineCount } from './core.js';
import { ROOT } from './config.js';
import { createHandler } from './http.js';
import { createHub } from './hub.js';
import { createYol } from './yol.js';
import { istemciIp } from './adres.js';
import { createStore } from './save.js';
import { tick } from './tick.js';
import { layoutUnit, rollContents } from './units.js';
import { createRng } from './rng.js';
import { randomUUID } from 'node:crypto';
import { fmtMoney } from '../shared/economy.js';

const MAX_CONNS = 64, DEAD_MS = 45000, SAVE_MS = 30000;
const SOFT_BUFFER = 256 * 1024, HARD_BUFFER = 8 * 1024 * 1024;

export function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push({ name, address: a.address });
  // Sanal bağdaştırıcılar (WSL, VPN) sona
  const virtual = (a) => /vethernet|wsl|virtual|vmware|docker|loopback|tailscale|zerotier|hamachi/i.test(a.name) || a.address.startsWith('192.168.56.') ? 1 : 0;
  return out.map((a) => ({ ...a, virtual: !!virtual(a) })).sort((a, b) => a.virtual - b.virtual);
}

// Sabit aralık: setInterval Windows'ta 15,6 ms'ye yuvarlanıp yavaşlar; burada bir sonraki an hedeften hesaplanır
function every(ms, fn) {
  let next = performance.now() + ms, timer;
  const run = () => { fn(); const now = performance.now(); next = Math.max(next + ms, now); timer = setTimeout(run, next - now); };
  timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}
// İlk Intl çağrısı ve ilk içerik üretimi onlarca ms sürer; ilk mezatta takılma olmasın diye açılışta ısıt
function warmUp() {
  fmtMoney(1234); const sandbox = createGame({ rng: createRng(1) });
  for (let i = 0; i < 40; i++) layoutUnit(sandbox.rng, rollContents(sandbox, { kind: 'gece', day: 5 }).items);
}

export function createApp({ config, dir, now, rng, log = console, pauseWhenEmpty = true, onOpen = null }) {
  const g = createGame({ config, now, rng, onError: (where, e) => log.error(`[${where}]`, e) });
  const store = createStore(g, dir, log), loaded = store.load(), hub = createHub(g, { pauseWhenEmpty });
  g.paused = pauseWhenEmpty; warmUp();
  let port = config.port; const stops = [];
  const urls = () => { const all = lanAddresses(), real = all.filter((a) => !a.virtual); return (real.length ? real : all).map((a) => `http://${a.address}:${port}`); };
  const kimlik = randomUUID(); // açılan adresin gerçekten bu sunucu olduğunu index.js bununla anlar
  let surum = ''; try { surum = Math.floor(statSync(path.join(ROOT, 'client', 'dist', 'main.js')).mtimeMs).toString(36); } catch { /* paket yok */ } // istemci paketi: açık kalan eski sekmeler bununla kendini yeniler
  // Tarayıcıda açılan başka bir site oyuncunun ağı üzerinden bağlanamasın
  const izin = (req) => { if (!req.headers.origin) return true; try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; } };
  const ipOf = (req) => istemciIp(req, config.vekil), sinir = config.adresBasina ?? MAX_CONNS;
  const dolu = (ip) => { if (hub.conns.size >= MAX_CONNS) return true; let n = 0; for (const c of hub.conns) if (c.ip === ip) n++; return n >= sinir; }; // tek adres bütün yerleri tutamasın
  const yol = createYol({ hub, izin, dolu, ipOf, onOpen });
  const sayfa = createHandler({ root: ROOT, info: () => ({ kimlik, name: g.config.name, players: onlineCount(g), max: g.config.maxPlayers, lan: config.vds ? [] : urls(), surum, sifreli: !!config.girisSifresi }) });
  const server = http.createServer((req, res) => { if (!yol.handle(req, res, req.url.split('?')[0])) sayfa(req, res); });
  server.headersTimeout = 15000; server.requestTimeout = 30000;

  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    const refuse = (line) => { socket.end(`HTTP/1.1 ${line}\r\nConnection: close\r\n\r\n`); };
    if (req.url.split('?')[0] !== '/ws') return refuse('404 Not Found');
    if (!izin(req)) return refuse('403 Forbidden');
    if (dolu(ipOf(req))) return refuse('503 Service Unavailable');
    wss.handleUpgrade(req, socket, head, (ws) => accept(ws, req));
  });
  function accept(ws, req) {
    const ip = ipOf(req); onOpen?.(ip, 'websocket', req);
    const conn = hub.open({
      ip, ws, socket: req.socket,
      // Yavaş bağlantıda konum yayını atlanır, çok birikirse bağlantı kesilir
      send(str, droppable) {
        if (ws.readyState !== 1 || (droppable && ws.bufferedAmount > SOFT_BUFFER)) return;
        if (ws.bufferedAmount > HARD_BUFFER) { ws.terminate(); return; }
        ws.send(str);
      },
      close: (code, reason) => ws.close(code, reason),
    });
    ws.on('message', (data, binary) => { if (!binary) hub.handle(conn, data.toString()); });
    ws.on('pong', () => { conn.seen = g.now(); });
    ws.on('close', () => hub.closed(conn)); ws.on('error', () => {});
  }

  // Bir tick'in bütün mesajları bağlantı başına tek yazmada gider
  function gameTick() {
    const sockets = [...hub.conns].map((c) => c.socket); for (const s of sockets) s.cork();
    try { tick(g); } finally {
      const t = performance.now(); for (const s of sockets) s.uncork();
      const { samples, n } = g.perf; if (n) samples[(n - 1) % samples.length] += performance.now() - t;
    }
  }

  return {
    g, hub, store, server, loaded, urls, kimlik, get port() { return port; },
    // Önce IPv6 ve IPv4 birlikte: tarayıcı localhost'u önce IPv6'dan dener. IPv6 kapalıysa IPv4 yeter
    listen: (host, at = config.port) => new Promise((resolve, reject) => {
      const fail = (e) => { if (!host && e.address === '::' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL', 'EINVAL'].includes(e.code)) { host = '0.0.0.0'; server.once('error', fail); server.listen(at, host); } else { server.off('listening', open); reject(e); } };
      server.once('error', fail); server.once('listening', open); server.listen(at, host ?? '::');
      function open() {
        server.off('error', fail); port = server.address().port; g.lastTick = g.now();
        stops.push(
          every(NET.tickMs, gameTick), every(1000 / NET.posHz, () => hub.snap()),
          every(SAVE_MS, () => { store.save().catch((e) => log.error('Kayıt yazılamadı:', e.message)); }),
          every(15000, () => { for (const c of hub.conns) if (g.now() - c.seen > DEAD_MS) c.ws.terminate(); else c.ws.ping(); }),
        );
        resolve(port);
      }
    }),
    // Kapıyı bırakır, oyunu kapatmaz: başka kapı denenecek
    unlisten: () => new Promise((r) => { stops.splice(0).forEach((stop) => stop()); server.close(r); server.closeAllConnections(); }),
    async close({ save = true } = {}) {
      stops.forEach((stop) => stop()); yol.kapatHepsi(); if (save) { await store.idle(); store.saveSync(); }
      for (const c of wss.clients) c.close(1001, 'Sunucu kapanıyor');
      const kill = setTimeout(() => { for (const c of wss.clients) c.terminate(); }, 300);
      wss.close(); await new Promise((r) => { server.close(r); server.closeIdleConnections(); }); clearTimeout(kill);
    },
  };
}
