// Harita: bütün dünya, canlı oyuncular ve araban, iğneler, hızlı yolculuk.
import { h, s, setText, setAttr, show, cls } from '../dom.js';
import { bolgem } from './ortak.js';
import { icon } from '../icons.js';
import { fmtMoney, num } from '../format.js';
import { haritaYuzu, parsel, BOLGE_YER, BOLGELER } from './cizim.js';
import { LOTS, PLACES } from '../../../../shared/map.js';
import { SELLER_SPOTS } from '../../../../shared/sellers.js';
import { SHOPS, shopToWorld } from '../../../../shared/layout.js';
import { CAR_BY_ID, CAR_COLORS } from '../../../../shared/cars.js';
import { SCRAP_RATE, LOOK } from '../../../../shared/constants.js';

export const HEDEF = [['depo', 'Depolar', 'depo', [78, 0]], ['hurda', 'Hurdacı', 'terazi', [-55, 0]], ['banka', 'Banka', 'banka', [37, -18]], ['silah', 'Silahçı', 'kilit', [-45, 18]], ['galeri', PLACES.galeri.name, 'araba', [156, -30]], ['pazar', PLACES.pazar.name, 'etiket', [157, 27]], ['pist', PLACES.pist.name, 'bayrak', [14, -76]], ['mahalle', PLACES.mahalle.name, 'bina', [14, 84]], ['kumarhane', PLACES.kumarhane.name, 'kasa', [148, 88]], ['vip', PLACES.vip.name, 'muhur', [202, 88]], ['arena', PLACES.arena.name, 'kilit', [147, 135]], ['poligon', PLACES.poligon.name, 'konum', [202, 134]], ['liman', PLACES.liman.name, 'konum', [192, 0]], ['gol', PLACES.gol.name, 'yol', [-146, 0]]];

export function haritaApp(ctx, st) {
  const { store } = ctx; const yuz = haritaYuzu({ ad: 'Dünya haritası', onZemin: () => sec(null) }); let sel = null; // seçili yerin kartı
  const kAd = h('b', { class: 'tabela-yazi' }), kAlt = h('p'), kGit = h('button', { class: 'btn ana kucuk', type: 'button', onclick: () => sel?.git && ctx.travel(sel.git) }, 'Buraya git'); const kart = h('div', { class: 'hr-kart', hidden: true }, kAd, kAlt, kGit); const kartI = yuz.igne(kart, 0, 0);
  function sec(y) { sel = y; show(kart, y); if (!y) return; kartI.tasi(y.x, y.z); setText(kAd, y.ad); setText(kAlt, y.alt || ''); show(kAlt, y.alt); show(kGit, y.git); if (y.git) kGit.focus({ preventScroll: true }); }

  // Bölge adları ve arsalar
  for (const b of BOLGELER) yuz.igne(h('span', { class: 'hr-ad tabela-yazi' }, b.id === 'pazar' ? 'Araba Pazarı' : b.name), ...BOLGE_YER[b.id]);
  const lg = s('g'); yuz.g.append(lg); const lr = LOTS.map((l) => { const p = parsel(l), r = s('rect', { x: p.x, y: p.y, width: p.w, height: p.d, class: 'hr-arsa' }); lg.append(r); return r; });
  // Hızlı yolculuk noktaları ve dükkanlar
  const hedef = HEDEF.map(([id, ad, ik, [x, z]]) => ({ git: id, ad, ik, x, z })); const dukkan = SHOPS.map((d, i) => { const w = shopToWorld(i, [0, 0, -7]); return { git: 'shop:' + i, x: w[0], z: w[2], i, ik: 'ev' }; });
  for (const y of [...hedef, ...dukkan]) { y.el = h('button', { class: 'hr-yer' + (y.i != null ? ' dkn' : ''), type: 'button', onclick: () => sec(y) }, icon(y.ik)); yuz.igne(y.el, y.x, y.z); }

  // Kuytu satıcılar: soru işaretli iğneler, yalnız yerini gösterir
  const soru = new Map();
  function saticilar() {
    for (const [id, i] of soru) if (!store.sellers.some((x) => x.id === id)) { if (sel?.satici === id) sec(null); i.sil(); soru.delete(id); }
    for (const x of store.sellers) if (!soru.has(x.id)) { const [sx, sz, , yer] = SELLER_SPOTS[x.spot], y = { satici: x.id, x: sx, z: sz, ad: 'Ucuz mal satan biri', alt: yer }; soru.set(x.id, yuz.igne(h('button', { class: 'hr-yer hr-soru', type: 'button', title: y.ad, 'aria-label': `${y.ad}: ${yer}`, onclick: () => sec(y) }, '?'), sx, sz)); }
  }

  // Canlı: oyuncular ve araçlar
  const canli = new Map(); const arabalar = new Map();
  function oyuncular() {
    const me = store.me; if (!me) return; const var_ = new Set();
    for (const p of store.players.values()) { if (!p.online || !p.p) continue; var_.add(p.id); let c = canli.get(p.id); if (!c) { const ok = h('i'); const el = h('span', { class: 'hr-kisi' + (p.id === me.id ? ' ben' : '') }, ok, h('b', null, p.id === me.id ? 'Sen' : p.name)); el.style.setProperty('--r', LOOK.shirt[p.look?.shirt] || '#c2412d'); c = { i: yuz.igne(el, p.p[0], p.p[2]), ok, r: null }; canli.set(p.id, c); } c.i.tasi(p.p[0], p.p[2]); if (c.r !== p.r) { c.r = p.r; c.ok.style.transform = `rotate(${Math.PI - (p.r || 0)}rad)`; } }
    for (const [id, c] of canli) if (!var_.has(id)) { c.i.sil(); canli.delete(id); }
    for (const [id, c] of arabalar) if (!store.vehs.has(id)) { c.sil(); arabalar.delete(id); }
    for (const v of store.vehs.values()) { const d = v.driver && store.players.get(v.driver), [x, , z] = d?.p || v.p; let c = arabalar.get(v.id); if (!c) { const el = h('span', { class: 'hr-arac' + (v.owner === me.id ? ' benim' : ''), title: CAR_BY_ID[v.model]?.name }, icon('araba')); el.style.setProperty('--r', CAR_COLORS[v.color]?.hex || '#888'); c = yuz.igne(el, x, z); arabalar.set(v.id, c); } show(c.el, !v.driver); c.tasi(x, z); }
  }
  let acik = false; const birak = store.on('snap', () => { if (acik) oyuncular(); });

  // Sağdaki liste
  const satir = (ik, y) => { const ad = h('b', { class: 'kes' }), alt = h('span', { class: 'kes' }); const b = h('button', { class: 'gd', type: 'button', onclick: () => ctx.travel(y.git) }, icon(ik), h('span', { class: 'gd-yazi' }, ad, alt)); Object.assign(y, { sAd: ad, sAlt: alt, sEl: b }); return b; };
  const listeH = h('div', { class: 'gd-liste' }, hedef.map((y) => satir(y.ik, y))); const listeD = h('div', { class: 'gd-liste' }, dukkan.map((y) => satir('ev', y)));
  const el = h('div', { class: 'hr-app' }, yuz.el, h('aside', { class: 'hr-yan' }, h('p', { class: 'alan-ipucu' }, 'Bir yer seç, anında oradasın. Soru işaretleri ucuz mal satan adamlardır, yanlarına yürü.'), listeH, h('h3', { class: 'tabela-yazi' }, 'Dükkanlar'), listeD));
  function refresh() {
    const m = store.me; if (!m) return; const bol = bolgem(ctx)?.id, canli = store.canliMezat, mz = canli.length > 0;
    for (const y of hedef) { setText(y.sAd, y.ad); const alt = y.git === 'depo' ? (mz ? `${canli.length} depo şu an mezatta` : 'Üç depo birden açılır') : { hurda: `Her şeyi %${Math.round(SCRAP_RATE * 100)} fiyatına alır`, silah: 'Dükkanını hırsızlardan koru', banka: 'Yatırımda komisyon yok', galeri: 'Sıfır arabalar', pazar: 'İkinci el arabalar', pist: 'Tur süresi ve madalyalar', mahalle: 'Satılık arsalar ve işletmeler', kumarhane: 'Masaya otur, yalnız oyun parasıyla', vip: 'İki günde bir VIP depo', arena: 'Hasarı açanlar birbirini eler', poligon: 'Nişan talimi, puan ve ödül', liman: 'Rıhtım ve deniz feneri yolu', gol: 'Göl ve orman yolları' }[y.git]; setText(y.sAlt, alt); y.alt = alt; const burada = ctx.zone === y.git || bol === y.git; cls(y.sEl, 'burada', burada); cls(y.el, 'canli', y.git === 'depo' && mz); cls(y.sEl, 'canli', y.git === 'depo' && mz); setAttr(y.el, 'title', y.ad); setAttr(y.el, 'aria-label', y.ad); }
    for (const y of dukkan) { const x = store.shops[y.i]; if (!x) continue; const own = y.i === m.shopId; y.ad = x.ownerId ? x.name : 'Boş dükkan'; const n = Object.keys(x.slots || {}).length; y.alt = own ? 'Senin dükkanın' : x.ownerId ? `${x.ownerName}, ${x.open ? `${num(n)} ürün rafta` : 'kapalı'}` : 'Sahibi yok'; setText(y.sAd, y.ad); setText(y.sAlt, y.alt); show(y.sEl, x.ownerId); cls(y.sEl, 'benim', own); cls(y.sEl, 'burada', ctx.zone === y.git); cls(y.el, 'benim', own); cls(y.el, 'sahipsiz', !x.ownerId); setAttr(y.el, 'title', y.ad); setAttr(y.el, 'aria-label', y.ad); }
    LOTS.forEach((l, i) => { const x = store.lots[i]; setAttr(lr[i], 'class', 'hr-arsa' + (!x?.ownerId ? '' : x.ownerId === m.id ? ' benim' : ' dolu')); }); saticilar(); oyuncular();
  }
  return { el, refresh, show(o) { acik = true; sec(null); if (o.git) { const y = [...hedef, ...dukkan].find((x) => x.git === o.git); if (y) sec(y); } delete st.git; }, hide() { acik = false; }, tick: oyuncular, escape: () => sel && (sec(null), true), destroy: () => birak?.() };
}
