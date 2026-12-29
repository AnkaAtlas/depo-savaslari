// Oto Galeri: sıfır arabalar. Renk seç, pistte dene, satın al.
import { h, setText, setAttr, isle, eksik, renkSec } from './ortak.js';
import { fmtMoney } from '../format.js';
import { ozellikler } from './araba.js';
import { GALERI as CARS, CAR_BY_ID, CAR_COLORS, MAX_CARS, TEST_DRIVE_MS } from '../../../../shared/cars.js';

const sn = Math.round(TEST_DRIVE_MS / 1000), SURE = `${Math.floor(sn / 60)} dk ${sn % 60} sn`;
export function galeriApp(ctx, st) {
  const { store } = ctx; st.sel ??= CARS[0].id; st.renk ??= 0; const say = h('span', { class: 'ar-say' });
  const kartlar = CARS.map((c, i) => { const f = h('span', { class: 'fiyat' }), n = h('span', { class: 'ak-satan kes' }), el = h('button', { class: 'araba-kart', type: 'button', onclick: () => { st.sel = c.id; refresh(); } }, ctx.thumb('car', c.id, { color: i % CAR_COLORS.length, hex: CAR_COLORS[i % CAR_COLORS.length].hex }), h('span', { class: 'ak-ad' }, c.name), h('span', { class: 'cins' }, c.cls), h('span', { class: 'ak-alt' }, f, n)); setText(f, fmtMoney(c.price)); return { c, el, n }; });
  const buyuk = ctx.thumb('car', st.sel, null, 'araba-buyuk'), ad = h('h3', { class: 'tabela-yazi' }), cl = h('span', { class: 'cins' }), soz = h('p'), fiyat = h('span', { class: 'fiyat buyuk' }), oz = ozellikler(), rk = renkSec(CAR_COLORS, () => st.renk, (i) => { st.renk = i; refresh(); }, 'Renk');
  const al = isle('', async () => { const c = CAR_BY_ID[st.sel], r = await ctx.act('car.buy', { model: c.id, color: st.renk }); if (r) { ctx.audio.play('cash'); ctx.toast('good', `${c.name} garajında. Garajım'dan yanına çağırabilirsin.`); ctx.tablet.state.garaj.sel = r.id; } });
  const dene = isle('Pistte dene', async () => { if (await ctx.act('car.test', { model: st.sel, color: st.renk })) ctx.windows.closeAll(); }, 'genis'), not = h('p', { class: 'alan-ipucu' }, `Deneme sürüşü ücretsizdir, ${SURE} sürer.`);
  const el = h('div', { class: 'iki-sutun' }, h('div', { class: 'sutun-ana' }, h('div', { class: 'satir ara' }, h('span', { class: 'alan-ad' }, 'Sıfır kilometre arabalar'), say), h('div', { class: 'araba-izgara' }, kartlar.map((k) => k.el))), h('aside', { class: 'ayrinti' }, buyuk, h('div', { class: 'satir ara' }, ad, cl), h('div', null, fiyat), oz.el, rk.el, al, dene, not, soz));
  function refresh() {
    const m = store.me; if (!m) return; const c = CAR_BY_ID[st.sel] ?? CARS[0], e = eksik(ctx, c.price), dolu = m.cars.length >= MAX_CARS, ben = store.players.get(m.id); setText(say, `Garajın ${m.cars.length} / ${MAX_CARS}`);
    for (const k of kartlar) { const n = m.cars.filter((x) => x.model === k.c.id).length; setText(k.n, n ? (n > 1 ? `Sende ${n} tane` : 'Sende var') : ''); setAttr(k.el, 'aria-pressed', k.c.id === c.id ? 'true' : 'false'); }
    buyuk.set(c.id, { color: st.renk, hex: CAR_COLORS[st.renk].hex }); setText(ad, c.name); setText(cl, c.cls); setText(soz, c.desc); setText(fiyat, fmtMoney(c.price)); oz.set(c.id); rk.sync();
    al.set(dolu ? `Garajın dolu (${MAX_CARS} araba)` : e ? `Satın al: ${e}` : `${fmtMoney(c.price)} öde ve al`, dolu || !!e); dene.set('Pistte dene', !!ben?.veh, ben?.veh ? 'Önce arabadan in' : '');
  }
  return { el, refresh, show(o) { if (o.sel) refresh(); } };
}
