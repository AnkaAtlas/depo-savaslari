// Dükkanlar: geliştirmelere göre yeniden kurulan ön cephe + iç mekan (dükkan başına tek mesh), tabela, cam, çarpışma.
import * as THREE from 'three';
import { Batch, SKIP } from './batch.js';
import { PAT, INSIDE, townMaterial, signMaterial } from './materials.js';
import { glassMaterial } from '../models/geo.js';
import { SHOP, SHOPS, SHOP_SLOTS, SHOP_FIXTURES, shopToWorld } from '../../../shared/layout.js';
import { slotCount } from '../../../shared/economy.js';
import { emptyUpgrades } from '../../../shared/constants.js';
import { prop, propSize } from './models.js';
import { drawShopSign, SHOP_COLORS, NEON, SANS, SERIF, fit } from './text.js';

const H = SHOP.height, T = PAT;
const DECOR = [
  { floor: ['#8f897f', T.concrete], wall: '#bdb29c', trim: '#8d8371', wood: '#8a6a4a', lamp: 9 },
  { floor: ['#a87f54', T.planksH], wall: '#e6d9bb', trim: '#b99468', wood: '#a0754a', lamp: 11 },
  { floor: ['#d9cdb2', T.tile], wall: '#c9d8c4', trim: '#f0e8d4', wood: '#a87443', lamp: 13 },
  { floor: ['#a4693a', T.parquet], wall: '#4f8781', trim: '#efe3c8', wood: '#8a5a34', lamp: 15 },
  { floor: ['#85502d', T.herring], wall: '#7c3f3a', trim: '#d7ae62', wood: '#6b3f28', lamp: 17 },
  { floor: ['#6b4026', T.herring], wall: '#44678f', trim: '#e0b45c', wood: '#54301f', lamp: 19 },
];
const FRAME = ['#8b6a49', '#c9b48c', '#2f5d50', '#2b3034', '#b98b3f', '#d3a244'];
const VIT = { w: [2.4, 2.9, 3.4, 3.8, 4.1, 4.3], sill: [0.95, 0.8, 0.6, 0.45, 0.32, 0.22], top: [2.2, 2.3, 2.42, 2.5, 2.55, 2.6] };
const SIGN_W = [4.4, 5.4, 6.2, 7.0, 7.6, 8.2];

export function createShops({ scene, colliders, signs, lights, town }) {
  const mat = townMaterial(), signMat = signMaterial(signs.tex); const state = [];
  const glass = new THREE.Mesh(new THREE.BufferGeometry(), glassMaterial()); glass.frustumCulled = false; glass.renderOrder = 5; scene.add(glass);
  const signMesh = new THREE.Mesh(new THREE.BufferGeometry(), signMat); signMesh.frustumCulled = false; signMesh.receiveShadow = true; scene.add(signMesh);
  const uvKir = signs.draw(signs.alloc(512, 112), (g, w, h) => { g.fillStyle = '#e8b130'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2320'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); fit(g, 'KİRALIK DÜKKAN', `900 $px ${SANS}`, 62, w - 50); g.fillStyle = '#2a2320'; g.fillText('KİRALIK DÜKKAN', w / 2, h / 2 + 4); }).uv;
  const uvOpen = signs.draw(signs.alloc(200, 88), (g, w, h) => { g.fillStyle = '#123026'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#7dffb0'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.font = `800 52px ${SANS}`; g.fillText('AÇIK', w / 2, h / 2 + 3); }).uv;
  const uvShut = signs.draw(signs.alloc(200, 88), (g, w, h) => { g.fillStyle = '#7e2620'; g.fillRect(0, 0, w, h); g.fillStyle = '#fbeedb'; g.font = `800 42px ${SANS}`; g.fillText('KAPALI', w / 2, h / 2 + 3); }).uv;
  const uvUp = signs.draw(signs.alloc(200, 112), (g, w, h) => { g.fillStyle = '#24302b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffdf8e'; g.font = `700 38px ${SERIF}`; g.fillText('Dükkanı', w / 2, 34); g.fillText('Geliştir', w / 2, 76); }).uv;

  for (let i = 0; i < SHOPS.length; i++) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh);
    const A = (x0, z0, x1, z1, y0, y1, o) => { const a = shopToWorld(i, [x0, 0, z0]), b = shopToWorld(i, [x1, 0, z1]); return colliders.add(a[0], a[2], b[0], b[2], y0, y1, o); }; const camDoor = A(-1.1, -0.2, 1.1, 0, 0, 2.5, { walk: false }); camDoor.on = false;
    A(-6, -15, -5.78, 0, 0, H); A(5.78, -15, 6, 0, 0, H); A(-6, -15, 6, -14.8, 0, H); A(-6, -0.2, -1.1, 0, 0, H); A(1.1, -0.2, 6, 0, 0, H); A(-1.1, -0.2, 1.1, 0, 2.5, H); A(-6, -15, 6, 0, H, 9);
    const door = A(-1.1, -0.25, 1.1, 0.05, 0, 2.5), shelves = []; for (const z of [-2.4, -4.8, -7.2, -9.6]) for (const s of [-1, 1]) { const c = A(s * 5.12, z - 1.1, s * 5.8, z + 1.1, 0, 2.3, { cam: false }); c.key = `${s}:${z}`; c.on = false; shelves.push(c); }
    const f = SHOP_FIXTURES; const inner = [A(f.counter.pos[0] - f.counter.half[0], f.counter.pos[2] - f.counter.half[2], f.counter.pos[0] + f.counter.half[0], f.counter.pos[2] + f.counter.half[2], 0, 1.05, { cam: false }), A(f.workbench.pos[0] - f.workbench.half[0], f.workbench.pos[2] - f.workbench.half[2], f.workbench.pos[0] + f.workbench.half[0], f.workbench.pos[2] + f.workbench.half[2], 0, 1, { cam: false })];
    const board = A(1.62, 0.5, 2.28, 1.0, 0, 1, { cam: false });
    const lampAt = (z) => { const p = shopToWorld(i, [0, 3.1, z]); return lights.add({ x: p[0], y: 3.1, z: p[2], range: 11, power: 10, color: '#ffd6a0', inside: true, on: false, bias: 2 }); };
    state.push({ i, mesh, door, camDoor, shelves, inner, board, lamps: [lampAt(-4), lampAt(-10.6)], rect: signs.alloc(1024, 112), sig: '', name: null, data: null });
  }
  const glows = SHOPS.map(() => ({ c: '#000000', w: 0, spill: 0 }));

  function frontWall(b, x0, x1, y0, y1, out, inn, pat) {
    if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; b.box((x0 + x1) / 2, y0, -0.1, x1 - x0, y1 - y0, 0.2, { c: out, pat, skip: SKIP.nz });
    b.quad([x1, y0, -0.2], [x0, y0, -0.2], [x0, y1, -0.2], [x1, y1, -0.2], { c: inn, pat: T.stucco + INSIDE });
  }
  function shelfUnit(b, side, z, tiers, wood, trim) {
    b.push(side * 5.79, 0, z, side < 0 ? Math.PI / 2 : -Math.PI / 2); const I = INSIDE, o = { c: wood, pat: T.planksV + I, rough: 0.7 }, W = 2.24, D = 0.6;
    b.box(0, 0, 0.02, W, 2.42, 0.04, { c: wood, pat: T.planksV + I, rough: 0.75 }); for (const x of [-W / 2, W / 2]) b.box(x, 0, D / 2, 0.07, 2.42, D, o);
    b.box(0, 0, D / 2, W, 0.4, D - 0.06, o); b.box(0, 0.76, D / 2, W, 0.06, D, { c: trim, rough: 0.55, pat: I }); if (tiers > 1) b.box(0, 1.62, D / 2, W, 0.06, D, { c: trim, rough: 0.55, pat: I }); b.box(0, 2.38, D / 2 + 0.01, W + 0.12, 0.08, D + 0.06, o);
    for (const x of [-0.55, 0.55]) { b.box(x, 0.05, D - 0.02, 1.02, 0.3, 0.02, { c: trim, rough: 0.6, pat: I }); b.box(x, 0.19, D, 0.16, 0.03, 0.03, { c: '#d3a244', metal: 0.7, rough: 0.3 }); } b.pop();
  }

  function build(st, shop) {
    const { i } = st, s = SHOPS[i], own = !!shop?.ownerId, u = shop?.upgrades ?? emptyUpgrades(), col = SHOP_COLORS[i]; const b = new Batch(16384); b.push(s.x, 0, s.z, s.rot);
    const dk = own ? DECOR[u.dekor] : DECOR[0], L = own ? u.vitrin : 0, fr = FRAME[L], base = ['#e9d8b4', '#d5dcc6', '#eac4ae', '#f0e6cd', '#cfdfe0', '#ebccc4', '#e9dab4', '#c6dace'][i % 8], I = INSIDE;
    if (!own) { // kapalı kepenk + kiralık levhaları
      frontWall(b, -6, -5.4, 0, H, base, base, T.stucco); frontWall(b, 5.4, 6, 0, H, base, base, T.stucco); frontWall(b, -5.4, 5.4, 2.85, H, base, base, T.stucco);
      for (const [x, w] of [[-3.25, 4.2], [0, 2.1], [3.25, 4.2]]) { b.box(x, 0, -0.12, w, 2.85, 0.06, { c: x ? '#8e979a' : '#7f8a8e', pat: T.corrugH, metal: 0.35, rough: 0.5 }); b.box(x, 0, -0.06, w, 0.1, 0.1, { c: '#50585c' }); }
      for (const x of [-5.38, -1.12, 1.12, 5.38]) b.box(x, 0, -0.06, 0.12, 2.9, 0.2, { c: '#5b6468', metal: 0.4, rough: 0.5 }); b.box(0, 2.82, 0.04, 11, 0.34, 0.34, { c: '#6b7478', metal: 0.4, rough: 0.5 });
      b.box(0, 3.2, 0.03, 4.5, 0.66, 0.08, { c: '#2a2320' }); b.box(-3.25, 0.95, -0.05, 2.7, 0.62, 0.05, { c: '#2a2320' }); b.geom(prop('poster1'), 3.9, 1.5, -0.04); b.geom(prop('trashBin'), 5.2, 0, 0.55); b.box(4.1, 0, 0.35, 0.5, 0.35, 0.4, { c: '#b98f5e', ry: 0.3 });
      return finish(st, b);
    }
    // --- Ön cephe ---
    const ww = VIT.w[L], sill = VIT.sill[L], top = VIT.top[L], xc = 3.55, bandC = L >= 3 ? col : base;
    for (const sd of [-1, 1]) {
      const a = (x0, x1, y0, y1, c = base, p = T.stucco) => frontWall(b, sd < 0 ? -x1 : x0, sd < 0 ? -x0 : x1, y0, y1, c, dk.wall, p);
      a(1.1, xc - ww / 2, 0, 2.95); a(xc + ww / 2, 6, 0, 2.95); a(xc - ww / 2, xc + ww / 2, 0, sill, L >= 2 ? fr : base, L >= 2 ? 0 : T.brick); a(xc - ww / 2, xc + ww / 2, top, 2.95);
      const X = sd * xc, hh = top - sill; for (const y of [sill - 0.05, top - 0.04]) b.box(X, y, -0.1, ww + 0.14, 0.09, 0.34, { c: fr, rough: 0.45, metal: L >= 4 ? 0.55 : 0 }); for (const q of [-1, 1]) b.box(X + q * ww / 2, sill, -0.1, 0.09, hh, 0.3, { c: fr, rough: 0.45, metal: L >= 4 ? 0.55 : 0 });
      const mv = [3, 2, 2, 1, 0, 0][L]; for (let k = 1; k <= mv; k++) b.box(X - ww / 2 + k * ww / (mv + 1), sill, -0.1, 0.05, hh, 0.08, { c: fr }); if (L < 2) b.box(X, sill + hh * 0.66, -0.1, ww, 0.05, 0.08, { c: fr });
      if (L >= 3) for (let k = 0; k < L; k++) b.cyl(X - ww / 2 + (k + 0.5) * ww / L, top - 0.16, -0.5, 0.05, 0.07, 0.12, { c: '#fff1cf', glow: 0.9, seg: 8 }); if (L >= 4) b.box(X, sill + 0.04, 0.04, ww, 0.035, 0.03, { c: L >= 5 ? NEON[i] : '#ffe9bb', glow: 1 }); if (L >= 5) b.box(X, top + 0.07, 0.05, ww + 0.1, 0.05, 0.05, { c: NEON[i], glow: 1 });
      b.box(sd * 3.8, 0, -1.15, 3.6, 0.07, 1.6, { c: dk.trim, rough: 0.6, pat: I }); // vitrin tabanı
    }
    frontWall(b, -1.1, 1.1, 2.5, 2.95, base, dk.wall, T.stucco); frontWall(b, -6, 6, 2.95, H, bandC, dk.wall, L >= 3 ? T.planksH : T.stucco); b.box(0, 2.93, 0.04, 12.1, 0.09, 0.2, { c: '#f3ead6' });
    for (const sd of [-1, 1]) b.box(sd * 1.14, 0, -0.1, 0.12, 2.56, 0.34, { c: fr, rough: 0.5 }); b.box(0, 2.48, -0.1, 2.4, 0.1, 0.34, { c: fr, rough: 0.5 }); b.box(-1.06, 0.02, -0.72, 0.05, 2.42, 1.0, { c: fr, rough: 0.5 }); b.box(-1.03, 0.9, -0.72, 0.02, 1.3, 0.72, { c: '#9fb9bd', rough: 0.1, metal: 0.2 }); b.box(-1.0, 1.02, -1.12, 0.06, 0.05, 0.14, { c: '#d3a244', metal: 0.7, rough: 0.3 });
    b.box(0, 0.003, 0.5, 1.3, 0.018, 0.65, { c: '#5d4633', rough: 1 });
    { const n = 19, aw = 11.3; for (let k = 0; k < n; k++) { const x0 = -aw / 2 + k * aw / n, x1 = x0 + aw / n, c = k % 2 && u.dekor > 0 ? '#f3ead4' : col, o = { c, rough: 0.95 }; b.quad([x0, 2.5, 1.2], [x1, 2.5, 1.2], [x1, 2.92, 0.12], [x0, 2.92, 0.12], o); b.quad([x1, 2.485, 1.2], [x0, 2.485, 1.2], [x0, 2.905, 0.12], [x1, 2.905, 0.12], o); const m = (x0 + x1) / 2; b.quad([x0, 2.36, 1.205], [m, 2.3, 1.205], [x1, 2.36, 1.205], [x1, 2.5, 1.205], o); b.tri3([x0, 2.36, 1.205], [x1, 2.5, 1.205], [x0, 2.5, 1.205], o); }
      for (const sd of [-1, 1]) b.box(sd * 5.6, 2.62, 0.62, 0.03, 0.03, 1.16, { c: '#444', rx: 0.37 }); }
    // --- Tabela ---
    const S = u.tabela, sw = SIGN_W[S], sh = sw * 112 / 1024, sy = 3.46 - sh / 2; b.box(0, sy - 0.05, 0.05, sw + 0.12, sh + 0.1, S >= 3 ? 0.2 : 0.09, { c: ['#5c3f28', '#f1e3c4', '#d3a244', '#2e3338', '#191725', '#191725'][S], rough: 0.5, metal: S === 2 ? 0.6 : 0 });
    if (S === 1 || S === 2) for (let k = 0; k < 3; k++) { const x = (k - 1) * sw * 0.34; b.box(x, 3.9, 0.3, 0.035, 0.035, 0.6, { c: '#2e3338' }); b.cyl(x, 3.8, 0.58, 0.13, 0.05, 0.13, { c: '#2e3338', seg: 10 }); b.cyl(x, 3.785, 0.58, 0.09, 0.09, 0.02, { c: '#ffe3a8', glow: S === 2 ? 0.95 : 0.6, seg: 8 }); }
    if (S >= 3) { const c = S >= 4 ? NEON[(i + 3) % 8] : '#fff0c9'; b.box(5.72, 4.5, 0.62, 0.16, 1.9, 0.86, { c: '#22262c' }); for (const q of [-1, 1]) for (let k = 0; k < 4; k++) b.box(5.72 + q * 0.09, 4.62 + k * 0.44, 0.62, 0.03, 0.3, 0.62, { c: k % 2 ? c : NEON[i], glow: 0.9 }); b.box(5.72, 6.1, 0.2, 0.05, 0.05, 0.5, { c: '#333' }); }
    if (S >= 5) for (let k = 0; k < 26; k++) b.box(-sw / 2 - 0.1 + (k + 0.5) * (sw + 0.2) / 26, sy + sh + 0.07, 0.12, 0.07, 0.07, 0.07, { c: k % 2 ? '#ffe9ad' : NEON[(i + 3) % 8], glow: 1 });
    // --- Reklam ---
    const R = u.reklam; if (R >= 1 && ww < 4.2) for (const sd of [-1, 1]) b.geom(prop('poster' + (1 + (i + (sd > 0 ? 1 : 0)) % 3)), sd * 1.42, 1.1, 0.015, 0, 0.42);
    if (R >= 3) for (let k = 0; k < 24; k++) { const x = -5.7 + k * 0.4957, c = [col, '#f3ead4', NEON[i], '#e0a32e'][k % 4], y = 4.32 - 0.14 * Math.sin((k % 8) / 8 * Math.PI); b.tri3([x, y - 0.3, 0.32], [x + 0.2, y, 0.3], [x - 0.2, y, 0.3], { c, rough: 1 }); }
    if (R >= 4) for (const x of [-5.55]) { b.box(x, 4.5, 0.2, 0.7, 2.5, 0.03, { c: col, rough: 1 }); b.box(x, 4.6, 0.218, 0.5, 2.3, 0.01, { c: '#f3ead4', rough: 1 }); b.box(x, 5.2, 0.226, 0.34, 1.1, 0.01, { c: NEON[i], glow: 0.35 }); b.box(x, 7.02, 0.2, 0.9, 0.04, 0.06, { c: '#333' }); }
    if (R >= 5) for (const sd of [-1, 1]) for (let k = 0; k < 5; k++) { const x = sd * (1.5 + (k % 2) * 0.24), y = 2.0 + k * 0.17, z = 1.25 + (k % 3) * 0.13; b.geom(BALLOON, x, y, z, 0, 1, { c: [col, '#f3ead4', NEON[i], '#e0a32e', '#5bb0a4'][k], rough: 0.25 }); b.box(sd * 1.55, 1.0, 1.25, 0.008, 1.1, 0.008, { c: '#ddd' }); }
    // Geliştirme levhası (yalnız sahibine etkileşim verir)
    b.push(1.95, 0, 0.75, 0); for (const q of [-1, 1]) b.box(0, 0, q * 0.15, 0.62, 0.95, 0.04, { c: '#6b4a30', rx: -q * 0.16 }); b.pop();

    // --- İç mekan ---
    const f = dk.floor; b.floor(-5.8, -14.8, 5.8, 0, 0.008, { c: f[0], pat: f[1] + I, rough: u.dekor >= 3 ? 0.45 : 0.8 });
    const wall = { c: dk.wall, pat: T.stucco + I }; b.quad([-5.8, 0, 0], [-5.8, 0, -14.8], [-5.8, H, -14.8], [-5.8, H, 0], wall); b.quad([5.8, 0, -14.8], [5.8, 0, 0], [5.8, H, 0], [5.8, H, -14.8], wall); b.quad([-5.8, 0, -14.8], [5.8, 0, -14.8], [5.8, H, -14.8], [-5.8, H, -14.8], wall);
    b.quad([-5.8, H - 0.02, -14.8], [5.8, H - 0.02, -14.8], [5.8, H - 0.02, 0], [-5.8, H - 0.02, 0], { c: u.dekor >= 4 ? '#e9dcc0' : '#e4dcc9', pat: T.stucco + I });
    const tr = { c: dk.trim, rough: 0.55, pat: I }; b.box(0, 0, -14.77, 11.6, u.dekor >= 3 ? 1.05 : 0.16, 0.05, { ...tr, c: u.dekor >= 3 ? dk.wood : dk.trim, pat: (u.dekor >= 3 ? T.planksV : 0) + I }); for (const sd of [-1, 1]) { b.box(sd * 5.77, 0, -7.5, 0.05, u.dekor >= 3 ? 1.05 : 0.16, 14.6, { ...tr, c: u.dekor >= 3 ? dk.wood : dk.trim, pat: (u.dekor >= 3 ? T.planksV : 0) + I }); if (u.dekor >= 3) b.box(sd * 5.75, 1.05, -7.5, 0.09, 0.07, 14.6, tr); if (u.dekor >= 2) b.box(sd * 5.74, H - 0.2, -7.5, 0.12, 0.2, 14.6, tr); }
    if (u.dekor >= 3) b.box(0, 1.05, -14.75, 11.6, 0.07, 0.09, tr); if (u.dekor >= 2) b.box(0, H - 0.2, -14.74, 11.6, 0.2, 0.12, tr);
    if (u.dekor === 1 || u.dekor >= 3) for (const z of [-2.6, -5.8, -9, -12.2]) b.box(0, H - 0.24, z, 11.6, 0.24, 0.22, { c: dk.wood, pat: T.planksH + I });
    // lambalar
    const ls = propSize('ceilingLamp'), hang = prop('ceilingLamp').boundingBox.max.y < 0.06; const lampN = u.dekor >= 2 ? [[0, -3.4], [0, -7.4], [0, -11.2]] : [];
    if (u.dekor >= 4) lampN.push([-3.4, -5.4], [3.4, -5.4], [-3.4, -9.4], [3.4, -9.4]); for (const [x, z] of lampN) b.geom(prop('ceilingLamp'), x, hang ? H : H - ls[1], z, 0, 1);
    if (u.dekor < 2) for (const z of [-3.6, -7.6, -11.4]) { b.box(0, 3.3, z, 0.02, 0.7, 0.02, { c: '#222' }); b.cyl(0, 3.2, z, 0.05, 0.03, 0.1, { c: '#444', seg: 6 }); b.geom(BULBI, 0, 3.13, z, 0, 1, { c: '#ffe2a6', glow: 1 }); if (u.dekor === 1) b.cyl(0, 3.2, z, 0.26, 0.06, 0.16, { c: col, seg: 12, open: true }); }
    // halı, bitki, afiş
    if (u.dekor >= 2) { const rs = propSize('rug'), k = Math.min(1.9 / Math.min(rs[0], rs[2]), 5 / Math.max(rs[0], rs[2])); for (const z of u.dekor >= 4 ? [-3.9, -9.1] : [-6.4]) b.geom(prop('rug'), 0, 0.01, z, rs[0] > rs[2] ? Math.PI / 2 : 0, [k, 1, k]); }
    if (u.dekor >= 1) { b.geom(prop('plant'), -5.3, 0, -12.1, 1, 1); if (u.dekor >= 3) { b.geom(prop('plant'), 5.3, 0, -11.6, 2, 1); b.geom(prop('plant'), 5.35, 0, -14.2, 3, 0.85); } if (u.dekor >= 5) for (const sd of [-1, 1]) b.geom(prop('plant'), sd * 1.75, 0, -0.55, 3 + sd, 0.8); }
    if (u.dekor >= 1) for (const [k, z] of [[1, -3.6], [2, -8.4]]) for (const sd of [-1, 1]) if (k <= u.dekor) b.geom(prop('poster' + (1 + (k + (sd > 0 ? 1 : 0)) % 3)), sd * 5.76, 2.62, z, -sd * Math.PI / 2, 0.8);
    // raflar ve zemin yuvaları
    const n = slotCount(u), tiers = new Map(); for (const sl of SHOP_SLOTS.slice(0, n)) { if (sl.kind === 'shelf') { const k = `${Math.sign(sl.pos[0])}:${sl.pos[2]}`; tiers.set(k, Math.max(tiers.get(k) ?? 0, sl.tier + 1)); } else if (!sl.vitrin) { b.cyl(sl.pos[0], 0, sl.pos[2], 0.74, 0.7, 0.05, { c: dk.wood, seg: 20, pat: T.planksH + I, rough: 0.6 }); b.cyl(sl.pos[0], 0.002, sl.pos[2], 0.78, 0.77, 0.03, { c: dk.trim, seg: 20, rough: 0.5, pat: I }); } }
    for (const [k, t] of tiers) { const [sd, z] = k.split(':').map(Number); shelfUnit(b, sd, z, t, dk.wood, dk.trim); } for (const c of st.shelves) c.on = tiers.has(c.key);
    // tezgah
    const F = SHOP_FIXTURES, cs = propSize('counter'), cp = F.counter.pos; b.geom(prop('counter'), cp[0], 0, cp[2], 0, [Math.min(1.1, F.counter.half[0] * 2 / cs[0]), 1, 1]); b.geom(prop('register'), cp[0] + 0.85, cs[1], cp[2] - 0.05, Math.PI);
    if (u.eksper > 0) { b.geom(prop('appraisalLamp'), cp[0] - 1.05, cs[1], cp[2], 0.4); b.box(cp[0] - 0.6, cs[1], cp[2] + 0.05, 0.62, 0.02, 0.44, { c: ['#35684f', '#35684f', '#5a2f6b', '#7e2620'][u.eksper], rough: 1 }); if (u.eksper > 1) { b.cyl(cp[0] - 0.75, cs[1] + 0.02, cp[2] + 0.06, 0.05, 0.05, 0.1, { c: '#d3a244', metal: 0.7, rough: 0.3, seg: 10 }); b.cyl(cp[0] - 0.5, cs[1] + 0.02, cp[2] + 0.1, 0.09, 0.09, 0.015, { c: '#bcdde0', metal: 0.4, rough: 0.1, seg: 14 }); } if (u.eksper > 2) b.box(cp[0] + 0.1, cs[1], cp[2] - 0.1, 0.34, 0.24, 0.05, { c: '#7fe0d0', glow: 0.6, rx: -0.25 }); }
    b.box(3.1, 1.75, -14.62, 2.9, 0.05, 0.3, { c: dk.wood, pat: I }); for (let k = 0; k < 9; k++) b.box(1.9 + k * 0.29, 1.8, -14.62, 0.16 + (k % 3) * 0.04, 0.2 + (k * 7 % 5) * 0.05, 0.2, { c: ['#b5452c', '#2f5f9e', '#e0a32e', '#4f7d3a', '#7b3f6d'][k % 5], pat: I });
    // atölye
    const wp = F.workbench.pos; if (u.atolye > 0) { b.geom(prop('workbench'), wp[0], 0, wp[2], 0); if (u.atolye >= 2) { const y = propSize('workbench')[1] + 0.14; b.box(wp[0], y, -14.62, 2.4, 0.05, 0.3, { c: '#8a5a34', pat: T.planksH + I }); for (let k = 0; k < 3 + u.atolye; k++) { const x = wp[0] - 1.02 + k * 2.04 / (2 + u.atolye); b.cyl(x, y + 0.05, -14.62, 0.09, 0.09, 0.2 + (k % 3) * 0.05, { c: ['#c23b2c', '#e0a32e', '#2f6f9e', '#3f8a56', '#e8e0d0'][k % 5], metal: 0.3, rough: 0.5, seg: 10 }); } } if (u.atolye >= 3) { b.box(wp[0] + 1.75, 0, -14.4, 0.5, 1.15, 0.5, { c: '#c23b2c', rough: 0.35, metal: 0.2 }); for (let k = 0; k < 4; k++) b.box(wp[0] + 1.75, 0.12 + k * 0.26, -14.14, 0.42, 0.2, 0.02, { c: '#a32f23', rough: 0.35 }); } if (u.atolye >= 4) b.box(wp[0], 2.42, -14.45, 2.4, 0.06, 0.1, { c: '#e8fbff', glow: 1 }); }
    else { for (const [x, z, w, h, r] of [[-4.1, -13.95, 0.8, 0.7, 0.1], [-3.2, -14.05, 0.7, 0.55, -0.15], [-2.4, -13.9, 0.6, 0.6, 0.2], [-3.9, -14, 0.6, 0.45, 0.3]]) b.box(x, x === -3.9 ? 0.7 : 0, z, w, h, 0.62, { c: '#b8905f', ry: r, pat: I }); }
    st.inner[1].on = true;
    b.geom(prop('stockDoor'), 0, 0, -14.8 + propSize('stockDoor')[2] / 2, 0);
    for (let k = 0; k < u.depo * 2; k++) { const sd = k % 2 ? 1 : -1, y = k >> 2; b.box(sd * (5.32 - (k >> 1 & 1) * 0.02), y * 0.52, -10.98 - ((k >> 1) % 2) * 0.62 - (sd < 0 ? 2.1 : 0.0), 0.62, 0.5, 0.56, { c: ['#b8905f', '#a98254'][k % 2], ry: (k % 3 - 1) * 0.08, pat: I }); }
    finish(st, b);
  }
  function finish(st, b) { b.pop(); st.mesh.geometry.dispose(); st.mesh.geometry = b.build(); }

  function buildShared() { // cam + tabela: tüm dükkanlar tek mesh
    const g = new Batch(256), q = new Batch(256).withUv();
    for (const st of state) {
      const s = SHOPS[st.i], sh = st.data, own = !!sh?.ownerId; g.push(s.x, 0, s.z, s.rot); q.push(s.x, 0, s.z, s.rot);
      if (own) {
        const L = sh.upgrades.vitrin, S = sh.upgrades.tabela, w = VIT.w[L]; for (const sd of [-1, 1]) { const x = sd * 3.55; g.quad([x - w / 2, VIT.sill[L], -0.08], [x + w / 2, VIT.sill[L], -0.08], [x + w / 2, VIT.top[L], -0.08], [x - w / 2, VIT.top[L], -0.08]); }
        const sw = SIGN_W[S], hh = sw * 112 / 1024, z = S >= 3 ? 0.156 : 0.1; q.quad([-sw / 2, 3.46 - hh / 2, z], [sw / 2, 3.46 - hh / 2, z], [sw / 2, 3.46 + hh / 2, z], [-sw / 2, 3.46 + hh / 2, z], { c: '#fff', uv: st.rect.uv, rough: 0.6, glow: [0.05, 0.12, 0.3, 0.62, 1, 1][S] });
        const uv = sh.open ? uvOpen : uvShut; q.quad([-0.3, 2.52, 0.09], [0.3, 2.52, 0.09], [0.3, 2.78, 0.09], [-0.3, 2.78, 0.09], { c: '#fff', uv, rough: 0.5, glow: sh.open ? 0.8 : 0.15 });
        q.push(1.95, 0, 0.75).quad([-0.26, 0.4, 0.252 - 0.064], [0.26, 0.4, 0.252 - 0.064], [0.26, 0.88, 0.176 - 0.064 - 0.004], [-0.26, 0.88, 0.176 - 0.064 - 0.004], { c: '#fff', uv: uvUp, rough: 0.8, glow: 0.12 }).pop();
      } else { q.quad([-2.2, 3.24, 0.08], [2.2, 3.24, 0.08], [2.2, 3.82, 0.08], [-2.2, 3.82, 0.08], { c: '#fff', uv: uvKir, rough: 0.7, glow: 0.12 }).quad([-4.55, 0.98, -0.02], [-1.95, 0.98, -0.02], [-1.95, 1.54, -0.02], [-4.55, 1.54, -0.02], { c: '#fff', uv: uvKir, rough: 0.7, glow: 0.05 }); }
      g.pop(); q.pop();
    }
    glass.geometry.dispose(); glass.geometry = g.build(); signMesh.geometry.dispose(); signMesh.geometry = q.build();
  }
  // Değişen dükkanı yeniden kur; yalnız fiyat/eşya değiştiyse dokunma
  function sync(shops) {
    let any = false;
    for (const st of state) {
      const sh = shops[st.i]; const sig = sh ? `${sh.ownerId ? 1 : 0}|${sh.open ? 1 : 0}|${sh.name}|${Object.values(sh.upgrades).join()}` : '-'; if (sig === st.sig) continue; st.sig = sig; st.data = sh ? { ...sh } : null; any = true;
      const own = !!sh?.ownerId, u = sh?.upgrades; build(st, sh); if (own) signs.draw(st.rect, (g, w, h) => drawShopSign(g, w, h, sh.name, u.tabela, st.i));
      st.door.on = !own; for (const c of st.inner) c.on = own; st.board.on = own; for (const l of st.lamps) { l.on = own && sh.open; l.power = own ? DECOR[u.dekor].lamp : 0; }
      const G = glows[st.i]; G.w = own && u.tabela >= 3 ? SIGN_W[u.tabela] : 0; G.c = own && u.tabela >= 4 ? NEON[st.i] : '#ffe6b8'; G.spill = own && sh.open ? 0.5 + 0.1 * u.vitrin : 0;
    }
    if (any) buildShared(); return any;
  }
  return { state, sync, glows, meshes: state.map((s) => s.mesh), signMat, dispose() { for (const s of state) s.mesh.geometry.dispose(); glass.geometry.dispose(); signMesh.geometry.dispose(); signMat.dispose(); } };
}
const BALLOON = new THREE.SphereGeometry(0.15, 10, 8), BULBI = new THREE.SphereGeometry(0.07, 8, 6);
