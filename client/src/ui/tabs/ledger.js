// Muhasebe: gelir, gider ve son hareketler.
import { h, setText, show, keyed, cls } from '../dom.js';
import { fmtMoney, num, signed } from '../format.js';
export function ledgerTab(ctx) {
  const { store } = ctx; const v = {}; const satir = (k, t) => h('tr', null, h('td', null, t), v[k] = h('td', { class: 'sag' })); const govde = h('tbody'); const bos = h('p', { class: 'bos-durum' }, 'Henüz hareket yok. İlk depoyu alınca ya da ilk ürünü satınca burada görünür.');
  const gelir = h('i'), gider = h('i'); const gelirY = h('b', { class: 'sayi' }), giderY = h('b', { class: 'sayi' }); const sonuc = h('p', { class: 'mh-sonuc' });
  const tablo = h('table', { class: 'tablo' }, h('thead', null, h('tr', null, h('th', null, 'Saat'), h('th', null, 'Hareket'), h('th', { class: 'sag' }, 'Tutar'))), govde);
  const el = h('div', { class: 'mh kaydir' }, h('section', { class: 'mh-ozet' }, h('div', { class: 'mh-cubuk' }, h('span', null, 'Satış geliri'), h('div', null, gelir), gelirY, h('span', null, 'Depolara verilen'), h('div', { class: 'gider' }, gider), giderY), sonuc,
    h('table', { class: 'tablo' }, h('tbody', null, satir('sales', 'Satılan ürün'), satir('unitsWon', 'Kazanılan depo'), satir('bestSale', 'En yüksek satış'), satir('stok', 'Stoktaki eşya'), satir('raf', 'Raftaki etiketlerin toplamı')))), h('section', { class: 'mh-son' }, h('h3', { class: 'tabela-yazi' }, 'Son hareketler'), tablo, bos));
  function refresh() {
    const m = store.me; if (!m) return; const s = m.stats || {}; const mx = Math.max(1, s.revenue || 0, s.spent || 0); gelir.style.transform = `scaleX(${(s.revenue || 0) / mx})`; gider.style.transform = `scaleX(${(s.spent || 0) / mx})`; setText(gelirY, fmtMoney(s.revenue || 0)); setText(giderY, fmtMoney(s.spent || 0));
    const d = (s.revenue || 0) - (s.spent || 0); setText(sonuc, d >= 0 ? `Satışların depolara verdiğinden ${fmtMoney(d)} fazla.` : `Satışların depolara verdiğini karşılamak için ${fmtMoney(-d)} daha gerekiyor.`); cls(sonuc, 'ton-good', d >= 0); cls(sonuc, 'ton-warn', d < 0);
    setText(v.sales, num(s.sales)); setText(v.unitsWon, num(s.unitsWon)); setText(v.bestSale, fmtMoney(s.bestSale || 0)); setText(v.stok, num(m.inv.length)); setText(v.raf, fmtMoney(Object.values(store.myShop()?.slots || {}).reduce((a, x) => a + x.price, 0)));
    const seen = {}; const rows = [...(m.history || [])].map((x) => { const b = `${x.ts}|${x.text}|${x.amount}`; seen[b] = (seen[b] || 0) + 1; return { ...x, k: b + seen[b] }; }).sort((a, b) => b.ts - a.ts); show(tablo, rows.length); show(bos, !rows.length);
    keyed(govde, rows, (x) => x.k, (x) => { const t = new Date(x.ts); return h('tr', null, h('td', { class: 'sayi' }, x.ts > 1e11 ? t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : ''), h('td', null, x.text), h('td', { class: 'sag ' + (x.amount > 0 ? 'ton-good' : x.amount < 0 ? 'ton-bad' : '') }, x.amount ? signed(x.amount) : '')); });
  }
  return { el, refresh };
}
