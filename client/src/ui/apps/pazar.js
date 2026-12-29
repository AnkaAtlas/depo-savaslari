// Araba Pazarı: ikinci el ilanlar. Durum ve km yazar; iyi fiyatı bulmak oyuncuya kalır.
import { h, setText, setAttr, show, cls, bilgi, bos, isle, eksik, secim } from './ortak.js';
import { keyed } from '../dom.js';
import { fmtMoney } from '../format.js';
import { ozellikler, durum } from './araba.js';
import { CAR_BY_ID, CAR_COLORS, MAX_CARS, repairCarCost } from '../../../../shared/cars.js';

export function pazarApp(ctx, st) {
  const { store } = ctx; st.sira ??= 'fiyat'; const sira = secim([['fiyat', 'Fiyat'], ['km', 'Km'], ['cond', 'Durum']], () => st.sira, (v) => { st.sira = v; refresh(); }); const say = h('span', { class: 'ar-say' }); const izgara = h('div', { class: 'araba-izgara genis' }), yok = bos('Pazarda araba kalmadı', 'Yeni ilanlar oyun içinde birkaç saatte bir gelir.');
  const buyuk = ctx.thumb('car', 'minik', null, 'araba-buyuk'), ad = h('h3', { class: 'tabela-yazi' }), cl = h('span', { class: 'cins' }), soz = h('blockquote', { class: 'ilan-soz' }), oz = ozellikler(); const dl = bilgi([['satan', 'Satan'], ['renk', 'Rengi'], ['durum', 'Durumu'], ['km', 'Kilometresi'], ['onar', 'Tam onarımı'], ['sifir', 'Galerideki sıfırı']]); const fiyat = h('span', { class: 'fiyat buyuk' });
  const al = isle('', async () => { const r = store.used.find((x) => x.id === st.sel); if (!r) return; const y = await ctx.act('used.buy', { id: r.id, price: r.price }); if (y) { ctx.audio.play('cash'); ctx.toast('good', `${CAR_BY_ID[r.model].name} senin, garajına girdi`); ctx.tablet.state.garaj.sel = r.id; } }); const senin = h('button', { class: 'btn genis', type: 'button', onclick: () => ctx.tablet.open('garaj', { sel: st.sel }) }, 'Senin ilanın, garajda düzenle');
  const yan = h('aside', { class: 'ayrinti' }, buyuk, h('div', { class: 'satir ara' }, ad, cl), h('div', null, fiyat), al, senin, soz, dl.el, oz.el); const el = h('div', { class: 'iki-sutun' }, h('div', { class: 'sutun-ana' }, h('div', { class: 'satir' }, h('span', { class: 'alan-ad' }, 'Sırala'), sira.el, say), izgara, yok), yan);
  function refresh() {
    const m = store.me; if (!m) return; sira.sync(); const rows = [...store.used].sort((a, b) => (st.sira === 'cond' ? b.cond - a.cond : a[st.sira] - b[st.sira]) || a.spot - b.spot); setText(say, `${rows.length} ilan`); show(yok, !rows.length); show(yan, rows.length); if (!rows.some((r) => r.id === st.sel)) st.sel = rows[0]?.id;
    keyed(izgara, rows, (r) => r.id, (r) => { const d = durum(), f = h('span', { class: 'fiyat' }), s = h('span', { class: 'ak-satan kes' }); const e = h('button', { class: 'araba-kart', type: 'button', onclick: () => { st.sel = r.id; refresh(); } }, ctx.thumb('car', r.model, { color: r.color, hex: CAR_COLORS[r.color].hex }), h('span', { class: 'ak-ad' }, CAR_BY_ID[r.model].name), d.el, h('span', { class: 'ak-alt' }, f, s)); return Object.assign(e, { d, f, s }); }, (e, r) => { e.d.set(r.cond, r.km); setText(e.f, fmtMoney(r.price)); setText(e.s, r.seller === m.id ? 'Senin ilanın' : r.seller ? r.sellerName : ''); cls(e, 'benim', r.seller === m.id); setAttr(e, 'aria-pressed', r.id === st.sel ? 'true' : 'false'); });
    const r = rows.find((x) => x.id === st.sel); if (!r) return; const c = CAR_BY_ID[r.model], ben = r.seller === m.id, e = eksik(ctx, r.price), dolu = m.cars.length >= MAX_CARS, on = repairCarCost(r); buyuk.set(r.model, { color: r.color, hex: CAR_COLORS[r.color].hex }); setText(ad, c.name); setText(cl, c.cls); setText(soz, r.ad); setText(fiyat, fmtMoney(r.price)); oz.set(r.model);
    dl.set({ satan: ben ? 'Sen' : r.seller ? `${r.sellerName} (oyuncu)` : r.sellerName, renk: CAR_COLORS[r.color].name, durum: `%${Math.round(r.cond)}`, km: `${r.km.toLocaleString('tr-TR')} km`, onar: on ? fmtMoney(on) : 'Gerekmiyor', sifir: fmtMoney(c.price) }); show(al, !ben); show(senin, ben); al.set(dolu ? `Garajın dolu (${MAX_CARS} araba)` : e ? `Satın al: ${e}` : `${fmtMoney(r.price)} öde ve al`, dolu || !!e);
  }
  return { el, refresh };
}
