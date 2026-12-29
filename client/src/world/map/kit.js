// Bölge: haritanın bir parçası. Geometrisi karelere yayılarak kurulur, uzaklığa göre gizlenir.
//  b: uzaktan da görünen kütle (bina gövdesi, çatı)   d: yakında görünen ayrıntı   s: tabela dörtgenleri   g: cam
import * as THREE from 'three';
import { Batch } from '../batch.js';
import { townMaterial, shadowMaterial, prepass } from '../materials.js';
import { glassMaterial } from '../../models/geo.js';
import { PROP_NOTES } from '../../models/index.js';
import { prop, propFoot, propSize, hasProp } from '../models.js';
import { SERT } from './mask.js';
export { prop, propFoot, propSize, hasProp };
export const propNote = (name) => PROP_NOTES[name] ?? {};

export const uzak = { k: 1, m: 1 }; // uzaklık çarpanları (k ayrıntı, m kütle): zayıf makinede süsler ve binalar daha yakında gizlenir
export const DET = 105, MASS = 460, SIGN = 170, PRE = 70; // ayrıntı, kütle, tabela ve ön geçiş uzaklıkları (m)
export class Region {
  constructor(ctx, name, box, build, o = {}) {
    Object.assign(this, { ctx, name, box, build, det: o.det ?? DET, mass: o.mass ?? MASS, ready: false, meshes: {} });
    const mk = (k, mat) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.name = name + ':' + k; m.visible = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.customDepthMaterial = shadowMaterial(); ctx.scene.add(m); return (this.meshes[k] = m); };
    prepass(mk('b', townMaterial())); prepass(mk('d', townMaterial())); mk('s', ctx.signMat); mk('g', glassMaterial()).renderOrder = 8;
  }
  begin() { this.b = new Batch(8192); this.d = new Batch(8192); this.s = new Batch(64).withUv(); this.g = new Batch(64); }
  // Kurulum bitti: geometrileri meshlere tak
  end() {
    for (const k of ['b', 'd', 's', 'g']) { const m = this.meshes[k], g = this[k].build(); if (this[k].nv) { m.geometry.dispose(); m.geometry = g; if (m.children[0]) m.children[0].geometry = g; m.full = true; } this[k] = null; } this.ready = true;
  }
  dist(x, z) { const [x0, z0, x1, z1] = this.box; return Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)); }
  show(d) {
    const { b, d: det, s, g } = this.meshes; g.visible = g.full && d < this.det * uzak.k; b.visible = b.full && d < this.mass * (this.mass > 1e6 ? 1 : uzak.m); det.visible = det.full && d < this.det * uzak.k; s.visible = s.full && d < SIGN;
    b.castShadow = d < 62; det.castShadow = d < 42; b.children[0].visible = d < PRE; det.children[0].visible = d < 30;
  }
  // ---- Kurucu yardımcıları ----
  col(x0, z0, x1, z1, y0 = 0, y1 = 4, o) { this.ctx.mask.rect(x0, z0, x1, z1, SERT); return this.ctx.colliders.add(x0, z0, x1, z1, y0, y1, o); }
  // Tek model: geometri ayrıntıya (ya da kütleye) işlenir. hit: 'oto' = tabanı kadar, sayı/[hx,hz] = yarı ölçü, 0 = çarpışmasız
  put(name, x, z, ry = 0, { s = 1, y = 0, hit = 'oto', h = 1.4, cam = false, mass = false, tint } = {}) {
    (mass ? this.b : this.d).geom(prop(name), x, y, z, ry, s, tint ? { tint } : {}); if (!hit) return this; const [hx, hz] = hit === 'oto' ? propFoot(name, ry, typeof s === 'number' ? s : 1) : Array.isArray(hit) ? hit : [hit, hit];
    this.col(x - hx, z - hz, x + hx, z + hz, y, y + h, { cam }); return this;
  }
  prop(name) { return prop(name); }
  // Satıcı tezgâhı: satıcı (x,z)'de r yönüne bakar, araba önünde durur; yanında sandık ve küçük fener
  stall(x, z, r, c = '#a3262b', s = 1) {
    const f = [Math.sin(r), Math.cos(r)], X = x + f[0] * 1.15, Z = z + f[1] * 1.15; this.put('stallCart', X, Z, r, { s, hit: 0 }); this.ctx.colliders.addSeg(X - f[1] * 0.75 * s, Z + f[0] * 0.75 * s, X + f[1] * 0.75 * s, Z - f[0] * 0.75 * s, 0.45, 1.6); this.ctx.mask.disc(X, Z, 3.2); const t = this.ctx.town; t.halos.push([X, 2.2 * s, Z, 1.0, '#ffd08a']); t.pools.push([X + f[0] * 0.8, 0.014, Z + f[1] * 0.8, 3, '#ffc070']); this.ctx.lights.add({ x: X + f[0] * 0.4, y: 2.5, z: Z + f[1] * 0.4, range: 8, power: 12, color: '#ffc885', inside: false });
    this.d.push(X, 0, Z, r).box(0, 1.02, 0.67, 1.7, 0.34, 0.03, { c, rough: 0.9 }).pop(); return this;
  }
  // Örneklenen model
  inst(name, x, z, ry = 0, { s = 1, y = 0, hit = 0, h = 1.2, cam = false, tint } = {}) { this.ctx.scatter.add(name, x, y, z, ry, s, tint); if (hit) { const [hx, hz] = hit === 'oto' ? propFoot(name.replace(/~$/, ''), ry, typeof s === 'number' ? s : 1) : Array.isArray(hit) ? hit : [hit, hit]; this.col(x - hx, z - hz, x + hx, z + hz, y, y + h, { cam }); } return this; }
  // Tabela dörtgeni: (x,y,z) merkez, ry yön, w x h
  sign(uv, x, y, z, ry, w, h, glow = 0.2) { this.s.push(x, y, z, ry).quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], { c: '#ffffff', uv, rough: 0.65, glow }).pop(); return this; }
  // İki nokta arasında tekrarlanan parça (çit). every: parçanın boyu
  run(name, x0, z0, x1, z1, { every, s = 1, hit = true, h = 1.1, cam = false } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / every)), k = L / n / every, ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; this.ctx.scatter.add(name, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, [k, s, 1]); }
    if (hit) { if (Math.abs(x1 - x0) < 0.2 || Math.abs(z1 - z0) < 0.2) this.ctx.colliders.add(Math.min(x0, x1) - 0.12, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, Math.max(z0, z1) + 0.12, 0, h, { cam }); else this.ctx.colliders.addSeg(x0, z0, x1, z1, 0.12, h); } return this;
  }
}
