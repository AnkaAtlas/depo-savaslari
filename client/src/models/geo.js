// Köşe renkli geometri kurucu + tek ortak malzeme.
// Her model tek birleşik BufferGeometry olur: 1 model = 1 çizim çağrısı, bütün modeller aynı shader'ı paylaşır.
import * as THREE from 'three';
import { hafifle } from './sade.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3(), _v = new THREE.Vector3();

// Ortak seçenekler: p:[x,y,z] konum, r:[x,y,z] radyan, s:ölçek (sayı|[x,y,z]), c:renk, rough, metal, glow (0-1 kendi ışıması)
export class GeoBuilder {
  constructor() { this.parts = []; this.stack = [new THREE.Matrix4()]; }
  get top() { return this.stack[this.stack.length - 1]; }
  push(p = [0, 0, 0], r = [0, 0, 0], s = 1) { this.stack.push(this.top.clone().multiply(trs(p, r, s))); return this; }
  pop() { if (this.stack.length > 1) this.stack.pop(); return this; }
  geom(g, o = {}) {
    const m = this.top.clone().multiply(trs(o.p, o.r, o.s));
    this.parts.push({ g, m, c: o.c ?? '#cccccc', rough: o.rough ?? 0.8, metal: o.metal ?? 0, glow: o.glow ?? 0, grad: o.grad });
    return this;
  }
  // bevel: yumuşak normalli pahlı kutu (44 üçgen). bevelSeg >= 2 verilirse gerçek yuvarlak kenar (300+ üçgen).
  box(w, h, d, o = {}) { return this.geom(!o.bevel ? new THREE.BoxGeometry(w, h, d) : o.bevelSeg > 1 ? new RoundedBoxGeometry(w, h, d, o.bevelSeg, o.bevel) : chamferBox(w, h, d, o.bevel), o); }
  cyl(rTop, rBot, h, o = {}) { return this.geom(new THREE.CylinderGeometry(rTop, rBot, h, o.seg ?? 16, 1, !!o.open, 0, o.arc ?? Math.PI * 2), o); }
  cone(r, h, o = {}) { return this.geom(new THREE.ConeGeometry(r, h, o.seg ?? 16), o); }
  sphere(r, o = {}) { return this.geom(new THREE.SphereGeometry(r, o.seg ?? 16, o.seg2 ?? Math.max(6, Math.round((o.seg ?? 16) * 0.65)), 0, Math.PI * 2, 0, o.theta ?? Math.PI), o); }
  ico(r, o = {}) { return this.geom(new THREE.IcosahedronGeometry(r, o.detail ?? 0), o); }
  torus(r, tube, o = {}) { return this.geom(new THREE.TorusGeometry(r, tube, o.seg2 ?? 8, o.seg ?? 20, o.arc ?? Math.PI * 2), o); }
  capsule(r, len, o = {}) { return this.geom(new THREE.CapsuleGeometry(r, len, o.cap ?? 3, o.seg ?? 10), o); }
  lathe(points, o = {}) { return this.geom(new THREE.LatheGeometry(points.map((q) => new THREE.Vector2(q[0], q[1])), o.seg ?? 20), o); }
  extrude(points, depth, o = {}) {
    const sh = toShape(points);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: !!o.bevel, bevelSize: o.bevel || 0, bevelThickness: o.bevel || 0, bevelSegments: o.bevelSeg ?? 1, curveSegments: o.seg ?? 10 });
    g.translate(0, 0, -depth / 2); return this.geom(g, o);
  }
  tube(points, r, o = {}) { const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), !!o.closed); return this.geom(new THREE.TubeGeometry(curve, o.seg ?? 16, r, o.seg2 ?? 6, !!o.closed), o); }
  plane(w, h, o = {}) { return this.geom(new THREE.PlaneGeometry(w, h), o); }
  // Düz çokgen, +z'ye bakar. points: [[x,y]...] ya da THREE.Shape
  shape(points, o = {}) { return this.geom(new THREE.ShapeGeometry(toShape(points), o.seg ?? 10), o); }
  // Dönel yüzey: profile [[yarıçap, y]...] (dış yüz alttan üste). Köşeler açıya göre kendiliğinden keskin/yumuşak olur.
  // o: seg, crease (rad), mod(açı, t, r, y) -> [r, y], cell(satır, sütun) -> renk (vitray gibi hücreler)
  turn(profile, o = {}) { return this.geom(turnGeometry(profile, o), o); }
  // Kesit halkaları arasında gerilen yüzey. rings: [[ [x,y,z]... ]...] (eşit sayıda nokta). o: caps (true|false), flat
  loft(rings, o = {}) { return this.geom(loftGeometry(rings, o), o); }
  // fn(1) çağrılır, sonra x'te aynalanmış olarak fn(-1)
  mirror(fn) { fn(1); this.push([0, 0, 0], [0, 0, 0], [-1, 1, 1]); fn(-1); return this.pop(); }
  // y ekseni etrafında n kez
  radial(n, fn, a0 = 0) { for (let i = 0; i < n; i++) { this.push([0, 0, 0], [0, a0 + (i / n) * Math.PI * 2, 0]); fn(i); this.pop(); } return this; }

  build() {
    let nv = 0, ni = 0;
    for (const { g } of this.parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Uint8Array(nv * 4);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, k = 0;
    for (const { g, m, c, rough, metal, glow, grad } of this.parts) {
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; _n.getNormalMatrix(m); const flip = m.determinant() < 0; const base = v;
      _c.set(c); const c0 = [_c.r, _c.g, _c.b]; let c1 = null, y0 = 0, y1 = 1;
      if (grad) { _c.set(grad); c1 = [_c.r, _c.g, _c.b]; g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; } // grad: üst renk
      for (let i = 0; i < P.count; i++, v++) {
        _v.fromBufferAttribute(P, i); const f = c1 ? (_v.y - y0) / (y1 - y0 || 1) : 0; _v.applyMatrix4(m).toArray(pos, v * 3);
        _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize().toArray(nor, v * 3);
        for (let j = 0; j < 3; j++) col[v * 3 + j] = C ? C.array[i * 3 + j] : c1 ? c0[j] + (c1[j] - c0[j]) * f : c0[j]; // C: hücre renkli yüzey
        pbr[v * 4] = rough * 255; pbr[v * 4 + 1] = metal * 255; pbr[v * 4 + 2] = glow * 255;
      }
      const cnt = g.index ? g.index.count : P.count; const at = (i) => base + (g.index ? g.index.getX(i) : i);
      for (let i = 0; i < cnt; i += 3) { idx[k++] = at(i); idx[k++] = at(flip ? i + 2 : i + 1); idx[k++] = at(flip ? i + 1 : i + 2); }
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4, true));
    out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere(); out.computeBoundingBox();
    this.parts.length = 0; return out;
  }
}
function trs(p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  _q.setFromEuler(_e.set(r[0], r[1], r[2])); _p.set(p[0], p[1], p[2]); typeof s === 'number' ? _s.set(s, s, s) : _s.set(s[0], s[1], s[2]);
  return new THREE.Matrix4().compose(_p, _q, _s);
}

const toShape = (p) => p instanceof THREE.Shape ? p : new THREE.Shape(p.map((q) => new THREE.Vector2(q[0], q[1])));

// 24 köşe, 44 üçgen: yüz köşeleri yüz normalini taşır, pah üçgenleri normaller arasında yumuşar.
function chamferBox(w, h, d, bevel) {
  const H = [w / 2, h / 2, d / 2], b = Math.min(bevel, H[0] * 0.98, H[1] * 0.98, H[2] * 0.98);
  const pos = [], nor = [], idx = []; const id = (a, x, y, z) => a * 8 + (x > 0 ? 4 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 1 : 0);
  for (let a = 0; a < 3; a++) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const s = [x, y, z]; for (let k = 0; k < 3; k++) { pos.push(s[k] * (k === a ? H[k] : H[k] - b)); nor.push(k === a ? s[k] : 0); }
  }
  const tri = (i, j, k) => { // dışa bakacak şekilde sırala
    const P = (n, c) => pos[n * 3 + c]; const u = [0, 1, 2].map((c) => P(j, c) - P(i, c)), v = [0, 1, 2].map((c) => P(k, c) - P(i, c));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = [0, 1, 2].reduce((s, c) => s + n[c] * (nor[i * 3 + c] + nor[j * 3 + c] + nor[k * 3 + c]), 0); out < 0 ? idx.push(i, k, j) : idx.push(i, j, k);
  };
  const quad = (p, q, r, s) => { tri(p, q, r); tri(p, r, s); };
  const at = (a, s) => id(a, s[0], s[1], s[2]);
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const S = (sa, su, sv) => { const s = [0, 0, 0]; s[a] = sa; s[u] = su; s[v] = sv; return s; };
    for (const sa of [-1, 1]) quad(at(a, S(sa, -1, -1)), at(a, S(sa, 1, -1)), at(a, S(sa, 1, 1)), at(a, S(sa, -1, 1)));
    for (const su of [-1, 1]) for (const sv of [-1, 1]) quad(at(u, S(-1, su, sv)), at(u, S(1, su, sv)), at(v, S(1, su, sv)), at(v, S(-1, su, sv)));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, x, y, z), id(2, x, y, z));
  return raw(pos, nor, idx);
}
function raw(pos, nor, idx, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (idx) g.setIndex(idx); return g;
}

export function turnGeometry(profile, o = {}) {
  const seg = o.seg ?? 16, arc = o.arc ?? Math.PI * 2, crease = Math.cos(o.crease ?? 0.75), n = profile.length;
  const pos = [], nor = [], idx = [], col = o.cell ? [] : null;
  const sn = []; for (let i = 0; i + 1 < n; i++) { const dr = profile[i + 1][0] - profile[i][0], dy = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
  const avg = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const soft = (i) => i > 0 && i < n - 1 && sn[i - 1][0] * sn[i][0] + sn[i - 1][1] * sn[i][1] > crease;
  const ring = (i, nn, cells) => { const base = pos.length / 3; for (let j = 0; j <= seg; j++) {
    const a = (j / seg) * arc; let [r, y] = profile[i]; if (o.mod) [r, y] = o.mod(a, i / (n - 1), r, y); const s = Math.sin(a), c = Math.cos(a);
    const put = (cc) => { pos.push(r * s, y, r * c); nor.push(nn[0] * s, nn[1], nn[0] * c); if (cc) col.push(cc.r, cc.g, cc.b); };
    if (!cells) put(); else { if (j > 0) put(cells[j - 1]); if (j < seg) put(cells[j]); }
  } return base; };
  let last = -1;
  for (let i = 0; i + 1 < n; i++) {
    const nA = soft(i) ? avg(sn[i - 1], sn[i]) : sn[i], nB = soft(i + 1) ? avg(sn[i], sn[i + 1]) : sn[i];
    const cells = o.cell && Array.from({ length: seg }, (_, j) => new THREE.Color(o.cell(i, j)));
    const a = !cells && soft(i) && last >= 0 ? last : ring(i, nA, cells), b = ring(i + 1, nB, cells); last = b;
    for (let j = 0; j < seg; j++) { const k = cells ? j * 2 : j; if (profile[i][0] > 1e-6) idx.push(a + k, a + k + 1, b + k + 1); if (profile[i + 1][0] > 1e-6) idx.push(a + k, b + k + 1, b + k); }
  }
  const g = raw(pos, nor, idx, col); if (o.mod) smoothSeam(g, seg, arc); return g;
}
function smoothSeam(g, seg) { // kıvrımlı profilde normalleri yeniden hesapla, dikişi birleştir
  g.computeVertexNormals(); const N = g.attributes.normal, w = seg + 1;
  for (let r = 0; r + w <= N.count; r += w) { const e = r + seg, x = N.getX(r) + N.getX(e), y = N.getY(r) + N.getY(e), z = N.getZ(r) + N.getZ(e), l = Math.hypot(x, y, z) || 1; N.setXYZ(r, x / l, y / l, z / l); N.setXYZ(e, x / l, y / l, z / l); }
}

export function loftGeometry(rings, o = {}) {
  const m = rings[0].length, pos = [], idx = []; for (const r of rings) for (const q of r) pos.push(q[0], q[1], q[2]);
  for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m, c = a + m, d = b + m; idx.push(a, b, d, a, d, c); }
  let vol = 0; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) + pos[a + 1] * (pos[b + 2] * pos[c] - pos[b] * pos[c + 2]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  // Halkalar kapaksızken hacim işareti konuma bağlıdır; merkeze göre hesapla
  let cx = 0, cy = 0, cz = 0; const nv = pos.length / 3; for (let i = 0; i < nv; i++) { cx += pos[i * 3] / nv; cy += pos[i * 3 + 1] / nv; cz += pos[i * 3 + 2] / nv; }
  vol = 0; for (let i = 0; i < idx.length; i += 3) { const v = [0, 1, 2].map((k) => { const t = idx[i + k] * 3; return [pos[t] - cx, pos[t + 1] - cy, pos[t + 2] - cz]; }); vol += v[0][0] * (v[1][1] * v[2][2] - v[1][2] * v[2][1]) + v[0][1] * (v[1][2] * v[2][0] - v[1][0] * v[2][2]) + v[0][2] * (v[1][0] * v[2][1] - v[1][1] * v[2][0]); }
  const inv = (vol < 0) !== !!o.inside; if (inv) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (o.caps !== false) {
    const P = [...pos], N = Array.from(g.attributes.normal.array), I = [...idx];
    for (const [r, other] of [[0, 1], [rings.length - 1, rings.length - 2]]) {
      const R = rings[r], c = [0, 1, 2].map((k) => R.reduce((s, q) => s + q[k], 0) / m), oc = [0, 1, 2].map((k) => rings[other].reduce((s, q) => s + q[k], 0) / m);
      let n = [0, 0, 0]; for (let j = 0; j < m; j++) { const a = R[j], b = R[(j + 1) % m]; n[0] += (a[1] - c[1]) * (b[2] - c[2]) - (a[2] - c[2]) * (b[1] - c[1]); n[1] += (a[2] - c[2]) * (b[0] - c[0]) - (a[0] - c[0]) * (b[2] - c[2]); n[2] += (a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0]); }
      const l = Math.hypot(...n); if (l < 1e-9) continue; const s = Math.sign(n[0] * (c[0] - oc[0]) + n[1] * (c[1] - oc[1]) + n[2] * (c[2] - oc[2])) || 1; const nn = n.map((x) => (x / l) * s);
      const base = P.length / 3; for (const q of [c, ...R]) { P.push(...q); N.push(...nn); }
      for (let j = 0; j < m; j++) { const a = base + 1 + j, b = base + 1 + (j + 1) % m; s > 0 ? I.push(base, a, b) : I.push(base, b, a); }
    }
    g = raw(P, N, I);
  }
  if (o.flat) { g = g.toNonIndexed(); g.computeVertexNormals(); }
  return g;
}
// Halka yardımcıları: n noktalı süper elips. pow 1 = elips, küçük değer = köşeli.
const se = (v, p) => Math.sign(v) * Math.abs(v) ** p;
const ringPts = (n, ru, rv, pow, ph) => Array.from({ length: n }, (_, i) => { const a = ph + (i / n) * Math.PI * 2; return [se(Math.cos(a), pow) * ru, se(Math.sin(a), pow) * rv]; });
export const ringY = (y, rx, rz, { n = 12, pow = 1, x = 0, z = 0, ph = 0 } = {}) => ringPts(n, rx, rz, pow, ph).map(([u, v]) => [x + u, y, z + v]);
export const ringZ = (z, rx, ry, { n = 12, pow = 1, x = 0, y = 0, ph = 0 } = {}) => ringPts(n, rx, ry, pow, ph).map(([u, v]) => [x + u, y + v, z]);
export const ringX = (x, rz, ry, { n = 12, pow = 1, z = 0, y = 0, ph = 0 } = {}) => ringPts(n, rz, ry, pow, ph).map(([u, v]) => [x, y + v, z + u]);

// Köşe başına pişmiş yumuşak gölge: kaba bir doluluk ızgarasından yarım küre örneklemesi. Çalışma anında bedeli yoktur.
const DIRS = (() => { const d = []; for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.399963; d.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return d; })();
export function bakeAO(g, { strength = 0.55, res = 30, ground = true } = {}) {
  g.computeBoundingBox(); const bb = g.boundingBox, sz = bb.getSize(new THREE.Vector3()), vx = Math.max(sz.x, sz.y, sz.z) / res; if (!(vx > 0)) return g;
  const nx = Math.ceil(sz.x / vx) + 1, ny = Math.ceil(sz.y / vx) + 1, nz = Math.ceil(sz.z / vx) + 1, occ = new Uint8Array(nx * ny * nz);
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, B = g.attributes.aPbr.array, I = g.index.array;
  const mx = bb.min.x, my = bb.min.y, mz = bb.min.z, nxy = nx * ny, D = DIRS.length;
  // Yüzeyleri küçük hücrelere işle
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, wx = P[c] - ax, wy = P[c + 1] - ay, wz = P[c + 2] - az;
    const n1 = Math.min(40, Math.ceil(Math.sqrt(ux * ux + uy * uy + uz * uz) / vx) + 1), n2 = Math.min(40, Math.ceil(Math.sqrt(wx * wx + wy * wy + wz * wz) / vx) + 1);
    for (let i = 0; i <= n1; i++) { const u = i / n1; for (let j = 0; j <= n2; j++) { const v = j / n2; if (u + v > 1) break; const x = Math.floor((ax + ux * u + wx * v - mx) / vx), y = Math.floor((ay + uy * u + wy * v - my) / vx), z = Math.floor((az + uz * u + wz * v - mz) / vx); if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) occ[x + nx * y + nxy * z] = 1; } }
  }
  for (let i = 0; i < P.length; i += 3) {
    if (B[(i / 3) * 4 + 2] > 60) continue; const nX = N[i], nY = N[i + 1], nZ = N[i + 2]; let hit = 0, tot = 0; // ışıyan yüzeyleri karartma
    const ox = P[i] + nX * vx * 1.6, oy = P[i + 1] + nY * vx * 1.6, oz = P[i + 2] + nZ * vx * 1.6;
    for (let q = 0; q < D; q++) { const d = DIRS[q], d0 = d[0], d1 = d[1], d2 = d[2], c = d0 * nX + d1 * nY + d2 * nZ; if (c < 0.15) continue; tot += c * 2;
      for (let s = 1; s <= 2; s++) { const r = vx * s * 1.7, y = oy + d1 * r; if (ground && y < my) { hit += c * 0.8; continue; } const x = Math.floor((ox + d0 * r - mx) / vx), k = Math.floor((y - my) / vx), z = Math.floor((oz + d2 * r - mz) / vx); if (x >= 0 && k >= 0 && z >= 0 && x < nx && k < ny && z < nz && occ[x + nx * k + nxy * z]) hit += c; } }
    const f = 1 - strength * Math.min(1, (hit / (tot || 1)) * 1.25); C[i] *= f; C[i + 1] *= f; C[i + 2] *= f;
  }
  return g;
}

// Pürüz/metal/ışıma köşe özniteliğinden okunur. onBeforeCompile'ı zincirlemek isteyenler patchPbr'i kullanır.
export const pbrUniforms = { uGlow: { value: 1.6 } }; // gece artırılabilir (dünya ajanı)
export function patchPbr(shader) {
  shader.uniforms.uGlow = pbrUniforms.uGlow;
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aPbr;\nvarying vec3 vPbr;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = aPbr.xyz;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPbr;\nuniform float uGlow;')
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vPbr.x;')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vPbr.y;')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.z * uGlow;');
}
let shared = null, glass = null;
export function propMaterial() {
  if (!shared) { shared = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'prop' }); shared.onBeforeCompile = patchPbr; shared.customProgramCacheKey = () => 'prop-pbr'; hafifle(shared); }
  return shared;
}
export function glassMaterial() {
  if (!glass) { glass = new THREE.MeshStandardMaterial({ color: '#cfe6e4', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false, name: 'glass' }); glass.customProgramCacheKey = () => 'cam'; hafifle(glass); }
  return glass;
}
