// Çarşının dışı: zemin hemen, bölgeler kareye yayılarak kurulur; uzaktakiler gizlenir. Örneklenen modeller scatter.js'te.
import { signMaterial } from '../materials.js';
import { createSignAtlas } from '../text.js';
import { rng } from '../town.js';
import { createGround } from './ground.js';
import { createMask } from './mask.js';
import { createScatter } from './scatter.js';
import { createGrass } from './ot.js';
import { registerTypes, lampKinds } from './types.js';
import { Region } from './kit.js';
import { REGION_LIST, LATE } from './regions.js';
import { createLots } from './arsa.js';

const SLICE = 5; // kare başına kurulum süresi (ms)
export function createMap({ scene, town, colliders, signs, lights, store }) {
  const mask = createMask(), scatter = createScatter(scene), grass = createGrass(scene, mask), atlas = createSignAtlas(signs.tex.anisotropy, 2048, 2560), signMat = signMaterial(atlas.tex), onSync = []; registerTypes(scatter); for (const r of [[-62, -31, 54, 31], [54, -42, 104, 22], [-70, -14, -50, 14]]) mask.rect(...r); // çarşının içi
  // Lamba: model + ışık havuzu + gece parıltısı. ry: ışığın baktığı yön
  function lamp(kind, x, z, ry = 0) {
    const L = lampKinds[kind], c = Math.cos(ry), s = Math.sin(ry), at = ([a, y, b]) => [x + a * c + b * s, y, z - a * s + b * c]; scatter.add(kind, x, 0, z, ry); mask.disc(x, z, 1); colliders.add(x - L.r, z - L.r, x + L.r, z + L.r, 0, 3, { cam: false });
    for (const h of L.heads) { const p = at(h); town.halos.push([p[0], p[1], p[2], L.halo, L.color]); } const l = at(L.light); town.pools.push([l[0], 0.03, l[2], L.pool, L.color]); lights.add({ x: l[0], y: l[1], z: l[2], range: L.range, power: L.power, color: L.color, inside: false });
  }
  const ctx = { scene, town, colliders, lights, store, mask, scatter, signs: atlas, signMat, onSync, lamp, rand: rng(1923) };
  const lots = createLots(ctx);
  const ground = createGround({ scene, mask }), regions = REGION_LIST.map((d) => { d.floor?.(ground.G); return new Region(ctx, d.name, d.box, d.build, d); }); ground.finish();

  // ---- İş kuyruğu: önce kameraya yakın bölgeler, sonra lambalar ve ağaçlar, en son örnek tamponları ----
  const queue = [...regions]; let late = [...LATE], job = null, prep = null, visT = 9, done = false;
  function* work(R) { R.begin(); const it = R.build(R); if (it?.next) yield* it; yield; R.end(); }
  function* prepare() { for (const t of scatter.types.values()) { scatter.prepare(t); yield; } }
  function pump(camera, budget) {
    const t0 = performance.now(); while (performance.now() - t0 < budget) {
      if (!job) { if (queue.length) { let b = 0, bd = 1e9; queue.forEach((R, i) => { const d = R.dist(camera.position.x, camera.position.z); if (d < bd) { bd = d; b = i; } }); job = work(queue.splice(b, 1)[0]); } else if (late.length) job = late.shift()(ctx); else if (!prep) job = prep = prepare(); else { done = true; visT = 9; return; } }
      if (!job?.next || job.next().done) job = null;
    }
  }
  function update(dt, camera, onFoot) {
    if (!done) pump(camera, Math.min(45, Math.max(SLICE, dt * 300))); // yavaş karede dilim de büyür: zayıf makinede kurulum dakikalara yayılmasın
    visT += dt; if (visT > 0.2) { visT = 0; const { x, z } = camera.position; for (const R of regions) if (R.ready) R.show(R.dist(x, z)); }
    lots.update(dt, camera); scatter.update(camera); grass.update(camera, onFoot);
  }
  return { update, regions, lots, scatter, mask, get ready() { return done; }, finish(camera) { while (!done) pump(camera, 1000); }, sync() { lots.all(); for (const f of onSync) f(); }, syncLot: lots.sync, dispose() { scatter.dispose(); lots.dispose(); grass.dispose(); ground.dispose(); atlas.dispose(); for (const R of regions) for (const k in R.meshes) R.meshes[k].geometry.dispose(); } };
}
