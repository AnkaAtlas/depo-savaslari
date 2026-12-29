// Arsa: mahalle haritasında parseller, süzgeçler, seçilen arsanın bilgisi ve alım satım.
import { h, s, setAttr } from '../dom.js';
import { setText, show, cls, bilgi, eksik, isle, secim } from './ortak.js';
import { confirmBtn } from '../parts.js';
import { fmtMoney, kisaPara } from '../format.js';
import { haritaYuzu, dunyaCiz, parsel } from './cizim.js';
import { LOTS, LOT_SIZES, lotName } from '../../../../shared/map.js';
import { BIZ_BY_ID, BUSINESSES, MAX_LOTS, bizDaily, fits, lotRefund } from '../../../../shared/business.js';

const BAK = [-66, 58, 94, 192];
export function arsaApp(ctx, st) {
  const { store } = ctx; st.kim ??= 'hepsi'; st.boy ??= 'hepsi'; st.sel ??= 3;
  const kim = secim([['hepsi', 'Hepsi'], ['bos', 'Satılık'], ['benim', 'Benim']], () => st.kim, (v) => { st.kim = v; refresh(); }), boy = secim([['hepsi', 'Her boy'], ...Object.entries(LOT_SIZES).map(([k, z]) => [k, z.name])], () => st.boy, (v) => { st.boy = v; refresh(); }), say = h('span', { class: 'ar-say' });
  const yuz = haritaYuzu({ ciz: dunyaCiz, bak: BAK, sinir: [-100, 40, 128, 206], buyut: 4, ad: 'Yeni Mahalle haritası' }), g = s('g'); yuz.g.append(g);
  const P = LOTS.map((l) => { const p = parsel(l), r = s('rect', { x: p.x, y: p.y, width: p.w, height: p.d, rx: 0.8, class: 'hr-arsa' }), fy = h('span'), el = h('button', { class: 'ar-igne' + (l.size === 'S' ? ' kucuk' : ''), type: 'button', onclick: () => { st.sel = l.id; refresh(); } }, h('b', null, l.no), fy); g.append(r); yuz.igne(el, p.cx, p.cy); return { l, r, el, fy }; });
  const lejant = h('div', { class: 'ar-lejant' }, [['', 'Satılık'], ['benim', 'Senin'], ['dolu', 'Başkasının']].map(([c, t]) => h('span', null, h('i', { class: c }), t)));
  const ad = h('h3', { class: 'tabela-yazi' }), dl = bilgi([['boyut', 'Boyut'], ['sahip', 'Sahibi'], ['is', 'Üstünde'], ['fiyat', 'Fiyatı']]), sinirN = h('p', { class: 'alan-ipucu' });
  const al = isle('', async () => { const l = LOTS[st.sel]; if (await ctx.act('lot.buy', { lot: l.id })) { ctx.audio.play('cash'); ctx.toast('good', `${lotName(l)} senin. Şimdi üstüne bir işletme kur.`); } });
  const kur = h('button', { class: 'btn ana genis', type: 'button', onclick: () => ctx.tablet.open('isletme', { lot: st.sel }) }), git = isle('Arsaya git', () => ctx.travel('lot:' + st.sel), 'genis');
  const sat = confirmBtn('', () => `Emin misin? ${fmtMoney(lotRefund(LOTS[st.sel].price))} alırsın`, async () => { const r = await ctx.act('lot.sell', { lot: st.sel }); if (r) { ctx.audio.play('coin'); ctx.toast('money', `Arsa satıldı: ${fmtMoney(r.total)}`); } }, 'genis'), satN = h('p', { class: 'alan-ipucu' }, 'Üstünde işletme varken arsa satılmaz.');
  const kurB = h('h4', null, 'Buraya kurulabilenler'), kurL = h('div', { class: 'ar-kur' }, [...BUSINESSES].reverse().map((b) => { const e = h('div', { class: 'ar-tur' }, ctx.thumb('biz', b.id, {}), h('b', { class: 'kes' }, b.name), h('span', { class: 'sayi' }, kisaPara(b.cost)), h('span', { class: 'sayi ton-good' }, `günde ${kisaPara(bizDaily({ type: b.id, level: 1 }))}`)); e.b = b; return e; }));
  const el = h('div', { class: 'ar-app' }, h('div', { class: 'ar-ana' }, h('div', { class: 'ar-ust satir' }, kim.el, boy.el, say), yuz.el, lejant), h('aside', { class: 'ayrinti' }, ad, dl.el, al, sinirN, kur, git, kurB, kurL, sat, satN));
  function refresh() {
    const m = store.me; if (!m) return; kim.sync(); boy.sync(); let n = 0; if (!LOTS[st.sel]) st.sel = 0;
    for (const x of P) { const v = store.lots[x.l.id], ben = v?.ownerId === m.id, on = (st.kim === 'hepsi' || (st.kim === 'bos' ? !v?.ownerId : ben)) && (st.boy === 'hepsi' || st.boy === x.l.size); if (on) n++; const c = ben ? ' benim' : v?.ownerId ? ' dolu' : ''; setAttr(x.r, 'class', 'hr-arsa' + c + (x.l.id === st.sel ? ' secili' : '') + (on ? '' : ' soluk')); setText(x.fy, v?.biz ? BIZ_BY_ID[v.biz.type].name.split(' ')[0] : v?.ownerId ? 'Boş' : kisaPara(x.l.price)); show(x.el, on); setAttr(x.el, 'aria-pressed', x.l.id === st.sel ? 'true' : 'false'); setAttr(x.el, 'aria-label', `${lotName(x.l)}, ${v?.ownerId ? 'sahibi ' + v.ownerName : 'satılık ' + fmtMoney(x.l.price)}`); cls(x.el, 'benim', ben); cls(x.el, 'dolu', v?.ownerId && !ben); }
    setText(say, `${n} arsa`); const l = LOTS[st.sel], v = store.lots[l.id], ben = v?.ownerId === m.id, bos = !v?.ownerId, z = LOT_SIZES[l.size], e = eksik(ctx, l.price), dolu = m.lots.length >= MAX_LOTS;
    setText(ad, lotName(l)); dl.set({ boyut: `${z.name}, ${l.w} × ${l.d} m`, sahip: bos ? 'Satılık' : ben ? 'Sen' : v.ownerName, is: v?.biz ? `${v.biz.name} (${BIZ_BY_ID[v.biz.type].name})` : bos ? null : 'Boş arsa', fiyat: bos ? fmtMoney(l.price) : null });
    show(al, bos); al.set(dolu ? `En çok ${MAX_LOTS} arsan olabilir` : e ? `Satın al: ${e}` : `${fmtMoney(l.price)} öde ve al`, dolu || !!e); show(sinirN, bos); setText(sinirN, `Şu an ${m.lots.length} arsan var, en çok ${MAX_LOTS} olabilir. Satınca ödediğinin %80'i geri gelir.`);
    show(kur, ben); setText(kur, v?.biz ? 'İşletmeyi yönet' : 'Bu arsaya işletme kur'); cls(kur, 'ana', !v?.biz || ben); show(sat, ben); sat.setLabel(`Arsayı sat: ${fmtMoney(lotRefund(l.price))}`); sat.disabled = !!v?.biz; show(satN, ben && v?.biz); const liste = bos || (ben && !v.biz); show(kurB, liste); show(kurL, liste); if (liste) for (const x of kurL.children) show(x, fits(x.b.id, l.size));
  }
  return { el, refresh, show(o) { if (o.lot != null) { st.sel = o.lot; st.kim = st.boy = 'hepsi'; delete st.lot; refresh(); } } };
}
