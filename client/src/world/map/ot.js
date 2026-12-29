// Kameranın çevresindeki ot öbekleri ve çiçekler: tek InstancedMesh, kamera bir hücre oynayınca yeniden dizilir. Yer ve biçim hücreden türer, titremez.
import * as THREE from 'three';
import { floraMaterial } from '../materials.js';
import { Batch } from '../batch.js';
import { tint } from './ground.js';

const CELL = 1.15, R = 21, MAX = 1100;
const hash = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function tuft() { // üç yapraklı kaba öbek; normaller yukarı baktığından çimle aynı ışığı alır
  const b = new Batch(32); for (let i = 0; i < 5; i++) { const a = i * 2.5, x = Math.sin(a) * 0.09, z = Math.cos(a) * 0.09, h = 0.2 + (i % 3) * 0.06, w = 0.035, c = Math.cos(a + 1) * w, s = Math.sin(a + 1) * w, P = [[x - c, 0, z - s], [x + c, 0, z + s], [x * 2.6, h, z * 2.6]]; b.tri3(...P, { c: '#ffffff', rough: 1 }); b.tri3(P[1], P[0], P[2], { c: '#ffffff', rough: 1 }); }
  const g = b.build(), n = g.attributes.normal, c = g.attributes.color, p = g.attributes.position; for (let i = 0; i < n.count; i++) { n.setXYZ(i, 0, 1, 0); const k = p.getY(i) > 0.05 ? 1.12 : 0.8; c.setXYZ(i, k, k, k); } return g;
}
export function createGrass(scene, mask) {
  const g = tuft(), aT = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); aT.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aTint', aT);
  const m = new THREE.InstancedMesh(g, floraMaterial(), MAX); m.name = 'ot'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.count = 0; scene.add(m); const M = m.instanceMatrix.array, T = aT.array; let ci = 1e9, cj = 0, cd = 9;
  function update(camera, on) {
    if (!on || camera.position.y > 14) { m.visible = false; ci = 1e9; return; } const p = camera.position, e = camera.matrixWorld.elements, dx = -e[8], dz = -e[10], l = Math.hypot(dx, dz) || 1, a = Math.round(Math.atan2(dx, dz) * 5), i0 = Math.round((p.x + dx / l * R * 0.72) / CELL / 2) * 2, j0 = Math.round((p.z + dz / l * R * 0.72) / CELL / 2) * 2; if (i0 === ci && j0 === cj && a === cd) return; ci = i0; cj = j0; cd = a; let n = 0; const K = Math.ceil(R / CELL);
    for (let j = -K; j <= K; j++) for (let i = -K; i <= K; i++) { const d = Math.hypot(i, j) / K; if (d > 1) continue; const I = i0 + i, J = j0 + j, h = hash(I, J), h2 = hash(J + 77, I); if (h > 0.62 - d * 0.25) continue; const x = (I + h2) * CELL, z = (J + hash(I + 31, J)) * CELL; if (mask.at(x, z) & 1 || n >= MAX) continue; const s = (0.75 + h * 1.5) * (1 - d * d * 0.55), r = h2 * 6.28, c = Math.cos(r) * s, q = Math.sin(r) * s, k = n * 16, t = n * 4, f = h < 0.035;
      M[k] = c; M[k + 2] = -q; M[k + 5] = s * (f ? 1.25 : 1); M[k + 8] = q; M[k + 10] = c; M[k + 12] = x; M[k + 13] = -0.01; M[k + 14] = z; M[k + 15] = 1; const w = f ? h2 < 0.35 ? [1.0, 0.8, 0.25] : h2 < 0.7 ? [0.95, 0.9, 0.85] : [0.85, 0.35, 0.45] : tint(x, z); T[t] = w[0]; T[t + 1] = w[1]; T[t + 2] = w[2]; T[t + 3] = 0.35; n++; }
    m.count = n; m.visible = n > 0; for (const [b, s] of [[m.instanceMatrix, 16], [aT, 4]]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * s); b.needsUpdate = true; }
  }
  return { update, mesh: m, dispose() { g.dispose(); m.dispose(); } };
}
