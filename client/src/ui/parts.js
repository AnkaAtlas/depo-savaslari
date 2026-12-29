// Pencerelerin ortak parçaları.
import { h, setText, show, cls, noRepeat } from './dom.js';
import { icon } from './icons.js';
import { fmtMoney, suggest, priceNote, defOf, rarityOf, catOf, condText, estText, slotName, slotFits, estMid } from './format.js';
import { SHOP_SLOTS } from '../../../shared/layout.js';
import { slotCount, appraiseCost } from '../../../shared/economy.js';

// İki adımlı onay düğmesi: ilk basışta metin değişir, 4 sn içinde ikinci basış işlemi yapar.
export function confirmBtn(text, sure, fn, extra = '') {
  let t = 0, armed = 0; const y = h('span', null, text); const b = h('button', { class: 'btn kotu ' + extra, type: 'button', onkeydown: noRepeat, onclick: () => { if (t) { if (performance.now() - armed < 500) return; reset(); fn(); } else { armed = performance.now(); setText(y, typeof sure === 'function' ? sure() : sure); b.classList.add('emin'); t = setTimeout(reset, 4000); } } }, y);
  const reset = () => { clearTimeout(t); t = 0; b.classList.remove('emin'); setText(y, b.label); }; b.label = text; b.setLabel = (s) => { b.label = s; if (!t) setText(y, s); }; b.reset = () => { if (t) reset(); }; return b;
}

// Fiyat kutusu: girdi, öneri düğmesi ve fiyat yorumu. Yazılan metin yenilemede korunur.
export function priceBox(ctx, { label = 'Fiyat', submit, onSubmit }) {
  let item = null; const id = 'f' + Math.random().toString(36).slice(2); const input = h('input', { class: 'girdi', id, type: 'number', min: 1, step: 1, inputmode: 'numeric' }); const not = h('p', { class: 'fiyat-not', 'aria-live': 'polite' });
  const sy = h('span'); const oner = h('button', { class: 'btn kucuk', type: 'button', onclick: () => { input.value = suggest(item, ctx.store.clock?.trend); note(); input.focus(); } }, sy); const gy = h('span', null, submit); const gonder = h('button', { class: 'btn ana', type: 'submit' }, gy);
  const el = h('form', { class: 'fiyat-kutu', onsubmit: async (e) => { e.preventDefault(); const v = Math.round(+input.value); if (!(v > 0) || !item) { input.setAttribute('aria-invalid', 'true'); note(); return input.focus(); } gonder.disabled = true; await onSubmit(v, item); gonder.disabled = false; } }, h('label', { class: 'alan-ad', for: id }, label), h('div', { class: 'satir' }, h('div', { class: 'para-girdi esne' }, input), oner), not, gonder);
  function note() { if (!item) return; input.removeAttribute('aria-invalid'); const n = priceNote(+input.value, item, ctx.store.clock?.trend); setText(not, n.text); not.className = 'fiyat-not ton-' + n.tone; }
  input.addEventListener('input', note);
  return { el, input, gonder, set(it, price) { const same = item?.uid === it.uid; item = it; if (!same || price != null) input.value = price ?? suggest(it, ctx.store.clock?.trend); this.refresh(); }, refresh() { if (item) { setText(sy, `Öneriyi yaz: ${fmtMoney(suggest(item, ctx.store.clock?.trend))}`); note(); } }, setSubmit: (t) => setText(gy, t) };
}

// Eşya başlığı: resim, ad, nadirlik, durum, değer
export function itemHead(ctx) {
  const pic = h('div'); const ad = h('h3', { class: 'tabela-yazi' }); const nad = h('span', { class: 'nadir' }); const acik = h('p', { class: 'eb-acik' }); const dl = h('dl', { class: 'eb-bilgi' }); const row = (t) => { const d = h('dd'); const r = h('div', null, h('dt', null, t), d); dl.append(r); d.r = r; return d; };
  const kat = row('Kategori'), dur = row('Durum'), deg = row('Tahmini değer'), eks = row('Ekspertiz'); let cur = '';
  return { el: h('div', { class: 'eb' }, h('div', { class: 'eb-ust' }, pic, h('div', { style: 'min-width:0' }, ad, nad)), acik, dl), set(it) {
    const d = defOf(it), r = rarityOf(it); if (cur !== it.def) { cur = it.def; pic.textContent = ''; pic.append(ctx.pic(it.def, 'eb-resim')); setText(ad, d.name); setText(nad, r.name); nad.style.setProperty('--nadir', r.color); setText(acik, d.desc); }
    const tr = ctx.store.clock?.trend; const fark = tr?.hot === d.cat ? ', bugün moda' : tr?.cold === d.cat ? ', bugün ilgi az' : ''; setText(kat, catOf(it).name + fark); setText(dur, condText(it.cond)); setText(deg, estText(it, tr));
    show(eks.r, it.appraised); if (it.appraised) { const m = it.mult ?? 1; setText(eks, m < 0.5 ? 'Sahte çıktı' : m >= 1.5 ? `Özel parça, ${m.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} kat değerli` : 'Gerçek değeri belli'); eks.className = m < 0.5 ? 'ton-bad' : m >= 1.5 ? 'ton-good' : ''; }
  } };
}

export const mySlots = (ctx) => SHOP_SLOTS.slice(0, slotCount(ctx.store.me.upgrades));
export const freeSlotFor = (ctx, it) => { const used = ctx.store.myShop()?.slots || {}; const free = mySlots(ctx).filter((s) => !used[s.id] && slotFits(s, it)); return defOf(it).shelf ? free.find((s) => s.kind === 'shelf') || free[0] : free[0]; };
export const isRepairing = (ctx, it) => !!it.repairEnd && it.repairEnd > ctx.net.serverNow();

// Bir yuvanın düzenleyicisi: doluysa fiyat/indir/taşı, boşsa stoktan ürün seçtirir.
export function slotEditor(ctx, { onMove, onDone, titled } = {}) {
  let slot = null, sel = null; const { store } = ctx; const yer = h('p', { class: 'yuva-yer' }); const head = itemHead(ctx);
  const edit = priceBox(ctx, { label: 'Etiket fiyatı', submit: 'Fiyatı değiştir', onSubmit: async (price) => { if (await ctx.act('price', { slot, price })) { ctx.toast('good', `Yeni fiyat: ${fmtMoney(price)}`); onDone?.(); } } });
  const indir = h('button', { class: 'btn', type: 'button', onclick: async () => { const it = cur(); indir.disabled = true; if (await ctx.act('unplace', { slot })) { ctx.toast('info', `${defOf(it.item).name} stoğa indirildi`); onDone?.(); } indir.disabled = false; } }, icon('indir'), 'Stoğa indir');
  const tasi = onMove && h('button', { class: 'btn', type: 'button', onclick: () => onMove(slot) }, icon('tasi'), 'Başka yuvaya taşı');
  // Raftaki ürün de ekspertize girebilir
  const ey = h('span'); const eks = h('button', { class: 'btn', type: 'button', onclick: async () => { const it = cur().item; eks.disabled = true; const r = await ctx.act('appraise', { uid: it.uid }); eks.disabled = false; if (r) appraisal(ctx, r.item || cur()?.item, r.kind); } }, icon('mercek'), ey);
  const dolu = h('div', { class: 'yd' }, head.el, edit.el, h('div', { class: 'satir' }, indir, tasi, eks));
  const list = h('div', { class: 'secmece', role: 'listbox', 'aria-label': 'Stoktan ürün seç' }); const put = priceBox(ctx, { label: 'Satış fiyatı', submit: 'Rafa koy', onSubmit: async (price, it) => { if (await ctx.act('place', { uid: it.uid, slot, price })) { ctx.toast('good', `${defOf(it).name} rafta: ${fmtMoney(price)}`); ctx.tasks?.done('raf'); sel = null; onDone?.(); } } });
  const yok = h('div', { class: 'bos-durum' }, h('strong', null, 'Buraya sığan ürün yok'), h('p', null, 'Mezattan depo al ya da büyük eşyayı zemin yuvasına koy.')); const bos = h('div', { class: 'yd' }, h('p', { class: 'alan-ad' }, 'Buraya koyacağın ürünü seç'), list, put.el, yok);
  const el = h('div', { class: 'yuva-duzen' }, yer, dolu, bos); const cur = () => store.myShop()?.slots[slot] || null; let shown = null;
  function refresh() {
    if (slot == null || !store.me) return; const s = SHOP_SLOTS[slot]; const c = cur(); setText(yer, `${titled ? '' : slotName(slot) + '. '}${s.kind === 'floor' ? 'Her boy eşya sığar.' : 'Yalnız küçük eşya sığar.'}`); show(dolu, c); show(bos, !c);
    if (c) { const uc = appraiseCost(c.item, store.me.upgrades); show(eks, !c.item.appraised); setText(ey, `Ekspertiz ${fmtMoney(uc)}`); eks.disabled = ctx.free() < uc; const k = c.item.uid + c.price; head.set(c.item); if (shown !== k) { shown = k; edit.set(c.item, c.price); } else edit.set(c.item); return; }
    shown = null; const items = store.me.inv.filter((it) => slotFits(s, it) && !isRepairing(ctx, it)).sort((a, b) => estMid(b, store.clock?.trend) - estMid(a, store.clock?.trend)); if (!items.some((i) => i.uid === sel)) sel = items[0]?.uid ?? null;
    ctx.list(list, items, (b, it) => { cls(b, 'secili', it.uid === sel); b.setAttribute('aria-selected', it.uid === sel); }, (it) => { sel = it.uid; refresh(); }); show(yok, !items.length); show(list, items.length); show(put.el, items.length); const it = items.find((i) => i.uid === sel); if (it) put.set(it);
  }
  return { el, refresh, set(id) { if (slot !== id) { slot = id; sel = null; shown = null; } refresh(); }, get slot() { return slot; } };
}

// Ekspertiz sonucu: özel ve sahte parça kendi penceresinde mühürle, normal sonuç bildirimle.
export function appraisal(ctx, it, kind) {
  if (!it) return; const d = defOf(it); kind ||= it.mult < 0.5 ? 'sahte' : it.mult >= 1.5 ? 'ozel' : 'normal'; const deger = estText(it, ctx.store.clock?.trend);
  if (kind === 'normal') { ctx.audio.play('reveal'); ctx.toast('good', `${d.name}: gerçek değeri ${deger}`); return; }
  const ozel = kind === 'ozel'; ctx.audio.play(ozel ? 'win' : 'error');
  ctx.windows.open({ id: 'ekspertiz', title: 'Ekspertiz sonucu', icon: 'mercek', money: false, comp: { el: h('div', { class: 'eks ' + kind }, h('div', { class: 'eks-resim' }, ctx.pic(it.def), h('span', { class: 'eks-muhur tabela-yazi' }, ozel ? 'Özel parça' : 'Sahte')), h('h3', { class: 'tabela-yazi' }, d.name), h('p', { class: 'eks-deger' }, `Gerçek değeri ${deger}`),
    h('p', null, ozel ? 'Benzerlerinden çok daha değerli. Etiketi buna göre yaz.' : 'Gerçek fiyatına satarsan saygınlığın düşer. Ucuza sat ya da hurdacıya ver.'), h('button', { class: 'btn ana', type: 'button', 'data-odak': '', onclick: () => ctx.windows.closeId('ekspertiz') }, 'Tamam')) } });
}
