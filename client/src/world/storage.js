// Depo tesisi (10 birim, kepenkler, mezat takımı) ve hurdacı.
import * as THREE from 'three';
import { Batch, SKIP } from './batch.js';
import { PAT, INSIDE, townMaterial } from './materials.js';
import { UNIT, UNITS, UNIT_AUCTIONEER, SCRAP, unitTier, unitToWorld } from '../../../shared/layout.js';
import { prop, propFoot, propSize } from './models.js';
import { DEPO_SINIF } from '../../../shared/constants.js';
import { SANS, SERIF, fit } from './text.js';
import { rng } from './town.js';

const YEL = '#efb321', DARK = '#3c4348', WALL = '#cfc7b6';
function fenceRun(b, colliders, x0, z0, x1, z1) {
  const s = propSize('fencePanel'), L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / s[0])), k = L / n / s[0], ry = Math.atan2(-(z1 - z0), x1 - x0);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.geom(prop('fencePanel'), x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, ry, [k, 1, 1]); }
  colliders.add(Math.min(x0, x1) - 0.1, Math.min(z0, z1) - 0.1, Math.max(x0, x1) + 0.1, Math.max(z0, z1) + 0.1, 0, 2.4, { cam: false });
}

export function createStorage({ town, colliders, signs, lights, scene }) {
  const ana = town.B(70, 'depo'), g = town.ground, sb = town.signB, r = rng(77);
  // ---- Avlu ----
  g.floor(54, -22, 104, 22, 0, { c: '#948d80', pat: PAT.concrete, rough: 0.9 }); 
  g.floor(54, -41.9, 101, -20, 0, { c: '#948d80', pat: PAT.concrete, rough: 0.9 }); g.floor(57, -34.4, 95, -34.26, 0.006, { c: YEL, rough: 0.7 }); // kuzey avlusu
  for (const z of [-7.2, 7.2]) g.floor(57, z - 0.07, 95, z + 0.07, 0.006, { c: YEL, rough: 0.7 }); for (let x = 58; x < 95; x += 3) g.floor(x, -0.06, x + 1.6, 0.06, 0.006, { c: '#e9e4d6', rough: 0.7 });
  const b = ana;
  // Sınıf levhası: birimin sağ üstünde, sınıfın renginde
  const sinifUv = DEPO_SINIF.map((d) => signs.draw(signs.alloc(360, 112), (c, w, h) => { c.fillStyle = d.renk; c.fillRect(0, 0, w, h); const t = d.ad.toLocaleUpperCase('tr'); fit(c, t, `900 $px ${SANS}`, 84, w - 40); c.fillStyle = '#fffaf0'; c.fillText(t, w / 2, h / 2 + 5); }).uv);
  UNITS.forEach((u, i) => {
    const b = unitTier(i) === 3 ? town.B(202, 'vip') : ana;
    const num = String(i + 1).padStart(2, '0'); b.push(u.x, 0, u.z, u.rot); const w = 2.75, D = UNIT.depth, H = UNIT.height, o = { c: '#bfb8a8', pat: PAT.stucco + INSIDE };
    b.quad([-w, 0, -D + 0.1], [w, 0, -D + 0.1], [w, H, -D + 0.1], [-w, H, -D + 0.1], o); b.quad([-w, 0, 0], [-w, 0, -D], [-w, H, -D], [-w, H, 0], o); b.quad([w, 0, -D], [w, 0, 0], [w, H, 0], [w, H, -D], o);
    b.quad([-w, 0.012, 0], [w, 0.012, 0], [w, 0.012, -D], [-w, 0.012, -D], { c: '#99948a', pat: PAT.concrete + INSIDE }); b.quad([-w, H, -D], [w, H, -D], [w, H, 0], [-w, H, 0], { c: '#a9a396', pat: PAT.corrug + INSIDE });
    for (const s of [-1, 1]) { b.box(s * 2.95, 0, -0.2, 1.1, 3.0, 0.4, { c: WALL, pat: PAT.brick }); b.box(s * 2.45, 0, 0.02, 0.1, 3.05, 0.14, { c: DARK, metal: 0.4, rough: 0.5 }); }
    b.box(0, 3.0, -0.2, 7, 0.95, 0.4, { c: WALL, pat: PAT.stucco }); b.box(0, 3.0, 0.09, 5.0, 0.32, 0.3, { c: DARK, metal: 0.4, rough: 0.5 }); b.box(0, 3.95, 0, 7.02, 0.12, 0.7, { c: YEL, rough: 0.6 });
    b.box(0, 3.72, 0.3, 0.42, 0.12, 0.34, { c: DARK }); b.box(0, 3.69, 0.3, 0.34, 0.04, 0.26, { c: '#fff0cc', glow: 0.85 }); b.pop();
    const uv = signs.draw(signs.alloc(200, 112), (c, W, HH) => { c.fillStyle = '#f7f2e4'; c.fillRect(0, 0, W, HH); c.fillStyle = '#23292d'; c.font = `900 88px ${SANS}`; c.fillText(num, W / 2, HH / 2 + 5); }).uv;
    sb.push(u.x, 0, u.z, u.rot).quad([-2.75, 3.38, 0.02], [-1.75, 3.38, 0.02], [-1.75, 3.88, 0.02], [-2.75, 3.88, 0.02], { c: '#fff', uv, rough: 0.6, glow: 0.12 }).quad([1.15, 3.38, 0.02], [2.75, 3.38, 0.02], [2.75, 3.88, 0.02], [1.15, 3.88, 0.02], { c: '#fff', uv: sinifUv[unitTier(i)], rough: 0.6, glow: 0.2 }).quad([-0.9, 0.014, 3.9], [0.9, 0.014, 3.9], [0.9, 0.014, 2.8], [-0.9, 0.014, 2.8], { c: '#c9b48a', uv, rough: 0.8 }).pop();
    const [lx, , lz] = unitToWorld(i, [0, 0, 1.3]); lights.add({ x: lx, y: 3.5, z: lz, range: 11, power: 20, color: '#ffe2b0' }); town.halos.push([...unitToWorld(i, [0, 3.62, 0.4]), 1.3, '#ffdca0']); town.pools.push([...unitToWorld(i, [0, 0.016, 2.0]), 3.6, '#ffd08c']);
  });
  // VIP deponun üstündeki sahtelik levhası: her açılışta yeniden yazılır
  const sahteR = signs.alloc(1024, 150), sahteYaz = (a) => signs.draw(sahteR, (c, w, h) => { c.fillStyle = '#120d1a'; c.fillRect(0, 0, w, h); c.strokeStyle = a ? '#ff5f6e' : '#b06bff'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = a ? '#ffd76a' : '#cbb8e6'; const t = a ? `SAHTELİK ORANI %${a.sahte}${a.araba ? '  +  ÖZEL ARABA' : ''}` : 'SAHTELİK ORANI: DEPO KAPALI'; fit(c, t, `900 $px ${SANS}`, 82, w - 60); c.fillText(t, w / 2, h / 2 + 5); }); sahteYaz(null);
  { const u = UNITS[UNITS.length - 1]; sb.push(u.x, 0, u.z, u.rot).quad([-4, 4.75, 0.6], [4, 4.75, 0.6], [4, 5.92, 0.6], [-4, 5.92, 0.6], { c: '#fff', uv: sahteR.uv, rough: 0.5, glow: 0.9 }).pop(); town.B(202, 'vip').box(u.x, 4.65, u.z - 0.5, 8.3, 1.36, 0.16, { c: '#120d1a' }); }
  // Pahalı bloğun kabuğu: kuzey sırasıyla sırt sırta
  b.box(76, 0, -23.4, 35.2, 3.9, 6.8, { c: WALL, pat: PAT.stucco, skip: SKIP.nz | SKIP.ny }); b.box(76, 3.9, -23.5, 35.6, 0.14, 7.4, { c: '#8f9498', pat: PAT.corrug, metal: 0.3, rough: 0.5 }); colliders.add(58.4, -27, 93.6, -20, 0, 4);
  for (const x of [57, 96]) { b.geom(prop('floodlight'), x, 0, -40, x < 70 ? Math.PI * 0.25 : -Math.PI * 0.25); colliders.add(x - 0.3, -40.3, x + 0.3, -39.7, 0, 2, { cam: false }); const y = propSize('floodlight')[1] - 0.2; town.halos.push([x, y, -40, 2.6, '#fff0d0']); town.pools.push([x + (x < 70 ? 3 : -3), 0.014, -36, 7, '#ffe6bc']); lights.add({ x: x + (x < 70 ? 1.5 : -1.5), y, z: -38, range: 20, power: 70, color: '#fff0d6' }); }
  for (const s of [-1, 1]) {
    b.box(76, 0, s * 16.6, 35.2, 3.9, 6.8, { c: WALL, pat: PAT.stucco, skip: s < 0 ? SKIP.pz | SKIP.ny : SKIP.nz | SKIP.ny }); b.box(76, 3.9, s * 16.5, 35.6, 0.14, 7.4, { c: '#8f9498', pat: PAT.corrug, metal: 0.3, rough: 0.5 }); colliders.add(58.4, s * 13, 93.6, s * 20.1, 0, 4);
    for (const x of [64, 78, 90]) { b.box(x, 4.04, s * 17, 1.6, 0.7, 1.4, { c: '#b9bdbd', metal: 0.3, rough: 0.5 }); b.box(x, 4.2, s * 17 - s * 0.72, 1.3, 0.4, 0.04, { c: '#555b5f', pat: PAT.corrugH }); }
    fenceRun(b, colliders, 54, s * 5.9, 54, s * 21.6); if (s > 0) fenceRun(b, colliders, 54, 21.6, 101, 21.6); else { fenceRun(b, colliders, 54, -21.6, 58.4, -21.6); fenceRun(b, colliders, 93.6, -21.6, 101, -21.6); }
  }
  fenceRun(b, colliders, 101, -21.6, 101, 21.6);
  // Giriş kapısı üst levhası
  for (const s of [-1, 1]) { b.box(54, 0, s * 5.7, 0.36, 5.3, 0.36, { c: DARK, metal: 0.4, rough: 0.5 }); colliders.add(53.7, s * 5.4, 54.3, s * 6, 0, 5, { cam: false }); b.geom(prop('floodlight'), 55, 0, s * 12.4, s > 0 ? Math.PI * 0.75 : Math.PI * 0.25); b.geom(prop('floodlight'), 98.6, 0, s * 12.4, s > 0 ? -Math.PI * 0.75 : -Math.PI * 0.25); colliders.add(54.7, s * 12.1, 55.3, s * 12.7, 0, 2, { cam: false }); colliders.add(98.3, s * 12.1, 98.9, s * 12.7, 0, 2, { cam: false }); const fy = propSize('floodlight')[1] - 0.2; for (const x of [55, 98.6]) { town.halos.push([x, fy, s * 12.4, 2.6, '#fff0d0']); town.pools.push([x + (x < 70 ? 3 : -3), 0.014, s * 9.5, 7, '#ffe6bc']); lights.add({ x: x + (x < 70 ? 1.5 : -1.5), y: fy, z: s * 11, range: 20, power: 70, color: '#fff0d6' }); } }
  b.box(54, 4.3, 0, 0.3, 1.25, 11.7, { c: '#2b3236', rough: 0.6 }); b.box(54, 4.22, 0, 0.4, 0.1, 11.9, { c: YEL }); b.box(54, 5.53, 0, 0.4, 0.1, 11.9, { c: YEL });
  const big = signs.draw(signs.alloc(1024, 112), (c, w, h) => { c.fillStyle = '#20272b'; c.fillRect(0, 0, w, h); c.fillStyle = YEL; c.font = `900 74px ${SANS}`; c.fillText('ÇARŞI DEPOLARI', w / 2, h / 2 + 5); for (const x of [46, w - 46]) { c.fillRect(x - 22, h / 2 - 20, 44, 40); c.fillStyle = '#20272b'; for (let i = 0; i < 4; i++) c.fillRect(x - 17, h / 2 - 12 + i * 9, 34, 4); c.fillStyle = YEL; } }).uv;
  const sched = signs.alloc(1024, 88);
  const drawSched = (next) => signs.draw(sched, (c, w, h) => { c.fillStyle = '#161b1e'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffcf5a'; c.font = `800 50px ${SANS}`; c.fillText(next ? `VIP DEPO  ${Math.floor(next.at / 1440) + 1}. GÜN  ${String(next.hour).padStart(2, '0')}:00` : 'ÜÇ DEPO BİRDEN', w / 2, h / 2 + 3); }).uv;
  const su = drawSched(null);
  for (const s of [-1, 1]) sb.push(54 + s * 0.17, 0, 0, s * Math.PI / 2).quad([-5.6, 4.72, 0], [5.6, 4.72, 0], [5.6, 5.5, 0], [-5.6, 5.5, 0], { c: '#fff', uv: big, rough: 0.6, glow: 0.4 }).quad([-3.4, 4.34, 0], [3.4, 4.34, 0], [3.4, 4.72, 0], [-3.4, 4.72, 0], { c: '#fff', uv: su, rough: 0.6, glow: 0.7 }).pop();
  const put = (n, x, z, ry = 0, hw = 0.4, hd = hw, s = 1, h = 1.2) => { b.geom(prop(n), x, 0, z, ry, s); if (hw === 'oto') [hw, hd] = propFoot(n, ry, s); if (hw) colliders.add(x - hw, z - hd, x + hw, z + hd, 0, h, { cam: h > 1.8 }); };
  put('securityBooth', 57, 9.2, Math.PI, propSize('securityBooth')[0] / 2, propSize('securityBooth')[2] / 2, 1, 2.6);
  const gs = propSize('gate'); for (const s of [-1, 1]) { b.geom(prop('gate'), 54.25, 0, s * (5.7 + gs[0] / 2), Math.PI / 2, 1); }
  { const s = propSize('van'), along = s[0] > s[2]; b.geom(prop('van'), 97, 0, -7, along ? Math.PI / 2 : 0); colliders.add(97 - 1.1, -9.6, 98.1, -4.4, 0, 2); }
  put('cratePile', 97.4, 2.5, 0.2, 'oto'); put('cratePile', 96.2, 4.6, 1.4, 'oto'); put('pallet', 97.6, 6.6, 0.1, 0.6); put('handTruck', 95.6, 2.2, 2.3, 0.3); put('barrel', 57.2, -11.6, 0, 0.3); put('barrel', 57.9, -11.8, 1, 0.3); put('trafficCone', 58.6, 5.4, 0, 0); put('trafficCone', 58.6, -5.4, 0, 0); put('pallet', 96.6, 11.8, 0.1, 0.55); put('handTruck', 95.4, -11.8, 0.2, 0.3); // mezatçıların kürsü yerleri boş kalır
  for (const [x, z, k] of [[59, 26, 'tree2'], [93, 26, 'tree3']]) b.geom(prop(k), x, 0, z, r() * 6, 1.1);

  // ---- Kepenkler (tek InstancedMesh) ----
  const sgeo = new Batch(64).box(0, 0, 0, 4.8, 3.0, 0.07, { c: YEL, pat: PAT.corrugH, metal: 0.25, rough: 0.45 }).box(0, -0.0, 0.05, 4.8, 0.12, 0.06, { c: DARK, metal: 0.4, rough: 0.5 }).build();
  const shut = new THREE.InstancedMesh(sgeo, townMaterial('örnekli'), UNITS.length); shut.castShadow = shut.receiveShadow = true; shut.frustumCulled = false; scene.add(shut);
  const open = new Float32Array(UNITS.length), want = new Float32Array(UNITS.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const setShut = (i) => { const u = UNITS[i], k = 1 - open[i] * 0.93, z = u.z + (u.rot === 0 ? -0.12 : 0.12); shut.setMatrixAt(i, M.compose(P.set(u.x, 3.0 - 3.0 * k, z), q.setFromAxisAngle(UP, u.rot), S.set(1, k, 1))); shut.instanceMatrix.needsUpdate = true; };
  for (let i = 0; i < UNITS.length; i++) setShut(i);

  // ---- Mezat takımı: kürsü, ip, direk ----
  const k = new Batch(1024); const [ax, az] = UNIT_AUCTIONEER; k.geom(prop('podium'), ax + 0.05, 0, az + 0.75, 0); for (const x of [-2.6, 0, 2.6]) k.geom(prop('ropePost'), x, 0, 0.85);
  const rh = Math.min(0.9, propSize('ropePost')[1] * 0.86); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const t0 = i / 8, t1 = (i + 1) / 8, y = (t) => rh - 0.2 * 4 * t * (1 - t), xx = (t) => s * (0.05 + 2.5 * t); const dx = xx(t1) - xx(t0), dy = y(t1) - y(t0); k.box((xx(t0) + xx(t1)) / 2, (y(t0) + y(t1)) / 2 - 0.02, 0.85, Math.hypot(dx, dy) + 0.01, 0.045, 0.045, { c: '#a3262b', rz: Math.atan2(dy, dx), rough: 0.9 }); }
  k.box(0, 0.016, 2.6, 5.4, 0.008, 3.2, { c: '#8f2f2a', rough: 1 });
  const takimGeo = k.build(), place = (c, u, x0, z0, x1, z1) => { const a = unitToWorld(u, [x0, 0, z0]), d = unitToWorld(u, [x1, 0, z1]); c.x0 = Math.min(a[0], d[0]); c.x1 = Math.max(a[0], d[0]); c.z0 = Math.min(a[2], d[2]); c.z1 = Math.max(a[2], d[2]); };
  // Her hattın (ucuz, orta, pahalı, VIP) kendi takımı var: dördü aynı anda açık olabilir
  const takim = [0, 1, 2, 3].map(() => { const set = new THREE.Mesh(takimGeo, townMaterial()); set.castShadow = set.receiveShadow = true; set.visible = false; scene.add(set); const rope = colliders.add(0, 0, 1, 1, 0, 1, { cam: false }), pod = colliders.add(0, 0, 1, 1, 0, 1, { cam: false }); rope.on = pod.on = false; return { set, rope, pod, lamp: lights.add({ x: 0, y: 3, z: 0, range: 9, power: 26, color: '#ffe6bd', inside: true, on: false, bias: 3 }), active: -1 }; });
  function setAuction(a, tier) {
    const T = takim[tier], u = a ? a.unit : -1; if (tier === 3) sahteYaz(a); if (u === T.active) return; if (T.active >= 0) want[T.active] = 0; if (u >= 0) want[u] = 1; T.active = u; T.set.visible = T.rope.on = T.pod.on = T.lamp.on = u >= 0; if (u < 0) return;
    const U = UNITS[u]; T.set.position.set(U.x, 0, U.z); T.set.rotation.y = U.rot; T.set.updateMatrixWorld(); place(T.rope, u, -2.7, 0, 2.7, 0.95); place(T.pod, u, ax - 0.4, az + 0.35, ax + 0.5, az + 1.1);
    const l = unitToWorld(u, [0, 0, -2.6]); T.lamp.x = l[0]; T.lamp.z = l[2]; T.lamp.y = 2.9;
  }
  function update(dt) { let ch = false; for (let i = 0; i < want.length; i++) if (open[i] !== want[i]) { const d = dt / 1.6; open[i] = want[i] > open[i] ? Math.min(1, open[i] + d) : Math.max(0, open[i] - d); setShut(i); ch = true; } return ch; }

  scrapyard({ town, colliders, signs, r });
  return { setAuction, update, drawSched, isOpen: (i) => open[i] > 0.02, dispose() { sgeo.dispose(); shut.dispose(); takimGeo.dispose(); } };
}

function scrapyard({ town, colliders, signs, r }) {
  const b = town.B(-60, 'hurda'), g = town.ground, sb = town.signB; g.floor(-70, -14, -50, 14, 0.002, { c: '#8b7558', pat: PAT.soil, rough: 1 }); 
  const C = ['#8c5a3c', '#7b6a58', '#5f7277', '#9a6b42', '#6f5a4c', '#7c8a84']; const wall = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 1.6), ry = Math.atan2(-(z1 - z0), x1 - x0); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; b.box(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, L / n * 1.02, 2.3 + r() * 0.35, 0.07, { c: C[Math.floor(r() * 6)], pat: PAT.corrug, metal: 0.3, rough: 0.7, ry }); } colliders.add(Math.min(x0, x1) - 0.12, Math.min(z0, z1) - 0.12, Math.max(x0, x1) + 0.12, Math.max(z0, z1) + 0.12, 0, 2.5); };
  wall(-69, -13.5, -69, 13.5); wall(-69, -13.5, -50, -13.5); wall(-69, 13.5, -50, 13.5); wall(-50, -13.5, -50, -5.4); wall(-50, 5.4, -50, 13.5);
  for (const s of [-1, 1]) { b.box(-50, 0, s * 5.3, 0.3, 4.4, 0.3, { c: '#5a3f2b', pat: PAT.planksV }); colliders.add(-50.2, s * 5.1, -49.8, s * 5.5, 0, 4, { cam: false }); }
  b.box(-50, 3.5, 0, 0.16, 1.0, 11, { c: '#5a3f2b', pat: PAT.planksH }); const uv = signs.draw(signs.alloc(512, 104), (c, w, h) => { c.fillStyle = '#6e4a2c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#75502f' : '#684528'; c.fillRect(0, i * 26, w, 24); } fit(c, 'HURDACI', `900 $px ${SERIF}`, 74, w - 60); c.fillStyle = '#f3dfb0'; c.fillText('HURDACI', w / 2, h / 2 + 4); }).uv;
  for (const s of [-1, 1]) sb.push(-50 + s * 0.1, 0, 0, s * Math.PI / 2).quad([-2.6, 3.52, 0], [2.6, 3.52, 0], [2.6, 4.48, 0], [-2.6, 4.48, 0], { c: '#fff', uv, rough: 0.8, glow: 0.25 }).pop();
  const put = (n, x, z, ry = 0, hw = 0.5, hd = hw, s = 1, h = 1.6, o) => { b.geom(prop(n), x, 0, z, ry, s, o); if (hw === 'oto') [hw, hd] = propFoot(n, ry, s); if (hw) colliders.add(x - hw, z - hd, x + hw, z + hd, 0, h, { cam: h > 2 }); };
  const [cx, cz] = SCRAP.counter; put('scale', cx - 0.2, cz, Math.PI / 2, 'oto', 0, 1, 1);
  const big = (n, x, z, ry, s) => { const p = propSize(n), h = Math.max(p[0], p[2]) / 2 * s * 0.85; put(n, x, z, ry, h, h, s, p[1] * s); };
  big('scrapPile1', -62.5, -7.5, 0.4, 1.25); big('scrapPile2', -64, 4.6, 1.8, 1.2); big('scrapPile2', -56.2, 9.4, 2.4, 0.95); big('scrapPile1', -57, -10, 3.5, 0.8); big('tirePile', -53.4, -9.2, 0.3, 1); put('tirePile', -61.5, 10.6, 1, 0.8); for (const [x, z] of [[-52.6, 8.9], [-53.5, 9.6], [-52.4, 10]]) put('barrel', x, z, r() * 6, 0.3, 0.3, 1, 1);
  { // Vinç modelinin orijini kutunun ortası: gövde (paletler) z -2.9..+0.4, mıknatıs z=+2.4'te havada; yalnız gövdeye çarpılır
    const ry = 0.9, oz = -1.25, h = 1.75, x = -65.6, z = -1.2; b.geom(prop('crane'), x, 0, z, ry); const gx = x + Math.sin(ry) * oz, gz = z + Math.cos(ry) * oz; colliders.add(gx - h, gz - h, gx + h, gz + h, 0, 3, { cam: true }); }
  for (const [x, z, y, ry] of [[-59.5, 11.3, 0, 0.1], [-59.2, 11.2, 1.25, 0.25]]) b.geom(prop('car2'), x, y, z, ry, 1, { tint: '#a8683f' }); colliders.add(-62, 9.9, -57, 12.8, 0, 2.4);
  b.box(-57.4, 0, 0, 3.0, 2.6, 4.2, { c: '#7b8b8a', pat: PAT.corrug, metal: 0.25, rough: 0.6 }); b.box(-57.2, 2.6, 0, 3.8, 0.1, 4.8, { c: '#94553a', pat: PAT.corrug, rz: -0.07 }); b.box(-55.86, 0, -0.9, 0.06, 2.0, 0.95, { c: '#4d3727', pat: PAT.planksH }); b.box(-55.86, 1.0, 0.9, 0.06, 0.9, 1.3, { c: '#ffd999', pat: PAT.window + 32 }); colliders.add(-58.95, -2.15, -55.85, 2.15, 0, 2.7);
}
