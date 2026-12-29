// Örneklenen modellerin listesi: yakın model, uzak siluet ve hangi uzaklıkta değişecekleri.
import * as THREE from 'three';
import { Batch } from '../batch.js';
import { prop } from '../models.js';

const poleGeo = () => { // yüksek yol lambası: tek kollu
  const b = new Batch(512), c = '#3a4248'; b.cyl(0, 0, 0, 0.2, 0.2, 0.14, { c: '#8f8474', seg: 8 }); b.cyl(0, 0.14, 0, 0.1, 0.06, 6.6, { c, seg: 8, metal: 0.4, rough: 0.5 }); b.box(0, 6.62, 0.75, 0.07, 0.07, 1.6, { c, metal: 0.4, rough: 0.5, rx: -0.1 }); b.box(0, 6.62, 1.55, 0.26, 0.1, 0.62, { c, metal: 0.4, rough: 0.5 }); b.box(0, 6.59, 1.55, 0.2, 0.03, 0.5, { c: '#ffe3b0', glow: 0.95 }); b.box(0, 1, 0.105, 0.14, 0.5, 0.02, { c: '#c9a03a' }); return b.build();
};
// Uzak direkler: ince ve birkaç üçgen (siluet kabuğu tek kollu direği şişirir)
const DARK = '#3a4248', far = (fn) => () => { const b = new Batch(128); fn(b); return b.build(); };
const direkFar = far((b) => { b.box(0, 0, 0, 0.17, 6.7, 0.17, { c: DARK, skip: 12 }); b.box(0, 6.6, 0.85, 0.12, 0.1, 1.9, { c: DARK }); b.box(0, 6.55, 1.55, 0.24, 0.05, 0.5, { c: '#ffe3b0', glow: 0.95 }); });
const lampFar = far((b) => { b.box(0, 0, 0, 0.13, 3.9, 0.13, { c: DARK, skip: 12 }); b.box(0, 3.55, 0, 1.2, 0.06, 0.06, { c: DARK }); for (const s of [-1, 1]) b.box(s * 0.55, 3.05, 0, 0.24, 0.36, 0.24, { c: '#ffd9a0', glow: 0.8 }); });
const floodFar = far((b) => { b.box(0, 0, 0, 0.16, 5.6, 0.16, { c: DARK, skip: 12 }); b.box(0, 5.4, 0.08, 1.4, 0.45, 0.3, { c: '#8e979a' }); });
const flagFar = far((b) => { b.box(0, 0, 0, 0.09, 7, 0.09, { c: '#dfe3e3', skip: 12 }); b.quad([0.05, 5.7, 0], [1.5, 5.75, 0], [1.5, 6.7, 0], [0.05, 6.75, 0], { c: '#c8372c' }); b.quad([1.5, 5.75, 0], [0.05, 5.7, 0], [0.05, 6.75, 0], [1.5, 6.7, 0], { c: '#c8372c' }); });
const treeFar = { near: 58, sway: 0.0016 };
export const TYPES = {
  pine1: { ...treeFar, rows: 6 }, pine2: { ...treeFar, rows: 5 }, tree1: { ...treeFar, rows: 5 }, tree2: { ...treeFar, rows: 4, seg: 5 }, tree3: { ...treeFar, rows: 5 },
  bush1: { near: 34, max: 130, rows: 3, seg: 5, sway: 0.004 }, bush: { near: 34, max: 130, rows: 3, seg: 5, sway: 0.004 }, rock1: { near: 45, max: 260, rows: 2 }, rock2: { near: 30, max: 90, far: null }, reed: { near: 30, max: 110, rows: 2, seg: 5, sway: 0.012 },
  fenceWood: { near: 80, max: 150, far: 'kutu', cast: true }, fencePanel: { near: 38, max: 120, far: 'kutu' }, tireStack: { near: 34, max: 220, rows: 1, seg: 8 }, bollard: { near: 38, max: 90, far: null }, hayBale: { near: 38, max: 240, rows: 2, seg: 8 },
  container1: { near: 46, max: 460, far: 'kutu' }, container2: { near: 46, max: 460, far: 'kutu' }, container3: { near: 46, max: 460, far: 'kutu' }, container4: { near: 46, max: 460, far: 'kutu' },
  streetLamp: { near: 34, max: 220, far: lampFar }, direk: { near: 45, max: 300, geo: poleGeo, far: direkFar }, flagPole: { near: 45, max: 200, far: flagFar }, parkBench: { near: 34, max: 80, far: null }, trashBin: { near: 34, max: 70, far: null }, trafficCone: { near: 34, max: 80, far: null }, barrel: { near: 34, max: 80, far: null }, pallet: { near: 34, max: 80, far: null },
  ruinColumn: { near: 60, max: 300, rows: 4, seg: 6 }, boat: { near: 130, max: 300, far: null }, floodlight: { near: 50, max: 300, far: floodFar }, car1: { near: 40, max: 200, far: 'kutu' }, car2: { near: 40, max: 200, far: 'kutu' }, car3: { near: 40, max: 200, far: 'kutu' }, van: { near: 40, max: 200, far: 'kutu' },
};
export const lampKinds = {
  floodlight: { r: 0.26, heads: [[-0.4, 5.62, 0.24], [0.4, 5.62, 0.24]], light: [0, 5.4, 2.6], range: 22, power: 110, color: '#fff0d6', halo: 2.2, pool: 8.5 },
  streetLamp: { r: 0.2, heads: [[-0.55, 3.23, 0], [0.55, 3.23, 0]], light: [0, 3.45, 0.2], range: 15, power: 46, color: '#ffc885', halo: 1.45, pool: 5.2 },
  direk: { r: 0.16, heads: [[0, 6.5, 1.55]], light: [0, 6.3, 1.9], range: 20, power: 90, color: '#ffd3a0', halo: 1.9, pool: 7.5 },
};
export function registerTypes(sc) { for (const [k, o] of Object.entries(TYPES)) sc.type(k, { geo: () => prop(k), ...o }); }
