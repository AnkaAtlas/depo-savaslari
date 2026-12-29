// WebSocket istemcisi: istek/yanıt, olaylar, saat eşitleme, yeniden bağlanma.
import { createBus } from './bus.js';
import { createYol } from './yol.js';

export function createNet(url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws') {
  const bus = createBus();
  // Süre değil vuruş sayılır: sayfa donarsa donma tek vuruş eder, sağlam bağlantı kesilmez
  const BEAT_MS = 3000, SILENT_BEATS = 4;
  let ws = null, quiet = 0, rid = 0, offset = 0, bestRtt = Infinity, rtt = 0, retry = 0, closed = false, pingTimer = 0;
  // WebSocket hiç konuşamıyorsa (engelleyen ağ, kapıyı tutan başka program) sıradaki deneme sıradan web istekleriyle yapılır
  let konustu = false, wsIyi = false, yedekSira = false, acilisT = 0; const ACILIS_MS = 3000;
  const pending = new Map();

  function connect() {
    if (closed) return;
    let sock; try { sock = ws = yedekSira ? createYol() : new WebSocket(url); } catch { sock = ws = createYol(); }
    konustu = false; clearTimeout(acilisT); acilisT = setTimeout(() => { if (sock === ws && !konustu) down(sock); }, ACILIS_MS + (sock.yedek ? 1000 : 0));
    ws.onopen = () => {
      quiet = 0; bestRtt = Infinity; // '$open' ilk veriyle birlikte duyurulur: açılıp susan bağlantı bağlı sayılmaz
      let n = 0; ping();
      const burst = setInterval(() => { ping(); if (++n > 4) clearInterval(burst); }, 250);
    };
    ws.onmessage = (ev) => {
      quiet = 0; if (!konustu) { konustu = true; retry = 0; if (!sock.yedek) wsIyi = true; bus.emit('$open'); } let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.t === 'res') { const p = pending.get(m.rid); if (!p) return; pending.delete(m.rid); clearTimeout(p.timer); m.ok ? p.resolve(m) : p.reject(new Error(m.err || 'İşlem yapılamadı')); return; }
      if (m.t === 'pong') {
        rtt = performance.now() - m.c;
        if (rtt <= bestRtt * 1.2) { bestRtt = Math.min(bestRtt, rtt); offset = m.s + rtt / 2 - Date.now(); }
        bestRtt *= 1.02; return;
      }
      bus.emit(m.t, m);
    };
    ws.onclose = () => down(sock);
    // Kurulamayan ya da susan bağlantıda takılma
    clearInterval(pingTimer); quiet = 0; pingTimer = setInterval(() => { if (++quiet > SILENT_BEATS) down(sock); else ping(); }, BEAT_MS);
  }
  // Ağ çekilince tarayıcı kapanışı dakikalarca bildirmeyebilir; bu yüzden elle de çağrılır
  function down(sock) {
      if (sock !== ws) return; ws = null; sock.onopen = sock.onmessage = sock.onclose = null; try { sock.close(); } catch { /* zaten kapalı */ }
      clearInterval(pingTimer); clearTimeout(acilisT); if (!konustu) yedekSira = !yedekSira && !(wsIyi && retry < 2); else if (!sock.yedek) yedekSira = false;
      for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('Bağlantı koptu')); }
      pending.clear(); bus.emit('$close');
      if (!closed) setTimeout(connect, Math.min(2000, (konustu || retry ? 500 : 50) * 2 ** retry++));
  }
  const ping = () => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'ping', c: performance.now() })); };

  connect();
  return {
    on: bus.on,
    send(t, data) { if (ws?.readyState === 1) ws.send(JSON.stringify({ ...data, t })); },
    request(t, data) {
      return new Promise((resolve, reject) => {
        if (ws?.readyState !== 1) return reject(new Error('Sunucuya bağlı değil'));
        const id = ++rid; const timer = setTimeout(() => { pending.delete(id); reject(new Error('Sunucu yanıt vermedi')); }, 8000);
        pending.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ ...data, t, rid: id }));
      });
    },
    serverNow: () => Date.now() + offset,
    get rtt() { return rtt; }, get yedek() { return !!ws?.yedek; },
    get connected() { return ws?.readyState === 1 && konustu; },
    close() { closed = true; ws?.close(); },
  };
}
