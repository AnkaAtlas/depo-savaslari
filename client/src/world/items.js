// Dükkan yuvalarındaki ve mezat birimindeki eşyalar: tek BatchedMesh, fiyat etiketleri, dolu yuva çarpışması, işaretçiler.
import * as THREE from 'three';
import { itemMaterial, worldUniforms, shadowMaterial } from './materials.js';
import { itemGeo, coverGeo, prop, propSize } from './models.js';
import { ITEM_BY_ID, RARITIES } from '../../../shared/catalog.js';
import { SHOPS, SHOP_SLOTS, UNITS, shopToWorld, unitToWorld, shopRot } from '../../../shared/layout.js';
import { slotCount, fmtMoney } from '../../../shared/economy.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export const PLINTH = 0.055, VPLINTH = 0.075;

export function createItems({ scene, colliders, labels }) {
  let vCap = 120000, iCap = 260000; const mesh = new THREE.BatchedMesh(420, vCap, iCap, itemMaterial()); mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = shadowMaterial('toplu'); mesh.frustumCulled = false; mesh.sortObjects = mesh.visible = false; mesh.renderOrder = -2; scene.add(mesh); // şehirden önce: arkasındaki duvar pikselleri hiç hesaplanmaz
  const geoIds = new Map(), inst = new Map();
  function geoId(key, g) {
    let id = geoIds.get(key); if (id !== undefined) return id; const c = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'aPbr']) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.boundingBox = g.boundingBox; c.boundingSphere = g.boundingSphere;
    const nv = g.attributes.position.count, ni = g.index.count; if (mesh.unusedVertexCount < nv || mesh.unusedIndexCount < ni) { vCap = Math.max(vCap * 1.5 | 0, vCap + nv * 2); iCap = Math.max(iCap * 1.5 | 0, iCap + ni * 2); mesh.setGeometrySize(vCap, iCap); }
    id = mesh.addGeometry(c); geoIds.set(key, id); return id;
  }
  function put(key, gk, g, x, y, z, ry, sx = 1, sy = 1, sz = 1) {
    const id = geoId(gk, g); let i = inst.get(key); if (i === undefined) { if (inst.size >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount + 128); i = mesh.addInstance(id); inst.set(key, i); } else mesh.setGeometryIdAt(i, id); mesh.visible = true;
    mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, ry), S.set(sx, sy, sz))); mesh.setVisibleAt(i, true); return i;
  }
  const drop = (key) => { const i = inst.get(key); if (i !== undefined) { mesh.deleteInstance(i); inst.delete(key); } };

  // ---- Dükkan yuvaları ----
  const shops = SHOPS.map((_, i) => ({ i, slots: new Map(), vis: true, count: 0, col: SHOP_SLOTS.map((s) => { if (s.kind !== 'floor') return null; const w = shopToWorld(i, s.pos); const c = colliders.add(w[0], w[2], w[0] + 0.1, w[2] + 0.1, 0, 1, { cam: false }); c.on = false; return c; }) }));
  // Yuvadaki eşyanın yerleşimi: dünya konumu, yönü, ölçüsü, etiket ofseti. Etkileşim vurgusu da bunu kullanır.
  function pose(shop, sl, defId, out = {}) {
    const d = defId ? ITEM_BY_ID[defId] : null, w = shopToWorld(shop, sl.pos), floor = sl.kind === 'floor'; out.ry = shopRot(shop, sl.rotY); out.x = w[0]; out.z = w[2]; out.dims = d ? d.dims : floor ? [0.9, 0.5, 0.9] : [0.45, 0.35, 0.4];
    out.ped = 0; let y = floor ? (sl.vitrin ? VPLINTH : PLINTH) : sl.pos[1]; if (floor && d?.shelf) { const p = propSize('pedestal'); out.ped = p[1]; out.psx = Math.max(1, (d.dims[0] + 0.1) / p[0]); out.psz = Math.max(1, (d.dims[2] + 0.1) / p[2]); out.py = y; y += p[1]; } out.y = y; return out;
  }
  const tmp = {};
  function setSlot(st, sl, slot) {
    const key = st.i + ':' + sl.id, cur = st.slots.get(sl.id), c = st.col[sl.id];
    if (!slot) { if (cur) { drop(key); drop(key + 'p'); cur.tag?.remove(); st.slots.delete(sl.id); if (c) c.on = false; } return; }
    const it = slot.item, def = ITEM_BY_ID[it.def]; if (!def) return; const text = fmtMoney(slot.price), rar = RARITIES[def.rarity].color;
    if (cur && cur.uid === it.uid && cur.def === it.def) { if (cur.price !== slot.price) { cur.price = slot.price; if (st.vis) cur.tag?.setText(text, rar); } return; }
    const p = pose(st.i, sl, it.def, tmp); put(key, 'i:' + it.def, itemGeo(it.def), p.x, p.y, p.z, p.ry); if (p.ped) put(key + 'p', 'p:pedestal', prop('pedestal'), p.x, p.py, p.z, p.ry, p.psx, 1, p.psz); else drop(key + 'p');
    if (!st.vis) { mesh.setVisibleAt(inst.get(key), false); if (p.ped) mesh.setVisibleAt(inst.get(key + 'p'), false); }
    const floor = sl.kind === 'floor', tag = cur?.tag ?? labels.tag(st.vis ? text : '', rar, floor ? 0.0029 : 0.0021); const dz = floor ? (p.ped ? propSize('pedestal')[2] * p.psz : p.dims[2]) / 2 + 0.05 : 0.335;
    if (tag) { tag.setText(st.vis ? text : '', rar); /* uzaktaki dükkanın etiketi boş kalır: atlastaki göz yakındakilere yeter */ tag.set(p.x, floor ? (p.ped ? p.y - 0.13 : sl.vitrin ? 0.24 : 0.2) : p.y - 0.035, p.z); labels.place(tag, p.ry, dz); tag.alpha(st.vis ? 1 : 0); }
    st.slots.set(sl.id, { uid: it.uid, def: it.def, price: slot.price, tag });
    if (c) { const turned = Math.abs(Math.sin(p.ry)) > 0.5, pw = p.ped ? propSize('pedestal') : null, w = pw ? pw[0] * p.psx : p.dims[0], dd = pw ? pw[2] * p.psz : p.dims[2]; const hx = (turned ? dd : w) / 2, hz = (turned ? w : dd) / 2; c.x0 = p.x - hx; c.x1 = p.x + hx; c.z0 = p.z - hz; c.z1 = p.z + hz; c.y1 = p.y + p.dims[1]; c.on = true; }
  }
  function syncShop(sh) { const st = shops[sh.id]; for (const sl of SHOP_SLOTS) setSlot(st, sl, sh.ownerId ? sh.slots[sl.id] : null); }
  function updateVisibility(x, z, far) { // uzaktaki dükkanın eşyası ve etiketi kapanır
    for (const st of shops) { const s = SHOPS[st.i], d = Math.hypot(x - s.x, z - (s.z + Math.sign(s.z) * 5)), v = d < (st.vis ? far + 2 : far); if (v === st.vis) continue; st.vis = v; for (const [id, o] of st.slots) { const k = st.i + ':' + id; mesh.setVisibleAt(inst.get(k), v); const p = inst.get(k + 'p'); if (p !== undefined) mesh.setVisibleAt(p, v); if (o.tag) { o.tag.setText(v ? fmtMoney(o.price) : ''); o.tag.alpha(v ? 1 : 0); } } }
  }

  // ---- Mezat birimi ----
  const hatlar = Array.from({ length: 4 }, () => ({ keys: [], sig: '' }));
  function syncAuction(a, tier) {
    const H = hatlar[tier];
    const sig = a ? a.id + '|' + a.unit + '|' + a.items.map((i) => i.def ?? i.cover).join() : ''; if (sig === H.sig) return; H.sig = sig; for (const k of H.keys) drop(k); H.keys = []; if (!a) return; const rot = UNITS[a.unit].rot;
    for (const it of a.items) { const w = unitToWorld(a.unit, it.pos), k = 'a' + tier + '-' + it.i; H.keys.push(k); if (it.cover) put(k, 'c:' + it.cover, coverGeo(it.cover), w[0], w[1] + 0.012, w[2], rot + it.r, it.dims[0], it.dims[1], it.dims[2]); else put(k, 'i:' + it.def, itemGeo(it.def), w[0], w[1] + 0.012, w[2], rot + it.r); }
  }

  // ---- Boş yuva işaretçileri (yalnız kendi dükkanı) ----
  const ring = new THREE.PlaneGeometry(1, 1); ring.rotateX(-Math.PI / 2);
  const mk = new THREE.InstancedMesh(ring, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { uTime: worldUniforms.uTime, uA: { value: 0 }, uHi: { value: 0 } }, vertexShader: 'varying vec2 q; varying float k; uniform float uTime; void main(){ q = uv * 2. - 1.; k = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 q; varying float k; uniform float uTime, uA, uHi; void main(){ float r = length(q), w = fwidth(r) * 1.2; float a = smoothstep(.80 - w, .80, r) * (1. - smoothstep(.93, .93 + w, r)); float seg = step(.28, fract(atan(q.y, q.x) / 6.2832 * 8. + uTime * .12)); a *= seg; vec2 p = abs(q); a = max(a, step(max(min(p.x, p.y) - .07, max(p.x, p.y) - .36), 0.)); a = max(a, .13 * (1. - smoothstep(.75, .8, r))); a *= uA * (.62 + .25 * sin(uTime * 3. + k) + uHi * .4); if (a < .01) discard; gl_FragColor = vec4(mix(vec3(1., .8, .36), vec3(.5, 1., .62), uHi), min(a, 1.));\n#include <colorspace_fragment>\n}' }), 26);
  mk.frustumCulled = false; mk.renderOrder = 8; mk.count = 0; scene.add(mk); let mShop = -1, mKind = null;
  function syncMarkers(shop, sh, kind) {
    mShop = shop; mKind = kind; let n = 0; if (sh) for (const sl of SHOP_SLOTS.slice(0, slotCount(sh.upgrades))) { if (sh.slots[sl.id]) continue; const w = shopToWorld(shop, sl.pos), f = sl.kind === 'floor', on = !kind || kind === sl.kind || (kind === 'shelf' && f); if (!on) continue; const s = f ? 1.0 : 0.36; mk.setMatrixAt(n++, M.compose(P.set(w[0], f ? (sl.vitrin ? VPLINTH : PLINTH) + 0.012 : w[1] + 0.012, w[2]), Q.identity(), S.set(s, 1, s))); }
    mk.count = n; mk.instanceMatrix.needsUpdate = true;
  }
  function updateMarkers(x, z, dt) { const u = mk.material.uniforms, s = SHOPS[mShop]; const near = s && Math.hypot(x - s.x, z - (s.z + Math.sign(s.z) * 6)) < 13; const t = near && mk.count ? 1 : 0; u.uA.value += (t - u.uA.value) * Math.min(1, dt * 6); u.uHi.value += ((mKind ? 1 : 0) - u.uHi.value) * Math.min(1, dt * 8); mk.visible = u.uA.value > 0.02; }

  return { mesh, syncShop, syncAuction, updateVisibility, pose, syncMarkers, updateMarkers, slotOf: (shop, id) => shops[shop].slots.get(id), stats: () => ({ inst: inst.size, geos: geoIds.size, vCap, iCap }), dispose() { mesh.dispose(); ring.dispose(); mk.material.dispose(); } };
}
