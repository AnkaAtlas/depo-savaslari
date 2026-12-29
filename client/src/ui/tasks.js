// İlk kez oynayanlar için kısa görev listesi. İlerleme oyuncu başına yerelde saklanır.
import { h, cls, show } from './dom.js';
import { icon } from './icons.js';
import { storage } from './settings.js';
const STEPS = [['git', 'Mezada git', 'Saat levhasındaki mezat vaktini izle. Mezat açılınca J ile depolara git.'], ['teklif', 'Teklif ver', 'Açık deponun önünde dur, B en düşük teklifi verir. Paranı aşma.'], ['kazan', 'Bir depo kazan', 'Kaybettiysen üzülme, birazdan üç depo daha açılır.'], ['raf', 'Bir ürünü rafa koy', 'U ile dükkanına dön. M ile tableti aç, Stok uygulamasından ürün seç, fiyat yaz.'], ['satis', 'İlk satışını yap', 'Müşteri raftan alır ya da pazarlık ister. Y kabul, N ret.'], ['gelistirme', 'İlk geliştirmeni al', 'Tablette Geliştirmeler. Tabela ve vitrin müşteri getirir.']];
export function createTasks(ctx, host) {
  const { store } = ctx; let st = { bitti: {}, kapali: false }, quiet = false; const key = () => 'gorev.' + (store.me?.id || '');
  const rows = STEPS.map(([k, ad, acik]) => { const el = h('li', { class: 'gorev' }, h('i', null, icon('tamam')), h('div', null, h('span', null, ad), h('small', null, acik))); el.k = k; return el; });
  const el = h('section', { class: 'gorevler', hidden: true, 'aria-label': 'İlk adımlar' }, h('div', { class: 'gorev-bas' }, 'İlk adımlar', h('button', { class: 'yalniz-ik', type: 'button', 'aria-label': 'Listeyi kapat', title: 'Listeyi kapat', onclick: () => { st.kapali = true; save(); draw(); } }, icon('kapat'))), h('ul', null, rows)); host.append(el);
  const save = () => storage.set(key(), st); const allDone = () => STEPS.every(([k]) => st.bitti[k]);
  function draw() { const next = STEPS.find(([k]) => !st.bitti[k])?.[0]; for (const r of rows) { cls(r, 'tamam', st.bitti[r.k]); cls(r, 'simdi', r.k === next); } show(el, store.ready && !st.kapali); }
  function done(k) { if (!store.ready || st.bitti[k]) return; st.bitti[k] = true; save(); draw(); if (!quiet && !st.kapali && allDone()) { ctx.toast('good', 'İlk adımlar tamam. Çarşı artık senin.'); ctx.audio.play('win'); setTimeout(() => { st.kapali = true; save(); draw(); }, 5000); } }
  function scan() { const m = store.me; if (!m) return; const s = m.stats || {}; if (s.unitsWon > 0) { done('git'); done('teklif'); done('kazan'); } if (Object.keys(store.myShop()?.slots || {}).length) done('raf'); if (s.sales > 0) { done('raf'); done('satis'); } if (Object.values(m.upgrades).some((v) => v > 0)) done('gelistirme'); }
  store.on('ready', () => { const x = storage.get(key()); st = x && x.bitti ? x : { bitti: {}, kapali: false }; quiet = true; scan(); quiet = false; if (allDone()) st.kapali = true; draw(); }); store.on('me', scan);
  ctx.bus.on('zone', (z) => { if (z?.zone === 'depo') done('git'); });
  return { done, restart() { st.kapali = false; save(); draw(); }, get state() { return st; } };
}
