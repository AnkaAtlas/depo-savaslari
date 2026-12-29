// Model ajanının arayüzüne dayanıklı erişim: eksik ya da hatalı modelde yer tutucu kutu döner, dünya çökmez.
import * as M from '../models/index.js';
import { Batch } from './batch.js';
import { ITEM_BY_ID } from '../../../shared/catalog.js';

const cache = new Map(), missing = new Set();
const FALLBACK = { shelf: [2.1, 1.9, 0.55], pedestal: [0.6, 0.55, 0.6], counter: [3.2, 1, 0.8], workbench: [3, 1, 0.9], stockDoor: [1.8, 2.3, 0.15], streetLamp: [0.15, 4.6, 0.15], tree1: [2.4, 5, 2.4], tree2: [2, 4.5, 2], tree3: [1.6, 6, 1.6], car1: [1.75, 1.45, 4.1], car2: [1.75, 1.45, 4.1], car3: [1.75, 1.45, 4.1], van: [1.9, 2.1, 4.8], fencePanel: [2.5, 2.2, 0.06], rug: [2.4, 0.02, 1.6], crane: [2, 8, 2] };
function box(w, h, d, c) { return new Batch(32).box(0, 0, 0, w, h, d, { c }).build(); }
function safe(key, fn, dims, c) {
  let g = cache.get(key); if (g) return g;
  try { g = fn(); } catch { g = null; }
  if (!g || !g.attributes?.position || !g.attributes.aPbr) { missing.add(key); g = box(...dims, c); }
  if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere();
  cache.set(key, g); return g;
}
export const itemGeo = (def) => safe('i:' + def, () => M.getItemGeometry(def), ITEM_BY_ID[def]?.dims ?? [0.4, 0.4, 0.4], '#b58a5a');
export const coverGeo = (kind) => safe('c:' + kind, () => M.getCoverGeometry(kind), [1, 1, 1], kind === 'tarp' ? '#4a6b8a' : '#b08a58');
export const prop = (name) => safe('p:' + name, () => M.getPropGeometry(name), FALLBACK[name] ?? [0.5, 0.8, 0.5], '#8f8a80');
export const hasProp = (name) => { prop(name); return !missing.has('p:' + name); };
export const propSize = (name) => { const b = prop(name).boundingBox; return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]; };
// Döndürülmüş modelin zemindeki yarı ölçüleri (çarpışma kutusu için): [x, z]
export const propFoot = (name, ry = 0, s = 1) => { const [w, , d] = propSize(name), c = Math.abs(Math.cos(ry)), n = Math.abs(Math.sin(ry)); return [(w * c + d * n) / 2 * s, (w * n + d * c) / 2 * s]; };
export const makeCrowd = (max) => M.createCrowd(max);
export const missingModels = () => [...missing];
