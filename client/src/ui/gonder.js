// Başka oyuncuya para gönderme penceresi
import { h } from './dom.js';
import { fmtMoney } from './format.js';
import { tutar } from './apps/ortak.js';

export function paraGonder(ctx, to) {
  const ad = ctx.store.board.find((r) => r.id === to)?.name ?? ctx.store.players.get(to)?.name; if (!ad) return; const T = tutar({ min: 1, label: 'Ne kadar?', onChange: () => yaz() }), y = h('span'), b = h('button', { class: 'btn ana genis', type: 'button', onclick: async () => { const n = T.value; if (!T.ok) return; b.disabled = true; const r = await ctx.act('para.gonder', { to, amount: n }); b.disabled = false; if (r) { ctx.audio.play('coin'); ctx.toast('good', `${ad} oyuncusuna ${fmtMoney(n)} gönderdin`); ctx.windows.closeId('gonder'); } } }, y);
  const yaz = () => { y.textContent = T.ok ? `${fmtMoney(T.value)} gönder` : 'Tutar yaz'; b.disabled = !T.ok; }; const refresh = () => { T.setMax(ctx.free()); yaz(); };
  T.set(Math.min(100, Math.max(1, ctx.free()))); ctx.windows.open({ id: 'gonder', title: `${ad} için para`, icon: 'kasa', comp: { el: h('div', { class: 'dolgu' }, h('p', null, 'Para hemen karşı tarafa geçer, geri alınmaz.'), T.el, b), refresh } });
}
