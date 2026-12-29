// Sahte saatli, tohumlu dünya: testler gerçek saniye beklemez. Bağlantılar hub'a doğrudan takılır.
import { createGame } from '../server/core.js';
import { createHub } from '../server/hub.js';
import { createRng } from '../server/rng.js';
import { tick } from '../server/tick.js';
import { unitToWorld } from '../shared/layout.js';

export const PASSWORD = 'dogru-parola';
export function createWorld({ seed = 1, config = {}, pauseWhenEmpty = false, onError = (_, e) => { throw e; } } = {}) {
  const clock = { t: 1_800_000_000_000 };
  const g = createGame({ now: () => clock.t, rng: createRng(seed), config: { adminPassword: PASSWORD, olaylar: false, otoMezat: false, ...config }, onError });
  const hub = createHub(g, { pauseWhenEmpty });
  const w = {
    g, hub, clock,
    step(ms, dt = 100) { for (let left = ms; left > 0; left -= dt) { clock.t += Math.min(dt, left); tick(g); } hub.snap(); },
    // Koşul gerçekleşene dek ilerler; olmazsa hata
    until(fn, maxMs = 600000) { for (let i = 0; i < maxMs / 100; i++) { const v = fn(); if (v) return v; w.step(100); } throw new Error('beklenen durum oluşmadı: ' + fn); },
    client(ip = '10.0.0.' + (hub.conns.size + 1)) {
      const c = { inbox: [], closed: null, rid: 0 };
      const conn = hub.open({ ip, send: (s) => c.inbox.push(JSON.parse(s)), close: (code) => { c.closed = code; } });
      return Object.assign(c, {
        conn, raw: (s) => hub.handle(conn, s), send: (t, d) => hub.handle(conn, JSON.stringify({ ...d, t })),
        async req(t, d) {
          clock.t += 30; const rid = ++c.rid; c.send(t, { ...d, rid });
          for (let i = 0; i < 400; i++) { const r = c.inbox.find((m) => m.t === 'res' && m.rid === rid); if (r) return r; await new Promise((ok) => setTimeout(ok, 5)); }
          throw new Error('yanıt yok: ' + t);
        },
        async ok(t, d) { const r = await c.req(t, d); if (!r.ok) throw new Error(`${t}: ${r.err}`); return r; },
        async err(t, d) { const r = await c.req(t, d); if (r.ok) throw new Error(`${t} reddedilmeliydi`); return r.err; },
        all: (t) => c.inbox.filter((m) => m.t === t), last: (t) => c.inbox.findLast((m) => m.t === t), shop: (i) => c.inbox.findLast((m) => m.t === 'shop' && m.shop.id === i)?.shop, clear: () => { c.inbox.length = 0; },
        disconnect: () => hub.closed(conn),
      });
    },
    async join(name, extra = {}) {
      const c = w.client(), r = await c.ok('hello', { name, pin: '1234', v: 1, ...extra });
      return Object.assign(c, { id: r.id, token: r.token, p: g.players.get(r.id) });
    },
    async admin() { const c = w.client(); await c.ok('admin.login', { password: PASSWORD }); return c; },
  };
  return w;
}
// Oyuncuyu açık deponun önüne koyar: teklif yalnız oradan verilir
export const onune = (c, auc) => { c.p.p = unitToWorld(auc.unit, [0, 0, 5]); };
export const inYardPos = { p: [60, 0, 0], r: 0 };
