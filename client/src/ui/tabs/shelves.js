// Raflar sekmesi: dükkanın kuşbakışı planı. Altta vitrin ve kapı, yukarı doğru dükkanın içi.
import { h, setText, show, cls } from '../dom.js';
import { icon } from '../icons.js';
import { SHOP_SLOTS } from '../../../../shared/layout.js';
import { slotCount, RAF_SLOTS } from '../../../../shared/economy.js';
import { fmtMoney, defOf, slotName, slotFits, num, priceNote } from '../format.js';
import { slotEditor } from '../parts.js';

const rows = [...new Set(SHOP_SLOTS.filter((s) => s.kind === 'floor' && !s.vitrin).map((s) => s.pos[2]))].sort((a, b) => a - b);
const place = (s) => { if (s.vitrin) return [s.pos[0] < 0 ? 3 : 5, rows.length + 1]; const col = s.kind === 'floor' ? (s.pos[0] < 0 ? 3 : 5) : s.pos[0] < 0 ? (s.tier ? 1 : 2) : s.tier ? 7 : 6; const zs = s.kind === 'floor' ? rows : [...new Set(SHOP_SLOTS.filter((x) => x.kind === 'shelf').map((x) => x.pos[2]))].sort((a, b) => a - b); return [col, zs.indexOf(s.pos[2]) + 1]; };

export function shelvesTab(ctx, st) {
  const { store } = ctx; let moving = null; st.slot ??= 0; const ozet = h('p', { class: 'raf-ozet' }); const tasima = h('div', { class: 'tasima', hidden: true, role: 'status' });
  const plan = h('div', { class: 'plan' }); const cells = SHOP_SLOTS.map((s) => {
    const [c, r] = place(s); const pic = h('span', { class: 'plan-resim' }); const ad = h('span', { class: 'plan-ad' }); const f = h('span', { class: 'fiyat' }); const b = h('button', { class: `yuva ${s.kind}${s.vitrin ? ' vitrin' : ''}`, type: 'button', style: `grid-column:${c};grid-row:${r}`, onclick: () => pick(s) }, pic, ad, f); Object.assign(b, { pic, ad, f, def: null }); return b;
  });
  plan.append(...cells, h('div', { class: 'plan-yol', style: `grid-column:4;grid-row:1/${rows.length + 1}` }), h('div', { class: 'plan-kapi', style: `grid-column:4;grid-row:${rows.length + 1}` }, 'Kapı'), h('div', { class: 'plan-not', style: `grid-column:1/3;grid-row:${rows.length + 1}` }, 'Solda raf: üst, alt'), h('div', { class: 'plan-not sag', style: `grid-column:6/8;grid-row:${rows.length + 1}` }, 'Sağda raf: alt, üst'));
  const ed = slotEditor(ctx, { onMove: (id) => { moving = id; const it = store.myShop().slots[id]?.item; ctx.bus.emit('highlightSlots', { kind: defOf(it).shelf ? null : 'floor' }); refresh(); } });
  const el = h('div', { class: 'iki-sutun' }, h('div', { class: 'sutun-ana' }, ozet, tasima, plan), h('div', { class: 'ayrinti' }, ed.el));
  const stop = () => { if (moving == null) return false; moving = null; ctx.bus.emit('highlightSlots', { kind: null }); refresh(); return true; };
  async function pick(s) {
    if (moving != null) { const from = moving; if (from === s.id) return stop(); stop(); if (await ctx.act('move', { from, to: s.id })) { st.slot = s.id; ctx.toast('good', `Taşındı: ${slotName(s.id)}`); refresh(); } return; }
    st.slot = s.id; refresh();
  }
  function refresh() {
    const m = store.me, shop = store.myShop(); if (!m || !shop) return; const n = slotCount(m.upgrades); if (st.slot >= n) st.slot = 0; const used = Object.values(shop.slots); const mv = moving != null ? shop.slots[moving] : null; if (moving != null && !mv) moving = null;
    setText(ozet, `${used.length} / ${n} yuva dolu. Raftaki ürünlerin toplam etiketi ${fmtMoney(used.reduce((a, x) => a + x.price, 0))}.`); show(tasima, mv); if (mv) setText(tasima, `${defOf(mv.item).name} için yeni yuva seç. Dolu yuvayı seçersen yer değiştirirler. Vazgeçmek için Esc.`);
    cells.forEach((b, i) => {
      const s = SHOP_SLOTS[i], c = shop.slots[i], lock = i >= n; const def = c?.item.def ?? null; if (b.def !== def || b.lock !== lock) { b.def = def; b.lock = lock; b.pic.textContent = ''; b.pic.append(lock ? icon('kilit') : def ? ctx.pic(def) : icon('arti')); }
      const need = lock ? RAF_SLOTS.findIndex((x) => x > i) : 0; setText(b.ad, lock ? `Raf Sistemi ${need}. seviye` : def ? defOf(c.item).name : 'Boş'); show(b.f, !!c); if (c) { setText(b.f, fmtMoney(c.price)); cls(b, 'pahali', priceNote(c.price, c.item, store.clock?.trend).tone === 'bad'); }
      cls(b, 'kilitli', lock); cls(b, 'bos', !def && !lock); cls(b, 'secili', moving == null ? st.slot === i : moving === i); b.disabled = lock || (!!mv && (!slotFits(s, mv.item) || (c && !slotFits(SHOP_SLOTS[moving], c.item)))); b.title = `${slotName(i)}${c ? `: ${defOf(c.item).name}, ${fmtMoney(c.price)}` : ''}`; b.setAttribute('aria-label', b.title + (lock ? `, kilitli, Raf Sistemi ${num(need)}. seviye gerekir` : !def ? ', boş' : ''));
    }); ed.set(st.slot);
  }
  return { el, refresh, escape: stop, destroy: () => ctx.bus.emit('highlightSlots', { kind: null }) };
}
