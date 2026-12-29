// Tek oyun döngüsü (10 Hz). Alt sistemlerden biri hata verse de diğerleri sürer.
import { NET } from '../shared/constants.js';
import { adminState } from './admin.js';
import { tickAuction } from './auction.js';
import { tickBank } from './bank.js';
import { tickCars } from './cars.js';
import { tickLots } from './lots.js';
import { tickOlay } from './olay.js';
import { tickArena } from './arena.js';
import { tickSellers } from './sellers.js';
import { tickWorkers } from './worker.js';
import { advanceClock, sendClock } from './clock.js';
import { boardRows, flush, systemChat } from './core.js';
import { tickCustomers } from './customers.js';
import { tickHaggles } from './haggle.js';
import { tickBailout, tickRepairs } from './shops.js';

const LEFT_NOTICE_MS = 15000;

export function sendBoard(g) {
  g.boardAt = g.now(); g.board = boardRows(g);
  const json = JSON.stringify(g.board); if (json === g.boardJson) return;
  g.boardJson = json; g.net.broadcast({ t: 'board', rows: g.board });
}
// Sayfa yenileyen oyuncu için "gitti/geldi" gürültüsü olmasın diye ayrılık gecikmeli duyurulur
function noticeLeft(g, now) {
  for (const p of g.players.values()) if (p.here && !p.online && now - p.leftAt > LEFT_NOTICE_MS) { p.here = false; systemChat(g, `${p.name} dükkanını kapatıp gitti.`); }
}

export function tick(g) {
  const t0 = performance.now(), now = g.now();
  const dt = Math.max(0, Math.min(1, (now - g.lastTick) / 1000)); g.lastTick = now;
  const run = (where, fn) => { try { fn(); } catch (e) { g.onError(where, e); } };
  run('saat', () => { advanceClock(g, dt); if (now - g.clockAt >= NET.clockEveryMs) sendClock(g); });
  run('mezat', () => tickAuction(g));
  run('müşteri', () => tickCustomers(g, dt));
  run('pazarlık', () => tickHaggles(g));
  run('onarım', () => tickRepairs(g));
  run('banka', () => tickBank(g));
  run('işletme', () => tickLots(g));
  run('işçi', () => tickWorkers(g));
  run('olay', () => tickOlay(g));
  run('arena', () => tickArena(g));
  run('satıcı', () => tickSellers(g));
  run('araba', () => tickCars(g));
  if (now - g.bailoutAt >= 2000) { g.bailoutAt = now; run('kefalet', () => { tickBailout(g); noticeLeft(g, now); }); }
  run('yayın', () => flush(g));
  if (now - g.boardAt >= NET.boardEveryMs) run('tablo', () => sendBoard(g));
  if (now - g.adminAt >= 1000) { g.adminAt = now; run('yönetim', () => { if (g.net.hasAdmins()) g.net.toAdmins(adminState(g)); }); }
  const { samples } = g.perf; samples[g.perf.n++ % samples.length] = performance.now() - t0;
}
