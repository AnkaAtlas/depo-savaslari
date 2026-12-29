// Arayüzün giriş noktası: parçaları kurar, klavyeyi ve olayları yönlendirir.
import { mountAdmin } from './admin.js';
import './styles.css';
import { h, setText, cls, keyed, batch, isTyping } from './dom.js';
import { createSettings } from './settings.js';
import { createAudio } from './audio.js';
import { createFocus, createWindows } from './windows.js';
import { createHud, createToasts } from './hud.js';
import { createAuction } from './auction.js';
import { createHaggle } from './haggle.js';
import { createChat } from './chat.js';
import { createMenu } from './menu.js';
import { createDialogs } from './dialogs.js';
import { createTasks } from './tasks.js';
import { createDriveHud } from './drive.js';
import { createOlay } from './olay.js';
import { createSavas } from './savas.js';
import { createLogin } from './login.js';
import { createTablet } from './tablet.js';
import { fmtMoney, defOf, rarityOf, estText, num } from './format.js';
import { itemPics, thumbPics } from './pics.js';

// createPreview (isteğe bağlı): models/index.js'teki karakter önizlemesi; verilmezse yalnız 'preview' olayı yayınlanır.
export function createUI({ root, store, net, bus, iconFor, thumbFor, createPreview }) {
  root.textContent = ''; const settings = createSettings(); const audio = createAudio(settings);
  const ctx = { root, store, net, bus, settings, audio, zone: null, fmtMoney, createPreview, pic: itemPics(iconFor), thumb: thumbPics(thumbFor) };
  ctx.focus = createFocus(bus); ctx.toast = createToasts(ctx);
  ctx.act = async (t, data) => { try { return await net.request(t, data); } catch (e) { ctx.toast('bad', e.message); audio.play('error'); return null; } };
  ctx.free = () => (store.me ? store.me.money - (store.me.reserved || 0) : 0); // harcanabilir para: açık teklifte ayrılan düşülür
  let info = null; ctx.serverInfo = () => (info ||= fetch('/api/info').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  ctx.travel = async (to) => { const r = await ctx.act('travel', { to }); if (!r) return; ctx.windows.closeAll(); bus.emit('teleport', { pos: r.pos, r: r.r }); };

  // Eşya ızgarası, seçim listesi ve satır listesi (anahtarlı; düğümler korunur)
  ctx.cells = (box, items, update, onPick) => { box.__p = onPick; keyed(box, items, (i) => i.uid, (it) => { const r = rarityOf(it); const alt = h('span', { class: 'hc-deger sayi' }), dur = h('i'); const b = h('button', { class: 'hc', type: 'button', style: `--nadir:${r.color}`, onclick: () => box.__p(b.it) }, ctx.pic(it.def), h('span', { class: 'hc-ad' }, defOf(it).name), alt, h('span', { class: 'hc-durum' }, dur)); Object.assign(b, { alt, dur }); return b; }, (b, it) => { b.it = it; setText(b.alt, it.repairEnd ? 'Atölyede' : estText(it, store.clock?.trend)); b.dur.style.transform = `scaleX(${it.cond / 100})`; b.title = `${defOf(it).name}, ${rarityOf(it).name}, durum %${num(it.cond)}`; update(b, it); }); };
  ctx.list = (box, items, update, onPick) => { box.__p = onPick; keyed(box, items, (i) => i.uid, (it) => { const s = h('span', { class: 'sayi' }); const b = h('button', { class: 'sc', type: 'button', role: 'option', onclick: () => box.__p(b.it) }, ctx.pic(it.def), h('span', { class: 'kes' }, defOf(it).name), s); b.s = s; return b; }, (b, it) => { b.it = it; setText(b.s, estText(it, store.clock?.trend)); update(b, it); }); };
  ctx.rows = (box, items, mk, update, tag = 'div') => keyed(box, items, (i) => i.uid, (it) => { const son = mk(it), alt = h('span', { class: 'alan-ipucu sayi' }), sag = h('span', { class: 'sayi is-sag' }); const el = h(tag, { class: 'is' }, ctx.pic(it.def), h('div', { style: 'min-width:0' }, h('b', { class: 'kes', style: 'display:block' }, defOf(it).name), alt), sag, son); el.r = { el, son, alt, sag }; return el; }, (el, it) => update(el.r, it));

  const hud = createHud(ctx); ctx.auction = createAuction(ctx); ctx.haggle = createHaggle(ctx); const chat = createChat(ctx);
  ctx.windows = createWindows(ctx); ctx.menu = createMenu(ctx); createDialogs(ctx); ctx.tasks = createTasks(ctx, hud.sol); ctx.tablet = createTablet(ctx); hud.alt.prepend(ctx.tablet.ipucuEl); ctx.drive = createDriveHud(ctx); ctx.olay = createOlay(ctx); ctx.savas = createSavas(ctx); const login = createLogin(ctx); ctx.logout = () => { login.forget(); location.reload(); };
  const sessiz = (p) => { for (const k in p) if (k !== 'mins' && k !== 'net') return false; return true; }; // yalnız sayaç ilerledi: pencereleri yeniden çizme
  const refresh = batch(() => ctx.windows.refresh()); for (const e of ['me', 'shop', 'clock', 'board', 'players', 'auction', 'assets', 'used', 'laps', 'veh', 'vehDel', 'lot', 'sellers', 'olay']) store.on(e, (x) => { if (ctx.windows.count && !(e === 'me' && sessiz(x))) refresh(); });

  // --- Yönetim penceresi (F2) ---
  function adminWindow() {
    if (ctx.windows.has('yonetim')) return ctx.windows.closeId('yonetim'); const box = h('div'); const m = mountAdmin(box, { net, iconFor, me: () => store.me, toast: ctx.toast, embedded: true });
    ctx.windows.open({ id: 'yonetim', title: 'Yönetim', icon: 'ayar', size: 'genis', money: false, comp: { el: box, destroy: () => m.dispose() }, focus: () => box.querySelector('input') });
  }

  // --- Klavye ---
  let quietView = false;
  window.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { if (chat.close() || ctx.haggle.escape() || (ctx.auction.customOpen && (ctx.auction.closeCustom(), true)) || ctx.windows.escape()) { e.preventDefault(); e.stopPropagation(); } return; }
    if (e.key === 'F2') { e.preventDefault(); if (!e.repeat && (store.ready || login.shown)) adminWindow(); return; }
    if (e.key === 'F1') { e.preventDefault(); settings.set('help', !settings.data.help); return; }
    if (!store.ready || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLocaleLowerCase('en'); const win = ctx.windows.count > 0;
    if (e.key === 'Tab') { if (!win) { e.preventDefault(); hud.showBoard(true); } return; } if (e.repeat) return;
    if (k === 'm') { if (ctx.tablet.acik || !win) { e.preventDefault(); ctx.tablet.toggle(); } return; }
    if (k === 'y' || k === 'n' || k === 'k') { if (ctx.haggle.key(k)) e.preventDefault(); return; }
    if (win) return; if (ctx.savas.key(k) || ctx.olay.key(k)) { e.preventDefault(); return; }
    if (e.key === 'Enter') { if (e.target.tagName === 'BUTTON') return; e.preventDefault(); chat.open(); }
    else if (k === 'j') ctx.travel('depo'); else if (k === 'u') ctx.travel('shop:' + store.me.shopId);
    else if (k === 'v') { if (ctx.drive.driving) return; // arabada V kamerayı değiştirir, yürüyüş bakışı aynı kalır
      quietView = true; settings.set('view', settings.data.view === 'third' ? 'first' : 'third'); quietView = false; }
    else if ('1234'.includes(k)) bus.emit('emote', { e: ['wave', 'bid', 'cheer', 'sad'][+k - 1] });
    else if (ctx.auction.visible) { const i = { b: 0, g: 1, h: 2 }[k]; if (i !== undefined) ctx.auction.bidAt(i); else if (k === 't') { e.preventDefault(); ctx.auction.openCustom(); } }
  }, true);
  window.addEventListener('keyup', (e) => { if (e.key === 'Tab') hud.showBoard(false); }, true); window.addEventListener('blur', () => hud.showBoard(false));
  // HUD düğmeleri odağı tutmasın; Enter ve boşluk oyunda kalsın
  root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; audio.play('click'); if (e.detail && b.closest('.hud,.mezat,.pazarlik')) b.blur(); });
  root.addEventListener('contextmenu', (e) => { if (!isTyping(e.target)) e.preventDefault(); });

  // --- Olaylar ---
  bus.on('zone', (z) => { ctx.zone = z?.zone ?? null; ctx.auction.draw(); if (ctx.windows.count) refresh(); });
  bus.on('notice', (m) => ctx.toast(m.kind, m.text)); // dünyanın kendi bildirimleri (araca binilemedi gibi)
  store.on('toast', (m) => { ctx.toast(m.kind, m.text); audio.play(m.kind === 'bad' ? 'error' : m.kind === 'money' ? 'coin' : 'notify', 200); });
  store.on('sale', (m) => {
    if (!store.me || m.shop !== store.me.shopId) return; ctx.tasks.done('satis'); audio.play('cash', 150); if (m.buyer && m.buyer !== 'npc') return; // oyuncuya satışı sunucu bildirir
    const rep = Math.round((m.repDelta || 0) * 10) / 10;
    ctx.toast('money', `${defOf({ def: m.def }).name} satıldı: ${fmtMoney(m.price)}${rep ? `, saygınlık ${rep > 0 ? '+' : '−'}${num(Math.abs(rep), rep % 1 ? 1 : 0)}` : ''}`);
  });
  // Kapı zili: müşteri dükkanına girdiğinde, sen de içerideyken
  const seen = new Set(); store.on('customer', (c) => {
    if (!store.me || c.shop !== store.me.shopId || seen.has(c.id)) return; seen.add(c.id); if (seen.size > 300) seen.clear(); let len = 0; for (let i = 1; i < c.path.length; i++) len += Math.hypot(c.path[i][0] - c.path[i - 1][0], c.path[i][1] - c.path[i - 1][1]);
    const ms = c.t0 + len / (c.speed || 1.4) * 1000 - net.serverNow(); if (ms > 0 && ms < 90000) setTimeout(() => { if (ctx.zone === 'shop:' + store.me?.shopId) audio.play('door', 400); }, ms);
  });

  // --- Bağlantı ---
  // Sunucu güncellenip yeniden açıldıysa eski sekme yeni sürümü yükler
  let surum = ''; const surumBak = () => fetch('/api/info', { cache: 'no-store' }).then((r) => r.json()).then((i) => { if (!i?.surum) return; if (surum && surum !== i.surum) location.reload(); surum = i.surum; }).catch(() => {}); if (net.connected) surumBak();
  let everReady = false, kicked = false, dropTimer = 0;
  ctx.onLoginNeeded = () => { clearTimeout(dropTimer); hud.veil(false); login.visible(true); ctx.windows.closeAll(); }; // önce odak: yoksa kapanan pencere imleci kilitler
  store.on('net', (s) => {
    if (kicked) return; if (s === 'open') { surumBak(); clearTimeout(dropTimer); login.resume(); return; }
    hud.showBoard(false); clearTimeout(dropTimer); dropTimer = setTimeout(() => { if (!store.ready && !kicked) { hud.veil(true, 'Bağlantı koptu', everReady ? 'Sunucuya yeniden bağlanılıyor. Dükkanın ve paran sunucuda duruyor.' : 'Oyun sunucusu yanıt vermiyor. Bilgisayarda sunucunun çalıştığını denetle.'); ctx.focus.set('kopuk', true); } }, everReady ? 600 : 1500);
  });
  store.on('kicked', (m) => { kicked = true; clearTimeout(dropTimer); ctx.focus.set('kopuk', true); ctx.windows.closeAll(); hud.veil(true, 'Oyundan çıkarıldın', m.reason || 'Yönetici bağlantını kapattı.', true); });
  store.on('ready', () => { everReady = true; clearTimeout(dropTimer); hud.veil(false); ctx.focus.set('kopuk', false); if (login.shown) login.visible(false); cls(root, 'oyunda', true); });

  // Yalnız değişen ayar gider: dünya V tuşu ya da tekerlekle bakışı kendisi de değiştirebilir
  settings.on('change', (k) => { const w = settings.world(); if (k in w && !quietView) bus.emit('settings', { [k]: w[k] }); }); bus.emit('settings', settings.world());
  const tick = setInterval(() => { if (document.hidden && !store.ready) return; hud.tick(); ctx.auction.tick(); ctx.haggle.tick(); ctx.olay.tick(); ctx.savas.tick(); }, 200); const slow = setInterval(() => ctx.windows.tick(), 500);
  if (net.connected && !store.ready) login.resume();
  // 3B dünya kurulamazsa boş ekran yerine nedeni söylenir
  const acilamadi = (e) => { ctx.focus.set('kopuk', true); hud.veil(true, 'Oyun çizilemiyor', /webgl/i.test(e?.message) ? 'Tarayıcı ekran kartını kullanamıyor. Tarayıcı ayarlarında donanım hızlandırmayı aç, ekran kartı sürücüsünü güncelle ya da başka bir tarayıcı dene.' : `Bir hata oluştu: ${e?.message ?? e}`, true); };
  return { ctx, acilamadi, open: ctx.menu.open, toast: ctx.toast, adminWindow, dispose() { clearInterval(tick); clearInterval(slow); } };
}
