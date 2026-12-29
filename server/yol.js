// Yedek bağlantı: WebSocket'i engelleyen ağlarda ve bilgisayarlarda oyun sıradan web istekleriyle yürür (uzun yoklama).
// POST /api/yol/ac -> {id}; /al {id} -> bekleyen mesajlar (yoksa en çok 15 sn bekler); /ver {id, m: [metin]} -> istemciden gelenler
import { randomBytes } from 'node:crypto';

const BEKLE_MS = 15000, TOPLA_MS = 15, GOVDE = 64 * 1024, YIGIN = 8 * 1024 * 1024;
export function createYol({ hub, izin, dolu, ipOf, onOpen }) {
  const yollar = new Map();
  const yanit = (res, kod, veri) => { if (res.writableEnded || res.destroyed) return; const s = typeof veri === 'string' ? veri : JSON.stringify(veri); res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(s) }); res.end(s); };
  const govde = (req) => new Promise((ok, no) => { let s = ''; req.setEncoding('utf8'); req.on('data', (d) => { s += d; if (s.length > GOVDE) { no(new Error('büyük')); req.destroy(); } }); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } }); req.on('error', no); });
  function bosalt(y) { clearTimeout(y.toplaT); y.toplaT = 0; if (!y.res || (!y.q.length && !y.bitti)) return; const r = y.res; y.res = null; clearTimeout(y.bekleT); const s = `{"m":[${y.q.join()}],"son":${y.bitti}}`; y.q = []; y.boy = 0; yanit(r, 200, s); }
  function kapat(y) { if (y.bitti) return; y.bitti = true; hub.closed(y.conn); bosalt(y); setTimeout(() => yollar.delete(y.id), 5000).unref(); }
  function ac(req, res) {
    const ip = ipOf(req); if (dolu(ip)) return yanit(res, 503, { hata: 'dolu' });
    const y = { id: randomBytes(24).toString('base64url'), q: [], boy: 0, res: null, bitti: false, toplaT: 0, bekleT: 0 }; yollar.set(y.id, y);
    const at = () => kapat(y);
    y.conn = hub.open({
      ip, ws: { terminate: at, ping() {} }, socket: { cork() {}, uncork() {} },
      send(str, atlanir) { if (y.bitti || (atlanir && y.q.length > 40)) return; y.boy += str.length; if (y.boy > YIGIN) return at(); y.q.push(str); if (y.res && !y.toplaT) y.toplaT = setTimeout(() => bosalt(y), TOPLA_MS); },
      close: () => setImmediate(at),
    });
    onOpen?.(y.conn.ip, 'web istekleri', req); yanit(res, 200, { id: y.id });
  }
  return {
    // true: istek buraya aitti
    handle(req, res, url) {
      if (!url.startsWith('/api/yol/')) return false; const is = url.slice(9);
      if (req.method !== 'POST' || !izin(req)) { yanit(res, 403, { hata: 'yasak' }); return true; }
      govde(req).then((b) => {
        if (is === 'ac') return ac(req, res); const y = typeof b?.id === 'string' && yollar.get(b.id); if (!y) return yanit(res, 410, { hata: 'kapalı' });
        if (is === 'ver') { for (const m of Array.isArray(b.m) ? b.m.slice(0, 200) : []) if (!y.bitti && typeof m === 'string' && m.length <= 16384) hub.handle(y.conn, m); return yanit(res, 200, { ok: !y.bitti }); }
        if (is === 'kapat') { kapat(y); return yanit(res, 200, {}); }
        if (is !== 'al') return yanit(res, 404, {}); if (y.res) yanit(y.res, 200, { m: [], son: false }); clearTimeout(y.bekleT); y.res = res; res.on('close', () => { if (y.res === res) y.res = null; });
        if (y.q.length || y.bitti) return bosalt(y); y.bekleT = setTimeout(() => { if (y.res === res) { y.res = null; yanit(res, 200, { m: [], son: false }); } }, BEKLE_MS);
      }).catch(() => yanit(res, 400, { hata: 'geçersiz' }));
      return true;
    },
    kapatHepsi() { for (const y of yollar.values()) kapat(y); },
  };
}
