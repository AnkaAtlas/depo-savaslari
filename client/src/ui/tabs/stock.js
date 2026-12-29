// Stok sekmesi: ara, süz, sırala; ayrıntıda ekspertiz, onarım, rafa koyma, hurda.
import { h, add, setText, show, cls, fold } from '../dom.js';
import { icon } from '../icons.js';
import { SILAHLAR } from '../../../../shared/olay.js';
import { CATEGORIES } from '../../../../shared/catalog.js';
import { invCap, appraiseCost, repairInfo, repairMax } from '../../../../shared/economy.js';
import { fmtMoney, defOf, estMid, dur, scrapGuess, slotName } from '../format.js';
import { appraisal, itemHead, priceBox, confirmBtn, freeSlotFor, isRepairing } from '../parts.js';

export function stockTab(ctx, st) {
  const { store, net } = ctx; st.q ??= ''; st.cat ??= ''; st.sort ??= 'deger';
  const ara = h('input', { class: 'girdi', type: 'search', placeholder: 'Stokta ara', 'aria-label': 'Stokta ara', value: st.q, oninput: () => { st.q = ara.value; refresh(); } });
  const kat = h('select', { class: 'secim', 'aria-label': 'Kategori', onchange: () => { st.cat = kat.value; refresh(); } }, h('option', { value: '' }, 'Bütün kategoriler'), Object.entries(CATEGORIES).map(([k, c]) => h('option', { value: k }, c.name))); kat.value = st.cat;
  const sirala = h('select', { class: 'secim', 'aria-label': 'Sıralama', onchange: () => { st.sort = sirala.value; refresh(); } }, [['deger', 'Değere göre'], ['ad', 'Ada göre'], ['durum', 'Duruma göre'], ['nadir', 'Nadirliğe göre'], ['yeni', 'Yeni gelene göre']].map(([v, t]) => h('option', { value: v }, t))); sirala.value = st.sort;
  const sayi = h('span', { class: 'sayi alan-ad' }); const grid = h('div', { class: 'izgara' }); const bosAd = h('strong'); const bosYazi = h('p'); const bosBtn = h('button', { class: 'btn ana', type: 'button', onclick: () => ctx.travel('depo') }, 'Depolara git'); const bos = h('div', { class: 'bos-durum' }, bosAd, bosYazi, bosBtn);
  // Silahların: eline almak için dokun
  const sD = SILAHLAR.map((s) => { const b = h('button', { class: 'silah', type: 'button', title: s.not, onclick: () => ctx.act('silah.sec', { id: s.id }) }, h('b', null, s.ad), h('small')); b.s = s; return b; }), silahlar = h('div', { class: 'silahlar', role: 'group', 'aria-label': 'Silahların' }, h('span', { class: 'alan-ad' }, 'Silahların'), sD);
  // Ayrıntı
  const head = itemHead(ctx); const eksper = h('button', { class: 'btn', type: 'button', onclick: async () => { const it = cur(); eksper.disabled = true; const r = await ctx.act('appraise', { uid: it.uid }); eksper.disabled = false; if (r) { appraisal(ctx, r.item || store.me.inv.find((x) => x.uid === it.uid), r.kind); } } }); const eksYazi = h('span'); add(eksper, [icon('mercek'), eksYazi]);
  const onarYazi = h('span'); const onar = h('button', { class: 'btn', type: 'button', onclick: async () => { const it = cur(); onar.disabled = true; if (await ctx.act('repair', { uid: it.uid })) ctx.toast('info', `${defOf(it).name} atölyede`); onar.disabled = false; refresh(); } }, icon('onar'), onarYazi); const onarNot = h('p', { class: 'alan-ipucu' });
  const koy = priceBox(ctx, { label: 'Satış fiyatı', submit: 'Rafa koy', onSubmit: async (price, it) => { const s = freeSlotFor(ctx, it); if (!s) return ctx.toast('bad', 'Uygun boş yuva yok.'); if (await ctx.act('place', { uid: it.uid, slot: s.id, price })) { ctx.toast('good', `${defOf(it).name}, ${slotName(s.id)}: ${fmtMoney(price)}`); ctx.tasks?.done('raf'); } } }); const yer = h('p', { class: 'alan-ipucu' });
  const hurda = confirmBtn('Hurdaya sat', 'Emin misin? Geri alınmaz', async () => { const it = cur(); const r = await ctx.act('scrap', { uids: [it.uid] }); if (r) { ctx.toast('money', `Hurdacı ${fmtMoney(r.total)} verdi`); ctx.audio.play('cash'); } }, 'kucuk'); const hurdaGit = h('button', { class: 'baglanti', type: 'button', onclick: () => ctx.travel('hurda') }, 'Hurdaya satmak için hurdacıya git');
  const ayr = h('div', { class: 'ayrinti' }, head.el, h('div', { class: 'satir' }, eksper, onar), onarNot, koy.el, yer, hurda, hurdaGit); const secBos = h('div', { class: 'ayrinti bos-durum' }, 'Ayrıntısını görmek için bir eşya seç.');
  const el = h('div', { class: 'iki-sutun' }, h('div', { class: 'sutun-ana' }, h('div', { class: 'arac' }, h('div', { class: 'ara-kutu' }, icon('ara'), ara), kat, sirala, sayi), silahlar, grid, bos), ayr, secBos);
  const cur = () => store.me.inv.find((x) => x.uid === st.sel);
  const SORT = { deger: (a, b) => estMid(b, store.clock?.trend) - estMid(a, store.clock?.trend), ad: (a, b) => defOf(a).name.localeCompare(defOf(b).name, 'tr'), durum: (a, b) => b.cond - a.cond, nadir: (a, b) => defOf(b).rarity - defOf(a).rarity || SORT.deger(a, b), yeni: () => 0 };
  function refresh() {
    const m = store.me; if (!m) return; for (const b of sD) { const e = m.silah?.elde === b.s.id; show(b, m.silah?.var.includes(b.s.id)); b.setAttribute('aria-pressed', e); setText(b.lastChild, e ? 'Elinde' : `${b.s.menzil} m`); } setText(sayi, `${m.inv.length} / ${invCap(m.upgrades)} eşya`); cls(sayi, 'ton-bad', m.inv.length >= invCap(m.upgrades)); const q = fold(st.q.trim()); let items = st.sort === 'yeni' ? [...m.inv].reverse() : [...m.inv].sort(SORT[st.sort]);
    items = items.filter((it) => { const d = defOf(it); return (!st.cat || d.cat === st.cat) && (!q || fold(d.name).includes(q)); }); if (!items.some((i) => i.uid === st.sel)) st.sel = items[0]?.uid ?? null;
    ctx.cells(grid, items, (b, it) => { cls(b, 'secili', it.uid === st.sel); b.setAttribute('aria-pressed', it.uid === st.sel); }, (it) => { st.sel = it.uid; refresh(); });
    show(grid, items.length); show(bos, !items.length); if (!items.length) { const none = !m.inv.length; setText(bosAd, none ? 'Stok odan boş' : 'Aramana uyan eşya yok'); setText(bosYazi, none ? 'Mezattan bir depo al, eşyaların buraya gelir.' : 'Aramayı ya da kategoriyi değiştir.'); show(bosBtn, none); } detail();
  }
  let shownUid;
  function detail() {
    const it = cur(); if (it?.uid !== shownUid) { shownUid = it?.uid; hurda.reset(); } show(ayr, it); show(secBos, !it); if (!it) return; head.set(it); const u = store.me.upgrades, money = ctx.free(); const rep = isRepairing(ctx, it);
    const c = appraiseCost(it, u); show(eksper, !it.appraised); setText(eksYazi, `Ekspertiz ${fmtMoney(c)}`); eksper.disabled = money < c; const ri = repairInfo(it, u); show(onar, ri && !rep); if (ri) { setText(onarYazi, `Onar ${fmtMoney(ri.cost)}`); onar.disabled = money < ri.cost; }
    setText(onarNot, rep ? `Onarılıyor, ${dur(it.repairEnd - net.serverNow())} kaldı. Bitene kadar satılamaz.` : ri ? `Onarım ${dur(ri.ms)} sürer, durumu %${ri.to} olur.` : !u.atolye ? 'Onarmak için Atölye geliştirmesini al.' : it.cond >= 100 ? 'Onarıma gerek yok.' : `Atölyen en çok %${repairMax(u)} duruma getirir.`);
    show(koy.el, !rep); if (!rep) koy.set(it); const s = freeSlotFor(ctx, it); setText(yer, rep ? '' : s ? `Konacağı yer: ${slotName(s.id)}` : defOf(it).shelf ? 'Boş yuvan yok. Raflar sekmesinden yer aç.' : 'Büyük eşya, boş zemin yuvası gerekiyor.'); koy.gonder.disabled = !s; const at = ctx.zone === 'hurda'; show(hurda, at && !rep); show(hurdaGit, !at && !rep); hurda.setLabel(`Hurdaya sat, yaklaşık ${fmtMoney(scrapGuess(it))}`);
  }
  return { el, refresh, tick() { const it = cur(); if (it?.repairEnd) detail(); }, focus: () => ara };
}
