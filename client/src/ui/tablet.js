// Tablet (M): ana ekran + uygulamalar. Uygulamalar ilk açılışta kurulur, gizlenince durumları kalır, yalnız görünen yenilenir.
import { h, setText, setAttr, show, cls, keyed, reducedMotion } from './dom.js';
import { icon } from './icons.js';
import { storage } from './settings.js';
import { fmtMoney, gameSpan } from './format.js';
import { fmtClock } from '../../../shared/economy.js';
import { CATEGORIES } from '../../../shared/catalog.js';
import { GRUPLAR, UYGULAMALAR, UYG } from './apps/index.js';
import { simge } from './apps/simge.js';
import { duvarKagidi } from './apps/duvar.js';
import { uyarilar } from './apps/uyari.js';

export function createTablet(ctx) {
  const { store } = ctx; const state = Object.fromEntries(UYGULAMALAR.map((a) => [a.id, {}])), live = {}; let app = null, acik = false, stack = [];
  const gorunur = (a) => !!a && (!a.kosul || !!a.kosul(ctx));
  // Oyunda geçen süre (dakika): sunucu birkaç saniyede bir yollar, arası saatle tamamlanır
  ctx.mins = () => (store.me?.mins || 0) + Math.max(0, store.gameMinute() - (store.minsAt ?? store.gameMinute()));

  // ---- Üst çubuk ----
  const geriB = h('button', { class: 'tb-geri', type: 'button', 'aria-label': 'Geri', title: 'Geri (Esc)', onclick: () => geri() }, icon('geri')); const baslik = h('h2', { class: 'tabela-yazi kes', id: 'pb-tablet' });
  const gun = h('span', { class: 'sayi' }), saat = h('b', { class: 'sayac' }), para = h('span', { class: 'tb-para tabela-yazi sayi' });
  const ust = h('header', { class: 'tb-ust' }, geriB, baslik, h('span', { class: 'tb-saat' }, gun, saat), para, h('button', { class: 'yalniz-ik', type: 'button', 'aria-label': 'Tableti kapat', title: 'Kapat (M)', onclick: () => close() }, icon('kapat')));
  // ---- Yan şerit: aynı gruptaki uygulamalar ----
  const serit = h('nav', { class: 'tb-serit', 'aria-label': 'Aynı bölümdeki uygulamalar' }); const kepenk = h('div', { class: 'tb-kepenk', 'aria-hidden': 'true' }); const sahne = h('div', { class: 'tb-sahne', tabindex: '-1' }); const govde = h('div', { class: 'tb-app' }, serit, sahne, kepenk);
  const rozet = () => h('b', { class: 'rozet', hidden: true }); const rozetYaz = (el, r) => { show(el, !!r); if (r) { setText(el, r.n > 99 ? '99+' : r.n || '!'); cls(el, 'acil', r.acil); } };
  const seritDug = Object.fromEntries(UYGULAMALAR.map((a) => { const r = rozet(); const b = h('button', { type: 'button', class: 'tb-yan', title: a.ad, onclick: () => go(a.id) }, h('span', { class: 'tb-yan-ik' }, simge(a.id), r), h('span', null, a.kisa || a.ad)); b.r = r; return [a.id, b]; }));

  // ---- Ana ekran ----
  const ev = (() => {
    const duvar = duvarKagidi(); const buyukSaat = h('div', { class: 'ev-saat tabela-yazi sayac' }), tarih = h('p', { class: 'ev-gun' }), mezat = h('span'), moda = h('p', { class: 'ev-moda' }); const mezatD = h('button', { class: 'ev-mezat', type: 'button', onclick: () => go('mezat') }, icon('tokmak'), mezat);
    const liste = h('div', { class: 'ev-liste' }), yok = h('p', { class: 'ev-yok' }, 'Bekleyen iş yok. Keyfine bak.');
    const dug = {}; const gruplar = GRUPLAR.map(([g, ad]) => { const us = UYGULAMALAR.filter((a) => a.grup === g); const bs = us.map((a) => { const r = rozet(); const b = h('button', { type: 'button', class: `uyg g-${g}`, onclick: () => go(a.id) }, h('span', { class: 'uyg-ik' }, simge(a.id)), h('span', { class: 'uyg-ad' }, a.ad), r); b.r = r; dug[a.id] = b; return b; }); return h('section', { class: `ev-grup eg-${g}`, 'aria-label': ad, style: `--n:${us.length}` }, h('h3', null, ad), h('div', { class: 'ev-uyg' }, bs)); });
    const el = h('div', { class: 'ev' }, duvar.el, h('div', { class: 'ev-sol' }, h('div', { class: 'ev-kart' }, buyukSaat, tarih, mezatD, moda), h('div', { class: 'ev-kart ev-sirada' }, h('h3', null, 'Sırada'), liste, yok)), h('div', { class: 'ev-sag' }, gruplar));
    // Ok tuşları simgeler arasında en yakın komşuya gider
    el.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const bs = [...el.querySelectorAll('.uyg')].filter((b) => !b.hidden); const cur = bs.includes(document.activeElement) ? document.activeElement : null; if (!cur) return bs[0]?.focus();
      const m = (b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [cx, cy] = m(cur); let best = null, bs0 = 1e9; for (const b of bs) { if (b === cur) continue; const [x, y] = m(b), fw = (x - cx) * d[0] + (y - cy) * d[1], sd = Math.abs((x - cx) * d[1]) + Math.abs((y - cy) * d[0]); if (fw < 8) continue; const s = fw + sd * 2.5; if (s < bs0) { bs0 = s; best = b; } } best?.focus();
    });
    return { el, dug, refresh(uy, roz) {
      const c = store.clock, m = store.gameMinute(), hr = m % 1440 / 60; duvar.saat(hr); setText(buyukSaat, fmtClock(m)); setText(tarih, `${Math.floor(m / 1440) + 1}. gün, ${hr < 5 ? 'gece' : hr < 11 ? 'sabah' : hr < 14 ? 'öğle' : hr < 18 ? 'öğleden sonra' : hr < 22 ? 'akşam' : 'gece'}`);
      const on = store.canliMezat.length; setText(mezat, on ? `${on} depo şu an mezatta` : c?.tur ? 'Depolar birazdan açılıyor' : 'Yeni tur geliyor'); cls(mezatD, 'canli', on);
      const hot = CATEGORIES[c?.trend?.hot]; setText(moda, hot ? `Bugün moda: ${hot.name}` : '');
      const rows = uy.slice(0, 6).map((u) => ({ ...u, k: u.app + u.text.replace(/\d+/g, '#') + (u.opts ? JSON.stringify(u.opts) : '') }));
      keyed(liste, rows, (u) => u.k, (u) => { const y = h('span'); const b = h('button', { type: 'button', class: `ev-is g-${UYG[u.app].grup}`, onclick: () => go(b.u.app, b.u.opts) }, h('span', { class: 'ev-is-ik' }, simge(u.app)), y); b.y = y; return b; }, (b, u) => { b.u = u; setText(b.y, u.text); cls(b, 'acil', u.acil); }); show(yok, !rows.length);
      for (const x of UYGULAMALAR) { rozetYaz(dug[x.id].r, roz[x.id]); show(dug[x.id], gorunur(x)); }
    } };
  })();

  const tus = h('button', { class: 'tb-ev', type: 'button', 'aria-label': 'Ana ekran', title: 'Ana ekran', onclick: () => go(null) });
  const ekran = h('div', { class: 'tb-ekran' }, ust, ev.el, govde); const cihaz = h('section', { class: 'tb', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pb-tablet', tabindex: '-1' }, h('i', { class: 'tb-kamera', 'aria-hidden': 'true' }), ekran, tus);

  // ---- Geçiş ----
  // Uygulama gizlenince kaydırma konumu kaybolmasın
  const kayar = (el) => [el, ...el.querySelectorAll('*')].filter((x) => x.scrollTop > 0 || x.scrollLeft > 0).map((x) => [x, x.scrollTop, x.scrollLeft]);
  const sakla = () => { const l = app && live[app]; if (!l || l.gizli) return; l.gizli = true; l.kay = kayar(l.el); l.odak = l.el.contains(document.activeElement) ? document.activeElement : null; l.hide?.(); };
  function go(id, opts, how = 'yeni') {
    if (id && !gorunur(UYG[id])) id = null; const ayni = id && id === app && live[id] && !live[id].gizli; if (!ayni) sakla(); if (how === 'yeni' && !id) stack = []; app = id; storage.set('tablet.son', id);
    if (id) {
      const a = UYG[id]; if (opts) Object.assign(state[id], opts); const l = live[id] ||= { ...a.kur(ctx, state[id]), gizli: true };
      for (const c of [...sahne.children]) if (c !== l.el) c.remove(); if (!l.el.parentNode) sahne.append(l.el); cihaz.dataset.grup = a.grup;
      const kom = UYGULAMALAR.filter((x) => x.grup === a.grup && gorunur(x)).map((x) => seritDug[x.id]); if (serit.children.length !== kom.length || kom.some((b, i) => serit.children[i] !== b)) serit.replaceChildren(...kom); for (const k in seritDug) setAttr(seritDug[k], 'aria-current', k === id ? 'page' : null);
      const ilk = l.gizli; l.gizli = false; l.show?.(opts || {}); l.refresh(); if (ilk && l.kay) for (const [x, t, y] of l.kay) { x.scrollTop = t; x.scrollLeft = y; }
      if (!ayni && !reducedMotion()) kepenk.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(calc(-100% + .5rem))' }], { duration: 260, easing: 'cubic-bezier(.3,.1,.2,1)' });
      if (acik && !ayni) (l.odak?.isConnected ? l.odak : l.el.querySelector('[data-odak]') || sahne).focus({ preventScroll: true });
    } else { delete cihaz.dataset.grup; if (acik) (how === 'geri' && ev.son ? ev.dug[ev.son] : cihaz).focus({ preventScroll: true }); }
    if (id) ev.son = id; show(govde, id); show(ev.el, !id); show(geriB, id); setText(baslik, id ? UYG[id].ad : store.myShop()?.name || 'Tablet'); refresh(true);
  }
  function geri() { const l = app && live[app]; if (l?.escape?.()) return true; if (!app) return false; const prev = stack.pop(); go(prev ?? null, null, 'geri'); return true; }

  // ---- Yenileme: üst çubuk, rozetler ve yalnız görünen ekran ----
  let uy = [], uyT = -1e9; const roz = {};
  function uyariTopla() { uyT = performance.now(); uy = store.me && store.ready ? uyarilar(ctx).filter((u) => gorunur(UYG[u.app])) : []; for (const k in roz) delete roz[k]; for (const u of uy) { const r = roz[u.app] ||= { n: 0, acil: false }; r.n = u.app === 'isci' ? Math.max(r.n, u.n || 0) : r.n + (u.n || 0); r.acil ||= !!u.acil; } }
  function zaman() { const m = store.gameMinute(); setText(saat, fmtClock(m)); setText(gun, `${Math.floor(m / 1440) + 1}. gün`); }
  function refresh(self) {
    if (!store.me) return; zaman(); setText(para, fmtMoney(store.me.money)); uyariTopla(); if (app) { if (self !== true) live[app]?.refresh(); for (const k in seritDug) rozetYaz(seritDug[k].r, roz[k]); } else ev.refresh(uy, roz); ipucu();
  }
  function tick() { zaman(); if (app) live[app]?.tick?.(); else if (performance.now() - uyT > 900) { uyariTopla(); ev.refresh(uy, roz); } }

  // ---- Aç, kapat ----
  function close() { ctx.windows.closeId('tablet'); }
  function open(id, opts) {
    if (!store.me || !store.ready) return; if (id && !UYG[id]) return;
    if (!acik) { if (id === undefined) id = app ?? null; stack = []; acik = true; ctx.windows.open({ id: 'tablet', box: cihaz, perde: 'tb-perde', money: false, comp: { el: cihaz, refresh, tick, escape: geri, destroy: sakla /* ekrandan kalkmadan: kaydırma konumu okunabilsin */ }, onClose() { acik = false; ipucu(); } }); go(id, opts); }
    else { if (id && app && id !== app) stack.push(app); go(id ?? null, opts); }
  }
  // ---- HUD ipucu ----
  const ipR = rozet(); const ip = h('button', { class: 'tb-ipucu', type: 'button', onclick: () => open() }, h('span', { class: 'tb-ipucu-ik' }, icon('tablet'), ipR), h('span', null, 'Tablet'), h('kbd', { class: 'tus' }, 'M'));
  function ipucu() { const n = uy.length; show(ipR, n); if (n) { setText(ipR, n); cls(ipR, 'acil', uy.some((u) => u.acil)); } setAttr(ip, 'title', uy[0]?.text || 'Tableti aç'); }
  setInterval(() => { if (!acik && store.ready && !document.hidden) { uyariTopla(); ipucu(); } }, 2000);

  const kayit = storage.get('tablet.son'); app = UYG[kayit] ? kayit : null;
  store.on('ready', () => { if (!acik) { for (const k in live) { live[k].destroy?.(); live[k].el.remove(); delete live[k]; } } uyariTopla(); ipucu(); });
  return { open, close, ipucuEl: ip, uyarilar: () => uy, toggle() { if (acik) close(); else if (!ctx.windows.count) open(); }, get app() { return app; }, get acik() { return acik; }, geri, state };
}
