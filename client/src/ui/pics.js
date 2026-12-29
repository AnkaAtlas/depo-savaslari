// Eşya resmi: iconFor ile bir kez üretilir, gelmezse kategori ikonu kalır.
import { h } from './dom.js';
import { icon } from './icons.js';
import { ITEM_BY_ID } from '../../../shared/catalog.js';
// Araba ve dükkan parçası resimleri: models/index.js thumbFor(tür, kimlik, seçenek) hazırsa ondan, değilse yer tutucu simge.
export function thumbPics(thumbFor) {
  const urls = new Map(); const get = (kind, id, opts) => { const k = kind + '|' + id + '|' + JSON.stringify(opts || {}); let p = urls.get(k); if (!p) { if (urls.size > 160) urls.delete(urls.keys().next().value); p = Promise.resolve().then(() => (thumbFor ? thumbFor(kind, id, opts) : null)).catch(() => { urls.delete(k); return null; }); urls.set(k, p); } return p; };
  const IK = { car: 'araba', piece: 'raflar', biz: 'bina' };
  return (kind, id, opts, extra = '') => {
    const ph = icon(IK[kind] || 'stok'), im = h('img', { alt: '', draggable: 'false', decoding: 'async', hidden: true }); const el = h('span', { class: `resim thm ${extra}` }, ph, im); let cur = '';
    el.set = (id2, o2) => { const k = id2 + JSON.stringify(o2 || {}); if (k === cur) return; cur = k; ph.style.color = o2?.hex || ''; get(kind, id2, o2).then((u) => { if (cur !== k) return; im.hidden = !u; ph.style.display = u ? 'none' : ''; if (u) im.src = u; }); }; el.set(id, opts); return el;
  };
}
export function itemPics(iconFor) {
  const urls = new Map(); const get = (id) => { let p = urls.get(id); if (!p) { p = Promise.resolve().then(() => iconFor(id)).catch(() => { urls.delete(id); return null; }); urls.set(id, p); } return p; };
  return (id, extra = '') => { const el = h('span', { class: 'resim ' + extra }, icon(ITEM_BY_ID[id]?.cat || 'hurda')); get(id).then((u) => { if (!u) return; const im = h('img', { alt: '', draggable: 'false', decoding: 'async' }); im.onload = () => { el.textContent = ''; el.append(im); }; im.src = u; }); return el; };
}
