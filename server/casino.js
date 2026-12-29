// Kumarhane istekleri. Yalnız oyun içi para döner; gerçek parayla hiçbir bağı yoktur. Sonuç burada çekilir, istemci yalnız gösterir.
import { randomInt } from 'node:crypto';
import { BET, RULET, SLOT, elSay, slotPay } from '../shared/casino.js';
import { ANIM } from '../shared/constants.js';
import { KOLTUKLAR, casinoda } from '../shared/eglence.js';
import { fail, int, key } from './check.js';
import { note, requireMoney, setMoney } from './core.js';
import { teleport } from './players.js';

const pull = (g, n) => g.casinoInt ? g.casinoInt(n) : randomInt(n); // testler sabit dizi verir
const REEL = SLOT.flatMap((s, i) => Array(s.w).fill(i));
// Oturduğu masanın oyununu oynar
function gir(p, tur) { if (p.koltuk === null || KOLTUKLAR[p.koltuk].tur !== tur) fail('Önce masaya otur'); }
export function kalk(g, p) { if (p.koltuk === null) return; p.koltuk = null; if (p.a === ANIM.sit) { p.a = 0; p.moved = true; } }
function yatir(g, p, bet) { int(bet, BET.min, BET.max, 'Bahis'); requireMoney(p, bet); setMoney(g, p, p.money - bet); }
function ode(g, p, oyun, bet, win) { if (win) setMoney(g, p, p.money + win); if (win >= bet * 3) g.net.broadcast({ t: 'kutla', id: p.id, win }); if (Math.abs(win - bet) >= 500) note(g, p, 'casino', `Kumarhane, ${oyun}`, win - bet); } // küçük eller defteri doldurmasın
const masaView = (m, bitti = false, sonuc = null, win = 0) => ({ me: m.me, ev: bitti ? m.ev : m.ev.slice(0, 1), bet: m.bet, bitti, sonuc, win, cift: !bitti && m.me.length === 2 });

function kapat(g, p) {
  const m = p.masa, a = elSay(m.me); if (a <= 21) while (elSay(m.ev) < 17) m.ev.push(m.deste.pop());
  const e = elSay(m.ev), bjA = a === 21 && m.me.length === 2, bjE = e === 21 && m.ev.length === 2; let sonuc = 'kayip', win = 0;
  if (a > 21) sonuc = 'yandi'; else if (bjA && !bjE) { sonuc = 'yirmibir'; win = Math.floor(m.bet * 2.5); } else if (e > 21 || a > e || (bjA && bjE)) { sonuc = bjA && bjE ? 'berabere' : 'kazandin'; win = bjA && bjE ? m.bet : m.bet * 2; } else if (a === e && !bjE) { sonuc = 'berabere'; win = m.bet; }
  p.masa = null; ode(g, p, 'yirmi bir', m.bet, win); return masaView(m, true, sonuc, win);
}
const masa = (p) => p.masa || fail('Açık elin yok');
export const casinoHandlers = {
  'casino.otur'(g, p, m) {
    const i = int(m.koltuk, 0, KOLTUKLAR.length - 1, 'Koltuk'), k = KOLTUKLAR[i]; if (p.veh || !casinoda(p.p[0], p.p[2]) || Math.hypot(p.p[0] - k.x, p.p[2] - k.z) > 4) fail('Masaya yaklaş'); for (const q of g.players.values()) if (q !== p && q.koltuk === i && q.online) fail('Bu koltuk dolu');
    p.koltuk = i; const pos = [k.x, 0, k.z]; teleport(g, p, pos, k.r); p.a = ANIM.sit; return { pos, r: k.r, tur: k.tur };
  },
  'casino.kalk'(g, p) { kalk(g, p); },
  'casino.slot'(g, p, m) { gir(p, 'makine'); yatir(g, p, m.bet); const r = [0, 1, 2].map(() => REEL[pull(g, REEL.length)]), win = m.bet * slotPay(r); ode(g, p, 'makine', m.bet, win); return { r, win }; },
  'casino.rulet'(g, p, m) { gir(p, 'rulet'); const t = RULET[key(RULET, m.type, 'Bahis türü')], s = m.type === 'sayi' ? int(m.n, 0, 36, 'Sayı') : null; yatir(g, p, m.bet); const n = pull(g, 37), win = t.tut(n, s) ? m.bet * t.pay : 0; ode(g, p, 'rulet', m.bet, win); return { n, win }; },
  'casino.masa'(g, p) { return { el: p.masa ? masaView(p.masa) : null }; }, // yarım kalan ele dönüş
  'casino.dagit'(g, p, m) {
    gir(p, 'yirmibir'); if (p.masa) fail('Önce açık elini bitir'); yatir(g, p, m.bet); const deste = Array.from({ length: 52 }, (_, i) => i); for (let i = 51; i > 0; i--) { const j = pull(g, i + 1); [deste[i], deste[j]] = [deste[j], deste[i]]; }
    p.masa = { bet: m.bet, deste, me: [deste.pop(), deste.pop()], ev: [deste.pop(), deste.pop()] }; return { el: elSay(p.masa.me) === 21 ? kapat(g, p) : masaView(p.masa) };
  },
  'casino.kart'(g, p) { const m = masa(p); m.me.push(m.deste.pop()); return { el: elSay(m.me) >= 21 ? kapat(g, p) : masaView(m) }; },
  'casino.dur'(g, p) { masa(p); return { el: kapat(g, p) }; },
  'casino.cift'(g, p) { const m = masa(p); if (m.me.length !== 2) fail('İki kat yalnız ilk iki kartta olur'); requireMoney(p, m.bet); setMoney(g, p, p.money - m.bet); m.bet *= 2; m.me.push(m.deste.pop()); return { el: kapat(g, p) }; },
};
