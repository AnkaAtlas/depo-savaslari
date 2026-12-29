// Araba gövdesi: kesit satırlarından (M.k) gerilen kaporta, cam kafes, ayrıntı araçları ve tekerlek. Ön +z, sol +x, taban y=0.
import * as THREE from 'three';
import { finish, mat, rod, C, K, PI, TAU, sin, cos } from './kit.js';

export const PAINT = mat('#ff00ff', 0.26, 0.18), PAINT2 = mat('#00ffff', 0.32, 0.18); // işaret renkleri: cars.js boyarken gerçek renge çevirir
const glass = mat('#1d2b33', 0.06, 0.45), dark = mat('#17191c', 0.7), seam = mat('#101214', 0.9), shade = mat('#0b0f12', 0.6), chrome = K.chrome;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v; export const lin = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => i === n ? b : a + (b - a) * i / n);

// f(u, v) yüzeyi: ızgaradan geometri, dışa (out) bakacak biçimde; off: yüzey normali boyunca kaydırma
function sheet(b, f, U, V, m, out, off = 0) {
  const pos = [], idx = [], n = V.length; for (const u of U) for (const v of V) pos.push(...f(u, v)); for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j; idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal.array, Q = g.attributes.position.array; let s = 0; for (let i = 0; i < N.length; i += 3) s += N[i] * out[0] + N[i + 1] * out[1] + N[i + 2] * out[2];
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); for (let i = 0; i < N.length; i++) N[i] = -N[i]; }
  if (off) for (let i = 0; i < Q.length; i++) Q[i] += N[i] * off; return b.geom(g, m([0, 0, 0]));
}
// Kesit satırları arasında yumuşak geçiş: [yarı en, omuz yüksekliği, orta yükseklik]
function section(k, z) { let i = 0; while (i < k.length - 2 && k[i + 1][0] < z) i++; const P = [k[Math.max(0, i - 1)], k[i], k[i + 1], k[Math.min(k.length - 1, i + 2)]], t = clamp((z - P[1][0]) / (P[2][0] - P[1][0]), 0, 1); return [1, 2, 3].map((c) => { const d = P[2][0] - P[1][0], m0 = (P[2][c] - P[0][c]) / (P[2][0] - P[0][0] || 1) * d, m1 = (P[3][c] - P[1][c]) / (P[3][0] - P[1][0] || 1) * d, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[1][c] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * P[2][c] + (t3 - t2) * m1; }); }
const swell = (M, z) => { const q = (zw) => Math.exp(-(((z - zw) / (M.R * 1.25)) ** 2)); return (M.bulge ?? 0.03) * (q(M.zf) + q(M.zr)) + (M.haunch ?? 0) * q(M.zr); };
export const fenderX = (M, z) => section(M.k, z)[0] + swell(M, z);

export function carBody(b, M, lod = false) {
  const { y0, k, R } = M, zA = k[0][0], zB = k[k.length - 1][0], Ra = R * (M.gap ?? 1.13);
  const ys = (z) => section(k, z)[1], yb = (z) => { let y = y0; for (const w of [M.zf, M.zr]) { const d = Math.abs(z - w); if (d < Ra) y = Math.max(y, R + Math.sqrt(Ra * Ra - d * d)); } return Math.min(y, ys(z) - 0.05); };
  const X = (z, y) => { z = clamp(z, zA, zB); const [w, sh] = section(k, z), t = clamp((y - y0) / (sh - y0), 0, 1); return w * (0.93 + 0.07 * Math.sin(Math.min(1, t * 1.5) * PI / 2) - 0.035 * Math.max(0, t - 0.72) / 0.28) + swell(M, z) * Math.sin(clamp(t * 1.15, 0, 1) * PI * 0.62); };
  const top = (x, z) => { z = clamp(z, zA, zB); const [, sh, tp] = section(k, z), e = Math.min(1, Math.abs(x) / X(z, sh)); return sh + (tp - sh) * (1 - e ** 2.6); };
  const capAt = (dir, x, y) => { const z = dir > 0 ? zB : zA, e = Math.min(1, Math.abs(x) / X(z, Math.min(y, ys(z)))), t = clamp((y - y0) / (top(x, z) - y0), 0, 1); return z + dir * (dir > 0 ? M.nose : M.tail) * (1 - e ** 2.4) * (1 - t ** 5) * (0.82 + 0.18 * Math.sin(t * PI)); };

  // ---- Kaporta ----
  const arch = (w) => (lod ? [-1, -0.7, 0, 0.7, 1] : lin(-1, 1, 14)).map((a) => w + Math.sin(a * PI / 2) * Ra * 0.9999), Z = [...new Set([...lin(zA, zB, lod ? 6 : 26), ...arch(M.zf), ...arch(M.zr)].filter((z) => z >= zA && z <= zB).map((z) => +z.toFixed(4)))].sort((a, c) => a - c);
  const V0 = lod ? [0, 0.5, 1] : [0, 0.12, 0.3, 0.5, 0.7, 0.86, 1]; b.mirror(() => sheet(b, (z, v) => { const y = lerp(yb(z), ys(z), v); return [X(z, y), y, z]; }, Z, V0, PAINT, [1, 0, 0]));
  const Ux = lod ? [-1, -0.6, 0, 0.6, 1] : lin(-1, 1, 14).map((u) => Math.sign(u) * Math.abs(u) ** 0.8), deck = (z0, z1, U, n) => { const L = Z.filter((z) => z > z0 && z < z1); sheet(b, (z, u) => { const x = u * X(z, ys(z)); return [x, top(x, z), z]; }, [z0, ...L.filter((_, i) => !lod || i % 2 === 0), z1], U, PAINT, [0, 1, 0]); void n; };
  if (M.open && !lod) { const [c0, c1, hw] = M.cockpit; deck(zA, c0, Ux); deck(c1, zB, Ux); for (const s of [-1, 1]) sheet(b, (z, t) => { const x = s * lerp(hw, X(z, ys(z)), t); return [x, top(x, z), z]; }, [c0, ...Z.filter((z) => z > c0 && z < c1), c1], [0, 0.5, 1], PAINT, [0, 1, 0]); for (const s of [-1, 1]) b.box(0.03, 0.5, c1 - c0, dark([s * (hw + 0.015), top(hw, 0) - 0.25, (c0 + c1) / 2])); for (const z of [c0, c1]) b.box(hw * 2, 0.5, 0.03, dark([0, top(0, z) - 0.26, z])); } else deck(zA, zB, Ux);
  for (const dir of [1, -1]) { const z = dir > 0 ? zB : zA; sheet(b, (u, v) => { const x1 = u * X(z, ys(z)), y = lerp(y0, top(x1, z), v), x = u * X(z, Math.min(y, ys(z))); return [x, y, capAt(dir, x, y)]; }, Ux, lod ? [0, 0.5, 1] : [0, 0.12, 0.3, 0.5, 0.7, 0.85, 0.94, 1], PAINT, [0, 0, dir]); }
  // Karanlık çekirdek: çamurluk boşluğundan ve alttan içi görünmesin
  const wd = Math.min(...k.map((r) => r[1])), hi = Math.min(...k.map((r) => r[2])); b.box(2 * (wd - M.tw * 0.55), Math.max(0.1, (M.open ? 0.4 : hi) - y0 - 0.06), zB - zA - 0.1, dark([0, y0 + Math.max(0.1, (M.open ? 0.4 : hi) - y0 - 0.06) / 2 + 0.01, (zA + zB) / 2])); b.box(2 * wd * 0.92, 0.03, zB - zA - 0.04, dark([0, y0 + 0.02, (zA + zB) / 2]));
  if (M.open && lod) { const [c0, c1, hw] = M.cockpit; b.box(hw * 1.9, 0.04, c1 - c0, mat('#5a2f22', 0.9)([0, top(0, (c0 + c1) / 2) + 0.02, (c0 + c1) / 2])); b.box(1.26, 0.3, 0.03, glass([0, top(0, 0.46) + 0.15, 0.4], { r: [-0.42, 0, 0] })); }

  // ---- Cam kafes ----
  const H = M.house; let S = null;
  if (H) {
    const { yb: h0, y1: h1, zb, zt, wb, wt, bf, br } = H, cr = H.crown ?? 0.05, cp = H.cp ?? 0.94, bow = (v) => 0.035 * 4 * v * (1 - v);
    const at = (v, i) => { const k2 = v + 0.14 * v * (1 - v); return { x: lerp(wb, wt, v) + bow(v), y: lerp(h0, h1, v), z: lerp(zb[i], zt[i], k2 * (i ? 1 : 1)) + (i ? 0 : 0) }; };
    S = {
      ws: (u, v) => { const p = at(v, 0); return [u * p.x, p.y + 0.012 * (1 - u * u) * v, p.z + bf * (1 - u * u)]; }, rg: (u, v) => { const p = at(v, 1); return [u * p.x, p.y + 0.012 * (1 - u * u) * v, p.z - br * (1 - u * u)]; },
      sd: (u, v) => { const p = at(v, 0), q = at(v, 1); return [lerp(p.x, q.x, u) + 0.018 * 4 * u * (1 - u), p.y, lerp(p.z, q.z, u)]; },
      rf: (u, t) => { const f = [u * wt, h1, zt[0] + bf * (1 - u * u)], r = [u * wt, h1, zt[1] - br * (1 - u * u)]; return [f[0], h1 + 0.012 * (1 - u * u) + cr * (1 - u ** 4) * (1 - (2 * t - 1) ** 4), lerp(f[2], r[2], t)]; },
    };
    const U = lod ? [-1, 0, 1] : lin(-1, 1, 8), V = lod ? [0, 1] : [0, 0.33, 0.66, 1], roof = H.roof ?? PAINT; sheet(b, S.ws, U, V, glass, [0, 0.5, 1]); sheet(b, S.rg, U, V, glass, [0, 0.5, -1]); b.mirror(() => sheet(b, S.sd, lod ? [0, 1] : lin(0, 1, 6), V, glass, [1, 0, 0])); sheet(b, S.rf, U, lod ? [0, 1] : [0, 0.06, 0.2, 0.5, 0.8, 0.94, 1], roof, [0, 1, 0]);
    // direkler
    const o = 0.008; b.mirror(() => { const v2 = lod ? [0, 1] : V, sp = (a, c, m, v0 = v2, off = o) => sheet(b, S.sd, [a, c], v0, m, [1, 0, 0], off); sp(0, 0.045, PAINT); sp(H.qp?.[1] === 1 ? H.qp[0] : cp, 1, PAINT); if (lod) return; sheet(b, S.ws, [0.93, 1], v2, PAINT, [0, 0.4, 1], o); sheet(b, S.rg, [0.9, 1], v2, PAINT, [0, 0.4, -1], o); if (H.bp) sp(H.bp[0], H.bp[1], M.box ? PAINT : dark, v2, 0.005); if (H.qp && H.qp[1] < 1) sp(H.qp[0], H.qp[1], dark, v2, 0.005); sheet(b, S.sd, lin(0, 1, 6), [0.92, 1], PAINT, [1, 0, 0], o); });
    if (!lod) { for (const [f, d] of [[S.ws, 1], [S.rg, -1]]) sheet(b, f, U, [0.94, 1], roof, [0, 0.4, d], o * 0.8);
      // iç mekan silueti: cam üstünde koyu koltuk başları, direksiyon, ön panel
      const blob = (f, u0, u1, v0, v1, out) => sheet(b, (s, v) => { const q = (v - 0) , n = Math.sqrt(Math.max(0, 1 - Math.max(0, (q - 0.55) / 0.45) ** 2)); return f(lerp((u0 + u1) / 2, s ? u1 : u0, 0.55 + 0.45 * n * (q < 0.55 ? 1.15 - 0.15 : 1)), lerp(v0, v1, q)); }, [0, 1], [0, 0.4, 0.55, 0.75, 0.9, 1], shade, out, 0.0035);
      for (const x of [-1, 1]) { blob(S.ws, x * 0.5 - 0.2, x * 0.5 + 0.2, 0, 0.66, [0, 0.4, 1]); blob(S.rg, x * 0.48 - 0.2, x * 0.48 + 0.2, 0, 0.5, [0, 0.4, -1]); } sheet(b, S.ws, U, [0, 0.12], shade, [0, 0.4, 1], 0.004); const st = (a, r) => S.ws(0.5 + cos(a) * r * 0.24, 0.12 + sin(a) * r * 0.32); sheet(b, (a, r) => st(a, r), lin(0, PI, 8), [0.82, 1], mat('#3a4449', 0.5), [0, 0.4, 1], 0.007);
      b.mirror(() => { const e = H.bp?.[0] ?? 0.5; blob(S.sd, e * 0.62, e * 0.92, 0, 0.6, [1, 0, 0]); if (!(H.qp?.[1] === 1 && H.qp[0] < 0.75) && zb[0] - zb[1] > 1.9) blob(S.sd, e + 0.2, e + 0.32, 0, 0.55, [1, 0, 0]); }); }
  }
  if (lod) return;

  // ---- Ayrıntı araçları ----
  const inCap = (dir, x, y) => { const e = X(dir > 0 ? zB : zA, Math.max(y0, y)) * 0.99; return Math.max(-e, Math.min(e, x)); }; // kapağın yanından taşan levha havada kalmasın
  const face = (dir, x0, x1, ya, yc, m, off = 0.01) => sheet(b, (u, v) => { const y = lerp(ya, yc, v), x = inCap(dir, lerp(x0, x1, u), y); return [x, y, capAt(dir, x, y) + dir * off]; }, x1 - x0 > 0.5 ? lin(0, 1, 10) : [0, 0.5, 1], yc - ya > 0.12 ? [0, 0.33, 0.66, 1] : [0, 1], m, [0, 0, dir]);
  const bil = (q, u, v) => [0, 1].map((i) => lerp(lerp(q[0][i], q[1][i], u), lerp(q[3][i], q[2][i], u), v)), g4 = [0, 0.33, 0.66, 1];
  const c = {
    b, S, face, mirror: (f) => b.mirror(f),
    quad: (dir, q, m, off = 0.01) => sheet(b, (u, v) => { const [x0, y] = bil(q, u, v), x = inCap(dir, x0, y); return [x, y, capAt(dir, x, y) + dir * off]; }, lin(0, 1, 6), g4, m, [0, 0, dir]),
    lip: (m, t = 0.07, h = 0.03) => c.bumper(1, y0 + h * 0.4, h, t, m),
    topQuad: (q, m, off = 0.01) => sheet(b, (u, v) => { const [x, z] = bil(q, u, v); return z > zB ? [x, y0 + 0.86 * (top(x, zB) - y0), z] : [x, top(x, z) + off, z]; }, lin(0, 1, 8), g4, m, [0, 1, 0]),
    sideQuad: (q, m, off = 0.01) => sheet(b, (u, v) => { const [z, y] = bil(q, u, v); return [X(z, y) + off, y, z]; }, lin(0, 1, 14), lin(0, 1, 5), m, [1, 0, 0]),
    lamp(dir, x, y, r, dep, m = mat('#fff3cf', 0.15, 0, 0.45), off = 0) { const z = capAt(dir, x, y) + dir * off; b.push([x, y, z], [0, dir > 0 ? 0 : PI, 0]); if (r > 0.045) b.cyl(r, r * 1.05, dep, chrome([0, 0, dep * 0.12], { r: [PI / 2, 0, 0], seg: 14 })); b.sphere(r * (r > 0.045 ? 0.84 : 1), m([0, 0, r > 0.045 ? dep * 0.6 : 0.004], { s: [1, 1, 0.38], seg: 10, seg2: 4 })); b.pop(); },
    line: (z0, ya, z1, yc, t, m, off = 0.006) => sheet(b, (u, v) => { const z = lerp(z0, z1, u), y = lerp(ya, yc, u) + (v - 0.5) * t; return [X(z, y) + off, Math.max(y, yb(z) > y ? yb(z) : y), z]; }, lin(0, 1, Math.max(3, Math.ceil(Math.abs(z1 - z0) / 0.16))), [0, 1], m, [1, 0, 0]),
    door(zz, ya) { for (const z of zz) { const lo = Math.max(ya, yb(z) + 0.02), hi = ys(z); sheet(b, (v, u) => { const y = lerp(lo, hi, v); return [X(z, y) + 0.003, y, z + (u - 0.5) * 0.011]; }, lin(0, 1, 6), [0, 1], seam, [1, 0, 0]); } c.line(zz[0], ya, zz[1], ya, 0.011, seam, 0.003); },
    handle: (z, y, m = chrome) => b.box(0.026, 0.026, 0.15, m([X(z, y) + 0.012, y, z], { bevel: 0.007 })),
    mirrorAt(z, y, m, s = 1) { const x = (H ? lerp(H.wb, H.wt, (y - H.yb) / (H.y1 - H.yb)) : X(z, y)) + 0.01; rod(b, [x - 0.05, y - 0.1, z - 0.06], [x + 0.07, y, z], 0.014, m, 5); b.box(0.12 * s, 0.075 * s, 0.05, m([x + 0.1, y + 0.02, z], { bevel: 0.02 })); b.box(0.1 * s, 0.055 * s, 0.006, mat('#8fa4ad', 0.06, 0.6)([x + 0.1, y + 0.02, z - 0.027])); },
    panel: (s, z0, z1, ya, yc, m, off = 0.004) => { const f = () => sheet(b, (u, v) => { const z = lerp(z0, z1, u), lo = Math.max(ya, yb(z) + 0.004), y = lerp(lo, Math.max(lo, Math.min(yc, ys(z) - 0.012)), v); return [X(z, y) + off, y, z]; }, lin(0, 1, 9), [0, 0.35, 0.7, 1], m, [1, 0, 0]); if (s > 0) f(); else { b.push([0, 0, 0], [0, 0, 0], [-1, 1, 1]); f(); b.pop(); } },
    rust(list) { for (const [s, z, y, dz, dy] of list) { const f = () => sheet(b, (a, r) => { const kz = 1 + 0.32 * sin(a * 3 + z * 9), q = z + cos(a) * dz * 0.6 * r * kz, lo = yb(q) + 0.006, yy = Math.max(lo, y + sin(a) * dy * 0.75 * r * (1 + 0.3 * cos(a * 2 + z * 5))); return [X(q, yy) + 0.006, Math.min(yy, ys(q) - 0.01), q]; }, lin(0, TAU, 10), [0.02, 1], mat('#8a4c2c', 0.95), [1, 0, 0]); if (s > 0) f(); else { b.push([0, 0, 0], [0, 0, 0], [-1, 1, 1]); f(); b.pop(); } } },
    top: (x0, x1, z0, z1, m, off = 0.005) => sheet(b, (u, v) => { const z = Math.min(zB, Math.max(zA, lerp(z0, z1, u))), x = lerp(x0, x1, v); return [x, top(x, z) + off, z]; }, lin(0, 1, 10), [0, 0.5, 1], m, [0, 1, 0]),
    topLine: (x0, x1, z) => sheet(b, (u, v) => { const x = lerp(x0, x1, u), q = z + (v - 0.5) * 0.012; return [x, top(x, q) + 0.003, q]; }, lin(0, 1, 10), [0, 1], seam, [0, 1, 0]),
    roofStripe(x, hw, m) { sheet(b, (t, v) => S.rf((x + (v - 0.5) * hw * 2) / H.wt, t), lin(0, 1, 6), [0, 0.5, 1], m, [0, 1, 0], 0.006); sheet(b, (t, v) => S.rg((x + (v - 0.5) * hw * 2) / lerp(H.wb, H.wt, t), t), [0, 0.5, 1], [0, 1], m, [0, 0.5, -1], 0.012); },
    bumper(dir, y, h, t, m) { b.loft(lin(-1, 1, 12).map((a) => { const x = a * X(dir > 0 ? zB : zA, y) * 1.012, z = capAt(dir, x, y); const e = Math.abs(a) === 1 ? 0.5 : 1; return [[x, y - h / 2 * e, z - dir * 0.02], [x, y + h / 2 * e, z - dir * 0.02], [x, y + h / 2 * e * 0.8, z + dir * t * e], [x, y - h / 2 * e * 0.8, z + dir * t * e]]; }), { ...m([0, 0, 0]), flat: true }); },
    grille(dir, x0, x1, ya, yc, n, m = K.gun, off = 0.01) { face(dir, x0, x1, ya, yc, mat('#0f1012', 0.95), off); if (m && n) { for (let i = 0; i < n; i++) { const y = lerp(ya, yc, (i + 0.5) / n); face(dir, x0 + 0.01, x1 - 0.01, y - 0.007, y + 0.007, m, off + 0.007); } } },
    plate(dir, y, off = 0.012, x = 0) { const z = capAt(dir, x, y) + dir * off; b.box(0.44, 0.11, 0.014, C.white([x, y, z + dir * 0.004], { bevel: 0.004 })); b.box(0.035, 0.1, 0.016, C.blue([x - dir * 0.2, y, z + dir * 0.004])); for (let i = 0; i < 5; i++) b.box(0.035, 0.055, 0.016, C.black([x - 0.12 + i * 0.068 + (i > 1 ? 0.02 : 0), y, z + dir * 0.004])); },
    pipe: (x, y) => { b.cyl(0.03, 0.03, 0.16, K.steel([x, y, zA - M.tail - 0.02], { r: [PI / 2, 0, 0], seg: 8 })); },
    wipers(n = 2) { for (let i = 0; i < n; i++) { const p = S.ws(-0.55 + i * 0.75, 0.03), q = S.ws(-0.1 + i * 0.75, 0.3); rod(b, [p[0], p[1] + 0.012, p[2] + 0.014], [q[0], q[1] + 0.012, q[2] + 0.014], 0.006, C.black, 4); } },
    roofBar(z, wd, t) { const y = H.y1 + (H.crown ?? 0.05) * 0.6; b.box(wd, 0.03, 0.2, PAINT([0, y + 0.012, z], { bevel: 0.01, r: [-0.12, 0, 0] })); void t; },
    scoop: (z, wd, h) => { b.box(wd, h, 0.3, C.black([0, top(0, z) + h * 0.3, z], { bevel: 0.02, r: [0.12, 0, 0] })); },
    rearGlassBar: (v, h) => sheet(b, (u, t) => { const p = S.rg(u, Math.min(1, v + t * h)); return [p[0], p[1] + 0.02 * (1 - t), p[2] - 0.028 * (1 - t)]; }, [-0.86, -0.4, 0, 0.4, 0.86], [0, 1], mat('#202327', 0.35, 0.25), [0, 0.8, -1]),
    chromeLine: () => b.mirror(() => { sheet(b, S.sd, lin(0.02, 0.98, 6), [0.05, 0.1], chrome, [1, 0, 0], 0.011); sheet(b, S.sd, lin(0.03, 0.96, 6), [0.89, 0.925], chrome, [1, 0, 0], 0.011); }),
  };
  M.d(c);
}

// Tekerlek: eksen x, dış yüz +x, merkez orijin
export const wheelOf = (M) => finish((b) => {
  const r = M.R, h = M.tw / 2, off = M.wh === 'arazi', rim = M.rim ?? (M.wh === 'celik' ? K.tin : K.silver), n = M.spokes ?? 5; b.push([0, 0, 0], [0, 0, -PI / 2]);
  const ri = r * (M.wh === 'kapak' || M.wh === 'celik' || off ? 0.6 : 0.7), seg = 20; b.turn([[ri, -h * 0.9], [r * 0.93, -h], [r, -h * 0.62], [r, h * 0.62], [r * 0.93, h], [ri + 0.012, h * 0.96], [ri, h * 0.8]], C.rubber([0, 0, 0], { seg }));
  if (off) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; b.box(0.075, h * 1.9, 0.035, C.rubber([sin(a) * r, 0, cos(a) * r], { r: [0, a, 0] })); }
  b.turn([[ri, h * 0.86], [ri * 0.95, h * 0.9], [ri * 0.9, h * 0.6], [ri * 0.88, -h * 0.2]], rim([0, 0, 0], { seg })); // jant kenarı
  if (M.wh === 'kapak') { b.turn([[ri * 0.9, h * 0.62], [ri * 0.7, h * 0.76], [ri * 0.62, h * 0.62], [ri * 0.5, h * 0.9], [ri * 0.2, h * 1.06], [0, h * 1.08]], K.chrome([0, 0, 0], { seg: 16 })); }
  else if (M.wh === 'celik' || off) { b.turn([[ri * 0.9, h * 0.35], [ri * 0.66, h * 0.62], [ri * 0.4, h * 0.45], [ri * 0.3, h * 0.72], [0, h * 0.74]], (off ? mat('#e9e4d6', 0.5, 0.1) : rim)([0, 0, 0], { seg: 16 })); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; b.shape(Array.from({ length: 6 }, (_, k) => [cos(k * PI / 3) * ri * 0.085, sin(k * PI / 3) * ri * 0.085]), dark([sin(a) * ri * 0.72, h * 0.62, cos(a) * ri * 0.72], { r: [-PI / 2, 0, 0] })); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.box(0.022, 0.02, 0.022, K.chrome([sin(a) * ri * 0.22, h * 0.76, cos(a) * ri * 0.22], { seg: 5 })); } }
  else if (M.wh === 'tel') { b.cyl(ri * 0.88, ri * 0.88, 0.01, dark([0, -h * 0.15, 0], { seg: 14 })); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, a2 = a + (i % 2 ? 0.3 : -0.3); rod(b, [sin(a) * ri * 0.16, h * 0.85, cos(a) * ri * 0.16], [sin(a2) * ri * 0.9, h * (i % 4 < 2 ? 0.5 : 0.1), cos(a2) * ri * 0.9], 0.005, K.chrome, 3); } b.turn([[ri * 0.2, -h * 0.1], [ri * 0.18, h * 0.8], [ri * 0.12, h * 1.05], [0, h * 1.1]], K.chrome([0, 0, 0], { seg: 10 })); b.box(ri * 0.62, 0.02, 0.045, K.chrome([0, h * 1.05, 0], { bevel: 0.006 })); }
  else { b.cyl(ri * 0.88, ri * 0.88, 0.01, dark([0, -h * 0.2, 0], { seg: 14 })); b.cyl(ri * 0.62, ri * 0.62, 0.012, mat('#8a9096', 0.35, 0.6)([0, -h * 0.02, 0], { seg: 16 })); const sw = ri * (n > 9 ? 0.1 : n > 5 ? 0.2 : 0.3); for (let i = 0; i < n; i++) { b.push([0, 0, 0], [0, i / n * TAU, 0]); b.loft([[ri * 0.12, 0.72, sw * 0.75], [ri * 0.55, 0.7, sw * 0.62], [ri * 0.93, 0.6, sw]].map(([z, y, q]) => [[-q / 2, h * y, z], [-q / 2 * 0.8, h * y + 0.012, z], [q / 2 * 0.8, h * y + 0.012, z], [q / 2, h * y, z], [q / 2, h * y - 0.03, z], [-q / 2, h * y - 0.03, z]]), { ...rim([0, 0, 0]), flat: true, caps: false }); b.pop(); } b.turn([[ri * 0.22, h * 0.5], [ri * 0.2, h * 0.86], [ri * 0.12, h * 0.95], [0, h * 0.96]], rim([0, 0, 0], { seg: 12 })); }
  b.pop();
}, { center: false, ground: false, ao: 0 });
