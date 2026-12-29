// Çatışma alanı ve poligon göstergesi, tek ateş düğmesi (sol tık ya da F). Kurallar sunucuda: server/arena.js
import { h, setText, show, cls } from './dom.js';
import { num, secs } from './format.js';
import { SILAH, SILAHLAR } from '../../../shared/olay.js';
import { ATIS, CAN } from '../../../shared/eglence.js';

export function createSavas(ctx) {
  const { store, net, bus } = ctx; let sonra = 0, tur = null;
  const bas = h('h3', { class: 'tabela-yazi' }), sag = h('b', { class: 'tabela-yazi sayi' }), can = h('i'), cubuk = h('div', { class: 'sv-can' }, can), yazi = h('p'); const hy = h('span'), hasB = h('button', { class: 'btn kucuk ana', type: 'button', onclick: () => hasar() }, hy, h('kbd', { class: 'tus' }, 'H'));
  const el = h('section', { class: 'savas', hidden: true, 'aria-label': 'Çatışma ve poligon' }, h('div', { class: 'olay-bas' }, bas, sag), cubuk, yazi, h('div', { class: 'satir' }, hasB)); ctx.root.append(el);
  const elde = () => SILAH[store.me?.silah?.elde] ?? SILAHLAR[0], arena = () => ctx.zone === 'arena', poligon = () => ctx.zone === 'poligon';
  async function hasar(on = !store.me.hasar) { if (await ctx.act('hasar.set', { on })) ctx.toast(on ? 'good' : 'info', on ? 'Hasar açık: çatışma alanında vurabilir ve vurulabilirsin' : 'Hasar kapalı: sana kimse işlemez'); }
  // true: ateş buraya aitti
  function ates() {
    if (!store.ready || ctx.windows.count || ctx.drive?.driving) return false; const now = performance.now();
    if (poligon()) { if (!tur) { ctx.toast('info', 'Atış çizgisinde E ile turu başlat.'); return true; } if (now < sonra) return true; sonra = now + ATIS.bekle; const q = { tur: 'poligon', id: null }; bus.emit('nisan', q); ctx.audio.play('tap'); net.request('poligon.vur', { id: q.id }).then((r) => r.vurdu && ctx.audio.play('coin')).catch(() => {}); return true; }
    if (!arena()) return false; if (!store.me.hasar) { ctx.toast('info', 'Önce hasarı aç: H'); return true; } if (now < sonra) return true; const s = elde(), q = { tur: 'arena', id: null, menzil: s.menzil }; sonra = now + s.bekle; bus.emit('nisan', q); bus.emit('emote', { e: 'bid' }); ctx.audio.play('tap');
    net.request('arena.vur', { hedef: q.id }).then((r) => r.vurdu && ctx.audio.play('reveal')).catch((e) => ctx.toast('bad', e.message)); return true;
  }
  function draw() {
    const m = store.me, a = arena(), p = poligon() && !!tur; show(el, store.ready && m && (a || p)); if (!m || !(a || p)) return; show(cubuk, a); show(hasB, a);
    if (a) { const v = m.arena ?? { can: CAN, vur: 0, dus: 0 }; setText(bas, 'Çatışma Alanı'); setText(sag, m.hasar ? `${v.can}` : 'Kapalı'); can.style.transform = `scaleX(${m.hasar ? v.can / CAN : 0})`; setText(yazi, m.hasar ? `${elde().ad}, ${num(elde().menzil, elde().menzil % 1 ? 1 : 0)} m. Elediğin ${v.vur}, elendiğin ${v.dus}. Sol tık ya da F ile ateş et.` : 'Hasar kapalı: seyircisin, sana da kimse işlemez.'); setText(hy, m.hasar ? 'Hasarı kapat' : 'Hasarı aç, katıl'); cls(hasB, 'ana', !m.hasar); }
    else { setText(bas, 'Poligon'); setText(sag, `${tur.skor} puan`); tick(); }
  }
  function tick() { if (!el.hidden && tur && poligon()) setText(yazi, `${secs(tur.bitis - net.serverNow())} sn kaldı. Rekorun ${store.me.atis?.en ?? 0}. Hedefe bak, sol tık ya da F.`); }
  store.on('poligon', (m) => { tur = m.tur; draw(); }); store.on('me', (p) => { if ('arena' in p || 'hasar' in p || 'silah' in p || 'atis' in p) draw(); }); store.on('ready', () => { tur = null; draw(); }); bus.on('zone', () => queueMicrotask(draw)); // ctx.zone önce güncellensin
  store.on('vurus', (m) => { if (m.id === store.me?.id) { ctx.audio.play('error'); el.classList.remove('sars'); void el.offsetWidth; el.classList.add('sars'); } }); bus.on('ates', () => ates() || (store.olay?.tur === 'baskin' && ctx.olay.vur()));
  return { ates, hasar, draw, tick, key(k) { if (k === 'f') return ates(); if (k === 'h' && arena()) { hasar(); return true; } return false; } };
}
