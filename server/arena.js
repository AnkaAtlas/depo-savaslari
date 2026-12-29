// Çatışma alanı ve poligon. Oyuncular yalnız alanın içinde ve İKİSİ de hasarı açtıysa birbirini vurabilir; elenen yaralanmaz, köşeden yeniden başlar.
import { ARENA_DOGUM, ARENA_KORUMA, ATIS, CAN, HEDEFLER, arenada, poligonda, siperli } from '../shared/eglence.js';
import { SILAH } from '../shared/olay.js';
import { fmtMoney } from '../shared/economy.js';
import { fail, id, int } from './check.js';
import { note, playerPub, setMoney, toast, touch } from './core.js';
import { dayOf } from './clock.js';
import { createRng } from './rng.js';
import { teleport } from './players.js';

export const freshArena = () => ({ hasar: false, atis: { en: 0, gun: 0, n: 0 } });
const n = (v, a, b, d) => typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d;
export const readArena = (o) => ({ hasar: o?.hasar === true, atis: { en: n(o?.atis?.en, 0, 1e6, 0), gun: n(o?.atis?.gun, 0, 1e9, 0), n: n(o?.atis?.n, 0, 99, 0) } });
export const initArena = (g) => { g.arenaRng = createRng(g.config.marketSeed); g.atislar = new Map(); g.hedefSeq = 1; };
const ic = (p) => arenada(p.p[0], p.p[2]) && !p.veh;
const durum = (p) => (p.arena ??= { can: CAN, vur: 0, dus: 0, koru: 0, sonVurus: 0 });
export const arenaView = (p) => p.arena ? { can: p.arena.can, vur: p.arena.vur, dus: p.arena.dus } : null;

function ele(g, p, by) {
  const a = durum(p), b = durum(by); a.can = CAN; a.dus++; b.vur++; a.koru = g.now() + ARENA_KORUMA;
  const yer = ARENA_DOGUM.map((d) => [d, Math.hypot(d[0] - by.p[0], d[1] - by.p[2])]).sort((x, y) => y[1] - x[1])[g.arenaRng.int(0, 1)][0], pos = [yer[0], 0, yer[1]];
  teleport(g, p, pos, yer[2]); g.net.toPlayer(p.id, { t: 'isinla', pos, r: yer[2] }); touch(g, p, 'arena'); touch(g, by, 'arena');
  toast(g, p, 'info', `${by.name} seni eledi. Köşeden devam!`); toast(g, by, 'good', `${p.name} elendi`); g.net.broadcast({ t: 'elendi', id: p.id, by: by.id });
}
// ---- Poligon turu ---- {bitis, hedefler: [{id, i, until}], skor, sonra}
const yolla = (g, p, t) => g.net.toPlayer(p.id, { t: 'poligon', tur: t && { bitis: t.bitis, skor: t.skor, hedefler: t.hedefler.map((h) => ({ id: h.id, i: h.i })) } });
function bitir(g, p, t) {
  g.atislar.delete(p.id); yolla(g, p, null); const gun = dayOf(g.minute), a = p.atis; if (a.gun !== gun) { a.gun = gun; a.n = 0; } const rekor = t.skor > a.en; if (rekor) a.en = t.skor;
  const odul = a.n < ATIS.odulGunde ? Math.round(t.skor / 2) : 0; if (odul) { a.n++; setMoney(g, p, p.money + odul); note(g, p, 'biz', 'Poligon ödülü', odul); }
  touch(g, p, 'atis'); toast(g, p, rekor ? 'good' : 'info', `Poligon: ${t.skor} puan${rekor ? ', yeni rekorun!' : ''}${odul ? ` ${fmtMoney(odul)} kazandın.` : ''}`);
}
export function tickArena(g) {
  const now = g.now();
  for (const p of g.players.values()) if (p.arena && (!p.online || !ic(p)) && (p.arena.can < CAN || !p.online)) { if (p.online) { p.arena.can = CAN; touch(g, p, 'arena'); } else p.arena = null; } // çıkınca can dolar
  for (const [pid, t] of g.atislar) {
    const p = g.players.get(pid); if (!p?.online) { g.atislar.delete(pid); continue; } if (now >= t.bitis || !poligonda(p.p[0], p.p[2])) { bitir(g, p, t); continue; }
    const kac = t.hedefler.length; t.hedefler = t.hedefler.filter((h) => now < h.until); let degisti = kac !== t.hedefler.length;
    if (t.hedefler.length < ATIS.ayni && now >= t.sonra) { const bos = HEDEFLER.map((_, i) => i).filter((i) => !t.hedefler.some((h) => h.i === i) && i !== t.son); t.son = g.arenaRng.pick(bos); t.hedefler.push({ id: g.hedefSeq++, i: t.son, until: now + ATIS.hedefMs }); t.sonra = now + 350; degisti = true; }
    if (degisti) yolla(g, p, t);
  }
}
export const arenaHandlers = {
  'hasar.set'(g, p, m) {
    if (typeof m.on !== 'boolean') fail('Seçim geçersiz'); if (p.hasar === m.on) return; if (!m.on && ic(p) && g.now() - durum(p).sonVurus < 5000) fail('Çatışmanın ortasında kapatılmaz, birkaç saniye bekle');
    p.hasar = m.on; durum(p).koru = g.now() + ARENA_KORUMA; touch(g, p, 'hasar', 'arena'); g.net.broadcast({ t: 'player', p: playerPub(p) });
  },
  'arena.vur'(g, p, m) {
    const now = g.now(), s = SILAH[p.silah.elde] ?? SILAH.supurge; if (!ic(p)) fail('Burası çatışma alanı değil'); if (!p.hasar) fail('Önce hasar almayı aç (H ya da Ayarlar)'); if (now < (p.vurAt || 0)) return { vurdu: false }; p.vurAt = now + s.bekle; durum(p).koru = 0;
    if (m.hedef === undefined || m.hedef === null) { g.net.broadcast({ t: 'atis', by: p.id, silah: s.id }); return { vurdu: false }; }
    const h = g.players.get(id(m.hedef, 'Hedef')); if (!h || h === p || !h.online || !ic(h) || !h.hasar) return { vurdu: false }; const d = Math.hypot(h.p[0] - p.p[0], h.p[2] - p.p[2]);
    if (d > s.menzil + 1.5 || siperli(p.p[0], p.p[2], h.p[0], h.p[2]) || now < durum(h).koru) { g.net.broadcast({ t: 'atis', by: p.id, silah: s.id }); return { vurdu: false }; }
    const a = durum(h); a.can = Math.max(0, a.can - s.hasar); a.sonVurus = durum(p).sonVurus = now; g.net.broadcast({ t: 'vurus', id: h.id, by: p.id, silah: s.id, can: a.can }); touch(g, h, 'arena'); if (!a.can) ele(g, h, p); return { vurdu: true };
  },
  'poligon.basla'(g, p) { if (!poligonda(p.p[0], p.p[2]) || p.veh) fail('Atış çizgisine geç'); if (g.atislar.has(p.id)) fail('Turun sürüyor'); const t = { bitis: g.now() + ATIS.sureMs, hedefler: [], skor: 0, sonra: g.now() + 800, son: -1, vurAt: 0 }; g.atislar.set(p.id, t); yolla(g, p, t); },
  'poligon.vur'(g, p, m) {
    const t = g.atislar.get(p.id), now = g.now(); if (!t) fail('Önce turu başlat'); if (now < t.vurAt) return { vurdu: false }; t.vurAt = now + ATIS.bekle; if (m.id === undefined || m.id === null) return { vurdu: false };
    const i = t.hedefler.findIndex((h) => h.id === int(m.id, 1, 1e12, 'Hedef')); if (i < 0) return { vurdu: false }; const puan = HEDEFLER[t.hedefler[i].i][2]; t.skor += puan; t.hedefler.splice(i, 1); yolla(g, p, t); return { vurdu: true, puan };
  },
};
