// Zemin maskesi: 1 m'lik ızgara. SERT: yol, bina, saha (ne ağaç ne ot). ACIK: ağaç konmaz ama ot biter (kapı önü, patika kenarı).
import { BOUNDS, WATER } from '../../../../shared/map.js';

export const SERT = 1, ACIK = 2;
const X0 = BOUNDS.minX - 40, Z0 = BOUNDS.minZ - 40, W = BOUNDS.maxX - BOUNDS.minX + 80, H = BOUNDS.maxZ - BOUNDS.minZ + 80;
export function createMask() {
  const a = new Uint8Array(W * H); const at = (x, z) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= W || j >= H ? 0 : a[j * W + i]; };
  const each = (x0, z0, x1, z1, fn) => { for (let j = Math.max(0, Math.floor(z0 - Z0)); j <= Math.min(H - 1, Math.floor(z1 - Z0)); j++) for (let i = Math.max(0, Math.floor(x0 - X0)); i <= Math.min(W - 1, Math.floor(x1 - X0)); i++) fn(j * W + i, X0 + i + 0.5, Z0 + j + 0.5); };
  const M = {
    at, rect(x0, z0, x1, z1, v = SERT) { each(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), (k) => { a[k] |= v; }); },
    disc(x, z, r, v = SERT) { each(x - r, z - r, x + r, z + r, (k, px, pz) => { if ((px - x) ** 2 + (pz - z) ** 2 <= r * r) a[k] |= v; }); },
    line(pts, half, v = SERT, closed = false) { for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i % pts.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; each(Math.min(ax, bx) - half, Math.min(az, bz) - half, Math.max(ax, bx) + half, Math.max(az, bz) + half, (k, x, z) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 <= half * half) a[k] |= v; }); } },
    // (x,z) çevresinde r yarıçapta v bitlerinden hiçbiri yok mu
    free(x, z, r = 0.5, v = SERT | ACIK) { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (at(x + i * r, z + j * r) & v) return false; return true; },
  };
  const l = WATER.lake, s = WATER.sea; each(l.x - l.rx, l.z - l.rz, l.x + l.rx, l.z + l.rz, (k, x, z) => { if (((x - l.x) / (l.rx + 1)) ** 2 + ((z - l.z) / (l.rz + 1)) ** 2 < 1) a[k] |= SERT; }); M.rect(s.x0 - 1, s.z0 - 1, s.x1, s.z1 + 1);
  return M;
}
