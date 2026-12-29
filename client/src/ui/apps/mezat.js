// Mezatlar: üç bloğun ve VIP'in şu anki durumu, yeni tura ve sıradaki VIP'e kalan süre.
import { h, setText, show, cls } from './ortak.js';
import { fmtMoney, gameSpan, mmss, realMsUntil, secs } from '../format.js';
import { icon } from '../icons.js';
import { fmtClock } from '../../../../shared/economy.js';
import { AUCTION, DEPO_SINIF, VIP, nextVip } from '../../../../shared/constants.js';

export function mezatApp(ctx) {
  const { store, net } = ctx; const bas = h('h3', { class: 'tabela-yazi' }), alt = h('p', { class: 'sayi' });
  const ust = h('div', { class: 'mz-ust' }, icon('tokmak'), h('div', null, bas, alt), h('button', { class: 'btn ana', type: 'button', onclick: () => ctx.travel('depo') }, 'Depolara git', h('kbd', { class: 'tus' }, 'J')));
  const kart = DEPO_SINIF.map((d, tier) => { const no = h('b', { class: 'tabela-yazi' }), durum = h('p'), fiyat = h('b', { class: 'tabela-yazi sayi mz-fiyat' }); const el = h('article', { class: 'mz-kart', style: `--r:${d.renk}` }, h('header', null, h('b', { class: 'sinif', style: `--r:${d.renk}` }, d.ad), no), fiyat, durum, h('p', { class: 'alan-ipucu' }, d.not), h('button', { class: 'btn', type: 'button', onclick: () => ctx.travel('depo:' + tier) }, 'Bu bloğa git')); return { tier, no, durum, fiyat, el }; });
  const el = h('div', { class: 'mz kaydir' }, ust, h('div', { class: 'mz-kartlar' }, kart.map((k) => k.el)), h('p', { class: 'alan-ipucu' }, `Ucuz, orta ve pahalı bloklarda birer depo aynı anda açılır. Üçü de bitince ${AUCTION.turMs / 1000} saniye sonra yenileri gelir. Teklif yalnız deponun önünde dururken verilir; birine verdikten sonra yürüyüp ötekine de verebilirsin.`));
  function refresh() {
    const c = store.clock; if (!c) return; const m = store.gameMinute(), canli = store.canliMezat, va = nextVip(m); cls(ust, 'canli', canli.length);
    setText(bas, canli.length ? `${canli.length} depo şu an mezatta` : c.tur ? `Yeni depolar ${secs(c.tur - net.serverNow())} sn sonra` : 'Yeni tur geliyor'); setText(alt, `Sıradaki VIP depo: ${Math.floor(va / 1440) + 1}. gün ${fmtClock(va)}, ${gameSpan(va - m)} sonra (gerçek ${mmss(realMsUntil(m, va, c.speed))})`);
    for (const k of kart) { const a = store.auctions[k.tier], sn = a && secs(a.endsAt - net.serverNow()), on = a && (a.phase === 'preview' || a.phase === 'bidding'); cls(k.el, 'canli', on); setText(k.no, a ? `Depo ${a.unit + 1}` : ''); setText(k.fiyat, a ? fmtMoney(a.result?.amount ?? a.bid?.amount ?? a.startPrice) : ''); show(k.fiyat, a);
      setText(k.durum, !a ? (k.tier === VIP.tier ? 'Kapalı' : 'Birazdan açılacak') : a.phase === 'preview' ? `Teklifler ${sn} sn sonra` : a.phase === 'bidding' ? `${a.bid ? a.bid.by.name + ' önde' : 'Henüz teklif yok'}, ${sn} sn` : a.phase === 'sold' ? `${a.result.name} aldı` : 'Alıcı çıkmadı'); }
  }
  return { el, refresh, tick: refresh };
}
