// Dükkan olayları kartı (haraç, hırsız) ve silahçı penceresi. Kurallar sunucuda: shared/olay.js, server/olay.js
import { h, setText, show, cls } from './dom.js';
import { fmtMoney, num, secs } from './format.js';
import { SILAH, SILAHLAR } from '../../../shared/olay.js';

export function createOlay(ctx) {
  const { store, net } = ctx; let mesgul = false, vurAt = 0;
  const bas = h('h3', { class: 'tabela-yazi' }), yazi = h('p'), sn = h('b', { class: 'sayac' }); const tus = (t, k, c, fn) => h('button', { class: 'btn kucuk ' + c, type: 'button', onclick: fn }, t, h('kbd', { class: 'tus' }, k));
  const ode = h('span'), odeB = h('button', { class: 'btn ana kucuk', type: 'button', onclick: () => cevap(true) }, ode, h('kbd', { class: 'tus' }, 'O')), redB = tus('Verme', 'R', 'koyu', () => cevap(false)), donB = tus('Dükkana dön', 'U', 'ana', () => ctx.travel('shop:' + store.olay?.shop)), vurB = tus('Kovala', 'F', 'koyu', () => vur());
  const el = h('section', { class: 'olay', hidden: true, role: 'status', 'aria-live': 'polite' }, h('div', { class: 'olay-bas' }, bas, sn), yazi, h('div', { class: 'satir' }, odeB, redB, donB, vurB)); ctx.root.append(el);
  const benim = () => store.olay?.pid === store.me?.id;
  async function cevap(o) { if (mesgul || !benim() || store.olay.faz !== 'istiyor') return; mesgul = true; const r = await ctx.act('olay.cevap', { ode: o }); mesgul = false; if (r) ctx.audio.play(o ? 'cash' : 'tap'); }
  async function vur() {
    const s = SILAH[store.me.silah?.elde] ?? SILAHLAR[0]; if (store.olay?.tur !== 'baskin') return ctx.toast('info', `${s.ad} elinde. Yalnız dükkana gelen hırsızlara işler.`); const t = performance.now(); if (t < vurAt) return; vurAt = t + s.bekle;
    ctx.bus.emit('emote', { e: 'bid' }); ctx.audio.play('tap'); const r = await ctx.act('olay.vur'); if (r && !r.vurdu) setText(yazi, `Yakında hırsız yok. ${s.ad} ${num(s.menzil, s.menzil % 1 ? 1 : 0)} metreye yetişir.`); else if (r) ctx.audio.play('reveal');
  }
  function draw() {
    const o = store.olay, b = benim(), goster = !!o && store.ready && (o.tur === 'baskin' ? o.faz !== 'geliyor' || b || ctx.zone === 'shop:' + o.shop : b && o.faz !== 'gidiyor'); show(el, goster); if (!goster) return; const ad = store.shops[o.shop]?.name || 'Dükkan', isti = o.faz === 'istiyor';
    cls(el, 'baskin', o.tur === 'baskin'); show(odeB, isti && b); show(redB, isti && b); show(donB, ctx.zone !== 'shop:' + o.shop); show(vurB, o.tur === 'baskin'); show(sn, isti);
    if (o.tur === 'baskin') { setText(bas, b ? 'Dükkanına hırsız girdi!' : `${ad} soyuluyor`); setText(yazi, o.faz === 'geliyor' ? 'Hırsızlar yolda. Dükkanına dön.' : `${o.kalan} hırsız içeride${o.calinan ? `, ${o.calinan} eşya ellerinde` : ''}. Kovalarsan bırakırlar.`); }
    else { setText(bas, isti ? 'Senden para istiyorlar' : 'İki adam dükkanına geliyor'); setText(yazi, isti ? `${fmtMoney(o.tutar)} istiyorlar. Vermezsen birkaç dakika sonra yine gelirler ve raflara dadanırlar.` : 'Ne istediklerini birazdan söylerler.'); setText(ode, `${fmtMoney(o.tutar)} ver`); odeB.disabled = ctx.free() < o.tutar; }
    tick();
  }
  function tick() { const o = store.olay; if (!el.hidden && o?.endsAt) setText(sn, `${secs(o.endsAt - net.serverNow())} sn`); }
  store.on('olay', (o, eski) => { if (o && o.id !== eski?.id && o.pid === store.me?.id) ctx.audio.play('notify'); if (o?.faz === 'istiyor' && eski?.faz !== 'istiyor' && benim()) ctx.audio.play('outbid'); draw(); }); store.on('ready', draw); store.on('me', (p) => { if ('money' in p) draw(); }); ctx.bus.on('zone', () => queueMicrotask(draw));
  return { draw, tick, vur, key(k) { if (k === 'f' && !ctx.drive?.driving) { vur(); return true; } if (!benim() || store.olay.faz !== 'istiyor' || (k === 'r' && ctx.drive?.driving)) return false; if (k === 'o') { cevap(true); return true; } if (k === 'r') { cevap(false); return true; } return false; } };
}

export function silahci(ctx) {
  const { store } = ctx; const satir = SILAHLAR.map((s) => { const y = h('span'), b = h('button', { class: 'btn', type: 'button', onclick: async () => { b.disabled = true; const v = store.me.silah.var.includes(s.id); if (await ctx.act(v ? 'silah.sec' : 'silah.al', { id: s.id })) { ctx.audio.play(v ? 'tap' : 'cash'); if (!v) ctx.toast('good', `${s.ad} senin`); } refresh(); } }, y);
    const cubuk = (ad, v, mx) => h('span', { class: 'sl-ol' }, ad, h('i', { style: `--v:${Math.max(6, v / mx * 100)}%` })); return { s, y, b, el: h('div', { class: 'sl' }, h('div', null, h('b', null, s.ad), h('p', { class: 'alan-ipucu' }, s.not)), h('div', { class: 'sl-oz' }, cubuk('Menzil', s.menzil, 20), cubuk('Korkutma', s.guc, 4), cubuk('Hız', 1000 / s.bekle, 1000 / 700)), b) }; });
  function refresh() { const m = store.me; for (const r of satir) { const v = m.silah.var.includes(r.s.id), e = m.silah.elde === r.s.id, az = r.s.fiyat - ctx.free(); setText(r.y, e ? 'Elinde' : v ? 'Eline al' : fmtMoney(r.s.fiyat)); cls(r.b, 'ana', !v); r.b.disabled = e || (!v && az > 0); r.b.title = !v && az > 0 ? `${fmtMoney(az)} eksik` : ''; cls(r.el, 'elde', e); } }
  ctx.windows.open({ id: 'silahci', title: 'Silahçı', icon: 'kilit', size: 'ort2', comp: { el: h('div', { class: 'dolgu' }, h('p', null, 'Hepsi korkutmak için: kimse yaralanmaz, oyunculara işlemez. Dükkanına hırsız girince F ile kullanırsın.'), h('div', { class: 'is-liste' }, satir.map((r) => r.el))), refresh } });
}
