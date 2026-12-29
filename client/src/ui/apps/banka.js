// Banka: solda kredi, sağda vadeli hesap. Açık olanlar üstte, yeni işlem altta.
import { h, setText, show, tutar, isle, ozet } from './ortak.js';
import { keyed } from '../dom.js';
import { confirmBtn } from '../parts.js';
import { fmtMoney, num, oyunSure } from '../format.js';
import { DAY_MINS, DEPOSIT, DEPOSIT_TERMS, LOAN, LOAN_TERMS, depositReturn, loanDaily, loanPayoff, loanTotal } from '../../../../shared/bank.js';

const faiz = (r) => { const v = r * 100; return `%${num(v, Number.isInteger(+v.toFixed(3)) ? 0 : 1)} faiz`; };
export function bankaApp(ctx, st) {
  const { store, audio } = ctx; st.kv ??= 1; st.vv ??= 1;
  const oz = ozet([['para', 'Harcanabilir para'], ['borc', 'Kalan borcun'], ['vadeli', 'Vadeli hesapta'], ['taksit', 'Sıradaki taksit']]);
  // Vade kartları: tek seçim
  const vadeler = (terms, sec, ad) => {
    const ks = terms.map((t, i) => { const buyuk = h('b', { class: 'sayi' }), kucuk = h('small'), top = h('span', { class: 'sayi' }), fz = h('span', { class: 'sayi' }); const b = h('button', { class: 'vade', type: 'button', role: 'radio', onclick: () => { sec(i); refresh(); } }, h('span', { class: 'vade-ust' }, h('b', null, `${t.days} gün`), h('span', null, faiz(t.rate))), h('span', { class: 'vade-orta' }, buyuk, kucuk), top, fz); return { b, buyuk, kucuk, top, fz, t }; });
    const el = h('div', { class: 'vadeler', role: 'radiogroup', 'aria-label': ad }, ks.map((k) => k.b));
    el.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = ks.findIndex((k) => k.b === document.activeElement), n = (i + d + ks.length) % ks.length; ks[n].b.click(); ks[n].b.focus(); });
    return { el, ks, sec: (i) => ks.forEach((k, j) => { k.b.setAttribute('aria-checked', i === j); k.b.tabIndex = i === j ? 0 : -1; }) };
  };
  // ---- Kredi ----
  const krediler = h('div', { class: 'bk-acik' }); const kT = tutar({ min: LOAN.min, step: 500, label: 'Kredi tutarı', onChange: () => yaz() }); const kV = vadeler(LOAN_TERMS, (i) => { st.kv = i; }, 'Kredi vadesi');
  const kB = isle('Kredi çek', async () => { const n = kT.value, r = await ctx.act('bank.loan', { amount: n, term: st.kv }); if (r) { audio.play('cash'); ctx.toast('money', `${fmtMoney(n)} hesabına geçti. Taksit günde ${fmtMoney(r.daily)}.`); kT.set(LOAN.min); } }); const kN = h('p', { class: 'alan-ipucu' });
  // ---- Vadeli hesap ----
  const hesaplar = h('div', { class: 'bk-acik' }); const vT = tutar({ min: DEPOSIT.min, step: 100, label: 'Yatırılacak tutar', onChange: () => yaz() }); const vV = vadeler(DEPOSIT_TERMS, (i) => { st.vv = i; }, 'Hesap vadesi');
  const vB = isle('Yatır', async () => { const n = vT.value; if (await ctx.act('bank.deposit', { amount: n, term: st.vv })) { audio.play('coin'); ctx.toast('good', `${fmtMoney(n)} vadeye yatırıldı`); vT.set(DEPOSIT.min); } });
  const el = h('div', { class: 'bk kaydir' }, oz.el,
    h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Kredi'), krediler, kT.el, kV.el, kB, kN),
    h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Vadeli hesap'), hesaplar, vT.el, vV.el, vB, h('p', { class: 'alan-ipucu' }, 'Vadesi dolunca faiziyle geri gelir. Erken bozarsan yalnız yatırdığını alırsın. Süre yalnız sen oyundayken işler.')));

  // Tutar yazıldıkça yalnız hesaplar yenilenir
  function yaz() {
    const m = store.me; if (!m) return; const ka = Math.max(kT.value, 0), va = Math.max(vT.value, 0);
    kV.sec(st.kv); for (const k of kV.ks) { const t = loanTotal(ka, k.t); setText(k.buyuk, fmtMoney(loanDaily(ka, k.t))); setText(k.kucuk, 'günde'); setText(k.top, `Toplam ${fmtMoney(t)}`); setText(k.fz, `Faizi ${fmtMoney(t - ka)}`); }
    vV.sec(st.vv); for (const k of vV.ks) { const t = depositReturn({ amount: va, rate: k.t.rate }); setText(k.buyuk, `+${fmtMoney(t - va)}`); setText(k.kucuk, 'kazancın'); setText(k.top, `Geri ${fmtMoney(t)}`); setText(k.fz, ''); show(k.fz, false); }
    const L = m.bank, dolu = L.loans.length >= LOAN.maxOpen, vdolu = L.deposits.length >= DEPOSIT.maxOpen;
    kB.set(dolu ? `En çok ${LOAN.maxOpen} kredin olabilir` : L.limit < LOAN.min ? 'Kredi sınırın yetmiyor' : kT.ok ? `${fmtMoney(ka)} kredi çek` : ka < LOAN.min ? `En az ${fmtMoney(LOAN.min)} çekilir` : `Sınırın ${fmtMoney(L.limit)}`, dolu || !kT.ok);
    vB.set(vdolu ? `En çok ${DEPOSIT.maxOpen} hesabın olabilir` : vT.max < DEPOSIT.min ? 'Paran yetmiyor' : vT.ok ? `${fmtMoney(va)} yatır` : va < DEPOSIT.min ? `En az ${fmtMoney(DEPOSIT.min)} yatırılır` : `Sende ${fmtMoney(vT.max)} var`, vdolu || !vT.ok);
  }
  function refresh() {
    const m = store.me; if (!m?.bank) return; const { loans, deposits, limit } = m.bank, now = ctx.mins();
    const borc = loans.reduce((s, l) => s + l.left, 0), ilk = loans.reduce((a, l) => (!a || l.nextAt < a.nextAt ? l : a), null);
    oz.set({ para: fmtMoney(ctx.free()), borc: fmtMoney(borc), vadeli: fmtMoney(deposits.reduce((s, d) => s + d.amount, 0)), taksit: ilk ? fmtMoney(Math.min(ilk.daily, ilk.left)) : 'Yok' });
    keyed(krediler, loans, (l) => l.id, (l) => {
      const ad = h('b'), kalan = h('b', { class: 'sayi' }), bilgi = h('span', { class: 'alan-ipucu' }), cb = h('i');
      const kapat = confirmBtn('', () => `${fmtMoney(loanPayoff(e.l))} öde, borcu bitir`, async () => { if (await ctx.act('bank.pay', { id: l.id })) { audio.play('win'); ctx.toast('good', store.me.bank.loans.length ? 'Kredi kapandı, borcun azaldı' : 'Kredi kapandı, borcun kalmadı'); } }, 'kucuk');
      const e = h('div', { class: 'bk-is' }, h('div', { class: 'satir ara' }, ad, kalan), h('div', { class: 'bk-cubuk' }, cb), h('div', { class: 'satir ara' }, bilgi, kapat)); return Object.assign(e, { ad, kalan, bilgi, cb, kapat });
    }, (e, l) => {
      e.l = l; const toplam = loanTotal(l.amount, l), due = Math.min(l.daily, l.left), kac = Math.ceil(l.left / l.daily), az = ctx.free() < due; setText(e.ad, `${fmtMoney(l.amount)}, ${l.days} gün`); setText(e.kalan, `Kalan ${fmtMoney(l.left)}`); e.cb.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - l.left / toplam)).toFixed(3)})`;
      setText(e.bilgi, `${fmtMoney(due)} taksit ${oyunSure(l.nextAt - now)} sonra, ${kac} taksit kaldı${l.late ? `. ${l.late} kez gecikti` : ''}`); e.bilgi.classList.toggle('ton-bad', az && l.nextAt - now < 360); const p = loanPayoff(l); e.kapat.setLabel(`Kapat: ${fmtMoney(p)}`); e.kapat.disabled = ctx.free() < p;
    });
    show(krediler, loans.length); setText(kN, `Kredi sınırın ${fmtMoney(limit)}. Taksit her oyun günü kendiliğinden ödenir. Paran yetmezse kalan borca %${num(LOAN.lateFee * 100)} ceza eklenir, saygınlığın ${LOAN.lateRep} puan düşer.`);
    keyed(hesaplar, deposits, (d) => d.id, (d) => {
      const ad = h('b'), geri = h('b', { class: 'sayi' }), bilgi = h('span', { class: 'alan-ipucu' }), cb = h('i');
      const boz = confirmBtn('Boz', `Faizsiz ${fmtMoney(d.amount)} al`, async () => { if (await ctx.act('bank.break', { id: d.id })) ctx.toast('info', `Hesap bozuldu, ${fmtMoney(d.amount)} geri geldi`); }, 'kucuk');
      const e = h('div', { class: 'bk-is' }, h('div', { class: 'satir ara' }, ad, geri), h('div', { class: 'bk-cubuk yesil' }, cb), h('div', { class: 'satir ara' }, bilgi, boz)); return Object.assign(e, { ad, geri, bilgi, cb });
    }, (e, d) => { const sure = d.days * DAY_MINS, kalan = Math.max(0, d.endsAt - now); setText(e.ad, `${fmtMoney(d.amount)}, ${d.days} gün`); setText(e.geri, `Dolunca ${fmtMoney(depositReturn(d))}`); setText(e.bilgi, `${oyunSure(kalan)} kaldı`); e.cb.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - kalan / sure)).toFixed(3)})`; });
    show(hesaplar, deposits.length); kT.setMax(limit); vT.setMax(Math.min(ctx.free(), DEPOSIT.cap)); yaz();
  }
  let son = 0; // süreler ağır akar: birkaç saniyede bir tazelemek yeter
  return { el, refresh, tick() { const t = performance.now(); if (t - son > 3000) { son = t; refresh(); } } };
}
