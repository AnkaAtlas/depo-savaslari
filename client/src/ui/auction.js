// Mezat kürsüsü ve ganimet ekranı.
import { h, add, setText, show, cls, setVar, keyed, reducedMotion } from './dom.js';
import { icon } from './icons.js';
import { fmtMoney, secs, sinifAdi, bidOptions, defOf, rarityOf, condText, estText, estRange, signed } from './format.js';
import { bidResetMs, AUCTION, DEPO_SINIF, VIP } from '../../../shared/constants.js';
import { roundPrice } from '../../../shared/economy.js';
import { depoOnunde } from '../../../shared/layout.js';

export function createAuction(ctx) {
  const { store, net, root } = ctx; let busy = false, custom = false, total = 1, lastKey = '', lastTick = 0, sozAt = 0;
  const serit = h('i'); const ad = h('span', { class: 'tabela-yazi' }); const adet = h('small'); const ipucu = h('p', { class: 'mezat-ipucu' }); const gecmis = h('div', { class: 'mezat-gecmis sayi' });
  const tutar = h('div', { class: 'mezat-tutar tabela-yazi sayi' }); const kim = h('div', { class: 'mezat-kim' }); const sn = h('div', { class: 'mezat-sn tabela-yazi sayac' }); const kart = h('div', { class: 'mezat-kart', 'aria-live': 'polite' }, tutar, kim, sn);
  const soz = h('p', { class: 'mezat-soz' });
  const mk = (key, k) => { const y = h('span', { class: 'sayi' }); const b = h('button', { class: 'btn' + (k === 0 ? ' ana tam' : ' koyu'), type: 'button', onclick: () => bidAt(k) }, y, h('kbd', { class: 'tus' }, key)); b.y = y; return b; };
  const btns = [mk('B', 0), mk('G', 1), mk('H', 2)]; const not = h('p', { class: 'mezat-not', hidden: true });
  const ozelAc = h('button', { class: 'btn koyu kucuk tam', type: 'button', onclick: () => openCustom() }, 'Tutar yaz', h('kbd', { class: 'tus' }, 'T'));
  const giris = h('input', { class: 'girdi', type: 'number', min: 1, step: 1, inputmode: 'numeric', 'aria-label': 'Teklif tutarı' });
  const ozel = h('form', { class: 'mezat-ozel', hidden: true, onsubmit: (e) => { e.preventDefault(); const v = Math.round(+giris.value); if (v > 0) bid(v).then((ok) => { if (ok) closeCustom(); else giris.select(); }); } }, h('div', { class: 'para-girdi' }, giris), h('button', { class: 'btn ana kucuk', type: 'submit' }, 'Ver'));
  giris.addEventListener('blur', () => setTimeout(() => { if (custom && !ozel.contains(document.activeElement)) closeCustom(); }, 0));
  const dugme = h('div', { class: 'mezat-dugme' }, not, btns, ozelAc, ozel);
  const el = h('section', { class: 'mezat', hidden: true, 'aria-label': 'Açık arttırma' }, h('div', { class: 'levha' }, h('div', { class: 'mezat-kepenk' }, serit), h('div', { class: 'mezat-bilgi' }, h('div', { class: 'mezat-bas' }, ad, adet), ipucu, gecmis, soz), kart, dugme));
  root.append(el);

  const mine = (a) => a?.bid?.by.kind === 'player' && a.bid.by.id === store.me?.id;
  const inYard = () => ctx.zone === 'depo';
  // Uzaktan teklif yok: yalnız önünde durulan depo
  const onunde = (a) => { const p = store.players.get(store.me?.id)?.p; return !!a && !!p && depoOnunde(a.unit, p[0], p[2]); };
  const gitDe = (a) => `Teklif vermek için Depo ${a.unit + 1} önüne git.`; let yerinde = false;
  async function bid(amount) {
    const a = store.auction; if (busy || !a) return false; if (a.phase !== 'bidding') { ctx.toast('info', 'Teklifler henüz açılmadı.'); return false; }
    if (!onunde(a)) { ctx.toast('info', gitDe(a)); return false; } if (mine(a)) { ctx.toast('info', 'En yüksek teklif zaten senin.'); return false; }
    if (amount > ctx.free()) { ctx.toast('bad', `Paran yetmiyor: ${fmtMoney(amount - ctx.free())} eksik.`); ctx.audio.play('error'); return false; }
    busy = true; draw(); const r = await ctx.act('bid', { amount, tier: a.tier }); busy = false; draw(); if (r) { ctx.tasks?.done('teklif'); ctx.bus.emit('emote', { e: 'bid' }); } return !!r;
  }
  const bidAt = (i) => { const a = store.auction; if (a) bid(bidOptions(a)[i]); };
  function openCustom() { const a = store.auction; if (el.hidden || !a || a.phase !== 'bidding') return; if (!onunde(a)) return void ctx.toast('info', gitDe(a)); custom = true; giris.value = bidOptions(a)[0]; ctx.focus.set('teklif', true); draw(); giris.focus(); giris.select(); }
  function join() { const a = store.auction; if (!a) return; if (a.phase === 'preview') ctx.toast('info', `Teklifler ${secs(a.endsAt - net.serverNow())} sn sonra açılır. Kapıdan içeri bak.`); else if (a.phase === 'bidding') { if (mine(a)) ctx.toast('info', 'En yüksek teklif zaten senin.'); else openCustom(); } }
  function closeCustom() { if (!custom) return; custom = false; giris.blur(); draw(); ctx.focus.set('teklif', false); }

  function draw() {
    const a = store.auction; const on = !!a && inYard() && store.ready; show(el, on); if (!on) { if (custom) closeCustom(); return; }
    const me = mine(a), yer = yerinde = onunde(a); if (custom && !yer) closeCustom(); const amount = a.bid?.amount ?? a.startPrice; const open = a.phase === 'bidding';
    setText(ad, `Depo ${a.unit + 1}, ${a.tier === 3 ? 'VIP' : DEPO_SINIF[a.tier].ad.toLocaleLowerCase('tr')}`); setText(adet, `${a.kind === 'gece' ? 'Gece mezadı, ' : ''}${a.count} eşya`); setText(ipucu, a.tier === 3 ? `Sahtelik oranı %${a.sahte}${a.araba ? '. İçinde özel araba var!' : ''}` : a.hint);
    const past = a.history.slice(-3, -1).reverse(); keyed(gecmis, past, (x) => x.name + x.amount, (x) => h('span', null, `${fmtMoney(x.amount)} ${x.name}`)); show(gecmis, past.length);
    setText(tutar, a.phase === 'unsold' ? 'Satılmadı' : fmtMoney(a.phase === 'sold' && a.result ? a.result.amount : amount));
    const won = a.phase === 'sold' && a.result?.id === store.me?.id;
    setText(kim, a.phase === 'sold' ? (won ? 'Depo senin!' : `${a.result?.name} aldı`) : a.phase === 'unsold' ? 'Alıcı çıkmadı' : a.bid ? (me ? 'Teklif sende' : a.bid.by.name) : 'Başlangıç fiyatı');
    cls(kart, 'bende', me || won);
    const o = bidOptions(a); const money = ctx.free(); const poor = open && !me && money < o[0];
    ['', '', ''].forEach((_, i) => { setText(btns[i].y, i ? fmtMoney(o[i]) : `${fmtMoney(o[0])} ver`); btns[i].disabled = busy || !open || me || money < o[i]; show(btns[i], open && yer && !custom); });
    show(ozelAc, open && yer && !custom && !me && !poor); show(ozel, open && yer && custom);
    const n = a.phase === 'preview' ? 'Kapıdan içeri bak. Kapalı kolilerde ne olduğunu kimse bilmiyor.' : a.phase === 'sold' ? (won ? 'Eşyalar stok odana taşındı.' : 'Bu depo kapandı.') : a.phase === 'unsold' ? 'Kimse teklif vermedi.' : me ? `${fmtMoney(amount)} teklifte. Geçilirsen geri döner.` : open && !yer ? gitDe(a) : poor ? `Paran yetmiyor. En az ${fmtMoney(o[0])} gerekli, sende ${fmtMoney(money)} var.` : '';
    setText(not, n); show(not, n); if (sozAt && Date.now() - sozAt > 9000) { setText(soz, ''); sozAt = 0; }
    time();
  }
  function time() {
    const a = store.auction; if (!a || el.hidden) return; const left = Math.max(0, a.endsAt - net.serverNow()); const s = secs(left);
    show(sn, a.phase === 'preview' || a.phase === 'bidding'); setText(sn, s + ' sn'); setVar(serit, '--kalan', a.phase === 'sold' || a.phase === 'unsold' ? '0%' : Math.min(100, left / total * 100).toFixed(1) + '%');
    cls(el, 'son', a.phase === 'bidding' && s <= 3); if (a.phase === 'bidding' && s <= 3 && s > 0 && lastTick !== a.endsAt + s) { lastTick = a.endsAt + s; ctx.audio.play('tick'); }
  }
  let odak = null; const sure = (a) => { const left = a.endsAt - net.serverNow(); const base = a.phase === 'preview' ? (a.tier === VIP.tier ? VIP.previewMs : AUCTION.previewMs) : a.bid ? bidResetMs(a.history.length) : AUCTION.firstBidMs; total = Math.max(left, Math.min(base, left * 3)); lastKey = a.id + a.phase + (a.bid?.amount || 0); };
  store.on('auction', (a, { old }) => {
    const yakin = a && store.auction === a; if (a && old?.id === a.id && a.bid?.amount !== old.bid?.amount && mine(old) && !mine(a) && (!yakin || !inYard())) { ctx.audio.play('outbid'); ctx.toast('bad', `${sinifAdi(a.tier)}: ${a.bid.by.name} seni geçti, ${fmtMoney(a.bid.amount)}`); }
    if (a && a.phase === 'preview' && a.id !== old?.id && a.tier === VIP.tier) { ctx.toast('info', `VIP depo açıldı! Sahtelik oranı %${a.sahte}${a.araba ? ', içinde özel araba var' : ''}.`); ctx.audio.play('notify'); }
    if (yakin) {
      const key = a.id + a.phase + (a.bid?.amount || 0); const left = a.endsAt - net.serverNow();
      if (key !== lastKey) sure(a); else total = Math.max(total, left);
      const same = old && old.id === a.id;
      if (same && a.bid && a.bid.amount !== old.bid?.amount) { if (!reducedMotion()) { tutar.classList.remove('vur'); void tutar.offsetWidth; tutar.classList.add('vur'); } if (inYard()) ctx.audio.play(mine(old) && !mine(a) ? 'outbid' : 'bid'); }
      if (a.phase === 'sold' && (!same || old.phase !== 'sold') && (inYard() || mine(old))) ctx.audio.play('gavel');
      if (a.phase === 'bidding' && same && old.phase === 'preview' && inYard()) ctx.audio.play('tap');
      if (a.phase === 'preview' && !same) setText(soz, '');
    }
    draw();
  });
  store.on('say', (m) => { if (m.who === 'auctioneer' && m.tier === store.auction?.tier) { setText(soz, m.text); sozAt = Date.now(); } });
  store.on('me', (p) => { if ('money' in p || 'reserved' in p) draw(); }); store.on('ready', () => { const a = store.auction; if (a) total = Math.max(1, a.endsAt - net.serverNow()); draw(); });

  // --- Ganimet ---
  const queue = [];
  store.on('loot', (m) => { queue.push(m); ctx.audio.play('win'); setTimeout(nextLoot, 900); });
  function nextLoot() { if (!queue.length || ctx.windows.has('ganimet')) return; if (ctx.windows.count || ctx.focus.active) { setTimeout(nextLoot, 700); return; } showLoot(queue.shift()); }
  function showLoot(m) {
    const items = [...m.items].sort((a, b) => (a.est[0] + a.est[1]) - (b.est[0] + b.est[1])); let i = 0, lo = 0, hi = 0, timer = 0, doneAt = 0;
    const grid = h('div', { class: 'ganimet-izgara' }); const cells = items.map((it) => {
      const d = defOf(it), r = rarityOf(it); const c = h('div', { class: 'gn kapali', style: `--nadir:${r.color}` }, ctx.pic(it.def), h('b', null, d.name), h('span', { class: 'nadir', style: `--nadir:${r.color}` }, r.name), h('span', { class: 'deger' }, condText(it.cond)), h('span', { class: 'deger sayi' }, estText(it, store.clock?.trend))); if (d.rarity === 3) c.classList.add('efsane'); return c;
    }); add(grid, cells);
    const sayac = h('dd', { class: 'tabela-yazi sayi' }), deger = h('dd', { class: 'tabela-yazi sayi' }), fark = h('dd', { class: 'tabela-yazi sayi' }); const atla = h('button', { class: 'btn ana', type: 'button', 'data-odak': '', onclick: () => { if (i < items.length) return all(); if (performance.now() - doneAt > 700) ctx.windows.closeId('ganimet'); /* düğme yeni 'Kapat' olduysa bu tıklama 'Hepsini aç' içindi */ } });
    const alt = h('div', { class: 'ganimet-alt' }, h('dl', null, h('div', null, h('dt', null, 'Açılan'), sayac), h('div', null, h('dt', null, 'Ödediğin'), h('dd', { class: 'tabela-yazi sayi' }, fmtMoney(m.price))), h('div', null, h('dt', null, 'Toplam tahmini değer'), deger), h('div', null, h('dt', null, 'Tahmini kâr farkı'), fark)), atla);
    const foot = () => { setText(sayac, `${i} / ${items.length}`); setText(deger, i ? `${fmtMoney(roundPrice(lo))} – ${fmtMoney(roundPrice(hi))}` : '₺0'); const mid = (lo + hi) / 2 - m.price; const done = i >= items.length; setText(fark, done ? signed(roundPrice(Math.abs(mid)) * Math.sign(mid)) : '...'); cls(fark, 'arti', done && mid >= 0); cls(fark, 'eksi', done && mid < 0); setText(atla, done ? 'Kapat' : 'Hepsini aç'); };
    const one = (quiet) => { const it = items[i], c = cells[i]; c.classList.remove('kapali'); if (!quiet) { c.classList.add('yeni'); c.scrollIntoView({ block: 'nearest' }); ctx.audio.play(defOf(it).rarity >= 2 ? 'rare' : 'reveal'); } const [a, b] = estRange(it, store.clock?.trend); lo += a; hi += b; i++; if (i >= items.length && !quiet) doneAt = performance.now(); foot(); };
    const run = () => { if (i >= items.length) return; one(); timer = setTimeout(run, defOf(items[Math.min(i, items.length - 1)]).rarity >= 2 ? 650 : 330); };
    const all = () => { clearTimeout(timer); while (i < items.length) one(true); ctx.audio.play('cash'); };
    foot(); ctx.windows.open({ id: 'ganimet', title: `Depo ${m.unit + 1} senin: ${m.hint}`, icon: 'stok', size: 'orta', money: false, comp: { el: h('div', { class: 'ganimet' }, grid, alt), destroy: () => clearTimeout(timer) }, onClose: () => setTimeout(nextLoot, 300) });
    timer = setTimeout(run, 500); if (reducedMotion()) all();
  }
  // Başka bloğa yürüyünce kart o bloğun deposuna geçer
  function tick() { const a = store.auction; if ((a?.id ?? null) !== odak) { odak = a?.id ?? null; if (custom) closeCustom(); setText(soz, ''); if (a) sure(a); draw(); } else if (a && !el.hidden && onunde(a) !== yerinde) draw(); time(); }
  return { draw, tick, bidAt, openCustom, closeCustom, join, get customOpen() { return custom; }, get visible() { return !el.hidden; }, showLoot, el };
}
