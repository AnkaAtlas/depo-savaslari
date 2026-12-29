// Sıralama: çarşının bütün esnafı.
import { h, setText, cls } from './ortak.js';
import { keyed } from '../dom.js';
import { paraGonder } from '../gonder.js';
import { fmtMoney, num, kisaPara } from '../format.js';
import { repLevel } from '../../../../shared/constants.js';
export function siralamaApp(ctx) {
  const { store } = ctx; const ilk = [1, 0, 2].map((i) => { const ad = h('b', { class: 'kes' }), dk = h('span', { class: 'kes' }), v = h('span', { class: 'tabela-yazi sayi' }); return { i, ad, dk, v, el: h('div', { class: `kursu k${i + 1}` }, ad, dk, h('div', null, h('i', { class: 'tabela-yazi' }, i + 1), v)) }; }); const govde = h('tbody');
  const el = h('div', { class: 'sayfa kaydir sr' }, h('div', { class: 'kursuler' }, ilk.map((x) => x.el)), h('section', { class: 'kart' }, h('table', { class: 'tablo' }, h('thead', null, h('tr', null, ['', 'Esnaf', 'Dükkan', 'Ünvan'].map((x) => h('th', null, x)), h('th', { class: 'sag' }, 'Toplam varlık'), h('th', { class: 'sag' }, 'Saygınlık'), h('th', null, 'Durum'), h('th'))), govde), h('p', { class: 'alan-ipucu' }, 'Varlığa para, eşya, dükkan geliştirmeleri, vadeli hesap ve yatırım girer; borç düşülür.')));
  function refresh() {
    const B = store.board, m = store.me; for (const x of ilk) { const r = B[x.i]; x.el.style.visibility = r ? '' : 'hidden'; if (!r) continue; setText(x.ad, r.name); setText(x.dk, r.shop); setText(x.v, kisaPara(r.worth)); cls(x.el, 'ben', r.id === m?.id); }
    keyed(govde, B.map((r, i) => ({ ...r, i })), (r) => r.id, (r) => { const c = [h('td', { class: 'sayi' }), h('td', { class: 'kes', style: 'max-width:12rem' }), h('td', { class: 'kes', style: 'max-width:14rem' }), h('td'), h('td', { class: 'sag' }), h('td', { class: 'sag' }), h('td')]; const git = h('button', { class: 'baglanti', type: 'button', onclick: () => { const s = store.shops.findIndex((x) => x.ownerId === r.id); if (s >= 0) ctx.travel('shop:' + s); } }, 'Dükkanına git'), yolla = h('button', { class: 'baglanti', type: 'button', onclick: () => paraGonder(ctx, r.id) }, 'Para gönder'); yolla.hidden = r.id === store.me?.id; return Object.assign(h('tr', null, c, h('td', { class: 'sag' }, git, ' ', yolla)), { c, git }); }, (tr, r) => { cls(tr, 'ben', r.id === m?.id); [r.i + 1 + '.', r.name, r.shop, repLevel(r.rep).name, fmtMoney(r.worth), num(r.rep), r.online ? 'Oyunda' : 'Çevrimdışı'].forEach((v, i) => setText(tr.c[i], v)); });
  }
  return { el, refresh };
}
