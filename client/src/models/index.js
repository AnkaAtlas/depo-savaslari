// Model kitaplığının dışa açılan yüzü. Geometriler ilk istekte kurulur ve önbellekte kalır.
import { ITEM_BY_ID, CATEGORIES } from '../../../shared/catalog.js';
import { finish, C, mat } from './kit.js';
import { ITEM_BUILDERS } from './items/index.js';
import { PROP_BUILDERS } from './props/index.js';
import { COVERS } from './covers.js';

export { propMaterial, glassMaterial, patchPbr, pbrUniforms, GeoBuilder } from './geo.js';
export { createCrowd } from './crowd.js';
export { iconFor, thumbFor, renderIcons, prepareIcons } from './icons.js';
export { createPreview } from './preview.js';
export { getCarGeometry, getCarLod } from './cars.js';

const cache = new Map();
const once = (key, make) => { let g = cache.get(key); if (!g) { g = make(); g.name = key; cache.set(key, g); } return g; };
const warned = new Set(); const warn = (m) => { if (!warned.has(m)) { warned.add(m); console.warn(m); } };

// Eşya: taban merkezi orijin, ön yüz +z, dims kutusunun içinde
export function getItemGeometry(defId) {
  return once('item:' + defId, () => {
    const d = ITEM_BY_ID[defId]; if (!d) warn('Bilinmeyen eşya: ' + defId);
    const dims = d?.dims ?? [0.4, 0.4, 0.4], fn = ITEM_BUILDERS[defId];
    return finish(fn ?? ((b) => b.box(...dims, mat(CATEGORIES[d?.cat]?.color ?? '#999')([0, dims[1] / 2, 0], { bevel: 0.03 }))), { dims });
  });
}
// Örtü: 1x1x1, taban merkezli; dims ile ölçeklenir. 'box' | 'crate' | 'tarp'
export const getCoverGeometry = (kind) => once('cover:' + kind, () => finish(COVERS[kind] ?? COVERS.box, { dims: [1, 1, 1] }));

// Prop: taban merkezi orijin, ön yüz +z. Asılan/duvara takılanların orijini PROP_NOTES içinde.
export function getPropGeometry(name) {
  return once('prop:' + name, () => {
    const p = PROP_BUILDERS[name]; if (!p) { warn('Bilinmeyen prop: ' + name); return finish((b) => b.box(0.5, 0.5, 0.5, C.grey([0, 0.25, 0], { bevel: 0.03 }))); }
    return typeof p === 'function' ? finish(p) : finish(p.build, p);
  });
}
export const propNames = Object.keys(PROP_BUILDERS);
export const PROP_NOTES = Object.fromEntries(Object.entries(PROP_BUILDERS).filter(([, p]) => p.note).map(([k, p]) => [k, p.note]));
