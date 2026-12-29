// Araçlar: sunucudaki park etmiş ve sürülen arabalar, pazar ilanları, galerinin önündeki teşhir. Hepsi tek BatchedMesh (gövde + dört tekerlek; uzakta tek parça).
// Benim sürdüğüm araba burada çarpışır ve sunucuya bildirilir; başkalarınınki actors.js'teki ara değeri izler.
import * as THREE from 'three';
import { MOVE } from '../../../shared/constants.js';
import { BOUNDS, CARLOT, DEALER, TRACK_LINE, nearestRoad, trackAt } from '../../../shared/map.js';
import { ROOMS } from '../../../shared/layout.js';
import { CAR_BY_ID, CAR_COLORS } from '../../../shared/cars.js';
import { fmtMoney } from '../../../shared/economy.js';
import { SKILLS, autoDrive, bump, createDrive, groundAt, shore, tune } from '../../../shared/drive.js';
import { patchPbr, propMaterial } from '../models/geo.js';
import { hafifle } from '../models/sade.js';
import { getCarGeometry, getCarLod } from '../models/index.js';
import { groundY } from './town.js';

const SHOW = [['sehirli', 3], ['klasik', 6], ['super', 9], ['arazi', 2]]; // galeri önündeki teşhir: DEALER.show sırasıyla [model, renk]
const NEAR = 40, LABEL = 24, PI2 = Math.PI * 2, HIT = { nx: 0, nz: 0, d: 0 }, SHADE = [0, 0, 0], WARM = [1, 0.86, 0.6], RED = [1, 0.08, 0.05], WHITE = [0.8, 0.88, 1];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (a) => { a = (a + Math.PI) % PI2; return a < 0 ? a + Math.PI : a - Math.PI; };

// Küçük dörtgenler. kip 0: kameraya bakan parıltı, 1: yerde yumuşak ışık, 2: yerde köşeleri yuvarlak gölge
function sprites(scene, cap, light) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }, A = { iP: mk(4), iS: mk(4), iC: mk(3) }; for (const k in A) g.setAttribute(k, A[k]); g.instanceCount = 0; let n = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: light ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */`attribute vec4 iP, iS; attribute vec3 iC; varying vec2 q; varying vec4 vC; varying float vM; void main(){ q = position.xy; vC = vec4(iC, iP.w); vM = iS.z; vec4 mv; if (iS.z < .5) { mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += position.xy * iS.xy; mv.z += .2; } else { float c = cos(iS.w), s = sin(iS.w); vec2 p = position.xy * iS.xy; mv = viewMatrix * vec4(iP.xyz + vec3(p.x * c + p.y * s, 0., p.y * c - p.x * s), 1.); } gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec2 q; varying vec4 vC; varying float vM; void main(){ float a; if (vM > 1.5) { vec2 d = smoothstep(vec2(1.), vec2(.45), abs(q)); a = d.x * d.y * .62; } else { a = max(0., 1. - length(q)); a = vM < .5 ? a * a * a + pow(a, 8.) : a * a * (3. - 2. * a); } a *= vC.a; if (a < .004) discard; ${light ? 'gl_FragColor = vec4(vC.rgb * a, 1.);' : 'gl_FragColor = vec4(vC.rgb, a);'} }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = light ? 11 : 3; mesh.name = light ? 'far' : 'arabaGolge'; scene.add(mesh);
  return { begin() { n = 0; }, add(x, y, z, k, w, h, mode = 0, r = 0, c = WHITE) { if (n >= cap) return; A.iP.array.set([x, y, z, k], n * 4); A.iS.array.set([w, h, mode, r], n * 4); A.iC.array.set(c, n * 3); n++; }, end() { g.instanceCount = n; mesh.visible = n > 0; for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, n * A[k].itemSize); A[k].needsUpdate = true; } }, dispose() { scene.remove(mesh); g.dispose(); m.dispose(); } };
}

export function createVehicles({ scene, camera, store, net, bus, player, actors, colliders, labels, fx, sky, ready }) {
  let vCap = 240000, iCap = 360000; const views = new Map(), geos = new Map(), mat = propMaterial().clone(); mat.name = 'araba'; mat.onBeforeCompile = patchPbr; mat.customProgramCacheKey = () => 'araba-pbr'; hafifle(mat);
  const mesh = new THREE.BatchedMesh(96, vCap, iCap, mat); mesh.name = 'arabalar'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false; scene.add(mesh);
  const glow = sprites(scene, 160, true), blob = sprites(scene, 96, false), M = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ');

  // ---- Geometri havuzu ---- aynı model ve renk bir kez yüklenir; yer gerekince kullanılmayanlar atılır
  function geo(key, make) {
    let g = geos.get(key); if (g) { g.ref++; return g; } const src = make(), nv = src.attributes.position.count, ni = src.index.count;
    if (mesh.unusedVertexCount < nv || mesh.unusedIndexCount < ni) { for (const [k, o] of geos) if (!o.ref) { mesh.deleteGeometry(o.id); geos.delete(k); } mesh.optimize(); if (mesh.unusedVertexCount < nv || mesh.unusedIndexCount < ni) { vCap = Math.ceil(vCap * 1.5 + nv); iCap = Math.ceil(iCap * 1.5 + ni); mesh.setGeometrySize(vCap, iCap); } }
    g = { id: mesh.addGeometry(src), ref: 1 }; geos.set(key, g); return g;
  }
  geo('uminik' + CAR_COLORS[0].hex, () => getCarLod('minik', CAR_COLORS[0].hex)).ref--; // ağın köşe alanları baştan kurulsun: programı açılışta derlenir
  function inst(v, g) { if (mesh.instanceCount >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2); v.parts.push([mesh.addInstance(g.id), g]); }
  function strip(v) { for (const [i, g] of v.parts) { mesh.deleteInstance(i); g.ref--; } v.parts.length = 0; }
  // Yakında gövde + tekerlekler, uzakta tek parça
  function dress(v, full) {
    strip(v); v.full = full; const hex = CAR_COLORS[v.color]?.hex ?? CAR_COLORS[0].hex, id = v.model;
    if (full) { const G = v.G = getCarGeometry(id, hex); inst(v, geo(id + hex, () => G.body)); const w = geo('w' + id, () => G.wheel); w.ref += 3; for (let i = 0; i < 4; i++) inst(v, w); } else inst(v, geo('u' + id + hex, () => getCarLod(id, hex)));
    v.dirty = true;
  }
  function pose(v) {
    const f = v.hl * 0.6, y = v.y = (v.yf + v.yb) / 2, slope = Math.atan2(v.yb - v.yf, 2 * f); v.dirty = false; B.makeRotationFromEuler(E.set(v.pitch + slope, v.r, v.roll)).setPosition(v.x, y, v.z); mesh.setMatrixAt(v.parts[0][0], B); if (!v.full) return;
    const s = Math.sin(v.r), c = Math.cos(v.r); for (let i = 0; i < 4; i++) { const [wx, wy, wz] = v.G.wheels[i], left = wx > 0; M.makeRotationFromEuler(E.set(0, v.r - (i < 2 ? v.steer : 0) + (left ? 0 : Math.PI), 0)); W.makeRotationX(left ? v.spin : -v.spin); M.multiply(W).setPosition(v.x + c * wx + s * wz, wz > 0 ? v.yf + wy : v.yb + wy, v.z - s * wx + c * wz); mesh.setMatrixAt(v.parts[i + 1][0], M); }
  }
  // Farlar, stoplar ve yoldaki ışık
  function shine(v, night) {
    const G = v.G; if (!G) return; const cs = Math.cos(v.r), sn = Math.sin(v.r), at = (p, k, s, col) => glow.add(v.x + cs * p[0] + sn * p[2], v.y + p[1] - Math.sin(v.pitch) * p[2] + Math.sin(v.roll) * p[0], v.z - sn * p[0] + cs * p[2], k, s, s, 0, 0, col);
    const dx = camera.position.x - v.x, dz = camera.position.z - v.z, front = dx * sn + dz * cs > 0, lit = clamp((night - 0.12) * 2.2, 0, 1);
    if (lit > 0) { if (front) for (const p of G.lights.head) at(p, lit * 0.9, 0.55, WARM); else for (const p of G.lights.tail) at(p, lit * 0.4, 0.3, RED); const d = v.hl + 5.2; glow.add(v.x + sn * d, groundY(v.x + sn * d, v.z + cs * d) + 0.03, v.z + cs * d, lit * 0.42, 3.4, 6.4, 1, v.r, WARM); }
    if (v.brake && !front) for (const p of G.lights.tail) at(p, 0.95, 0.42, RED); if (v.speed < -0.4 && !front) for (const p of G.lights.tail) at([p[0] * 0.72, p[1] - 0.06, p[2]], 0.6, 0.24, WHITE);
  }

  // ---- Görünümler ----
  function view(key, model, color, x, z, r, o) {
    const spec = CAR_BY_ID[model], [w, h, l] = spec.size, y = groundY(x, z), v = { key, model, color, spec, x, y, z, r, vx: 0, vz: 0, speed: 0, w: 0, lon: 0, side: 0, skid: 0, brake: 0, ground: 1, steer: 0, spin: 0, pitch: 0, roll: 0, pv: 0, rv: 0, soft: clamp(1.35 - spec.grip * 0.45, 0.6, 1.3), hw: w / 2, hl: l / 2, h, yf: y, yb: y, mk: null, puffT: 0, gT: 0, drv: null, v: null, row: null, show: null, tag: null, los: 0, see: 0, far: null, full: false, G: null, parts: [], dirty: true, ...o };
    views.set(key, v); dress(v, false); return v;
  }
  function drop(v) { strip(v); v.tag?.remove(); v.tag = null; views.delete(v.key); if (mine === v) mine = null; const i = near.indexOf(v); if (i >= 0) near.splice(i, 1); }
  function syncVeh(s) {
    let v = views.get(s.id); if (v && v.model !== s.model) { drop(v); v = null; } if (!v) v = view(s.id, s.model, s.color, s.p[0], s.p[2], s.r, {}); else if (v.color !== s.color) { v.color = s.color; dress(v, v.full); }
    const was = v.drv; v.v = s; v.drv = s.driver ?? null; if (was && !v.drv) { v.vx = v.vz = v.speed = v.w = v.lon = v.side = v.skid = v.brake = v.steer = 0; v.mk = null; v.dirty = true; }
  }
  const same = (a, b) => a.model === b.model && a.color === b.color && a.spot === b.spot;
  function syncUsed() {
    const rows = store.used ?? [], ids = new Set(rows.map((r) => 'u:' + r.id)); for (const v of [...views.values()]) if (v.row && !ids.has(v.key)) drop(v);
    for (const r of rows) { const key = 'u:' + r.id, [x, z] = CARLOT.spots[r.spot]; let v = views.get(key); if (v && !same(v.row, r)) { drop(v); v = null; } if (!v) v = view(key, r.model, r.color, x, z, Math.PI, {}); v.row = r; const t = fmtMoney(r.price); if (!v.tag) v.tag = labels.over('price', t, '#c8372c', 0.0056); else v.tag.setText(t); }
  }
  function sync() {
    for (const v of [...views.values()]) if (v.v && !store.vehs.has(v.key)) drop(v); for (const s of store.vehs.values()) syncVeh(s); syncUsed();
    SHOW.forEach(([id, color], i) => { const key = 'g' + i; if (views.has(key)) return; const [x, z] = DEALER.show[i], v = view(key, id, color, x, z, i < 2 ? Math.PI / 2 : -Math.PI / 2, { show: id }); v.tag = labels.over('price', `${v.spec.name}  ${fmtMoney(v.spec.price)}`, '#1f4f7a', 0.0056); }); mountCheck();
  }
  const vehOfMe = () => { const p = store.me && store.players.get(store.me.id); return p?.veh ? store.vehs.get(p.veh) ?? null : null; };

  // ---- Çarpışma ----
  // (x,z) merkezli r yarıçaplı daire v'nin dönük kutusuna giriyor mu; HIT: dışarı yön ve derinlik
  function against(v, x, z, r) {
    const dx = x - v.x, dz = z - v.z, R = v.hl + v.hw + r; if (dx > R || dx < -R || dz > R || dz < -R) return false; const s = Math.sin(v.r), c = Math.cos(v.r), lx = dx * c - dz * s, lz = dx * s + dz * c, cx = clamp(lx, -v.hw, v.hw), cz = clamp(lz, -v.hl, v.hl); let nx = lx - cx, nz = lz - cz; const d2 = nx * nx + nz * nz; if (d2 >= r * r) return false;
    if (d2 > 1e-9) { const d = Math.sqrt(d2); nx /= d; nz /= d; HIT.d = r - d; } else { const a = v.hw - Math.abs(lx), b = v.hl - Math.abs(lz); if (a < b) { nx = lx < 0 ? -1 : 1; nz = 0; HIT.d = a + r; } else { nx = 0; nz = lz < 0 ? -1 : 1; HIT.d = b + r; } }
    HIT.nx = nx * c + nz * s; HIT.nz = nz * c - nx * s; return true;
  }
  for (const q of ROOMS) colliders.add(q.door[0] - q.half, q.door[1] - 0.3, q.door[0] + q.half, q.door[1] + 0.1, 0, 1, { cam: false, car: true }); // kapalı mekana arabayla girilmez
  let near = [], mine = null; const crash = { v: 0, x: 0, z: 0 };
  player.setSolids((s) => { for (const v of near) if (v !== mine && s.y < v.h * 0.8 && against(v, s.x, s.z, MOVE.radius)) { s.x += HIT.nx * HIT.d; s.z += HIT.nz * HIT.d; } });
  function solve(s) {
    const v = mine, r = v.hw, reach = v.hl - r, sn = Math.sin(s.r), cs = Math.cos(s.r);
    const push = (nx, nz, d, ox, oz, add = 0) => { s.x += nx * d; s.z += nz * d; const h = bump(s, nx, nz, ox, oz); if (add > 0) { s.vx += nx * add; s.vz += nz * add; } if (Math.max(h, add) > crash.v) { crash.v = Math.max(h, add); crash.x = s.x + ox - nx * r; crash.z = s.z + oz - nz * r; } };
    for (let k = -1; k <= 1; k++) {
      const ox = sn * reach * k, oz = cs * reach * k; let x = s.x + ox, z = s.z + oz; const o = colliders.resolve(x, z, r, true); if (o.hit) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d > 1e-5) push(dx / d, dz / d, d, ox, oz); x = s.x + ox; z = s.z + oz; }
      const w = shore(x, z, r); if (w) { const dx = w[0] - x, dz = w[1] - z, d = Math.hypot(dx, dz); if (d > 1e-5) push(dx / d, dz / d, d, ox, oz); x = s.x + ox; z = s.z + oz; }
      if (x < BOUNDS.minX + r) push(1, 0, BOUNDS.minX + r - x, ox, oz); else if (x > BOUNDS.maxX - r) push(-1, 0, x - BOUNDS.maxX + r, ox, oz); if (z < BOUNDS.minZ + r) push(0, 1, BOUNDS.minZ + r - z, ox, oz); else if (z > BOUNDS.maxZ - r) push(0, -1, z - BOUNDS.maxZ + r, ox, oz);
      for (const q of near) if (q !== v && against(q, s.x + ox, s.z + oz, r)) { const into = q.drv ? Math.max(0, q.vx * HIT.nx + q.vz * HIT.nz) : 0; push(HIT.nx, HIT.nz, Math.min(HIT.d, 0.25), ox, oz, into * 0.5 > Math.max(0, s.vx * HIT.nx + s.vz * HIT.nz) ? into * 0.12 : 0); }
    }
  }

  // ---- Benim arabam ---- sunucu `player.veh` ile bindirir ve indirir; istemci buna uyar
  let car = null, leaving = 0, busy = false, hitAt = 0, worst = 0, recAt = 0, hold = 0, sayT = 0;
  const say = (kind, text) => bus.emit('notice', { kind, text });
  function mountCheck() {
    const v = vehOfMe(), me = store.me && store.players.get(store.me.id);
    if (v && car?.id !== v.id) {
      if (car) stop(); syncVeh(v); mine = views.get(v.id); const spec = CAR_BY_ID[v.model], g = getCarGeometry(v.model, CAR_COLORS[v.color].hex); mine.x = v.p[0]; mine.z = v.p[2]; mine.r = v.r;
      car = { id: v.id, st: createDrive(v.p[0], v.p[2], v.r), spec, solve, ground: groundAt, height: spec.size[1], hood: [g.lights.head[0][1] + 0.44, spec.size[2] * 0.24], auto: null, frozen: false, jolt: 0 }; leaving = hold = worst = 0; busy = false; crash.v = 0; player.startDrive(car);
    } else if (car && !v) stop(me?.p, me?.r);
  }
  function stop(p, r) { if (!car) return; car = null; leaving = hold = 0; player.stopDrive(p, r); mine = null; bus.emit('drive', null); }
  const blocked = (x, z, skip) => { if (x < BOUNDS.minX || x > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ || shore(x, z, 0.4, true) || colliders.resolve(x, z, MOVE.radius + 0.03).hit) return true; for (const v of views.values()) if (v !== skip && against(v, x, z, 0.45)) return true; return false; };
  function enter(id) { if (car || busy) return; busy = true; net.request('car.enter', { veh: id }).catch((e) => say('bad', e.message)).finally(() => { busy = false; }); }
  // İnme: önce durur, sonra kapının yanına; dolu ise öbür yan, arka, ön
  function exit() { if (!car || busy) return; if (store.vehs.get(car.id)?.kind === 'test') return testEnd(); leaving = leaving ? 0 : performance.now(); car.frozen = !!leaving; }
  function getOut() {
    const s = car.st, sn = Math.sin(s.r), cs = Math.cos(s.r), a = mine.hw + 0.72, b = mine.hl + 0.8; let to = null; for (const [l, f] of [[a, 0.15], [-a, 0.15], [a, -b * 0.7], [-a, -b * 0.7], [0, -b], [0, b]]) { const x = s.x + cs * l + sn * f, z = s.z - sn * l + cs * f; if (!blocked(x, z, mine) && colliders.ray(s.x, 1, s.z, x, 1, z) > 0.99) { to = [x, 0, z]; break; } }
    leaving = 0; busy = true; net.request('car.exit', to ? { p: to, r: s.r } : { r: s.r }).catch((e) => { if (car) car.frozen = false; say('bad', e.message); }).finally(() => { busy = false; });
  }
  function testEnd() { if (busy) return; busy = true; net.request('car.testEnd', {}).catch((e) => say('bad', e.message)).finally(() => { busy = false; }); }
  // En yakın yola (pistteyse orta çizgiye) döndürür. Uzaksa sunucunun hız bütçesi birikene kadar araba bekler
  function recover() {
    if (!car || busy || leaving) return; const now = performance.now(); if (now - recAt < 1500) return; recAt = now; const s = car.st, t = trackAt(s.x, s.z); let at;
    if (t.d < 28) { const p = TRACK_LINE[t.i]; at = { x: p.x, z: p.z, r: Math.atan2(p.tx, p.tz) }; } else { const q = nearestRoad(s.x, s.z), r = Math.cos(q.r - s.r) < 0 ? q.r + Math.PI : q.r, lane = Math.min(3, q.road.half * 0.45); at = { x: q.x - Math.cos(r) * lane, z: q.z + Math.sin(r) * lane, r }; }
    for (let k = 0; k < 14; k++) { const f = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3.4, x = at.x + Math.sin(at.r) * f, z = at.z + Math.cos(at.r) * f; if (![...views.values()].some((v) => v !== mine && against(v, x, z, mine.hl + 0.3)) && !colliders.resolve(x, z, mine.hw + 0.1).hit) { at.x = x; at.z = z; break; } }
    const d = Math.hypot(at.x - s.x, at.z - s.z), slack = 20 + car.spec.top * 0.9; player.place([at.x, 0, at.z], wrap(at.r)); player.resend(); hold = d > slack * 0.8 ? now + Math.max(0, d - slack * 0.8) / (car.spec.top * 1.4) * 1000 + 300 : now + 250; car.frozen = true;
  }
  function driveMine(dt, now) {
    const s = car.st, v = mine; v.x = s.px; v.z = s.pz; v.r = s.pr; v.vx = s.vx; v.vz = s.vz; v.speed = s.speed; v.w = s.w; v.lon = s.lon; v.side = s.side; v.skid = s.skid; v.brake = s.braking || (car.input?.brake && s.speed > 0.3) ? 1 : 0; v.ground = car.input?.ground ?? 1;
    const lim = Math.min(0.55, Math.atan(v.spec.size[2] * 0.6 * tune(v.spec).lat * 1.16 / Math.max(1, s.speed * s.speed))) + 0.1; v.steer += (s.steer * lim - v.steer) * Math.min(1, dt * 14);
    const t = performance.now(); if (leaving && (Math.hypot(s.vx, s.vz) < 0.4 || t - leaving > 3500)) getOut(); if (hold && t > hold) { const p = store.players.get(store.me.id)?.p; if (!p || Math.hypot(p[0] - s.x, p[2] - s.z) < 25 || t > hold + 4000) { hold = 0; car.frozen = false; } }
    if (crash.v > 1.2) { const h = crash.v; car.jolt = Math.min(0.5, (car.jolt || 0) + h * 0.022); v.pv += clamp(-s.lon * 0.002, -0.5, 0.5) + (Math.random() - 0.5) * h * 0.05; v.rv += (Math.random() - 0.5) * h * 0.09; if (h > 2.5 && t - sayT > 120) { sayT = t; fx?.sparks(crash.x, v.y + 0.5, crash.z, Math.min(34, 6 + h * 2 | 0)); bus.emit('carHit', { v: h }); } if (v.v?.kind !== 'test') worst = Math.max(worst, h); }
    if (worst >= 4.2 && t - hitAt > 720) { hitAt = t; net.request('car.hit', { v: Math.round(worst * 10) / 10 }).catch(() => {}); worst = 0; } // art arda çarpmalardan en serti bildirilir
    crash.v = 0;
  }
  // Başkasının sürdüğü araç: konum actors'taki ara değerden, hız ve kayma ardışık karelerden türetilir
  function driveRemote(v, dt) {
    const a = actors.players.get(v.drv); if (!a || dt <= 0) return; const ox = v.x, oz = v.z, or = v.r, jump = Math.hypot(a.x - ox, a.z - oz) > 14; v.x = a.x; v.z = a.z; v.r = a.r; if (jump) { v.vx = v.vz = v.lon = v.side = 0; v.mk = null; v.yf = v.yb = groundY(v.x, v.z); return; }
    const k = Math.min(1, dt * 9), sn = Math.sin(v.r), cs = Math.cos(v.r), s0 = v.speed; v.vx += ((v.x - ox) / dt - v.vx) * k; v.vz += ((v.z - oz) / dt - v.vz) * k; v.w += (wrap(v.r - or) / dt - v.w) * k; const vf = v.speed = v.vx * sn + v.vz * cs, vl = v.vz * sn - v.vx * cs;
    v.lon += ((vf - s0) / dt - v.lon) * Math.min(1, dt * 5); v.side = v.w * vf; v.brake = v.lon < -3.5 && vf > 1 ? 1 : 0; v.skid += (clamp((Math.abs(vl) - 1.3) * 0.35, 0, 1) - v.skid) * k; v.steer += (clamp(-v.w * v.hl * 1.2 / Math.max(3, Math.abs(vf)), -0.5, 0.5) - v.steer) * k; if ((v.gT -= dt) < 0) { v.gT = 0.2; v.ground = groundAt(v.x, v.z); }
  }
  // Yaylanma, lastik izi, duman, toz
  function animate(v, dt) {
    const s = Math.sin(v.r), c = Math.cos(v.r), k = Math.min(1, dt * 16), f = v.hl * 0.6; v.yf += (groundY(v.x + s * f, v.z + c * f) - v.yf) * k; v.yb += (groundY(v.x - s * f, v.z - c * f) - v.yb) * k; v.spin = (v.spin + v.speed * dt / (v.G?.wheelR ?? 0.32)) % PI2;
    const v2 = Math.hypot(v.vx, v.vz), rough = v.ground < 0.9 ? Math.min(1, v2 / 12) * (1 - v.ground) * 0.5 : 0; for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 1 / 90) { const h = Math.min(left, 1 / 90); v.pv += ((clamp(-v.lon * 0.0044 * v.soft, -0.075, 0.075) - v.pitch) * 170 - v.pv * 13 + (Math.random() - 0.5) * rough * 34) * h; v.pitch = clamp(v.pitch + v.pv * h, -0.14, 0.14); v.rv += ((clamp(v.side * 0.0056 * v.soft, -0.12, 0.12) - v.roll) * 150 - v.rv * 12 + (Math.random() - 0.5) * rough * 40) * h; v.roll = clamp(v.roll + v.rv * h, -0.16, 0.16); }
    v.dirty = true; if (!fx || Math.hypot(v.x - camera.position.x, v.z - camera.position.z) > 70) { v.mk = null; return; } const bx = v.x - s * f, bz = v.z - c * f, wx = c * (v.hw - 0.12), wz = -s * (v.hw - 0.12), soft = v.ground < 0.9;
    if (v.skid > 0.22 && v2 > 1.5 && !soft) { const m = v.mk, d = m ? Math.hypot(bx - m[0], bz - m[1]) : 0; if (!m || d > 2.5) v.mk = [bx, bz, wx, wz]; else if (d > 0.3) { const a = Math.min(0.62, v.skid * 0.75), y = v.y + 0.012; fx.mark(m[0] + m[2], m[1] + m[3], bx + wx, bz + wz, y, a); fx.mark(m[0] - m[2], m[1] - m[3], bx - wx, bz - wz, y, a); v.mk = [bx, bz, wx, wz]; } } else v.mk = null;
    const rate = soft ? (v2 > 3 ? Math.min(20, v2 * 0.9) : 0) : v.skid > 0.3 && v2 > 2 ? v.skid * 26 : 0; if (!rate) { v.puffT = 0; return; } v.puffT += rate * dt; for (let n = 0; v.puffT >= 1 && n < 4; n++) { v.puffT--; const q = Math.random() < 0.5 ? 1 : -1; fx.puff(bx + wx * q, v.y + 0.15, bz + wz * q, v.vx * 0.18, v.vz * 0.18, !soft ? '#d9d6d0' : v.ground > 0.6 ? '#b99a70' : '#a39a6c', soft ? 0.95 : 1.25); }
  }

  // ---- Kare ----
  let frame = 0, outT = 0, rr = 0; const drive = { veh: null, model: null, speed: 0, max: 0, gear: 1, rpm: 0, gas: 0, skid: 0, ground: 1, test: false, until: null, cond: 100, reverse: false, leaving: false, cls: '' }, other = { d: 99, rpm: 0, cls: '', gas: 0 };
  function update(dt, now) {
    frame++; const cx = camera.position.x, cz = camera.position.z, night = sky?.cur.night ?? 0, px = player.s.x, pz = player.s.z; near.length = 0; glow.begin(); blob.begin(); let built = frame % 4 !== 0, noisy = null; other.d = 60;
    for (const v of views.values()) {
      if (v === mine && car) driveMine(dt, now); else if (v.drv) driveRemote(v, dt); else if (v.v) { const p = v.v.p, k = Math.min(1, dt * 8); if (Math.abs(p[0] - v.x) + Math.abs(p[2] - v.z) + Math.abs(wrap(v.v.r - v.r)) > 0.002) { v.x += (p[0] - v.x) * k; v.z += (p[2] - v.z) * k; v.r = wrap(v.r + wrap(v.v.r - v.r) * k); v.dirty = true; } }
      const d = Math.hypot(v.x - cx, v.z - cz), full = v === mine || d < (v.full ? NEAR + 4 : NEAR); if (full !== v.full && (!full || v === mine || !built)) { if (full) built = true; dress(v, full); }
      const live = v.drv || v === mine, calm = !live && Math.abs(v.pitch) + Math.abs(v.roll) + Math.abs(v.pv) + Math.abs(v.rv) < 1e-3; if (live || (v.v && !calm)) animate(v, dt); else if (v.v && calm && v.pitch) { v.pitch = v.roll = v.pv = v.rv = 0; v.dirty = true; } if (v.dirty) pose(v);
      if (Math.hypot(v.x - px, v.z - pz) < 26) near.push(v); if (d < 70) blob.add(v.x, v.y + 0.022, v.z, 1, v.hw * 1.32, v.hl * 1.14, 2, v.r, SHADE); if (live) shine(v, night);
      if (live && v !== mine && d < other.d) { other.d = d; noisy = v; }
    }
    glow.end(); blob.end(); tags(dt, cx, cz);
    outT += dt; if (outT < 0.066) return; outT = 0;
    if (noisy) { const top = noisy.spec.top; other.rpm = 0.2 + 0.75 * ((Math.abs(noisy.speed) / top * 4.2) % 1); other.cls = noisy.spec.cls; other.gas = noisy.lon > 0.5 ? 1 : 0.3; } bus.emit('carNear', noisy ? other : null);
    if (!car) return; const s = car.st, V = store.vehs.get(car.id); Object.assign(drive, { veh: car.id, model: car.spec.id, speed: s.speed, max: car.spec.top, gear: s.gear, rpm: s.rpm, gas: car.input?.gas ?? 0, skid: s.skid, ground: car.input?.ground ?? 1, test: V?.kind === 'test', until: V?.until ?? null, reverse: s.speed < -0.3, leaving: !!leaving, cls: car.spec.cls, cond: V?.car ? store.me?.cars?.find((c) => c.id === V.car)?.cond ?? 100 : 100 }); bus.emit('drive', drive);
  }
  // Fiyat etiketleri yakında ve görüş hattındayken; kendi park etmiş arabamın adı biraz daha uzaktan
  function tags(dt, cx, cz) {
    const all = [...views.values()]; for (let n = 0; n < 3 && all.length; n++) { const v = all[rr = (rr + 1) % all.length]; if (v.tag) v.los = Math.hypot(v.x - cx, v.z - cz) < 60 && colliders.ray(cx, camera.position.y, cz, v.x, v.h + 0.3, v.z) > 0.99 ? 1 : 0; }
    for (const v of all) {
      if (v.v) { const own = v.v.owner === store.me?.id && !v.drv; if (own && !v.tag) { v.tag = labels.over('name', 'Araban', '#ffcf5a', 0.0048); v.far = 46; } else if (!own && v.tag) { v.tag.remove(); v.tag = null; } }
      if (!v.tag) continue; const far = v.far ?? LABEL, k = v.los * clamp((far - Math.hypot(v.x - cx, v.z - cz)) / 5, 0, 1); v.see += (k - v.see) * Math.min(1, dt * 8); v.tag.set(v.x, v.y + v.h + 0.18, v.z); v.tag.alpha(v.see < 0.02 ? 0 : v.see);
    }
  }
  // Modellerin ilk kurulumu 10-50 ms sürer: harita bitince boş anlarda, tek tek ve kamera dururken hazırlanır (galeriye yaklaşırken takılmasın). Sonraki renkler bedava sayılır
  const cold = [...SHOW.map((s) => s[0]), ...Object.keys(CAR_BY_ID).filter((k) => !SHOW.some((s) => s[0] === k))], idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 0); let warmT = setTimeout(warm, 250), wx = 0, wz = 0, wait = 0;
  function warm() {
    if (!cold.length) return; const c = camera.position, still = Math.hypot(c.x - wx, c.z - wz) < 0.02; wx = c.x; wz = c.z;
    if ((!ready || ready()) && (still || ++wait > 12)) { wait = 0; idle(() => { if (!cold.length) return; const id = cold.shift(), hex = CAR_COLORS[0].hex; getCarGeometry(id, hex); getCarLod(id, hex); }); } warmT = setTimeout(warm, 250);
  }

  const off = [store.on('veh', (v) => { syncVeh(v); mountCheck(); }), store.on('vehDel', (id) => { if (car?.id === id) { const p = store.players.get(store.me.id); stop(p?.p, p?.r); } const v = views.get(id); if (v) drop(v); }), store.on('used', syncUsed), store.on('players', mountCheck)];

  return {
    sync, update, enter, exit, recover, testEnd, views, against, get near() { return near; }, get mine() { return mine; }, get car() { return car; }, mesh, height: (id) => views.get(id)?.h ?? 1.5,
    auto(skill = 'iyi') { if (car) car.auto = skill ? (st, spec) => autoDrive(st, spec, SKILLS[skill] ?? skill) : null; }, stats: () => ({ views: views.size, geos: geos.size, inst: mesh.instanceCount, vCap, iCap }),
    get cold() { return cold.length; }, dispose() { for (const f of off) f(); clearTimeout(warmT); cold.length = 0; stop(); mesh.dispose(); mat.dispose(); glow.dispose(); blob.dispose(); },
  };
}
