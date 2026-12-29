// Nişan: ekran ortası ışınına en yakın etkileşim noktası; ince köşe vurgusu, prompt / interact / zone olayları.
import * as THREE from 'three';
import { SHOPS, SHOP_SLOTS, SHOP_FIXTURES, SCRAP, shopAt, shopToWorld, unitToWorld, shopRot, inYard, BANK, inBank } from '../../../shared/layout.js';
import { KOLTUKLAR, casinoda, poligonda } from '../../../shared/eglence.js';
import { CARLOT, DEALER, LOTS, PIT, lotAt, regionAt } from '../../../shared/map.js';
import { SILAHCI } from '../../../shared/olay.js';
import { SELLER, SELLER_SPOTS } from '../../../shared/sellers.js';
import { CAR_BY_ID } from '../../../shared/cars.js';
import { slotCount, fmtMoney } from '../../../shared/economy.js';
import { ITEM_BY_ID } from '../../../shared/catalog.js';
import { worldUniforms } from './materials.js';

const FIX = [['counter', 'Kasa', [1.6, 0.6, 0.5], 0.55], ['workbench', 'Atölye tezgâhı', [1.45, 0.55, 0.5], 0.55], ['stock', 'Stok odası', [0.9, 1.15, 0.12], 1.15]];
// Görevlilerin durduğu yerler: bakmadan da yanına gelince konuşulur
const DESKS = [{ kind: 'silahci', x: SILAHCI[0], z: SILAHCI[1], near: 3.8, text: 'Silahçıya bak' }, { kind: 'dealer', x: DEALER.door[0], z: DEALER.door[1] - 2, near: 8, text: 'Oto galeri' }, { kind: 'carlot', x: CARLOT.desk[0], z: CARLOT.desk[1] - 0.6, near: 4, text: 'İkinci el pazarı' }, { kind: 'pit', x: PIT.x + 5.4, z: PIT.z, near: 3.6, text: 'Tur gişesi' }];
export function createInteract({ scene, store, bus, items, actors, player, camera, vehicles }) {
  // Köşe braketi: her köşede üç ince çubuk; yarı ölçü uniform ile gelir, tek küçük geometri
  const P = [], C = [], I = []; const L = 0.13, W = 0.014; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) { const h = [W, W, W]; h[a] = L; const s = [x, y, z], o = s.map((v, k) => k === a ? -v * (L - W) / 2 : 0), b = P.length / 3; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { P.push(o[0] + i * h[0] / 2, o[1] + j * h[1] / 2, o[2] + k * h[2] / 2); C.push(x, y, z); } for (const f of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) I.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uH: { value: new THREE.Vector3(1, 1, 1) }, uA: { value: 0 }, uTime: worldUniforms.uTime }, vertexShader: 'attribute vec3 aC; uniform vec3 uH; uniform float uTime; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(aC * (uH + .012 * sin(uTime * 4.)) + position, 1.); gl_Position.z -= .0006 * gl_Position.w; }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(1., .84, .42, uA);\n#include <colorspace_fragment>\n}' });
  const box = new THREE.Mesh(g, m); box.frustumCulled = false; box.renderOrder = 14; box.visible = false; scene.add(box);

  const dir = new THREE.Vector3(), cam = new THREE.Vector3(); let best = null, bestS = 0, px = 0, pz = 0, label = null, zone = null, acc = 1; const pose = {}; const pool = [], target = { kind: null }; let used = 0;
  const cand = () => pool[used] ?? (pool[used] = { x: 0, y: 0, z: 0, hx: 0, hy: 0, hz: 0, ry: 0 });
  // (x,y,z) hedef merkezi; reach: oyuncuya yatay uzaklık sınırı; bias: öncelik (küçük iyi)
  function test(x, y, z, hx, hy, hz, ry, reach, bias, kind, data, text) {
    const dp = Math.hypot(x - px, z - pz) - Math.min(0.6, Math.max(hx, hz) * 0.6); if (dp > reach) return; const vx = x - cam.x, vy = y - cam.y, vz = z - cam.z, t = vx * dir.x + vy * dir.y + vz * dir.z; if (t < 0.15) return;
    const miss = Math.max(0, Math.hypot(vx - dir.x * t, vy - dir.y * t, vz - dir.z * t) - Math.min(0.45, Math.max(hx, hy, hz) * 0.62)), ang = miss / Math.max(1.2, t); if (ang > 0.2) return; const s = ang * 4 + dp * 0.09 + bias; if (best && s >= bestS) return;
    const c = cand(); c.x = x; c.y = y; c.z = z; c.hx = hx; c.hy = hy; c.hz = hz; c.ry = ry; c.kind = kind; c.data = data; c.text = text; best = c; bestS = s; used ^= 1;
  }
  function scan() {
    best = null; const s = player.s, me = store.me; px = s.x; pz = s.z; camera.getWorldDirection(dir); cam.copy(camera.position); if (!me || !store.ready || s.focus || s.car) return null;
    let sh = shopAt(px, pz); if (sh < 0) { const o = SHOPS[me.shopId]; if (o && Math.hypot(px - o.x, pz - o.z) < 9) sh = me.shopId; }
    if (sh >= 0) {
      const shop = store.shops[sh], own = sh === me.shopId, inside = shopAt(px, pz) === sh;
      if (shop?.ownerId && inside) { const n = slotCount(shop.upgrades); for (let i = 0; i < n; i++) { const sl = SHOP_SLOTS[i], f = shop.slots[sl.id]; if (!f && !own) continue; items.pose(sh, sl, f?.item.def, pose); const d = pose.dims; test(pose.x, pose.y + d[1] / 2, pose.z, d[0] / 2 + 0.04, d[1] / 2 + 0.03, d[2] / 2 + 0.04, pose.ry, 2.6, f ? 0 : 0.05, 'slot', { shop: sh, slot: sl.id, own }, f ? (own ? 'Düzenle: ' + ITEM_BY_ID[f.item.def].name : 'Satın al: ' + ITEM_BY_ID[f.item.def].name + '  ' + fmtMoney(f.price)) : 'Buraya eşya koy'); } }
      if (own && inside) for (const [k, t, h, y] of FIX) { const f = SHOP_FIXTURES[k], w = shopToWorld(sh, f.pos); test(w[0], y, w[2], h[0], h[1], h[2], shopRot(sh), 2.2, 0, k, null, t); }
      if (own) { const w = shopToWorld(sh, [1.95, 0, 0.75]); test(w[0], 0.52, w[2], 0.36, 0.52, 0.26, shopRot(sh), 2.6, 0, 'upgrade', null, 'Dükkanı geliştir'); }
    }
    for (const [id, a] of actors.players) if (Math.hypot(a.x - px, a.z - pz) < 3.6) test(a.x, 1.05, a.z, 0.32, 0.92, 0.32, a.r, 3.2, 0.12, 'player', { id }, a.name?.text ?? 'Oyuncu');
    const [cx, cz] = SCRAP.counter; if (Math.hypot(px - cx, pz - cz) < 6) { test(cx - 0.2, 0.55, cz, 0.6, 0.55, 0.7, 0, 4, 0, 'scrap', null, 'Hurdacıya sat'); if (!best && Math.hypot(px - cx, pz - cz) < 3.2) near('scrap', null, 'Hurdacıya sat'); }
    if (Math.abs(px - BANK.x) < 8 && pz < BANK.z + 5 && pz > BANK.z - BANK.d) { if (inBank(px, pz)) { if (pz < BANK.z - 3.5) near('bank', null, 'Banka gişesi'); } else if (Math.abs(px - BANK.x) < 4) near('bank', null, 'Banka'); }
    if (casinoda(px, pz)) { let en = 1.7, i0 = -1; for (let i = 0; i < KOLTUKLAR.length; i++) { const k = KOLTUKLAR[i], d = Math.hypot(px - k.x, pz - k.z); if (d < en) { let dolu = false; for (const a of actors.players.values()) if (Math.hypot(a.x - k.x, a.z - k.z) < 0.45) { dolu = true; break; } if (!dolu) { en = d; i0 = i; } } } if (i0 >= 0) near('koltuk', { koltuk: i0 }, { makine: 'Makineye otur', rulet: 'Rulet masasına otur', yirmibir: 'Kağıt masasına otur' }[KOLTUKLAR[i0].tur]); }
    if (poligonda(px, pz) && !store.atis) near('poligon', null, 'Atışa başla');
    for (const q of store.sellers) { const p = SELLER_SPOTS[q.spot]; if (Math.hypot(px - p[0], pz - p[1]) < SELLER.near - 1.5) near('seller', { id: q.id }, 'Ucuz mal satıyor, bir bak'); }
    let byCar = null, carGap = 9; for (const v of vehicles.near) {
      const mine = v.v && v.v.owner === me.id && v.v.kind === 'own' && !v.drv; if (!mine && !v.show && !v.row) continue; const gap = Math.hypot(v.x - px, v.z - pz), name = CAR_BY_ID[v.model].name;
      const kind = mine ? 'enter' : v.show ? 'dealer' : 'carlot', data = mine ? { id: v.key } : v.show ? { model: v.show } : { row: v.row.id }, text = mine ? 'Arabaya bin: ' + name : v.show ? 'İncele: ' + name : 'İlana bak: ' + name + '  ' + fmtMoney(v.row.price);
      test(v.x, v.y + v.h / 2, v.z, v.hw + 0.06, v.h / 2 + 0.04, v.hl + 0.06, v.r, 2.4 + v.hl * 0.4, 0.04, kind, data, text); if (gap - (mine ? 2 : 0) < carGap && vehicles.against(v, px, pz, 1.7)) { carGap = gap - (mine ? 2 : 0); byCar = [kind, data, text]; }
    }
    if (!best && byCar) near(...byCar); if (!best) for (const d of DESKS) if (Math.hypot(px - d.x, pz - d.z) < d.near) near(d.kind, null, d.text);
    if (!best) { const i = lotAt(px, pz, 3.4), l = i < 0 ? null : store.lots[i]; if (l) near('lot', { lot: i }, l.ownerId === me.id ? (l.biz ? 'Yönet: ' + l.biz.name : 'Arsana işletme kur') : l.ownerId ? `${l.biz ? l.biz.name : 'Boş arsa'}, sahibi ${l.ownerName}` : 'Satılık arsa: ' + fmtMoney(LOTS[i].price)); }
    const a = store.auction; if (a && inYard(px, pz)) { const w = unitToWorld(a.unit, [0, 0, 1.2]); if (Math.hypot(px - w[0], pz - w[2]) < 7 && !best) near('unit', { unit: a.unit }, a.phase === 'preview' ? 'Depoyu incele' : a.phase === 'bidding' ? 'Mezata katıl' : 'Mezat sonucu'); }
    return best;
  }
  function near(kind, data, text) { const c = cand(); c.hx = 0; c.kind = kind; c.data = data; c.text = text; best = c; used ^= 1; }
  let shown = null;
  function setPrompt(t) { const l = t ? t.text : null; if (l === label) return; label = l; bus.emit('prompt', l ? { key: 'E', label: l } : null); }
  function update(dt) {
    acc += dt; if (acc > 0.06) {
      acc = 0; const b = scan(); shown = b; setPrompt(b); if (b && b.hx > 0) { box.position.set(b.x, b.y, b.z); box.rotation.y = b.ry; m.uniforms.uH.value.set(b.hx, b.hy, b.hz); target.kind = b.kind; } else target.kind = null;
      const s = player.s; if (s.placed) { const i = shopAt(s.x, s.z), sc = Math.hypot(s.x - SCRAP.counter[0], s.z - SCRAP.counter[1]) < 9 || s.x < -50; const z = i >= 0 ? 'shop:' + i : inYard(s.x, s.z) ? 'depo' : inBank(s.x, s.z) ? 'banka' : sc && Math.abs(s.z) < 34 && s.x > -72 ? 'hurda' : store.lots[lotAt(s.x, s.z, 3.4)]?.biz ? 'biz:' + lotAt(s.x, s.z, 3.4) : regionAt(s.x, s.z)?.id ?? 'sokak'; if (z !== zone) { zone = z; bus.emit('zone', { zone: z }); } }
    }
    const t = target.kind ? 0.95 : 0; m.uniforms.uA.value += (t - m.uniforms.uA.value) * Math.min(1, dt * 14); box.visible = m.uniforms.uA.value > 0.02;
  }
  function fire() { if (vehicles.car) return vehicles.exit(); const b = scan(); shown = b; if (b?.kind === 'enter') return vehicles.enter(b.data.id); if (b) bus.emit('interact', { kind: b.kind, ...(b.data ?? {}) }); }
  return { update, fire, get current() { return shown; }, get zone() { return zone; }, dispose() { g.dispose(); m.dispose(); } };
}
