// Statik geometri birleştirici: kutu, prizma, çokgen, silindir ve hazır model geometrilerini tek BufferGeometry yapar.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _v = new THREE.Vector3(), _nm = new THREE.Matrix3(), _c = new THREE.Color();
const colorCache = new Map();
function rgb(c) { if (typeof c !== 'string') return c; /* hazır doğrusal [r,g,b] */ let v = colorCache.get(c); if (!v) { _c.set(c); colorCache.set(c, (v = [_c.r, _c.g, _c.b])); } return v; }

// Kutu yüzleri: normal + 4 köşe (işaretler)
const FACES = [
  [[1, 0, 0], [1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, 0], [-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]],
  [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[0, -1, 0], [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]],
  [[0, 0, 1], [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [[0, 0, -1], [1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]],
];
export const SKIP = { px: 1, nx: 2, py: 4, ny: 8, pz: 16, nz: 32 };

export class Batch {
  constructor(cap = 4096) {
    this.cap = cap; this.nv = 0; this.ni = 0; this.icap = cap * 2;
    this.pos = new Float32Array(cap * 3); this.nor = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.pbr = new Uint8Array(cap * 4); this.uv = null; this.idx = new Uint32Array(this.icap);
    this.stack = [new THREE.Matrix4()]; this.top = this.stack[0];
  }
  withUv() { this.uv = new Float32Array(this.cap * 2); return this; }
  need(v, i) {
    if (this.nv + v > this.cap) {
      while (this.nv + v > this.cap) this.cap *= 2;
      for (const k of ['pos', 'nor', 'col']) { const a = new Float32Array(this.cap * 3); a.set(this[k]); this[k] = a; }
      const p = new Uint8Array(this.cap * 4); p.set(this.pbr); this.pbr = p;
      if (this.uv) { const u = new Float32Array(this.cap * 2); u.set(this.uv); this.uv = u; }
    }
    if (this.ni + i > this.icap) { while (this.ni + i > this.icap) this.icap *= 2; const a = new Uint32Array(this.icap); a.set(this.idx); this.idx = a; }
  }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), typeof s === 'number' ? _s.set(s, s, s) : _s.set(s[0], s[1], s[2]));
    this.top = this.top.clone().multiply(_m); this.stack.push(this.top); return this;
  }
  pop() { this.stack.pop(); this.top = this.stack[this.stack.length - 1]; return this; }
  vert(x, y, z, nx, ny, nz, c, o, m, n) {
    const i = this.nv++, i3 = i * 3, i4 = i * 4;
    _v.set(x, y, z).applyMatrix4(m); this.pos[i3] = _v.x; this.pos[i3 + 1] = _v.y; this.pos[i3 + 2] = _v.z;
    _v.set(nx, ny, nz).applyMatrix3(n).normalize(); this.nor[i3] = _v.x; this.nor[i3 + 1] = _v.y; this.nor[i3 + 2] = _v.z;
    this.col[i3] = c[0]; this.col[i3 + 1] = c[1]; this.col[i3 + 2] = c[2];
    this.pbr[i4] = (o.rough ?? 0.85) * 255; this.pbr[i4 + 1] = (o.metal ?? 0) * 255; this.pbr[i4 + 2] = (o.glow ?? 0) * 255; this.pbr[i4 + 3] = o.pat ?? 0;
    return i;
  }
  tri(a, b, c) { this.idx[this.ni++] = a; this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  // Kutu: (x,z) merkez, y taban. o: c, rough, metal, glow, pat, ry, skip (yüz biti), top (üst yüz rengi), taper (üst ölçek)
  box(x, y, z, w, h, d, o = {}) {
    const c = rgb(o.c ?? '#cccccc'), ct = o.top ? rgb(o.top) : c; let m = this.top;
    if (o.ry || o.rx || o.rz) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(1, 1, 1)); m = this.top.clone().multiply(_m); x = y = z = 0; }
    _nm.getNormalMatrix(m); this.need(24, 36); const t = o.taper ?? 1, skip = o.skip ?? 0;
    for (let f = 0; f < 6; f++) {
      if (skip & (1 << f)) continue; const F = FACES[f], b = this.nv, N = F[0], col = f === 2 ? ct : c;
      for (let k = 1; k < 5; k++) { const q = F[k], sc = q[1] ? t : 1; this.vert(x + q[0] * w / 2 * sc, y + q[1] * h, z + q[2] * d / 2 * sc, N[0], N[1], N[2], col, o, m, _nm); }
      this.tri(b, b + 1, b + 2); this.tri(b, b + 2, b + 3);
    }
    return this;
  }
  // Dörtgen: 4 köşe saat yönünün tersine; uv verilirse [u0,v0,u1,v1]
  quad(a, b, c, d, o = {}) {
    const m = this.top; _nm.getNormalMatrix(m); this.need(4, 6); const col = rgb(o.c ?? '#cccccc');
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const s = this.nv; const P = [a, b, c, d];
    for (let i = 0; i < 4; i++) { const cc = o.cs ? rgb(o.cs[i]) : col; const v = this.vert(P[i][0], P[i][1], P[i][2], nx, ny, nz, cc, o, m, _nm); if (this.uv) { const u = o.uv ?? [0, 0, 1, 1]; this.uv[v * 2] = i === 0 || i === 3 ? u[0] : u[2]; this.uv[v * 2 + 1] = i < 2 ? u[1] : u[3]; } }
    this.tri(s, s + 1, s + 2); this.tri(s, s + 2, s + 3); return this;
  }
  tri3(a, b, c, o = {}) {
    const m = this.top; _nm.getNormalMatrix(m); this.need(3, 3); const col = rgb(o.c ?? '#cccccc');
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const s = this.nv;
    for (const p of [a, b, c]) this.vert(p[0], p[1], p[2], nx, ny, nz, col, o, m, _nm); this.tri(s, s + 1, s + 2); return this;
  }
  // Yatay yer karosu
  floor(x0, z0, x1, z1, y, o) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], o); }
  // Beşik çatı: taban y'de, w x d, yükseklik h, mahya x ekseni boyunca; saçak e
  gable(x, y, z, w, d, h, o = {}, wall = {}) {
    const e = o.eave ?? 0.35, W = w / 2 + e, D = d / 2 + e, k = h / (d / 2), y0 = y - e * k, t = 0.1;
    this.quad([x - W, y0, z + D], [x + W, y0, z + D], [x + W, y + h, z], [x - W, y + h, z], o);
    this.quad([x + W, y0, z - D], [x - W, y0, z - D], [x - W, y + h, z], [x + W, y + h, z], o);
    this.quad([x + W, y0 - t, z + D], [x - W, y0 - t, z + D], [x - W, y + h - t, z], [x + W, y + h - t, z], { c: '#6d5140' });
    this.quad([x - W, y0 - t, z - D], [x + W, y0 - t, z - D], [x + W, y + h - t, z], [x - W, y + h - t, z], { c: '#6d5140' });
    for (const s of [1, -1]) { this.quad([x - W, y0 - t, z + s * D], [x + W, y0 - t, z + s * D], [x + W, y0, z + s * D], [x - W, y0, z + s * D], { c: '#e8dcc4' }); if (s < 0) { /* arka alın */ } }
    this.tri3([x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y + h, z], wall); this.tri3([x - w / 2, y, z - d / 2], [x - w / 2, y, z + d / 2], [x - w / 2, y + h, z], wall);
    this.box(x, y + h - 0.05, z, w + e * 2, 0.12, 0.22, { c: o.ridge ?? o.c, rough: 0.8 }); return this;
  }
  // Silindir/koni: taban y'de
  cyl(x, y, z, r0, r1, h, o = {}) {
    const seg = o.seg ?? 10, c = rgb(o.c ?? '#cccccc'); let m = this.top;
    if (o.rx || o.ry || o.rz) { _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), _s.set(1, 1, 1)); m = this.top.clone().multiply(_m); x = y = z = 0; }
    _nm.getNormalMatrix(m); this.need(seg * 2 + 2 + (seg + 1) * 2 + 4, seg * 12); const b = this.nv; const sl = (r0 - r1) / h;
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); this.vert(x + s * r0, y, z + k * r0, s, sl, k, c, o, m, _nm); this.vert(x + s * r1, y + h, z + k * r1, s, sl, k, c, o, m, _nm); }
    for (let i = 0; i < seg; i++) { const q = b + i * 2; this.tri(q, q + 2, q + 3); this.tri(q, q + 3, q + 1); }
    if (r1 > 0 && !o.open) { const t = this.nv; for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2; this.vert(x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1, 0, 1, 0, c, o, m, _nm); } for (let i = 1; i < seg - 1; i++) this.tri(t, t + i, t + i + 1); }
    return this;
  }
  // THREE ya da model geometrisi ekle. Modelde color/aPbr varsa korunur; o.tint ile çarpılır, o.pat ile desen verilir.
  // `ince` verilmişse küçük modeller ona yazılır: uzakta ayrıca gizlenir
  geom(g, x = 0, y = 0, z = 0, ry = 0, s = 1, o = {}) {
    if (!g) return this; if (this.ince) { if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * (typeof s === 'number' ? s : Math.max(...s)) < 1.7) { const d = this.ince; d.top = this.top; d.geom(g, x, y, z, ry, s, o); return this; } }
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, ry, o.rz || 0, 'YXZ')), typeof s === 'number' ? _s.set(s, s, s) : _s.set(s[0], s[1], s[2]));
    const m = this.top.clone().multiply(_m); _nm.getNormalMatrix(m);
    const A = g.attributes, P = A.position.array, N = A.normal.array, C = A.color?.array, R = A.aPbr?.array, cnt = A.position.count, ic = g.index ? g.index.count : cnt;
    this.need(cnt, ic); const b = this.nv, c = rgb(o.c ?? '#cccccc'), t = o.tint ? rgb(o.tint) : null, tr = t ? t[0] : 1, tg = t ? t[1] : 1, tb = t ? t[2] : 1, { pos, nor, col, pbr } = this, e = m.elements, f = _nm.elements;
    const rough = (o.rough ?? 0.85) * 255, metal = (o.metal ?? 0) * 255, isi = (o.glow ?? 0) * 255, pat = o.pat ?? 0;
    for (let i = 0; i < cnt; i++) { // oyunun en çok dönen kurulum döngüsü: nesne yaratmadan, dizilerden doğrudan
      const k = i * 3, v = (b + i) * 3, w = (b + i) * 4, px = P[k], py = P[k + 1], pz = P[k + 2], ax = N[k], ay = N[k + 1], az = N[k + 2];
      pos[v] = e[0] * px + e[4] * py + e[8] * pz + e[12]; pos[v + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13]; pos[v + 2] = e[2] * px + e[6] * py + e[10] * pz + e[14];
      const nx = f[0] * ax + f[3] * ay + f[6] * az, ny = f[1] * ax + f[4] * ay + f[7] * az, nz = f[2] * ax + f[5] * ay + f[8] * az, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nor[v] = nx * l; nor[v + 1] = ny * l; nor[v + 2] = nz * l;
      if (C) { col[v] = C[k] * tr; col[v + 1] = C[k + 1] * tg; col[v + 2] = C[k + 2] * tb; } else { col[v] = c[0] * tr; col[v + 1] = c[1] * tg; col[v + 2] = c[2] * tb; }
      if (R) { const q = i * 4; pbr[w] = R[q]; pbr[w + 1] = R[q + 1]; pbr[w + 2] = R[q + 2]; } else { pbr[w] = rough; pbr[w + 1] = metal; pbr[w + 2] = isi; } pbr[w + 3] = pat;
    }
    this.nv += cnt;
    if (g.index) { const I = g.index.array, d = this.idx; let n = this.ni; for (let i = 0; i < ic; i++) d[n++] = b + I[i]; this.ni = n; } else for (let i = 0; i < ic; i++) this.idx[this.ni++] = b + i;
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), n = this.nv;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.nor.slice(0, n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.slice(0, n * 3), 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(this.pbr.slice(0, n * 4), 4, true));
    if (this.uv) g.setAttribute('uv', new THREE.BufferAttribute(this.uv.slice(0, n * 2), 2));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? this.idx.slice(0, this.ni) : Uint16Array.from(this.idx.subarray(0, this.ni)), 1));
    if (n) { g.computeBoundingSphere(); g.computeBoundingBox(); } return g;
  }
}
