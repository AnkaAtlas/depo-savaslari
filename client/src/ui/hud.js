// HUD: kasa, saat, nişan, bildirimler, sıralama, tuş yardımı, bağlantı perdesi.
import { h, add, setText, show, cls, keyed, reducedMotion } from './dom.js';
import { icon } from './icons.js';
import { fmtMoney, signed, num, gameSpan, mmss, realMsUntil, secs, defOf } from './format.js';
import { repLevel, NIGHT_END } from '../../../shared/constants.js';
import { fmtClock } from '../../../shared/economy.js';
import { CATEGORIES } from '../../../shared/catalog.js';
import { DEPO_SINIF } from '../../../shared/constants.js';
import { regionAt } from '../../../shared/map.js';

export function createToasts(ctx) {
  const box = h('div', { class: 'bildirimler', role: 'status', 'aria-live': 'polite' }); ctx.root.append(box);
  const IK = { info: 'bilgi', good: 'tamam', bad: 'uyari', money: 'kasa', duyuru: 'reklam' }; const live = new Map();
  return function toast(kind, text, ms) {
    if (!text) return; const key = kind + text; const same = live.get(key);
    if (same) { clearTimeout(same.t); same.t = setTimeout(same.end, ms || 4200); return; }
    const el = h('div', { class: 'bildirim ' + (IK[kind] ? kind : 'info') }, icon(IK[kind] || 'bilgi'), h('span', null, text)); box.append(el);
    while (box.children.length > 4) { const f = box.firstChild; f.remove(); for (const [k, r] of live) if (r.el === f) { clearTimeout(r.t); live.delete(k); } }
    const rec = { el, end: () => { live.delete(key); el.classList.add('gidiyor'); setTimeout(() => el.remove(), 260); } }; rec.t = setTimeout(rec.end, ms || Math.max(4200, text.length * 75)); live.set(key, rec);
  };
}

export function createHud(ctx) {
  const { store, net, bus, settings, root } = ctx; const hud = h('div', { class: 'hud' }); root.append(hud);
  // Kasa
  const para = h('span'); const paraBox = h('span', { class: 'kasa-para tabela-yazi' }, para); const sev = h('span'); const puan = h('span', { class: 'sayi' }); const cubuk = h('i'); const oran = h('p', { class: 'kasa-alt' }); const ayrik = h('p', { class: 'kasa-ayrik', hidden: true });
  const sol = h('div', { class: 'hud-sol' }, h('div', { class: 'levha kasa' }, paraBox, ayrik, h('div', { class: 'saygi' }, h('div', { class: 'saygi-ust' }, sev, puan), h('div', { class: 'saygi-cubuk' }, cubuk)), oran));
  // Saat
  const saat = h('span', { class: 'saat-oyun tabela-yazi sayac' }); const gun = h('span', { class: 'saat-gun' }); const mezat = h('span'); const sicak = h('span'); const soguk = h('span');
  const git = h('button', { class: 'btn ana kucuk', type: 'button', onclick: () => ctx.travel('depo') }, 'Depolara git', h('kbd', { class: 'tus' }, 'J')); const don = h('button', { class: 'btn kucuk', type: 'button', onclick: () => ctx.travel('shop:' + store.me.shopId) }, 'Dükkana dön', h('kbd', { class: 'tus' }, 'U'));
  const mezatSatir = h('div', { class: 'saat-mezat' }, icon('tokmak'), mezat); const moda = h('div', { class: 'saat-moda' }, sicak, soguk);
  const sag = h('div', { class: 'hud-sag' }, h('div', { class: 'levha saat-git' }, h('div', null, h('div', { class: 'saat-ust' }, saat, gun), mezatSatir, moda), git, don));
  // Orta
  const nisan = h('div', { class: 'nisan' }); const istemTus = h('kbd', { class: 'tus' }); const istemYazi = h('span'); const istem = h('div', { class: 'istem', hidden: true }, istemTus, istemYazi);
  const tikla = h('div', { class: 'tikla', hidden: true }, icon('fare'), 'Çevrene bakmak için sahneye tıkla');
  const fps = h('div', { class: 'fps sayi', hidden: true });
  // Tuşlar
  const tuslar = h('div', { class: 'tuslar' }); const alt = h('div', { class: 'hud-alt' }, tuslar); const bolgeAdi = h('div', { class: 'bolge-adi tabela-yazi', 'aria-hidden': 'true' }); add(hud, [sol, sag, bolgeAdi, nisan, istem, tikla, alt, fps]);
  const KEYS = [['Yürü', 'W', 'A', 'S', 'D'], ['Koş', 'Shift'], ['Zıpla', 'Boşluk'], ['Etkileş', 'E'], ['Kovala, ateş et', 'F'], ['Bakışı değiştir', 'V'], ['Depolar, dükkan', 'J', 'U'], ['Sohbet', 'Enter'], ['Sıralama', 'Tab'], ['Selam, coşku...', '1-4'], ['Yardımı gizle', 'F1']];
  function drawKeys() {
    const on = settings.data.help; tuslar.textContent = ''; cls(tuslar, 'kapali', !on);
    add(tuslar, (on ? KEYS : [['Tuşlar', 'F1']]).map(([ad, ...k]) => h('div', null, h('span', { class: 'tus-grup' }, k.map((x) => h('kbd', { class: 'tus' }, x))), h('span', null, ad))));
  }
  drawKeys(); settings.on('change', (k) => { if (k === 'help') drawKeys(); if (k === 'showFps') show(fps, settings.data.showFps); }); show(fps, settings.data.showFps);

  // Para: değişince sayarak
  let shown = null, raf = 0;
  function money(v) {
    if (shown === null || reducedMotion() || document.hidden) { cancelAnimationFrame(raf); shown = money.target = v; setText(para, fmtMoney(v)); return; }
    if (v === money.target) return; const from = shown, d = v - (money.target ?? shown); money.target = v; if (d) {
      const f = h('span', { class: 'kasa-fark' + (d < 0 ? ' eksi' : '') }, signed(d)); const lv = paraBox.parentNode; lv.querySelector('.kasa-fark')?.remove(); lv.append(f); f.addEventListener('animationend', () => f.remove());
      if (d > 0) ctx.audio.play('coin', 120);
    }
    const t0 = performance.now(); cancelAnimationFrame(raf);
    const step = (t) => { const k = Math.min(1, (t - t0) / 600); shown = from + (v - from) * (1 - (1 - k) ** 3); setText(para, fmtMoney(shown)); if (k < 1) raf = requestAnimationFrame(step); else shown = v; }; raf = requestAnimationFrame(step);
  }
  function me() {
    const m = store.me; if (!m) return; money(m.money); show(ayrik, m.reserved > 0); if (m.reserved > 0) setText(ayrik, `${fmtMoney(m.reserved)} teklifte, ${fmtMoney(ctx.free())} harcanabilir`); const l = repLevel(m.rep); setText(sev, l.name);
    setText(puan, l.next ? `${num(Math.floor(m.rep))} / ${num(l.next.min)}` : num(Math.floor(m.rep))); const lo = l.min, hi = l.next ? l.next.min : 1000;
    cubuk.style.transform = `scaleX(${Math.max(0, Math.min(1, (m.rep - lo) / (hi - lo))).toFixed(3)})`;
    const s = store.myShop(); if (s) setText(oran, `Dakikada ${num(s.rate, 1)} müşteri`);
  }
  let lastTrend = '';
  function clock() {
    const c = store.clock; if (!c) return; const m = store.gameMinute(); setText(saat, fmtClock(m)); setText(gun, `${Math.floor(m / 1440) + 1}. gün`); const hr = (m % 1440) / 60; ctx.audio.setNight(hr >= 20.5 || hr < NIGHT_END - 0.5);
    const canli = store.canliMezat, live = canli.length > 0, away = ctx.zone !== 'depo';
    const hepsi = live && canli.every((a) => a.phase === 'preview' && Math.abs(a.endsAt - canli[0].endsAt) < 500);
    setText(mezat, hepsi ? `${canli.length > 1 ? canli.length + ' depo' : DEPO_SINIF[canli[0].tier].ad + ' depo'} açıldı, teklifler ${secs(canli[0].endsAt - net.serverNow())} sn sonra` : live ? canli.map((a) => { const sn = secs(a.endsAt - net.serverNow()); return `${DEPO_SINIF[a.tier].ad} ${a.phase === 'preview' ? `açıldı ${sn} sn` : `${a.bid ? fmtMoney(a.bid.amount) : 'boş'} ${sn} sn`}`; }).join(' · ') : c.tur ? `Üç depo birden ${secs(c.tur - net.serverNow())} sn sonra açılıyor` : 'Depolar kapanıyor, yeni tur geliyor');
    show(git, live && away); show(don, !live && !ctx.drive?.driving && ctx.zone && ctx.zone !== 'sokak' && !ctx.zone.startsWith('shop:'));
    const key = `${c.trend?.hot}|${c.trend?.cold}`; if (key !== lastTrend) {
      lastTrend = key; const hot = CATEGORIES[c.trend?.hot], cold = CATEGORIES[c.trend?.cold]; sicak.textContent = ''; soguk.textContent = '';
      if (hot) add(sicak, [icon('moda'), `Moda: ${hot.name}, %25 değerli`]); if (cold) add(soguk, [icon('soguk'), `İlgi az: ${cold.name}, %20 ucuz`]); show(moda, hot || cold); show(sicak, hot); show(soguk, cold);
    }
  }
  // Yer adı: yeni bir yere girince kısa süre görünür. Sınırda gidip gelirken ve yakında gösterilmiş yerde susar
  let yer = null, aday = null, adayT = 0; const gorulen = new Map();
  function yerAdi() {
    const z = ctx.zone || ''; if (z.startsWith('shop:')) return store.shops[+z.slice(5)]?.name; if (z.startsWith('biz:')) return store.lots[+z.slice(4)]?.biz?.name; if (z === 'depo') return 'Depolar'; if (z === 'hurda') return 'Hurdacı'; if (z === 'banka') return 'Banka';
    const p = store.players.get(store.me?.id)?.p; return p ? regionAt(p[0], p[2])?.name || 'Çarşı' : null;
  }
  function bolge() {
    const ad = yerAdi(), t = performance.now(); if (!ad || !store.ready) return; if (ad !== aday) { aday = ad; adayT = t; return; } if (ad === yer || t - adayT < 500) return; const ilk = yer === null; yer = ad; if (ilk || t - (gorulen.get(ad) ?? -1e9) < 20000) return gorulen.set(ad, t);
    gorulen.set(ad, t); setText(bolgeAdi, ad); bolgeAdi.classList.remove('goster'); void bolgeAdi.offsetWidth; bolgeAdi.classList.add('goster');
  }
  bus.on('prompt', (p) => { show(istem, p); cls(nisan, 'var', p); if (p) { setText(istemTus, p.key || 'E'); setText(istemYazi, p.label); } });
  let locked = null; const syncLock = () => show(tikla, locked === false && store.ready && !ctx.focus.active);
  bus.on('lock', (l) => { locked = !!l?.locked; syncLock(); }); bus.on('uiFocus', () => setTimeout(syncLock, 400));
  bus.on('fps', (f) => { if (settings.data.showFps) setText(fps, `${Math.round(f.fps)} FPS, ${f.calls ?? '?'} çizim, ${num((f.tris || 0) / 1000)} bin üçgen`); });
  store.on('me', me); store.on('shop', me); store.on('ready', () => { shown = null; money.target = undefined; me(); clock(); show(hud, true); syncLock(); });
  show(hud, false);

  // Sıralama
  const govde = h('tbody'); const sira = h('div', { class: 'siralama', hidden: true }, h('h2', { class: 'tabela-yazi' }, 'Çarşı sıralaması'),
    h('table', { class: 'tablo' }, h('thead', null, h('tr', null, ['', 'Esnaf', 'Dükkan'].map((x) => h('th', null, x)), h('th', { class: 'sag' }, 'Toplam varlık'), h('th', { class: 'sag' }, 'Saygınlık'), h('th', null, 'Durum'))), govde)); root.append(sira);
  function board() {
    if (sira.hidden) return; const rows = store.board.map((r, i) => ({ ...r, i }));
    keyed(govde, rows, (r) => r.id, () => { const c = [h('td', { class: 'sayi' }), h('td', { class: 'kes', style: 'max-width:11rem' }), h('td', { class: 'kes', style: 'max-width:13rem' }), h('td', { class: 'sag' }), h('td', { class: 'sag' }), h('td')]; const tr = h('tr', null, c); tr.c = c; return tr; },
      (tr, r) => { cls(tr, 'ben', r.id === store.me?.id); [r.i + 1 + '.', r.name, r.shop, fmtMoney(r.worth), num(r.rep), r.online ? 'Oyunda' : 'Çevrimdışı'].forEach((v, i) => setText(tr.c[i], v)); });
  }
  store.on('board', board);

  // Bağlantı perdesi
  const kopYazi = h('p'); const kopBas = h('span', null, 'Bağlantı koptu'); const cubuklu = h('div', { class: 'cubuk' }); const yenile = h('button', { class: 'btn ana', type: 'button', hidden: true, onclick: () => location.reload() }, 'Yeniden bağlan');
  const perde = h('div', { class: 'kopuk-perde', role: 'alert', hidden: true }, h('div', { class: 'levha' }, h('h2', { class: 'tabela-yazi' }, icon('kopuk'), kopBas), kopYazi, cubuklu, yenile)); root.append(perde);
  return {
    sol, sag, alt, me, tick() { clock(); bolge(); }, showBoard(on) { if (sira.hidden === !on) return; show(sira, on); board(); },
    veil(on, title, text, final) { show(perde, on); if (on) { setText(kopBas, title); setText(kopYazi, text); show(cubuklu, !final); show(yenile, final); } },
    get veiled() { return !perde.hidden; }, itemName: (it) => defOf(it).name,
  };
}
