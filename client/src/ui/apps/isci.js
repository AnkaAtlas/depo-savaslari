// Raf işçisi: işe alma, etiket oranı, mola ve ne yaptığı.
import { h, setText, show, isle, bilgi, eksik } from './ortak.js';
import { KORUMA, WORKER } from '../../../../shared/constants.js';
import { fmtMoney, oyunSure, slotFits } from '../format.js';
import { confirmBtn, isRepairing, mySlots } from '../parts.js';

export function isciApp(ctx) {
  const { store } = ctx; const durum = h('h3', { class: 'tabela-yazi' }), alt = h('p');
  const al = isle('', async () => { if (await ctx.act('worker.hire')) { ctx.audio.play('cash'); ctx.toast('good', 'Raf işçin işe başladı'); } });
  const yok = h('section', { class: 'kart' }, h('p', null, 'Stok odandaki eşyaları boş yuvalara kendisi dizer ve fiyatını yazar. En değerli eşyadan başlar.'), h('p', { class: 'alan-ipucu' }, `Yevmiyesi oyunda geçirdiğin her gün için ${fmtMoney(WORKER.wage)}, ilki peşin. Sen oyunda değilken çalışmaz, para da almaz.`), al);
  const oranY = h('output', { class: 'sayi' }), oran = h('input', { type: 'range', id: 'isci-oran', min: WORKER.pct[0], max: WORKER.pct[1], step: 5, oninput: () => yaz(), onchange: () => ctx.act('worker.set', { pct: +oran.value }) }), not = h('p', { class: 'alan-ipucu' });
  const yaz = () => { const v = +oran.value; setText(oranY, `%${v}`); oran.style.setProperty('--dolu', (v - WORKER.pct[0]) / (WORKER.pct[1] - WORKER.pct[0]) * 100 + '%'); setText(not, v < 85 ? 'Çabuk satılır, az kazandırır.' : v <= 110 ? 'Tahmini değere yakın, adil fiyat.' : v <= 135 ? 'Müşteri pazarlık ister.' : 'Müşteri kaçabilir.'); };
  const calis = h('input', { type: 'checkbox', onchange: () => ctx.act('worker.set', { on: calis.checked }) }), dl = bilgi([['bekleyen', 'Dizilecek eşya'], ['bos', 'Boş yuva'], ['yevmiye', 'Sıradaki yevmiye']]);
  const kov = confirmBtn('İşten çıkar', 'Emin misin? Peşin yevmiye geri gelmez', async () => { if (await ctx.act('worker.fire')) ctx.toast('info', 'İşçi işten ayrıldı'); });
  const var_ = h('section', { class: 'kart' }, dl.el, h('label', { class: 'onay' }, calis, 'Rafları dizsin'), h('label', { class: 'alan-ad', for: 'isci-oran' }, 'Etiket fiyatı, tahmini değerin yüzde kaçı olsun'), h('div', { class: 'ay-ray' }, oran, oranY), not, h('p', { class: 'alan-ipucu' }, 'Raftan kendi elinle indirdiğin ve atölyedeki eşyalara dokunmaz. Yeni oran, bundan sonra dizeceklerine yazılır.'), kov);
  const kAl = isle('', async () => { if (await ctx.act('koruma.hire')) { ctx.audio.play('cash'); ctx.toast('good', 'Koruman kapıda nöbete başladı'); } }), kKov = confirmBtn('İşten çıkar', 'Emin misin? Peşin yevmiye geri gelmez', async () => { if (await ctx.act('koruma.fire')) ctx.toast('info', 'Koruma işten ayrıldı'); }), kY = h('p');
  const kor = h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Koruma'), kY, h('p', { class: 'alan-ipucu' }, `Dükkana giren hırsızları kendisi kovalar. Hepsine yetişemeyebilir, sen de F ile yardım et. Yevmiyesi oyun günü başına ${fmtMoney(KORUMA.wage)}, ilki peşin.`), kAl, kKov);
  const el = h('div', { class: 'kaydir isci-app' }, h('div', null, durum, alt), yok, var_, kor);
  function refresh() {
    const m = store.me, w = m?.worker, shop = store.myShop(); if (!m || !shop) return; show(yok, !w); show(var_, !!w); { const k = m.koruma, e = eksik(ctx, KORUMA.wage); setText(kY, k ? `Kapıda nöbette. Sıradaki yevmiye ${oyunSure(k.payAt - ctx.mins())} sonra.` : 'Dükkanını koruyan yok.'); show(kAl, !k); show(kKov, !!k); kAl.set(e ? `Tut: ${e}` : `Koruma tut: ${fmtMoney(KORUMA.wage)}`, !!e); }
    if (!w) { const e = eksik(ctx, WORKER.wage); setText(durum, 'Raf işçin yok'); setText(alt, 'Rafları şimdilik sen diziyorsun.'); al.set(e ? `İşe al: ${e}` : `İşe al: ${fmtMoney(WORKER.wage)}`, !!e); return; }
    const bos = mySlots(ctx).filter((s) => !shop.slots[s.id]), esya = m.inv.filter((it) => !it.keep && !isRepairing(ctx, it)), uygun = esya.some((it) => bos.some((s) => slotFits(s, it)));
    setText(durum, 'Raf işçin'); setText(alt, !w.on ? 'Molada. Raflara dokunmuyor.' : !esya.length ? 'Dizecek eşya yok, bekliyor.' : !bos.length ? 'Raflar dolu, yer açılmasını bekliyor.' : uygun ? 'Rafları diziyor.' : 'Kalan eşyalar boş yuvalara sığmıyor.');
    dl.set({ bekleyen: `${esya.length}`, bos: `${bos.length}`, yevmiye: `${fmtMoney(WORKER.wage)}, ${oyunSure(w.payAt - ctx.mins())} sonra` }); calis.checked = w.on; if (document.activeElement !== oran || +oran.value === w.pct) oran.value = w.pct; yaz();
  }
  return { el, refresh, tick: refresh };
}
