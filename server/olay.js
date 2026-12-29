// Dükkan olayları. Aynı anda tek olay olur; dükkan sahibi oyunda değilse olay başlamaz, ayrılırsa zararsız biter.
import { ANIM, KORUMA } from '../shared/constants.js';
import { fmtMoney, roundPrice } from '../shared/economy.js';
import { SHOP_SLOTS, pathFromShop, pathInShop, pathToShop, shopRot, spawnsFor } from '../shared/layout.js';
import { CESARET, OLAY, SILAH, SILAHCI } from '../shared/olay.js';
import { fail, key } from './check.js';
import { addRep, apparentValue, itemName, note, requireMoney, setMoney, systemChat, toast, touch, touchShop } from './core.js';
import { createRng } from './rng.js';

const IC = [[-0.7, -5.2], [0.7, -5.2], [0, -4]], KAPI = [0, -1.2];
const SOZ = {
  iste: (t) => `Güzel dükkan. ${t} ver, başına bir şey gelmesin.`, odedi: ['Akıllı esnaf. Hayırlı işler.', 'Seninle iş yapılır.'],
  red: ['Öyle mi? Sonra yine geleceğiz.', 'Bu iş burada bitmedi, yine geliriz.'], geldik: ['Demiştik, yine geldik!', 'Raflarda ne var ne yok?'], kac: ['Tamam tamam, gidiyoruz!', 'Aman, bu dükkana bulaşılmaz!', 'Kaçın!'], kapti: ['Bunu aldım!', 'Hadi eyvallah!'], bos: ['Burada alınacak bir şey yok.'],
};
const r2 = (v) => Math.round(v * 100) / 100, len = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
export const freshArms = () => ({ silah: { var: ['supurge'], elde: 'supurge' } });
export const readArms = (o) => { const v = new Set(['supurge', ...(Array.isArray(o?.silah?.var) ? o.silah.var.filter((k) => typeof k === 'string' && Object.hasOwn(SILAH, k)) : [])]); return { silah: { var: [...v], elde: v.has(o?.silah?.elde) ? o.silah.elde : 'supurge' } }; };
export function initOlay(g) { g.olay = null; g.olayRng = createRng(g.config.marketSeed); g.olaySonra = 0; g.tehdit = new Map(); g.olaySeq = 1; }

export const adamView = (m) => ({ id: m.id, shop: m.shop, seed: m.seed, path: m.path, t0: m.t0, speed: m.speed, anim: m.anim, face: m.face, ad: m.ad });
export const olayView = (g) => { const o = g.olay; return o && { id: o.id, tur: o.tur, faz: o.faz, shop: o.shop, pid: o.pid, tutar: o.tutar, endsAt: o.endsAt, kalan: o.men.filter((m) => m.st !== 'kac').length, calinan: o.men.filter((m) => m.item).length }; };
export const adamlar = (g) => g.olay ? g.olay.men.map(adamView) : [];
// Hırsızın elindeki eşya: kayıt o an yazılırsa kaybolmasın
export const eldeki = (g, p) => g.olay?.pid === p.id ? g.olay.men.filter((m) => m.item).map((m) => m.item) : [];
const send = (g) => g.net.broadcast({ t: 'olay', olay: olayView(g) });
const de = (g, m, s) => g.net.broadcast({ t: 'custSay', id: m.id, icon: 'kizgin', text: Array.isArray(s) ? g.olayRng.pick(s) : s, uzun: true });

function yuru(g, m, path, st, speed, anim = ANIM.idle, face = null) {
  Object.assign(m, { path: path.map(([x, z]) => [r2(x), r2(z)]), t0: g.now(), speed, anim, face: face === null ? null : r2(face), st }); m.wakeAt = m.t0 + len(m.path) / speed * 1000; g.net.broadcast({ t: 'cust', c: adamView(m) });
}
export function yeri(m, now) { let d = Math.max(0, (now - m.t0) / 1000 * m.speed); const P = m.path; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dz); if (d <= L) return [P[i - 1][0] + dx * (L ? d / L : 0), P[i - 1][1] + dz * (L ? d / L : 0)]; d -= L; } return P[P.length - 1]; }
function kac(g, m, hiz = 4.6) { // içeride neredeyse oradan kapıya, sonra sokağa
  const [x, z] = yeri(m, g.now()), cikis = pathFromShop(m.shop, spawnsFor(m.shop)[0]); yuru(g, m, m.ic ? [[x, z], ...cikis] : [[x, z], cikis.at(-1)], 'kac', hiz);
}

export function baslat(g, p, tur) {
  const rng = g.olayRng, shop = p.shopId, n = tur === 'harac' ? 2 : OLAY.hirsiz, yer = spawnsFor(shop).slice(0, 2); g.tehdit.delete(p.id);
  const o = g.olay = { id: 'o' + g.olaySeq, tur, faz: 'geliyor', shop, pid: p.id, tutar: tur === 'harac' ? roundPrice(Math.max(100, Math.min(4000, p.money * 0.08))) : 0, endsAt: null, men: [], calinan: 0 };
  for (let i = 0; i < n; i++) { const m = { id: 'h' + g.olaySeq++, shop, seed: rng.int(1, 1e9), ad: tur === 'harac' ? 'Haraççı' : 'Hırsız', cesaret: CESARET, item: null, ic: false }; o.men.push(m); const s = yer[i % yer.length]; yuru(g, m, [...pathToShop([s[0] + i * 0.8, s[1]], shop), ...pathInShop(shop, KAPI, IC[i])], 'gel', tur === 'harac' ? 1.7 : 2.4 - i * 0.15, ANIM.idle, shopRot(shop, Math.PI)); }
  send(g); if (tur === 'baskin') { toast(g, p, 'bad', 'Dükkanına hırsızlar geliyor! U ile dükkana dön, F ile savun.'); systemChat(g, `${p.shopName} dükkanına hırsızlar geliyor! Yardım etmek isteyen F ile kovalayabilir.`); } else toast(g, p, 'info', 'Dükkanına iki tuhaf adam geliyor.');
  return o;
}
function geriVer(g, p, m) { if (!m.item) return; if (p) { p.inv.push(m.item); touch(g, p, 'inv'); } m.item = null; }
function bitir(g) { for (const m of g.olay.men) if (!m.gitti) g.net.broadcast({ t: 'custDel', id: m.id }); g.olay = null; send(g); }

// Hırsız: boş olmayan bir yuvaya gider (ucuz yarıdan seçer), bekler, kapar, kaçar
function hedef(g, p, o, m) {
  const dolu = Object.keys(p.slots).filter((k) => !g.holds.has(p.slots[k].item.uid) && !o.men.some((x) => x !== m && x.slot === k && x.st === 'git')).sort((a, b) => apparentValue(p.slots[a].item) - apparentValue(p.slots[b].item));
  if (!dolu.length) { de(g, m, SOZ.bos); kac(g, m, 2.6); return; }
  m.slot = g.olayRng.pick(dolu.slice(0, Math.max(1, Math.ceil(dolu.length / 2)))); const s = SHOP_SLOTS[m.slot], i = o.men.indexOf(m); yuru(g, m, pathInShop(m.shop, IC[i], s.stand), 'git', 2, ANIM.think, shopRot(m.shop, Math.atan2(s.pos[0] - s.stand[0], s.pos[2] - s.stand[1]))); m.wakeAt += OLAY.kapMs;
}
function adam(g, p, o, m, now) {
  if (m.gitti || now < m.wakeAt) return;
  if (m.st === 'gel') { m.ic = true; if (o.tur === 'baskin') { if (m === o.men[0]) de(g, m, SOZ.geldik); hedef(g, p, o, m); } else m.st = 'bekle'; }
  else if (m.st === 'git') { const s = p.slots[m.slot]; if (s && !g.holds.has(s.item.uid)) { delete p.slots[m.slot]; m.item = s.item; touchShop(g, p); de(g, m, SOZ.kapti); kac(g, m, 3.4); send(g); } else hedef(g, p, o, m); }
  else if (m.st === 'kac') { m.gitti = true; g.net.broadcast({ t: 'custDel', id: m.id }); if (m.item) { o.calinan++; note(g, p, 'biz', `${itemName(m.item)} çalındı`); m.item = null; } }
}
// guc kadar korkutur; cesareti biten hırsız elindekini bırakıp kaçar
function kovala(g, o, m, guc, by, silah) {
  m.cesaret -= guc; g.net.broadcast({ t: 'vurus', id: m.id, by, silah, kacti: m.cesaret <= 0 }); if (m.cesaret > 0) return;
  const sahip = g.players.get(o.pid), n = m.item; geriVer(g, sahip, m); if (n) toast(g, sahip, 'good', `${itemName(n)} geri alındı, stok odanda`); de(g, m, SOZ.kac); kac(g, m); send(g);
}
export function tickOlay(g) {
  const now = g.now(), o = g.olay;
  if (o) {
    const p = g.players.get(o.pid); if (!p?.online) { for (const m of o.men) geriVer(g, p, m); bitir(g); return; }
    for (const m of o.men) adam(g, p, o, m, now);
    if (o.tur === 'baskin' && p.koruma && now >= (o.korumaT ?? 0)) { const m = o.men.find((x) => x.ic && !x.gitti && x.cesaret > 0); if (m) { o.korumaT = now + KORUMA.bekle; kovala(g, o, m, KORUMA.guc, 'koruma:' + o.shop, 'koruma'); } }
    if (o.tur === 'harac') {
      if (o.faz === 'geliyor' && o.men.every((m) => m.st === 'bekle')) { o.faz = 'istiyor'; o.endsAt = now + OLAY.cevapMs; de(g, o.men[0], SOZ.iste(fmtMoney(o.tutar))); send(g); }
      else if (o.faz === 'istiyor' && now >= o.endsAt) cevap(g, p, false);
    } else if (o.faz === 'geliyor' && o.men.some((m) => m.st !== 'gel')) { o.faz = 'baskin'; send(g); }
    if (o.men.every((m) => m.gitti)) {
      if (o.tur === 'baskin') { if (o.calinan) toast(g, p, 'bad', `Hırsızlar ${o.calinan} eşyayla kaçtı. Silahçıdan bir şey almanın zamanı.`); else { setMoney(g, p, p.money + OLAY.odul); addRep(g, p, OLAY.sayginlik); note(g, p, 'biz', 'Esnaf dayanışma ödülü', OLAY.odul); toast(g, p, 'money', `Dükkanını savundun! Esnaf ${fmtMoney(OLAY.odul)} ödül topladı.`); } }
      bitir(g);
    }
    return;
  }
  for (const [id, at] of g.tehdit) if (now >= at) { g.tehdit.delete(id); const p = g.players.get(id); if (p?.online) { baslat(g, p, 'baskin'); return; } }
  if (!g.config.olaylar) return;
  if (!g.olaySonra) g.olaySonra = now + g.olayRng.range(...OLAY.ara); if (now < g.olaySonra) return; g.olaySonra = now + g.olayRng.range(...OLAY.ara);
  // Yeni başlayanlara ve parası olmayanlara dokunulmaz
  const adaylar = [...g.players.values()].filter((p) => p.online && p.mins >= 720 && !g.tehdit.has(p.id)); if (!adaylar.length) return;
  const p = g.olayRng.pick(adaylar), dolu = Object.keys(p.slots).length >= 3; if (dolu && g.olayRng.chance(0.3)) baslat(g, p, 'baskin'); else if (p.money >= 300) baslat(g, p, 'harac');
}
function cevap(g, p, ode) {
  const o = g.olay; if (ode) { requireMoney(p, o.tutar); setMoney(g, p, p.money - o.tutar); note(g, p, 'biz', 'Haraç', -o.tutar); }
  o.faz = 'gidiyor'; o.endsAt = null; de(g, o.men[0], ode ? SOZ.odedi : SOZ.red); for (const m of o.men) kac(g, m, 1.8); send(g);
  if (!ode) { g.tehdit.set(p.id, g.now() + g.olayRng.range(...OLAY.donus)); toast(g, p, 'info', 'Para vermedin. Birkaç dakika içinde yine gelirler, hazırlıklı ol.'); }
}
const elde = (p) => SILAH[p.silah.elde] ?? SILAH.supurge;
export const olayHandlers = {
  'olay.cevap'(g, p, m) { const o = g.olay; if (o?.pid !== p.id || o.faz !== 'istiyor') fail('Şu an senden para isteyen yok'); if (typeof m.ode !== 'boolean') fail('Seçim geçersiz'); cevap(g, p, m.ode); },
  // Yalnız hırsızlar hedeftir: istemciden hedef alınmaz, oyuncuya vurmanın yolu yoktur
  'olay.vur'(g, p) {
    const now = g.now(), s = elde(p), o = g.olay; if (p.veh) fail('Arabadayken olmaz'); if (now < (p.vurAt || 0)) return { vurdu: false }; p.vurAt = now + s.bekle; if (o?.tur !== 'baskin') return { vurdu: false };
    let en = null, d = s.menzil; for (const m of o.men) { if (m.gitti || (m.cesaret <= 0)) continue; const [x, z] = yeri(m, now), e = Math.hypot(p.p[0] - x, p.p[2] - z); if (e <= d) { d = e; en = m; } } if (!en) return { vurdu: false };
    kovala(g, o, en, s.guc, p.id, s.id); return { vurdu: true };
  },
  'silah.al'(g, p, m) {
    const s = SILAH[key(SILAH, m.id, 'Silah')]; if (Math.hypot(p.p[0] - SILAHCI[0], p.p[2] - SILAHCI[1]) > 9) fail('Silahçıya yaklaşmalısın'); if (p.silah.var.includes(s.id)) fail('Bu sende var');
    requireMoney(p, s.fiyat); setMoney(g, p, p.money - s.fiyat); note(g, p, 'buy', `Silahçı: ${s.ad}`, -s.fiyat); p.silah = { var: [...p.silah.var, s.id], elde: s.id }; touch(g, p, 'silah');
  },
  'silah.sec'(g, p, m) { const id = key(SILAH, m.id, 'Silah'); if (!p.silah.var.includes(id)) fail('Bu sende yok'); p.silah = { ...p.silah, elde: id }; touch(g, p, 'silah'); },
};
