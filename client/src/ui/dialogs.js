// Dünyadaki nesnelere bağlı pencereler: yuva, satın alma, atölye, hurdacı, oyuncu.
import { h, setText, show, cls } from './dom.js';
import { icon } from './icons.js';
import { repairInfo, repairMax, slotCount } from '../../../shared/economy.js';
import { fmtMoney, defOf, estText, estMid, dur, scrapGuess, slotName, num, condText } from './format.js';
import { itemHead, slotEditor, confirmBtn, isRepairing } from './parts.js';
import { silahci } from './olay.js';
import { otur } from './kumarhane.js';
import { paraGonder } from './gonder.js';
import { repLevel } from '../../../shared/constants.js';

export function createDialogs(ctx) {
  const { store, bus, net } = ctx;
  function slot({ shop, slot: id, own }) {
    const s = store.shops[shop]; if (!s) return; if (own ?? shop === store.me.shopId) {
      if (id >= slotCount(store.me.upgrades)) return ctx.toast('info', 'Bu yuva kilitli. Raf Sistemi geliştirmesi açar.');
      const ed = slotEditor(ctx, { onMove: (n) => { ctx.windows.closeId('yuva'); ctx.menu.open('raflar', { slot: n }); }, onDone: () => ctx.windows.closeId('yuva'), titled: true }); ed.set(id);
      return ctx.windows.open({ id: 'yuva', title: slotName(id), icon: 'etiket', comp: { el: h('div', { class: 'dolgu' }, ed.el), refresh: ed.refresh } });
    }
    if (!s.slots[id]) return ctx.toast('info', 'Bu yuva boş.'); const head = itemHead(ctx); const f = h('span', { class: 'fiyat buyuk' }); const not = h('p', { class: 'alan-ipucu' }); const y = h('span'); let uid = s.slots[id].item.uid;
    const al = h('button', { class: 'btn ana genis', type: 'button', 'data-odak': '', onclick: async () => { const c = store.shops[shop].slots[id]; if (!c) return; al.disabled = true; const r = await ctx.act('buy', { shop, slot: id, price: c.price }); al.disabled = false; if (r) { ctx.audio.play('cash'); ctx.toast('good', `${defOf(c.item).name} senin, stok odana kondu`); ctx.windows.closeId('satin'); } } }, y);
    const govde = h('div', { style: 'display:grid;gap:.8rem' }, head.el, h('div', { class: 'satir' }, h('span', null, 'Etiket fiyatı'), f), not, al); const gitti = h('div', { class: 'bos-durum' }, h('strong', null, 'Bu ürün satıldı'));
    const refresh = () => { const c = store.shops[shop].slots[id]; const ok = c && c.item.uid === uid; show(govde, ok); show(gitti, !ok); if (!ok) return; head.set(c.item); setText(f, fmtMoney(c.price)); const r = c.price / Math.max(1, estMid(c.item, store.clock?.trend)); setText(not, r <= 0.9 ? 'Tahmini değerinin altında, satıp kazanabilirsin.' : r <= 1.1 ? 'Tahmini değerine yakın.' : 'Tahmini değerinin üstünde.'); const poor = ctx.free() < c.price, shut = !store.shops[shop].open; setText(y, shut ? 'Dükkan kapalı, sahibi oyunda değil' : poor ? `Paran yetmiyor: ${fmtMoney(c.price - ctx.free())} eksik` : `${fmtMoney(c.price)} öde ve al`); al.disabled = poor || shut; };
    ctx.windows.open({ id: 'satin', title: s.name, icon: 'etiket', comp: { el: h('div', { class: 'dolgu' }, govde, gitti), refresh } });
  }

  function workbench() {
    const list = h('div', { class: 'is-liste' }); const not = h('p'); const bos = h('div', { class: 'bos-durum' }); const bosBas = h('strong'); const bosYazi = h('p'); const git = h('button', { class: 'btn ana', type: 'button', onclick: () => ctx.menu.open('gelistirme') }, 'Geliştirmelere bak'); bos.append(bosBas, bosYazi, git);
    const refresh = () => {
      const u = store.me.upgrades; const items = store.me.inv.filter((it) => isRepairing(ctx, it) || repairInfo(it, u)).sort((a, b) => (b.repairEnd || 0) - (a.repairEnd || 0) || estMid(b) - estMid(a)); setText(not, u.atolye ? `Atölyen eşyayı en çok %${repairMax(u)} duruma getirir. Durum yükseldikçe değer artar.` : ''); show(not, u.atolye);
      ctx.rows(list, items, (it) => { const y = h('span'); const b = h('button', { class: 'btn', type: 'button', onclick: async () => { b.disabled = true; if (await ctx.act('repair', { uid: it.uid })) ctx.audio.play('tap'); refresh(); } }, icon('onar'), y); b.y = y; return b; }, (r, it) => { const ri = repairInfo(it, u); const rep = isRepairing(ctx, it); setText(r.alt, rep ? `Onarılıyor, ${dur(it.repairEnd - net.serverNow())} kaldı` : ri ? `Durum ${num(it.cond)}, onarınca ${ri.to}. ${dur(ri.ms)} sürer` : condText(it.cond)); setText(r.son.y, rep ? 'Atölyede' : ri ? `Onar ${fmtMoney(ri.cost)}` : ''); r.son.disabled = rep || !ri || ctx.free() < ri.cost; });
      show(bos, !items.length); setText(bosBas, u.atolye ? 'Onarılacak eşya yok' : 'Atölyen henüz kurulmadı'); setText(bosYazi, u.atolye ? 'Stoktaki her şey atölyenin yapabileceği en iyi durumda.' : 'Atölye geliştirmesini alınca eşyaları burada onarırsın.'); show(git, !u.atolye);
    };
    ctx.windows.open({ id: 'atolye', title: 'Atölye tezgâhı', icon: 'atolye', size: 'ort2', comp: { el: h('div', { class: 'dolgu' }, not, list, bos), refresh, tick: refresh } });
  }

  function scrap() {
    const sel = new Set(); const list = h('div', { class: 'is-liste' }); const toplam = h('b', { class: 'tabela-yazi sayi', style: 'font-size:1.5rem' }); const adet = h('span'); const bos = h('div', { class: 'bos-durum' }, h('strong', null, 'Satacak eşyan yok'), h('p', null, 'Stok odandaki eşyalar burada listelenir.'));
    const pick = (f) => { sel.clear(); for (const it of store.me.inv) if (!isRepairing(ctx, it) && f(it)) sel.add(it.uid); sat.reset(); refresh(); }; const chosen = () => store.me.inv.filter((it) => sel.has(it.uid)); const total = () => chosen().reduce((a, it) => a + scrapGuess(it), 0);
    const sat = confirmBtn('Seçilenleri sat', () => `${chosen().length} eşya geri gelmez, sat`, async () => { const uids = chosen().map((i) => i.uid); if (!uids.length) return; const r = await ctx.act('scrap', { uids }); if (r) { sel.clear(); ctx.audio.play('cash'); ctx.toast('money', `Hurdacı ${fmtMoney(r.total)} verdi`); refresh(); } });
    const refresh = () => {
      for (const u of [...sel]) if (!store.me.inv.some((i) => i.uid === u)) sel.delete(u); const items = [...store.me.inv].sort((a, b) => estMid(a) - estMid(b));
      ctx.rows(list, items, (it) => h('input', { type: 'checkbox', 'aria-label': `${defOf(it).name} seç`, onchange: (e) => { if (e.target.checked) sel.add(it.uid); else sel.delete(it.uid); sat.reset(); refresh(); } }), (r, it) => { const rep = isRepairing(ctx, it); setText(r.alt, rep ? 'Atölyede, satılamaz' : `Değeri ${estText(it)}`); setText(r.sag, `yaklaşık ${fmtMoney(scrapGuess(it))}`); r.son.checked = sel.has(it.uid); r.son.disabled = rep; cls(r.el, 'secili', sel.has(it.uid)); }, 'label');
      const n = sel.size; setText(adet, n ? `${n} eşya seçili, yaklaşık` : 'Satmak istediklerini seç'); setText(toplam, n ? fmtMoney(total()) : ''); sat.disabled = !n; show(bos, !items.length); show(list, items.length);
    };
    const el = h('div', { class: 'hurda-pencere' }, h('div', { class: 'dolgu kaydir' }, h('p', null, 'Hurdacı her şeyi hemen alır ama değerinin yalnız %40 kadarını verir.'), h('div', { class: 'satir' }, h('button', { class: 'btn kucuk', type: 'button', onclick: () => pick(() => true) }, 'Hepsini seç'), h('button', { class: 'btn kucuk', type: 'button', onclick: () => pick((it) => defOf(it).cat === 'hurda') }, 'Yalnız hurdaları seç'), h('button', { class: 'btn kucuk', type: 'button', onclick: () => pick(() => false) }, 'Seçimi bırak')), list, bos), h('div', { class: 'alt-serit' }, adet, toplam, sat));
    ctx.windows.open({ id: 'hurda', title: 'Hurdacı', icon: 'terazi', size: 'ort2', comp: { el, refresh } });
  }

  function player({ id }) {
    const v = {}; const dl = h('dl', { class: 'eb-bilgi' }); for (const [k, t] of [['dukkan', 'Dükkanı'], ['say', 'Saygınlığı'], ['var', 'Toplam varlığı'], ['raf', 'Rafındaki ürün']]) dl.append(h('div', null, h('dt', null, t), v[k] = h('dd')));
    const p = store.players.get(id); if (!p) return; const refresh = () => { const q = store.players.get(id) || p; const s = store.shops[q.shopId]; const b = store.board.find((x) => x.id === id); setText(v.dukkan, s?.name || 'Yok'); setText(v.say, s ? `${repLevel(s.rep).name} (${num(s.rep)})` : ''); setText(v.var, b ? fmtMoney(b.worth) : 'Bilinmiyor'); setText(v.raf, num(Object.keys(s?.slots || {}).length)); };
    ctx.windows.open({ id: 'oyuncu', title: p.name, icon: 'musteri', comp: { el: h('div', { class: 'dolgu' }, dl, h('div', { class: 'satir' }, h('button', { class: 'btn ana', type: 'button', onclick: () => ctx.travel('shop:' + p.shopId) }, 'Dükkanına git'), h('button', { class: 'btn', type: 'button', onclick: () => paraGonder(ctx, id) }, 'Para gönder'))), refresh } });
  }

  // Kuytu satıcı: birkaç parça mal, sabit fiyat
  function seller({ id }) {
    const s0 = store.sellers.find((x) => x.id === id); if (!s0) return; const list = h('div', { class: 'is-liste' }), kalan = h('p', { class: 'alan-ipucu' }), bos = h('div', { class: 'bos-durum' }, h('strong', null, 'Tezgâh boş'), h('p', null, 'Bu adamın malı bitti ya da başka yere gitti.'));
    const refresh = () => {
      const s = store.sellers.find((x) => x.id === id), rows = s?.items || []; show(bos, !rows.length); show(kalan, rows.length); if (s) setText(kalan, `${dur(s.until - net.serverNow())} sonra buradan gider.`);
      ctx.rows(list, rows, (it) => { const y = h('span'); const b = h('button', { class: 'btn ana', type: 'button', onclick: async () => { b.disabled = true; if (await ctx.act('seller.buy', { id, uid: it.uid, price: it.price })) { ctx.audio.play('cash'); ctx.toast('good', `${defOf(it).name} senin, stok odana kondu`); } refresh(); } }, y); b.y = y; return b; }, (r, it) => { setText(r.alt, `${condText(it.cond)}. Değeri ${estText(it)}`); const az = ctx.free() < it.price; setText(r.son.y, `${fmtMoney(it.price)} öde`); r.son.disabled = az; r.son.title = az ? `${fmtMoney(it.price - ctx.free())} eksik` : ''; });
    };
    ctx.windows.open({ id: 'satici', title: s0.name, icon: 'soru', size: 'ort2', comp: { el: h('div', { class: 'dolgu' }, h('p', null, 'Değerinin altında satar, nereden geldiğini söylemez. Pahalı parça sahte çıkabilir.'), list, bos, kalan), refresh, tick: refresh } });
  }

  const KINDS = { koltuk: (e) => otur(ctx, e.koltuk), poligon: () => ctx.act('poligon.basla'), silahci: () => silahci(ctx), slot, workbench, scrap, seller, player, counter: () => ctx.menu.open('muhasebe'), stock: () => ctx.menu.open('stok'), upgrade: () => ctx.menu.open('gelistirme'), unit: () => ctx.auction.join(), bank: () => ctx.tablet.open('banka'),
    dealer: (e) => ctx.tablet.open('galeri', e.model ? { sel: e.model } : {}), carlot: (e) => ctx.tablet.open('pazar', e.row != null ? { sel: e.row } : {}), pit: () => ctx.tablet.open('pist'),
    lot: (e) => ctx.tablet.open(store.lots[e.lot]?.ownerId === store.me.id ? 'isletme' : 'arsa', { lot: e.lot }) };
  bus.on('interact', (e) => { if (e && store.ready && !ctx.windows.count && !ctx.focus.active) KINDS[e.kind]?.(e); });
  return KINDS;
}
