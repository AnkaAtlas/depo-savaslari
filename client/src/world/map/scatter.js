// Çok tekrarlanan modeller (ağaç, kaya, çit, lamba, konteyner...): tür başına en çok iki InstancedMesh (yakın model + uzak siluet).
// Görünenler kamera yeterince oynayınca CPU'da seçilir; görünmeyenin ne çizim ne köşe maliyeti vardır.
import * as THREE from 'three';
import { floraMaterial, shadowMaterial } from '../materials.js';
import { Batch } from '../batch.js';

// Modelin kaba dış kabuğu: yükseklik dilimi x açı hücresinde en uzak nokta ve ortalama renk
export function silhouette(g, seg = 6, rows = 5) {
  const P = g.attributes.position, C = g.attributes.color, I = g.index, bb = g.boundingBox, y0 = bb.min.y, h = bb.max.y - y0 || 1, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const R = new Float32Array((rows + 1) * seg), K = new Float32Array((rows + 1) * seg * 4), n = I ? I.count : P.count, at = (i) => I ? I.getX(i) : i;
  const put = (x, y, z, r, gg, b) => { x -= cx; z -= cz; const d = Math.hypot(x, z), j = Math.min(rows, Math.max(0, Math.round((y - y0) / h * rows))), a = (Math.atan2(x, z) / (Math.PI * 2) + 1) * seg, i = Math.round(a) % seg, k = j * seg + i, w = 0.2 + d; if (d > R[k]) R[k] = d; K[k * 4] += r * w; K[k * 4 + 1] += gg * w; K[k * 4 + 2] += b * w; K[k * 4 + 3] += w; };
  for (let t = 0; t < n; t += 3) { const a = at(t), b = at(t + 1), c = at(t + 2); for (const [u, v] of [[1, 0], [0, 1], [0, 0], [0.33, 0.33], [0.5, 0.5], [0.5, 0], [0, 0.5]]) { const w = 1 - u - v, q = (A, k) => A.array[a * A.itemSize + k] * u + A.array[b * A.itemSize + k] * v + A.array[c * A.itemSize + k] * w; put(q(P, 0), q(P, 1), q(P, 2), q(C, 0), q(C, 1), q(C, 2)); } }
  const pos = [], col = [], idx = [], pbr = []; let lr = 0.4, lg = 0.4, lb = 0.35;
  for (let j = 0; j <= rows; j++) { let mean = 0, m = 0; for (let i = 0; i < seg; i++) if (K[(j * seg + i) * 4 + 3]) { mean += R[j * seg + i]; m++; } mean = m ? mean / m : 0.05;
    for (let i = 0; i < seg; i++) { const k = j * seg + i, w = K[k * 4 + 3], a = i / seg * Math.PI * 2, r = (w ? R[k] : mean) * 0.94; if (w) { lr = K[k * 4] / w; lg = K[k * 4 + 1] / w; lb = K[k * 4 + 2] / w; } pos.push(cx + Math.sin(a) * r, y0 + h * j / rows, cz + Math.cos(a) * r); col.push(lr, lg, lb); pbr.push(235, 0, 0, 0); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; idx.push(a, b, b + seg, a, b + seg, a + seg); }
  for (let i = 1; i < seg - 1; i++) idx.push(rows * seg, rows * seg + i, rows * seg + i + 1);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); o.setAttribute('aPbr', new THREE.BufferAttribute(new Uint8Array(pbr), 4, true)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
// Kutu biçimli modeller için tek kutu: yan ve üst yüzler modelin alanla ağırlıklı ortalama renginde
export function boxFar(g) {
  const P = g.attributes.position.array, C = g.attributes.color, I = g.index, bb = g.boundingBox, n = I ? I.count : P.length / 3, S = [[0, 0, 0, 1e-6], [0, 0, 0, 1e-6]]; for (let t = 0; t < n; t += 3) { const [i, j, k] = [t, t + 1, t + 2].map((q) => I ? I.getX(q) : q), e = [0, 1, 2].map((q) => P[j * 3 + q] - P[i * 3 + q]), f = [0, 1, 2].map((q) => P[k * 3 + q] - P[i * 3 + q]), x = e[1] * f[2] - e[2] * f[1], y = e[2] * f[0] - e[0] * f[2], z = e[0] * f[1] - e[1] * f[0], a = Math.hypot(x, y, z), s = S[y > a * 0.6 ? 1 : 0]; if (y < -a * 0.6) continue; s[0] += C.getX(i) * a; s[1] += C.getY(i) * a; s[2] += C.getZ(i) * a; s[3] += a; } const [c, top] = S.map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
  return new Batch(32).box((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2, bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z, { c, top, skip: 8 }).build();
}

const _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _d = new THREE.Vector3();
export function createScatter(scene) {
  const types = new Map(), mat = floraMaterial(), dm = shadowMaterial('örnekli'); let dirty = true, lx = 1e9, ly = 0, lz = 0, ldx = 0, ldy = 0, ldz = 0, lf = 0, scale = 1, son = 1;
  const ilk = new Batch(32).box(0, 0, 0, 1, 1, 1, {}).build(); // gerçek geometri gelene kadar: programın baştan derlenebilmesi için köşe alanları tam olmalı
  const mesh = (name, cast) => { const o = new THREE.InstancedMesh(ilk, mat, 1); o.name = name; o.count = 0; o.visible = false; o.castShadow = cast; o.receiveShadow = true; o.customDepthMaterial = dm; o.frustumCulled = false; o.matrixAutoUpdate = false; scene.add(o); return o; };
  // geo: () => geometri (ilk kullanımda kurulur). far: 'siluet' | 'kutu' | geometri | null. near/max: metre. sway: rüzgâr. seg/rows: siluet inceliği
  function type(name, o) { if (!types.has(name)) { const t = { name, near: 60, max: 420, cast: true, sway: 0, far: 'siluet', ...o, n: 0, M: [], T: [], S: [], ready: false }; t.a = mesh(name, t.cast); t.b = t.far ? mesh(name + '~', false) : null; types.set(name, t); } return types.get(name); }
  // Örnek ekle: s sayı ya da [x,y,z]; tint doğrusal [r,g,b] çarpanı
  function add(name, x, y, z, ry = 0, s = 1, tint = null) {
    const t = types.get(name), c = Math.cos(ry), n = Math.sin(ry), sx = s[0] ?? s, sy = s[1] ?? s, sz = s[2] ?? s;
    t.M.push(c * sx, 0, -n * sx, 0, 0, sy, 0, 0, n * sz, 0, c * sz, 0, x, y, z, 1); t.T.push(tint ? tint[0] : 1, tint ? tint[1] : 1, tint ? tint[2] : 1, t.sway); t.S.push(x, y, z, Math.max(sx, sy, sz)); t.n++; t.stale = true; return t.n - 1;
  }
  function geom(src, cap) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'aPbr']) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', a); return g; }
  function cap(o, src, n) { o.geometry.dispose(); o.dispose(); o.geometry = geom(src, n); o.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.cap = n; }
  // Geometriyi ve tamponları hazırla (bir tür = bir iş dilimi)
  function prepare(t) {
    if (!t.stale) return; if (!t.g) { t.g = t.geo(); if (t.b) t.g2 = t.far === 'siluet' ? silhouette(t.g, t.seg, t.rows) : t.far === 'kutu' ? boxFar(t.g) : typeof t.far === 'function' ? t.far() : t.far; const b = t.g.boundingSphere; t.r = b.radius + Math.hypot(b.center.x, b.center.z); t.cy = b.center.y; }
    const n = Math.ceil(t.n / 64) * 64; if (t.a.cap !== n) { cap(t.a, t.g, n); if (t.b) cap(t.b, t.g2, n); } t.Mf = new Float32Array(t.M); t.Tf = new Float32Array(t.T); t.Sf = new Float32Array(t.S); t.ready = true; t.stale = false; dirty = true;
  }
  const push = (o, t, i, k) => { o.instanceMatrix.array.set(t.Mf.subarray(i * 16, i * 16 + 16), k * 16); o.geometry.attributes.aTint.array.set(t.Tf.subarray(i * 4, i * 4 + 4), k * 4); };
  const done = (o, k) => { o.count = k; o.visible = k > 0; if (!k) return; for (const [a, n] of [[o.instanceMatrix, 16], [o.geometry.attributes.aTint, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, k * n); a.needsUpdate = true; } };
  function update(camera) {
    const p = camera.position; camera.getWorldDirection(_d); const moved = Math.hypot(p.x - lx, p.y - ly, p.z - lz);
    if (!dirty && moved < 0.8 && _d.x * ldx + _d.y * ldy + _d.z * ldz > 0.9992 && camera.projectionMatrix.elements[0] === lf) return false; // ~2,3 derece
    dirty = false; lx = p.x; ly = p.y; lz = p.z; ldx = _d.x; ldy = _d.y; ldz = _d.z; lf = camera.projectionMatrix.elements[0]; _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const pl = _f.planes;
    for (const t of types.values()) {
      if (!t.ready) continue; let ka = 0, kb = 0; const S = t.Sf, near = t.near * scale, n2 = near * near, f2 = (t.max * son) ** 2, keep = t.cast ? 40 : 0;
      for (let i = 0, n = S.length / 4; i < n; i++) {
        const x = S[i * 4], z = S[i * 4 + 2], dx = x - lx, dz = z - lz, d2 = dx * dx + dz * dz; if (d2 > f2) continue; const s = S[i * 4 + 3], r = t.r * s + 1 + 0.05 * Math.sqrt(d2), y = S[i * 4 + 1] + t.cy * s, isNear = d2 < n2 || !t.b;
        if (!(d2 < keep * keep && isNear)) { let out = false; for (let q = 0; q < 4; q++) { const P = pl[q]; if (P.normal.x * x + P.normal.y * y + P.normal.z * z + P.constant < -r) { out = true; break; } } if (out) continue; }
        if (isNear) push(t.a, t, i, ka++); else push(t.b, t, i, kb++);
      }
      done(t.a, ka); if (t.b) done(t.b, kb);
    }
    return true;
  }
  return { type, add, prepare, update, types, setScale(k, m = 1) { scale = k; son = m; dirty = true; }, touch() { dirty = true; }, dispose() { for (const t of types.values()) for (const o of [t.a, t.b]) if (o) { o.geometry.dispose(); o.dispose(); } } };
}
