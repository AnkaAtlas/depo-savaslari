// Pazarlık kartları: her yerden yanıtlanır, Y/N/K en üstteki karta gider.
import { h, setText, show, setVar, cls } from './dom.js';
import { fmtMoney, defOf, estText, estMid } from './format.js';

export function createHaggle(ctx) {
  const { store, net, root } = ctx; const box = h('div', { class: 'pazarlik', role: 'region', 'aria-label': 'Pazarlıklar' }); root.append(box); const cards = new Map(); const fazla = h('p', { class: 'pk-fazla', hidden: true }); box.append(fazla);
  const count = () => { const n = [...cards.values()].length - 4; show(fazla, n > 0); if (n > 0) setText(fazla, `${n} pazarlık daha sırada`); }; let typing = null;
  function make(g) {
    const c = { g, total: 1, busy: false, done: false };
    c.bar = h('i'); c.teklif = h('span', { class: 'fiyat' }); c.fark = h('span'); c.eksik = h('span', { class: 'pk-eksik' }); c.deger = h('p', { class: 'pk-deger sayi' }); c.ad = h('p', { class: 'pk-ad' }); c.alt = h('p', { class: 'pk-teklif' });
    const b = (t, k, cl, fn) => h('button', { class: 'btn kucuk ' + cl, type: 'button', onclick: fn }, t, k && h('kbd', { class: 'tus' }, k));
    c.dug = h('div', { class: 'pk-dugme' }, b('Kabul et', 'Y', 'ana', () => act(c, 'accept')), b('Karşı teklif', 'K', '', () => counter(c)), b('Reddet', 'N', 'kotu', () => act(c, 'reject')));
    c.giris = h('input', { class: 'girdi', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Karşı teklifin' });
    c.form = h('form', { class: 'pk-karsi', hidden: true, onsubmit: (e) => { e.preventDefault(); const v = Math.round(+c.giris.value); if (v > 0) act(c, 'counter', v); } }, h('div', { class: 'para-girdi' }, c.giris), h('button', { class: 'btn ana kucuk', type: 'submit' }, 'Öner'), h('button', { class: 'btn kucuk', type: 'button', onclick: () => endType(c) }, 'Vazgeç'));
    c.sonuc = h('p', { class: 'pk-sonuc', hidden: true });
    c.el = h('article', { class: 'pk' }, h('div', { class: 'pk-sure' }, c.bar), h('div', { class: 'pk-ic' }, h('div', { class: 'pk-ust' }, ctx.pic(g.item.def), h('div', { style: 'min-width:0' }, c.ad, c.alt)), h('div', { class: 'pk-tutar tabela-yazi' }, c.teklif, h('small', null, c.fark, c.eksik)), c.deger, c.dug, c.form, c.sonuc)); return c;
  }
  function draw(c) {
    const { g } = c; setText(c.ad, defOf(g.item).name); setText(c.alt, g.round > 1 ? `Müşteri yeni teklif verdi (${g.round}. tur)` : 'Müşteri pazarlık istiyor'); setText(c.teklif, fmtMoney(g.offer));
    const d = Math.round((1 - g.offer / g.price) * 100); setText(c.fark, `etiket ${fmtMoney(g.price)}`); setText(c.eksik, d > 0 ? `, %${d} eksik` : '');
    const mid = estMid(g.item, store.clock?.trend); const r = g.offer / Math.max(1, mid); setText(c.deger, `Tahmini değer ${estText(g.item, store.clock?.trend)}. ${r >= 1.02 ? 'Teklif değerin üstünde.' : r >= 0.9 ? 'Teklif değere yakın.' : 'Teklif değerin altında.'}`);
    for (const b of c.dug.children) b.disabled = c.busy; show(c.dug, !c.done && c !== typing); show(c.form, !c.done && c === typing); show(c.sonuc, c.done);
  }
  async function act(c, action, price) {
    if (c.busy || c.done) return; c.busy = true; if (c === typing) endType(c); draw(c); await ctx.act('haggle', price ? { id: c.g.id, action, price } : { id: c.g.id, action }); c.busy = false;
    if (!c.done) for (const b of c.dug.children) b.disabled = false;
  }
  function counter(c) { if (!c || c.busy || c.done) return; typing = c; c.giris.value = Math.round((c.g.offer + c.g.price) / 2); c.giris.max = c.g.price; draw(c); ctx.focus.set('pazarlik', true); c.giris.focus(); c.giris.select(); }
  function endType(c = typing) { if (!c) return false; typing = null; draw(c); c.giris.blur(); ctx.focus.set('pazarlik', false); return true; }
  function upsert(g) { let c = cards.get(g.id); const fresh = !c; if (!c) { c = make(g); cards.set(g.id, c); box.insertBefore(c.el, fazla); count(); } c.g = g; if (fresh || c.round !== g.round) { c.round = g.round; c.total = Math.max(1000, g.endsAt - net.serverNow()); ctx.audio.play('haggle', 300); } draw(c); time(c); }
  function finish(id, m) {
    const c = cards.get(id); if (!c) return; c.done = true; if (c === typing) endType(c); cards.delete(id); count(); cls(c.el, 'bitti', true);
    setText(c.sonuc, m.result === 'sold' ? `Satıldı: ${fmtMoney(m.price ?? c.g.offer)}` : m.result === 'timeout' ? 'Cevap gecikti, müşteri gitti' : 'Müşteri vazgeçti'); c.sonuc.className = 'pk-sonuc ' + (m.result === 'sold' ? 'ton-good' : 'ton-bad'); draw(c); show(c.deger, false); setVar(c.bar, '--kalan', '0%'); setTimeout(() => c.el.remove(), 1700);
  }
  const time = (c) => setVar(c.bar, '--kalan', Math.max(0, Math.min(100, (c.g.endsAt - net.serverNow()) / c.total * 100)).toFixed(1) + '%');
  store.on('haggles', (g, end) => { if (g) upsert(g); else if (end) finish(end.id, end); });
  store.on('ready', () => { for (const [id, c] of cards) if (!store.haggles.has(id)) { if (c === typing) endType(c); c.el.remove(); cards.delete(id); } count(); for (const g of store.haggles.values()) upsert(g); });
  store.on('clock', () => { for (const c of cards.values()) draw(c); });
  const first = () => cards.values().next().value;
  return { tick() { for (const c of cards.values()) time(c); }, key(k) { const c = first(); if (!c) return false; if (k === 'y') act(c, 'accept'); else if (k === 'n') act(c, 'reject'); else counter(c); return true; }, escape: () => !!typing && endType(), get count() { return cards.size; } };
}
