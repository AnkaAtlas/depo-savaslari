// WebSocket yerine geçen yedek bağlantı (server/yol.js): aynı arayüz, sıradan web istekleri
export function createYol() {
  const s = { readyState: 0, onopen: null, onmessage: null, onclose: null, yedek: true }; let id = null, kuyruk = [], giden = false; const kes = new AbortController();
  const iste = async (is, veri) => { const r = await fetch('/api/yol/' + is, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(veri), cache: 'no-store', signal: kes.signal }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
  const bitti = () => { if (s.readyState === 3) return; s.readyState = 3; kes.abort(); s.onclose?.(); };
  async function dinle() { while (s.readyState === 1) { const r = await iste('al', { id }); for (const m of r.m) { if (s.readyState !== 1) return; s.onmessage?.({ data: JSON.stringify(m) }); } if (r.son) return bitti(); } }
  async function yolla() { if (giden) return; giden = true; try { while (kuyruk.length && s.readyState === 1) { const m = kuyruk.splice(0, 100); await iste('ver', { id, m }); } } catch { bitti(); } finally { giden = false; } }
  s.send = (m) => { kuyruk.push(m); yolla(); };
  s.close = () => { if (id && s.readyState === 1) fetch('/api/yol/kapat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true }).catch(() => {}); s.readyState = 3; kes.abort(); };
  const t = setTimeout(bitti, 3500); iste('ac', {}).then((r) => { clearTimeout(t); if (typeof r?.id !== 'string') throw new Error('oyun değil'); if (s.readyState !== 0) return; id = r.id; s.readyState = 1; s.onopen?.(); return dinle(); }).catch(() => { clearTimeout(t); bitti(); });
  return s;
}
