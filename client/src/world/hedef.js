// Poligon hedefleri: birkaç dönen tahta, sunucudaki turla açılıp kapanır. nisan(): bakılan hedefin kimliği
import * as THREE from 'three';
import { Batch } from './batch.js';
import { townMaterial } from './materials.js';
import { ATIS, HEDEFLER } from '../../../shared/eglence.js';

export function createHedef(scene, fx) {
  const b = new Batch(1024); [['#f4efe2', 0.6], ['#d2362b', 0.48], ['#f4efe2', 0.36], ['#d2362b', 0.24], ['#ffd257', 0.12]].forEach(([c, r], i) => b.cyl(0, 0, -0.02 - i * 0.008, r, r, 0.02, { c, seg: 26, rx: Math.PI / 2, glow: 0.18 })); const geo = b.build();
  const havuz = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(geo, townMaterial()); m.visible = false; m.castShadow = true; scene.add(m); return { m, id: null, i: 0, t: 0 }; }); let tur = null; const v = new THREE.Vector3();
  function sync(t) {
    tur = t; const var_ = new Set((t?.hedefler ?? []).map((h) => h.id)); for (const h of havuz) if (h.id !== null && !var_.has(h.id)) { h.id = null; h.m.visible = false; }
    for (const x of t?.hedefler ?? []) if (!havuz.some((h) => h.id === x.id)) { const h = havuz.find((q) => q.id === null); if (!h) break; h.id = x.id; h.i = x.i; h.t = 0; const [px, pz] = HEDEFLER[x.i]; h.m.position.set(px, ATIS.y, pz); h.m.visible = true; }
  }
  return {
    sync, get tur() { return tur; }, update(dt) { for (const h of havuz) if (h.id !== null) { h.t = Math.min(1, h.t + dt * 6); h.m.rotation.y = (1 - h.t) * Math.PI / 2; h.m.scale.setScalar(0.4 + 0.6 * h.t); } },
    nisan(o, d) { let en = null, son = 1e9; for (const h of havuz) if (h.id !== null) { v.copy(h.m.position).sub(o); const t = v.dot(d); if (t <= 0) continue; const u = v.addScaledVector(d, -t).length(); if (u < ATIS.yaricap && t < son) { son = t; en = h; } } if (en) fx.sparks(en.m.position.x, ATIS.y, en.m.position.z - 0.1, 12); return en?.id ?? null; },
    dispose() { geo.dispose(); },
  };
}
