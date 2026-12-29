// Arsalar: boşken kazık, ip ve "SATILIK ARSA" levhası; alınınca sahibinin levhası; işletme açılınca binası ve tabelası.
// Yazılar kendi atlasında: arsa başına iki sabit yuva, değişince aynı yere yeniden çizilir. Bina geometrisi karede en çok bir arsa için kurulur.
import * as THREE from 'three';
import { Batch } from '../batch.js';
import { PAT, townMaterial, signMaterial, shadowMaterial, prepass } from '../materials.js';
import { createSignAtlas, fit, SANS, SERIF } from '../text.js';
import { LOTS, LOT_SIZES, lotToWorld } from '../../../../shared/map.js';
import { BIZ_BY_ID } from '../../../../shared/business.js';
import { fmtMoney } from '../../../../shared/economy.js';
import { prop, propNote, uzak } from './kit.js';
import { boxFar } from './scatter.js';
import { SERT } from './mask.js';

const ROWS = [...new Set(LOTS.map((l) => l.z))], NEAR = 135, FARD = 420, DARK = '#2b3036';
export const lotSoil = { c: '#a1906a', pat: PAT.soil, rough: 1 };
export function createLots(ctx) {
  const { scene, colliders, lights, store, signs } = ctx, atlas = createSignAtlas(signs.tex.anisotropy, 2048, 1024), signMat = signMaterial(atlas.tex);
  const mesh = (name, mat) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.name = name; m.visible = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.customDepthMaterial = shadowMaterial(); scene.add(m); return m; }, set = (m, b) => { m.geometry.dispose(); m.geometry = b.build(); m.full = b.nv > 0; for (const c of m.children) c.geometry = m.geometry; };
  const rows = ROWS.map((z) => ({ z, m: mesh('arsa:' + z, townMaterial()), s: mesh('arsa-levha:' + z, signMat), stale: true }));
  const plates = LOTS.map(() => atlas.alloc(204, 122)); // önce bütün arsa levhaları, sonra tabelalar: raflar boş yer bırakmaz
  const S = LOTS.map((l) => ({ l, row: rows[ROWS.indexOf(l.z)], ry: l.rot, plate: plates[l.id], board: atlas.alloc(512, 64), sig: '', biz: null, box: null, a: prepass(mesh('işletme:' + l.id, townMaterial())), f: mesh('işletme-uzak:' + l.id, townMaterial()), stale: false, grow: 1, lamp: lights.add({ ...xyz(l, [0, 3.4, 1.2]), range: 13, power: 30, color: '#ffdca8', inside: false, on: false }) }));
  function xyz(l, p) { const w = lotToWorld(l.id, p); return { x: w[0], y: w[1], z: w[2] }; }

  function drawPlate(s, lot) {
    const l = s.l; atlas.draw(s.plate, (g, w, h) => {
      const own = lot?.ownerId; g.fillStyle = own ? '#f3ead2' : '#fdf6e0'; g.fillRect(0, 0, w, h); g.fillStyle = own ? '#2f5d50' : '#b3262b'; g.fillRect(0, 0, w, 38); g.fillStyle = '#fff6e0'; g.font = `800 23px ${SANS}`; g.fillText(own ? 'SAHİBİ' : 'SATILIK ARSA', w / 2, 21); g.fillStyle = '#2a2320';
      if (own) { fit(g, lot.ownerName ?? '', `700 $px ${SERIF}`, 28, w - 18); g.fillText(lot.ownerName ?? '', w / 2, 64); g.fillStyle = '#6b5a45'; const t = lot.biz ? BIZ_BY_ID[lot.biz.type]?.name ?? '' : 'Boş arsa'; fit(g, t, `700 $px ${SANS}`, 19, w - 18); g.fillText(t, w / 2, 98); }
      else { fit(g, fmtMoney(l.price), `900 $px ${SANS}`, 32, w - 14); g.fillText(fmtMoney(l.price), w / 2, 64); g.fillStyle = '#6b5a45'; const t = `${LOT_SIZES[l.size].name}, ${l.w} x ${l.d} m`; fit(g, t, `700 $px ${SANS}`, 18, w - 16); g.fillText(t, w / 2, 98); }
    });
  }
  function drawBoard(s, biz) {
    const d = BIZ_BY_ID[biz.type]; atlas.draw(s.board, (g, w, h) => { const lv = biz.level; g.fillStyle = lv > 2 ? '#171b1f' : lv > 1 ? d.color : '#f6eeda'; g.fillRect(0, 0, w, h); g.strokeStyle = lv > 2 ? '#e7bd55' : lv > 1 ? '#fbf1d8' : d.color; g.lineWidth = lv > 1 ? 5 : 4; g.strokeRect(4, 4, w - 8, h - 8); if (lv > 2) { g.fillStyle = '#e7bd55'; for (const x of [34, w - 34]) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 6 : 14; g.lineTo(x + Math.cos(a) * q, h / 2 + Math.sin(a) * q); } g.closePath(); g.fill(); } } g.fillStyle = lv > 2 ? '#f7dc93' : lv > 1 ? '#fff8e6' : d.color; fit(g, biz.name, `800 $px ${lv > 1 ? SANS : SERIF}`, 42, w - (lv > 2 ? 120 : 40)); g.fillText(biz.name, w / 2, h / 2 + 3); });
  }
  // Bir sıranın kazık, ip ve levhaları
  function buildRow(R) {
    const b = new Batch(4096), q = new Batch(64).withUv(); for (const s of S) if (s.row === R) {
      const l = s.l, w = l.w / 2 - 0.25, d = l.d - 0.25, lot = store.lots[l.id], own = !!lot?.ownerId, biz = s.biz; b.push(l.x, 0, l.z, l.rot); q.push(l.x, 0, l.z, l.rot); const post = (x, z, h = 0.95) => { b.box(x, 0, z, 0.09, h, 0.09, { c: own ? '#7d5f42' : '#b89468', skip: 8 }); b.box(x, h - 0.16, z, 0.1, 0.1, 0.1, { c: own ? '#2f5d50' : '#c8372c', skip: 12 }); };
      const rope = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3.4)); for (let i = 0; i <= n; i++) post(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n); b.box((x0 + x1) / 2, 0.72, (z0 + z1) / 2, L, 0.025, 0.025, { c: '#e8dfc4', ry: Math.atan2(-(z1 - z0), x1 - x0) }); };
      rope(-w, -d, w, -d); rope(-w, -d, -w, biz ? -d * 0.45 : -0.25); rope(w, -d, w, biz ? -d * 0.45 : -0.25); if (!biz) { rope(-w, -0.25, -1.8, -0.25); rope(1.8, -0.25, w, -0.25); }
      const sx = biz ? w - 1.1 : 0, sz = -0.75, nt = propNote('lotSign').sign, k = biz ? 0.8 : 1.25; b.geom(prop('lotSign'), sx, 0, sz, 0, k); q.push(sx, 0, sz, 0, 0, 0, k).quad([nt[0] - nt[3] / 2, nt[1] - nt[4] / 2, nt[2]], [nt[0] + nt[3] / 2, nt[1] - nt[4] / 2, nt[2]], [nt[0] + nt[3] / 2, nt[1] + nt[4] / 2, nt[2]], [nt[0] - nt[3] / 2, nt[1] + nt[4] / 2, nt[2]], { c: '#ffffff', uv: s.plate.uv, rough: 0.7, glow: 0.2 }).pop();
      if (biz) { const g = place(s), e = g.sign, H = e[4], W = e[3], y = e[1], z = g.z + e[2]; b.box(e[0], y - H / 2 - 0.07, z - 0.06, W + 0.14, H + 0.14, 0.1, { c: biz.level > 2 ? '#c9a04a' : DARK, metal: biz.level > 2 ? 0.5 : 0.2, rough: 0.4 }); q.quad([e[0] - W / 2, y - H / 2, z + 0.005], [e[0] + W / 2, y - H / 2, z + 0.005], [e[0] + W / 2, y + H / 2, z + 0.005], [e[0] - W / 2, y + H / 2, z + 0.005], { c: '#ffffff', uv: s.board.uv, rough: 0.55, glow: 0.25 + 0.15 * biz.level }); }
      b.pop(); q.pop();
    } set(R.m, b); set(R.s, q); R.stale = false;
  }
  // Binanın arsadaki yeri (yerel z): ön cephe yola yakın, önde küçük bir avlu
  function place(s) { const n = 'biz_' + s.biz.type, g = prop(n), bb = g.boundingBox, nt = propNote(n), front = { S: 1.6, M: 2.2, L: 3 }[BIZ_BY_ID[s.biz.type].size]; return { g, bb, z: -front - bb.max.z, sign: nt.sign ?? [0, 3.6, bb.max.z + 0.05, 5, 0.8], body: nt.body ?? [bb.max.x, bb.max.y, bb.max.z] }; }
  function solid(s) { if (s.biz) { const l = s.l, f = l.rot === 0 ? -1 : 1; ctx.mask.rect(l.x - l.w / 2, l.z, l.x + l.w / 2, l.z + f * l.d, SERT); } // döşemede ot bitmez
    if (s.box) { colliders.remove(s.box); s.box = null; } if (!s.biz) return; const p = place(s), f = s.l.rot === 0 ? 1 : -1, hx = p.body[0] + 0.05, z0 = p.z + p.bb.min.z, z1 = p.z + p.body[2] + 0.05, wz = [s.l.z + f * z0, s.l.z + f * z1]; s.box = colliders.add(s.l.x - hx, Math.min(...wz), s.l.x + hx, Math.max(...wz), 0, p.bb.max.y); }
  function buildBiz(s) {
    s.stale = false; if (!s.biz) { s.a.full = s.f.full = s.a.visible = s.f.visible = false; return; }
    const { g, bb, z, body: [bw, eave, bz] } = place(s), b = new Batch(8192), l = s.l, lv = s.biz.level, hw = l.w / 2, d = BIZ_BY_ID[s.biz.type], put = (n, x, zz, ry = 0, k = 1, y = 0, o) => b.geom(prop(n), x, y, zz, ry, k, o); b.floor(-hw + 0.5, z + bb.min.z * 0.2, hw - 0.5, -0.05, 0.02, { c: ['#b3a88f', '#bfb49c', '#cdbf9f'][lv - 1], pat: [PAT.concrete, PAT.paving, PAT.herring][lv - 1], rough: 0.85 }); b.geom(g, 0, 0, z);
    const bx = Math.min(hw - 1, bb.max.x + 0.2); put('plant', -bx, -1.1, 0, 1.1); if (lv > 1) { put('plant', bx - 2.2, -1.1, 1, 1.1); put('flagPole', -hw + 0.8, -0.8, 0, 0.9, 0, { tint: d.color }); put('parkBench', -bx * 0.5, -0.8, 0); for (const k of [-1, 1]) { b.box(k * (bw - 0.5), eave - 1.75, z + bz + 0.14, 0.5, 1.5, 0.04, { c: d.color, rough: 0.9 }); b.box(k * (bw - 0.5), eave - 0.25, z + bz + 0.1, 0.64, 0.06, 0.2, { c: DARK }); } }
    if (lv > 2) { put('flagPole', hw - 2.6, -0.8, 0, 0.9, 0, { tint: '#ffe08a' }); b.box(0, eave - 0.1, z + bz + 0.04, bw * 2, 0.07, 0.07, { c: '#ffe3a0', glow: 0.95 }); for (const k of [-1, 1]) { b.box(k * (bw - 0.06), 0.3, z + bz + 0.04, 0.07, eave - 0.4, 0.07, { c: '#ffe3a0', glow: 0.9 }); put('streetLamp', k * (hw - 0.5) * 0.72, -0.5, 0, 0.8); } }
    for (const m of [s.a, s.f]) { m.position.set(l.x, 0, l.z); m.rotation.y = l.rot; m.scale.set(1, Math.max(0.02, s.grow), 1); m.updateMatrix(); m.updateMatrixWorld(true); } set(s.a, b); s.a.children[0].updateMatrixWorld(true); const fb = new Batch(64); fb.geom(boxFar(g), 0, 0, z); set(s.f, fb);
  }
  let live = false;
  function sync(lot, quiet) {
    const s = S[lot.id]; if (!s) return; const b = lot.biz, sig = JSON.stringify([lot.ownerId, lot.ownerName, b?.type, b?.name, b?.level]); if (sig === s.sig) return; const had = s.biz; s.sig = sig; s.biz = b ? { type: b.type, name: b.name, level: b.level } : null; drawPlate(s, lot); if (b) drawBoard(s, b); s.row.stale = true;
    if (had?.type !== b?.type || had?.level !== b?.level) { s.stale = true; solid(s); s.lamp.on = !!b; if (live && !quiet && b && had?.type !== b.type) s.grow = 0.02; }
  }
  for (const s of S) drawPlate(s, null);
  function update(dt, camera) {
    const cx = camera.position.x, cz = camera.position.z; if (cz < -60 && !S.some((s) => s.a.visible || s.f.visible)) return; const R = rows.find((r) => r.stale); if (R) buildRow(R); else { let q = null; for (const s of S) if (s.stale && (!q || Math.hypot(s.l.x - cx, s.l.z - cz) < Math.hypot(q.l.x - cx, q.l.z - cz))) q = s; if (q) buildBiz(q); }
    for (const r of rows) { const d = Math.hypot(Math.max(-62 - cx, cx - 90, 0), r.z - cz); r.m.visible = !!r.m.full && d < 120; r.s.visible = !!r.s.full && d < 200; r.m.castShadow = d < 45; }
    for (const s of S) { if (!s.a.full) continue; const d = Math.hypot(s.l.x - cx, s.l.z - cz), near = d < NEAR || s.grow < 1; s.a.visible = near; s.f.visible = !near && d < FARD * uzak.m; s.a.castShadow = d < 60; s.a.children[0].visible = d < 55; if (s.grow < 1) { s.grow = Math.min(1, s.grow + dt / 1.3); const t = s.grow - 1, k = s.grow >= 1 ? 1 : 1 + 2.2 * t * t * t + 1.2 * t * t; s.a.scale.y = Math.max(0.02, k); s.a.updateMatrix(); s.a.updateMatrixWorld(true); } }
  }
  return { sync(lot) { sync(lot); }, all() { for (const l of store.lots) if (l) sync(l, true); live = true; }, update, atlas, state: S, dispose() { for (const s of S) { s.a.geometry.dispose(); s.f.geometry.dispose(); } for (const r of rows) { r.m.geometry.dispose(); r.s.geometry.dispose(); } atlas.dispose(); signMat.dispose(); } };
}
