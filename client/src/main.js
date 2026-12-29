import { createNet } from './net.js';
import { createStore } from './store.js';
import { createBus } from './bus.js';
import { createUI } from './ui/index.js';

// 3B taraf ayrı pakette: giriş ekranı onu beklemeden açılır, paket ilk boyamadan sonra yüklenir
let paket; const modeller = new Promise((r) => { paket = r; });
const net = createNet();
const store = createStore(net);
const bus = createBus();
let cizildi; const cizim = new Promise((r) => { cizildi = r; }); // dünya ilk kez çizildi: ekran kartı öteki işlere açık
const ui = createUI({
  root: document.getElementById('ui'), store, net, bus,
  iconFor: async (id) => (await modeller).iconFor(id), thumbFor: async (...a) => (await modeller).thumbFor(...a),
  createPreview: async (tuval, look, gerekli) => { await cizim; const m = await modeller; return gerekli() ? m.createPreview(tuval, look()) : null; },
});
// Test ve hata ayıklama kancası
window.__game = { net, store, bus, world: null, ui };

async function dunya() {
  // Giriş ekranı bağlantı kurulunca görünür; kurulamıyorsa da fazla bekleme
  await new Promise((r) => { const hazir = () => requestAnimationFrame(() => setTimeout(r)); store.on('ready', hazir); bus.on('login', hazir); setTimeout(r, 1500); });
  paket(import('./models/index.js')); const { createWorld } = await import('./world/index.js'); await new Promise((r) => setTimeout(r));
  const { settings, focus } = ui.ctx, world = await createWorld({ canvas: document.getElementById('scene'), store, net, bus, ayar: settings.world() }); window.__game.world = world; bus.emit('uiFocus', { active: focus.active }); world.start(); await world.cizildi; cizildi();
  await world.bitti; const bos = window.requestIdleCallback ?? ((f) => setTimeout(f, 200)); bos(async () => (await modeller).prepareIcons()); // oyun içinde kurmak dondurur: boş anda hazırla
}
dunya().catch((e) => { console.error('Dünya kurulamadı', e); ui.acilamadi(e); });
