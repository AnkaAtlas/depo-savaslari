// Yatırım: altı araç, 72 saatlik grafik, alış satış, portföy, haberler.
import { h, setText, show, bos, tutar, isle, ozet, secim, subede, isaretli } from './ortak.js';
import { keyed } from '../dom.js';
import { icon } from '../icons.js';
import { fmtMoney, num } from '../format.js';
import { fiyatGrafik, kivilcim, fiyatYaz } from './grafik.js';
import { ASSETS, ASSET_BY_ID, TRADE_FEE, TRADE_MIN, HOLD_CAP } from '../../../../shared/bank.js';

const yuzde = (v) => `${v < 0 ? '−' : '+'}%${num(Math.abs(v * 100), Math.abs(v) < 0.1 ? 1 : 0)}`; const ton = (v) => (v > 0.0005 ? 'ton-good' : v < -0.0005 ? 'ton-bad' : '');
const adet = (q) => num(q, q >= 1000 ? 0 : q >= 10 ? 1 : 3);
export function yatirimApp(ctx, st) {
  const { store } = ctx; st.sel ??= 'altin'; st.yon ??= 'al'; st.pay ??= 100; const F = () => (subede(ctx) ? 0 : TRADE_FEE);
  const oz = ozet([['deger', 'Portföyünün değeri'], ['maliyet', 'Yatırdığın'], ['kar', 'Kâr ya da zarar']], h('p', { class: 'oz-not' })); const ozNot = oz.el.querySelector('.oz-not');
  const satirlar = ASSETS.map((a) => { const kv = kivilcim(), f = h('b', { class: 'sayi' }), d = h('span', { class: 'sayi' }), sah = h('span', { class: 'ya-sahip sayi' }); const b = h('button', { class: 'ya-satir', type: 'button', onclick: () => { st.sel = a.id; refresh(); } }, h('span', { class: 'ya-ad' }, h('b', null, a.name), sah), kv, h('span', { class: 'ya-f' }, f, d)); return { a, b, kv, f, d, sah }; });
  const ad = h('h3', { class: 'tabela-yazi' }), acik = h('p', { class: 'alan-ipucu' }), fiyat = h('b', { class: 'tabela-yazi sayi' }), fark = h('span', { class: 'sayi' }); const gr = fiyatGrafik(); const haberler = h('div', { class: 'ya-haberler' }), haberYok = h('p', { class: 'alan-ipucu' }, 'Piyasada bu saatlerde haber yok.');
  // Al / sat
  const yon = secim([['al', 'Al'], ['sat', 'Sat']], () => st.yon, (v) => { st.yon = v; refresh(); }, 'esit'); const aT = tutar({ min: TRADE_MIN, step: 50, label: 'Yatırılacak tutar', onChange: () => islemYaz() }); const aNot = h('p', { class: 'alan-ipucu' });
  const aB = isle('Al', async () => { const n = aT.value, r = await ctx.act('bank.buy', { asset: st.sel, spend: n }); if (r) { ctx.audio.play('coin'); ctx.toast('good', `${ASSET_BY_ID[st.sel].name}: ${fmtMoney(n)} yatırdın`); } }); const al = h('div', { class: 'kart-ic' }, aT.el, aNot, aB);
  const ray = h('input', { type: 'range', min: 1, max: 100, step: 1, 'aria-label': 'Satılacak pay', oninput: () => { st.pay = +ray.value; islemYaz(); } }), payY = h('b', { class: 'sayi' }), hizli = [25, 50, 100].map((p) => h('button', { class: 'btn kucuk', type: 'button', onclick: () => { st.pay = p; ray.value = p; islemYaz(); } }, p === 100 ? 'Hepsi' : '%' + p)); const sNot = h('p', { class: 'alan-ipucu' });
  const sB = isle('Sat', async () => { const r = await ctx.act('bank.sell', { asset: st.sel, pct: st.pay }); if (r) { ctx.audio.play('cash'); ctx.toast('money', `${ASSET_BY_ID[st.sel].name} satıldı: ${fmtMoney(r.total)}`); } }); const sat = h('div', { class: 'kart-ic' }, h('div', { class: 'satir ara' }, h('span', { class: 'alan-ad' }, 'Satılacak pay'), payY), ray, h('div', { class: 'satir' }, hizli), sNot, sB), satYok = bos('Elinde bu araçtan yok', 'Önce biraz alman gerekir.');
  const el = h('div', { class: 'ya' }, oz.el, h('div', { class: 'ya-liste' }, satirlar.map((x) => x.b)), h('div', { class: 'ya-orta' }, h('div', { class: 'ya-bas' }, h('div', null, ad, acik), h('div', { class: 'ya-fiyat' }, fiyat, fark)), gr.el, h('h3', { class: 'tabela-yazi' }, 'Haberler'), haberler, haberYok), h('aside', { class: 'ayrinti' }, yon.el, al, sat, satYok));
  const degis = (h2) => { const a = h2[Math.max(0, h2.length - 25)], b = h2.at(-1); return a ? b / a - 1 : 0; };
  function islemYaz() {
    const m = store.me, A = store.assets; if (!m || !A) return; const p = A.p[st.sel], fee = F(), v = aT.value, k = Math.ceil(v * fee);
    setText(aNot, aT.ok ? `Yaklaşık ${adet((v - k) / p)} adet. ${fee ? `Komisyon ${fmtMoney(k)}` : 'Şubedesin, komisyon yok'}.` : `En az ${fmtMoney(TRADE_MIN)} yatırılır.`); aB.set(aT.max < TRADE_MIN ? 'Paran yetmiyor' : aT.ok ? `${fmtMoney(v)} yatır` : 'Tutarı düzelt', !aT.ok || aT.max < TRADE_MIN);
    const x = m.bank.hold[st.sel]; if (!x) return; ray.style.setProperty('--dolu', st.pay + '%'); setText(payY, `%${st.pay}`); const q = x.qty * st.pay / 100, br = Math.floor(q * p), kr = Math.ceil(br * fee), g = br - kr, kar = g - Math.round(x.cost * st.pay / 100); sNot.replaceChildren(`${adet(q)} adet, eline ${fmtMoney(g)} geçer. ${fee ? `Komisyon ${fmtMoney(kr)}.` : 'Şubedesin, komisyon yok.'} `, h('b', { class: kar < 0 ? 'ton-bad' : 'ton-good' }, kar < 0 ? `Bu satışta ${fmtMoney(-kar)} zarar.` : `Bu satışta ${fmtMoney(kar)} kâr.`)); sB.set(st.pay === 100 ? `Hepsini sat: ${fmtMoney(g)}` : `%${st.pay} sat: ${fmtMoney(g)}`, g < 1 && st.pay < 100);
  }
  function refresh() {
    const m = store.me, A = store.assets; if (!m || !A) return; const H = m.bank.hold; let dg = 0, ml = 0; for (const k in H) { dg += H[k].qty * A.p[k]; ml += H[k].cost; }
    oz.set({ deger: fmtMoney(dg), maliyet: fmtMoney(ml), kar: ml ? `${isaretli(dg - ml)} (${yuzde(dg / ml - 1)})` : 'Henüz yok' }); oz.v.kar.className = 'tabela-yazi sayi ' + (ml ? (dg >= ml ? 'art' : 'az') : ''); setText(ozNot, subede(ctx) ? 'Banka şubesindesin: alış ve satışta komisyon yok.' : `Buradan işlem yapınca %${num(TRADE_FEE * 100, 1)} komisyon alınır. Çarşıdaki banka şubesinde komisyon yok.`);
    for (const x of satirlar) { const d = degis(A.h[x.a.id]); x.kv.set(A.h[x.a.id]); setText(x.f, fiyatYaz(A.p[x.a.id])); setText(x.d, yuzde(d)); x.d.className = 'sayi ' + ton(d); const o = H[x.a.id]; setText(x.sah, o ? `Elinde ${fmtMoney(o.qty * A.p[x.a.id])}` : ''); show(x.sah, o); x.b.setAttribute('aria-pressed', x.a.id === st.sel); }
    const a = ASSET_BY_ID[st.sel], d = degis(A.h[a.id]), o = H[a.id]; setText(ad, a.name); setText(acik, a.desc); setText(fiyat, fiyatYaz(A.p[a.id])); setText(fark, `son 24 saatte ${yuzde(d)}`); fark.className = 'sayi ' + ton(d); const saat = Math.floor(store.gameMinute() / 60); gr.set({ fiyat: A.h[a.id], saat, ort: o ? o.cost / o.qty : null, haber: A.news.filter((n) => n.asset === a.id) });
    const nw = A.news.slice(0, 6); keyed(haberler, nw, (n) => `${n.asset}${n.h}${n.text}`, (n) => { const z = h('span', { class: 'alan-ipucu' }); const b = h('button', { class: 'ya-haber ' + (n.up ? 'art' : 'az'), type: 'button', onclick: () => { st.sel = n.asset; refresh(); } }, icon(n.up ? 'moda' : 'soguk'), h('span', null, h('b', null, ASSET_BY_ID[n.asset].name + ': '), n.text), z); b.z = z; return b; }, (b, n) => { const s = saat - n.h; setText(b.z, s <= 0 ? 'şimdi' : `${s} sa önce`); }); show(haberYok, !nw.length);
    yon.sync(); show(al, st.yon === 'al'); show(sat, st.yon === 'sat' && o); show(satYok, st.yon === 'sat' && !o); aT.setMax(Math.min(ctx.free(), HOLD_CAP - (o?.cost || 0))); if (document.activeElement !== ray) ray.value = st.pay; islemYaz();
  }
  return { el, refresh };
}
