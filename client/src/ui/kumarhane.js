// Kumarhane penceresi: makine, rulet, yirmi bir. Yalnız oyun içi para. Sonuç sunucudan gelir, burada kısa bir gösteriyle açılır.
import { h, setText, show, cls, reducedMotion } from './dom.js';
import { fmtMoney } from './format.js';
import { BET, KIRMIZI, RULET, SLOT, elSay, kartAd } from '../../../shared/casino.js';

const bekle = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? 0 : ms));
const SONUC = { yandi: 'Yandın, 21\'i geçtin', kayip: 'Kasa kazandı', berabere: 'Berabere, bahsin geri geldi', kazandin: 'Kazandın', yirmibir: 'Yirmi bir!' };
// Koltuğa oturur, o masanın oyununu açar; pencere kapanınca kalkar
export async function otur(ctx, koltuk) { const r = await ctx.act('casino.otur', { koltuk }); if (!r) return; ctx.bus.emit('otur', { pos: r.pos, r: r.r }); kumarhane(ctx, r.tur); }
const AD = { makine: 'Makine', rulet: 'Rulet', yirmibir: 'Yirmi bir' };
function kumarhane(ctx, oyun) {
  let mesgul = false, el21 = null, acik = true; const { store } = ctx;
  const bahis = h('input', { class: 'girdi', type: 'number', id: 'k-bahis', min: BET.min, max: BET.max, step: 10, value: 50, inputmode: 'numeric' }); const tut = () => Math.max(BET.min, Math.min(BET.max, Math.floor(+bahis.value) || BET.min));
  const cip = [10, 50, 100, 500, 1000, 5000].map((n) => h('button', { class: 'cip c' + n, type: 'button', onclick: () => { bahis.value = n; } }, String(n))); const haber = h('p', { class: 'k-haber', 'aria-live': 'polite' }, 'Bahsini seç.');
  const de = (t, ton = '') => { setText(haber, t); haber.className = 'k-haber ' + ton; };
  const son = (win, bet) => { if (!acik) return; if (win > bet) { de(`${fmtMoney(win)} aldın, kârın ${fmtMoney(win - bet)}`, 'iyi'); ctx.audio.play('cash'); } else if (win) de(`Bahsin geri geldi: ${fmtMoney(win)}`); else de(`Olmadı. ${fmtMoney(bet)} gitti.`, 'kotu'); };
  // Aynı anda tek istek; bahis yetmezse sunucuya gitmeden söyler
  async function oyna(t, veri, bet, goster) { if (mesgul) return; if (bet > ctx.free()) return de(`Paran yetmiyor: ${fmtMoney(bet - ctx.free())} eksik`, 'kotu'); mesgul = true; ciz(); const r = await ctx.act(t, veri); if (r && acik) await goster(r); mesgul = false; if (acik) ciz(); }

  // ---- Makine ----
  const makara = [0, 1, 2].map((i) => h('span', { class: 'makara' }, SLOT[i].im)); const cek = h('button', { class: 'btn ana genis', type: 'button', 'data-odak': '', onclick: () => { const bet = tut(); oyna('casino.slot', { bet }, bet, async (r) => { de('Dönüyor...'); const t = setInterval(() => makara.forEach((m) => { if (!m.durdu) setText(m, SLOT[Math.random() * SLOT.length | 0].im); }), 70); for (let i = 0; i < 3; i++) { await bekle(420); makara[i].durdu = true; setText(makara[i], SLOT[r.r[i]].im); ctx.audio.play('tick'); } clearInterval(t); makara.forEach((m) => { m.durdu = false; }); son(r.win, bet); }); } }, 'Kolu çek');
  const sMak = h('div', { class: 'k-sayfa' }, h('div', { class: 'makaralar' }, makara), cek, h('ul', { class: 'k-odeme' }, [...SLOT].reverse().map((s) => h('li', null, `${s.im}${s.im}${s.im}`, h('b', null, `${s.pay} kat`))), h('li', null, '🍒🍒', h('b', null, 'bahis geri'))));

  // ---- Rulet ----
  let tur = 'kirmizi'; const top_ = h('output', { class: 'rulet-top' }, '?'); const sayi = h('input', { class: 'girdi', type: 'number', min: 0, max: 36, value: 7, 'aria-label': 'Sayı' }); const tb = Object.entries(RULET).map(([k, t]) => { const b = h('button', { type: 'button', class: 'rt ' + k, onclick: () => { tur = k; ciz(); } }, t.ad, h('small', null, `${t.pay} kat`)); b.k = k; return b; });
  const renk = (n) => { top_.className = 'rulet-top ' + (n === 0 ? 'sifir' : KIRMIZI.has(n) ? 'kir' : 'siy'); setText(top_, String(n)); };
  const cevir = h('button', { class: 'btn ana genis', type: 'button', onclick: () => { const bet = tut(), n = Math.max(0, Math.min(36, Math.floor(+sayi.value) || 0)); sayi.value = n; oyna('casino.rulet', { bet, type: tur, ...(tur === 'sayi' && { n }) }, bet, async (r) => { de('Top dönüyor...'); for (let i = 0; i < 14; i++) { renk(Math.random() * 37 | 0); await bekle(50 + i * 9); } renk(r.n); son(r.win, bet); }); } }, 'Çarkı çevir');
  const sRul = h('div', { class: 'k-sayfa' }, top_, h('div', { class: 'rt-izgara' }, tb), sayi, cevir);

  // ---- Yirmi bir ----
  const kart = (c) => h('span', { class: 'kagit' + (Math.floor(c / 13) === 1 || Math.floor(c / 13) === 2 ? ' kir' : '') }, kartAd(c)); const evK = h('div', { class: 'el' }), benK = h('div', { class: 'el' }), evY = h('b'), benY = h('b');
  const hamle = (t) => async () => { if (mesgul) return; if (t === 'casino.cift' && el21.bet > ctx.free()) return de('İki kat için paran yetmiyor', 'kotu'); mesgul = true; ciz(); const r = await ctx.act(t); if (r) al(r.el); mesgul = false; if (acik) ciz(); };
  const dagit = h('button', { class: 'btn ana genis', type: 'button', onclick: () => { const bet = tut(); oyna('casino.dagit', { bet }, bet, async (r) => al(r.el)); } }, 'Kart dağıt'), kartB = h('button', { class: 'btn ana', type: 'button', onclick: hamle('casino.kart') }, 'Kart çek'), durB = h('button', { class: 'btn', type: 'button', onclick: hamle('casino.dur') }, 'Dur'), ciftB = h('button', { class: 'btn', type: 'button', onclick: hamle('casino.cift') }, 'İki kat, tek kart');
  function al(e) { el21 = e; if (!e || !acik) return; ctx.audio.play('tap'); evK.replaceChildren(...e.ev.map(kart), ...(e.bitti ? [] : [h('span', { class: 'kagit kapali' }, '?')])); benK.replaceChildren(...e.me.map(kart)); setText(evY, e.bitti ? elSay(e.ev) : ''); setText(benY, elSay(e.me)); if (e.bitti) { const fark = e.win - e.bet; de(`${SONUC[e.sonuc]}${fark ? `: ${fark > 0 ? '+' : '−'}${fmtMoney(Math.abs(fark))}` : ''}`, fark > 0 ? 'iyi' : fark < 0 ? 'kotu' : ''); if (fark > 0) ctx.audio.play('cash'); } else de(`Bahis ${fmtMoney(e.bet)}. Kart çek ya da dur.`); }
  const s21 = h('div', { class: 'k-sayfa masa' }, h('p', null, 'Kasa ', evY), evK, h('p', null, 'Sen ', benY), benK, dagit, h('div', { class: 'satir' }, kartB, durB, ciftB), h('p', { class: 'alan-ipucu' }, 'Kasa 17\'de durur. İlk iki kartla 21, bahsin 2,5 katını verir.'));

  function ciz() {
    show(sMak, oyun === 'makine'); show(sRul, oyun === 'rulet'); show(s21, oyun === 'yirmibir'); for (const b of tb) b.setAttribute('aria-pressed', b.k === tur); show(sayi, tur === 'sayi'); const suren = !!el21 && !el21.bitti;
    cek.disabled = cevir.disabled = dagit.disabled = mesgul; show(dagit, !suren); for (const b of [kartB, durB, ciftB]) { show(b, suren); b.disabled = mesgul; } if (suren) show(ciftB, el21.cift); cls(govde, 'bahis-kilit', oyun === 'yirmibir' && suren);
  }
  const govde = h('div', { class: 'dolgu kumar' }, sMak, sRul, s21, haber, h('div', { class: 'k-bahis' }, h('label', { for: 'k-bahis' }, 'Bahis'), h('div', { class: 'para-girdi' }, bahis), h('div', { class: 'cipler' }, cip)), h('p', { class: 'alan-ipucu' }, `Yalnız oyun parası geçer, gerçek para yoktur. Bahis ${fmtMoney(BET.min)} ile ${fmtMoney(BET.max)} arası. Uzun oynayınca kasa kazanır.`));
  ciz(); if (oyun === 'yirmibir') ctx.act('casino.masa').then((r) => { if (r?.el && acik) { al(r.el); ciz(); } });
  ctx.windows.open({ id: 'kumarhane', title: AD[oyun], icon: 'kasa', size: 'ort2', comp: { el: govde, destroy() { acik = false; ctx.bus.emit('otur', null); ctx.net.request('casino.kalk', {}).catch(() => {}); } } });
}
