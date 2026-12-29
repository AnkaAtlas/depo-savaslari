// Oyuncu denetimi: klavye + imleç kilidi (ya da sürükleme), kaydırmalı çarpışma, üçüncü/birinci şahıs kamera, araçta sürüş ve takip kamerası.
import * as THREE from 'three';
import { MOVE, NET, ANIM } from '../../../shared/constants.js';
import { BOUNDS } from '../../../shared/layout.js';
import { placeDrive, shore, step } from '../../../shared/drive.js';
import { groundY } from './town.js';

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
export const typing = () => { const e = document.activeElement; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable); };
const ZIPLA = 6.1, YERCEKIMI = 15; // m/sn, m/sn²
const PI2 = Math.PI * 2, wrap = (a) => { a %= PI2; return a > Math.PI ? a - PI2 : a < -Math.PI ? a + PI2 : a; };

// onInteract: E, onRecover: arabada R. setSolids(f): araçların yürüyeni itmesi (vehicles.js verir)
export function createPlayer({ canvas, camera, colliders, bus, net, onInteract, onRecover }) {
  const s = { x: 0, y: 0, z: 0, yaw: 0, pitch: -0.12, bodyYaw: 0, speed: 0, anim: 0, view: 'third', dist: 3.9, hidden: false, active: false, focus: false, placed: false, locked: false };
  const key = { f: 0, b: 0, l: 0, r: 0, run: 0, hand: 0 }; let car = null, solids = null, vy = 0, baseFov = 65; let sens = 1, curDist = 3.9, vx = 0, vz = 0, bob = 0, viewK = 1, drag = null, dragMoved = 0, lockFail = 0; const off = [];
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
  const clear = () => { key.f = key.b = key.l = key.r = key.run = key.hand = 0; };
  const free = () => s.active && !s.focus;
  function requestLock() { if (!s.active || document.pointerLockElement === canvas || !canvas.requestPointerLock) return; try { const p = canvas.requestPointerLock(); p?.catch?.(() => { lockFail++; }); } catch { lockFail++; } }
  function look(dx, dy, k) { if (car) { chase.off = wrap(chase.off - dx * k * sens); chase.offP = Math.max(-0.5, Math.min(0.75, chase.offP + dy * k * sens)); chase.idle = 0; return; } s.yaw = wrap(s.yaw - dx * k * sens); s.pitch = Math.max(-1.35, Math.min(1.2, s.pitch - dy * k * sens)); }

  on(window, 'keydown', (e) => {
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return; const k = KEYS[e.code];
    if (!free()) return; if (k) { key[k] = 1; if (e.code.startsWith('Arrow')) e.preventDefault(); return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') key.run = 1; else if (e.code === 'Space') { key.hand = 1; e.preventDefault(); } else if (e.code === 'KeyR' && car && !e.repeat) onRecover?.(); else if (e.code === 'KeyV' && !e.repeat) { if (car) chase.mode = (chase.mode + 1) % 3; else setView(s.view === 'third' ? 'first' : 'third'); } else if (e.code === 'KeyE' && !e.repeat) onInteract();
  });
  on(window, 'keyup', (e) => { const k = KEYS[e.code]; if (k) key[k] = 0; if (e.code === 'Space') key.hand = 0; if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') key.run = 0; });
  on(window, 'blur', () => { clear(); drag = null; });
  // Gizli sekmede kare döngüsü durur: ötekiler bizi yerinde koşarken görmesin
  on(document, 'visibilitychange', () => { if (!document.hidden || !s.active || !s.placed) return; clear(); vx = vz = 0; s.speed = 0; s.anim = 0; sent.t = 0; send(performance.now()); });
  on(canvas, 'pointerdown', (e) => { if (!free()) return; if (s.locked && e.button === 0 && !car) bus.emit('ates'); if (typing()) document.activeElement.blur(); drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; dragMoved = 0; if (!s.locked) { try { canvas.setPointerCapture(e.pointerId); } catch { /* yakalama yoksa sorun değil */ } if (e.button === 0) requestLock(); } });
  on(window, 'pointerup', () => { drag = null; });
  on(window, 'pointermove', (e) => { if (!free()) return; if (s.locked) { const mx = e.movementX, my = e.movementY; if (Math.abs(mx) < 400 && Math.abs(my) < 400) look(mx, my, 0.0022); } else if (drag && e.pointerId === drag.id) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; dragMoved += Math.abs(dx) + Math.abs(dy); look(dx, dy, 0.0045); } });
  on(canvas, 'wheel', (e) => { if (!free()) return; e.preventDefault(); const d = Math.sign(e.deltaY); if (car) { chase.zoom = Math.max(0.65, Math.min(1.8, chase.zoom * (d > 0 ? 1.1 : 1 / 1.1))); return; } if (s.view === 'first') { if (d > 0) { setView('third'); s.dist = 2; } return; } s.dist = Math.max(1.6, Math.min(8, s.dist * (d > 0 ? 1.13 : 1 / 1.13))); if (d < 0 && s.dist <= 1.62) setView('first'); }, { passive: false });
  on(canvas, 'contextmenu', (e) => e.preventDefault());
  on(document, 'pointerlockchange', () => { s.locked = document.pointerLockElement === canvas; drag = null; if (!s.locked) clear(); bus.emit('lock', { locked: s.locked }); });
  on(document, 'pointerlockerror', () => { lockFail++; bus.emit('lock', { locked: false }); });

  function setView(v) { if (v !== 'first' && v !== 'third') return; if (v === s.view) return; s.view = v; if (v === 'third' && s.dist < 1.8) s.dist = 3; }
  function setFocus(f) { s.focus = !!f; if (s.focus) { clear(); drag = null; if (document.pointerLockElement === canvas) document.exitPointerLock(); } }
  function place(pos, r, faceCam = r) { if (koltuk && pos !== koltuk.pos) koltuk = null; s.x = pos[0]; s.z = pos[2]; s.y = vy = 0; s.bodyYaw = r; s.yaw = wrap(faceCam); s.pitch = -0.1; vx = vz = 0; s.placed = true; curDist = Math.min(curDist, 2.5); sent.t = 0; if (car) { placeDrive(car.st, s.x, s.z, r); chase.yaw = r; chase.off = chase.offP = 0; } }

  const sent = { x: 1e9, y: 0, z: 0, r: 0, a: -1, t: 0 };
  function send(now) {
    const every = 1000 / NET.posHz; if (now - sent.t < every) return; const x = Math.round(s.x * 100) / 100, z = Math.round(s.z * 100) / 100, r = Math.round(wrap(s.bodyYaw) * 100) / 100, a = s.anim, y = car ? 0 : Math.round(s.y * 100) / 100; if (x === sent.x && y === sent.y && z === sent.z && a === sent.a && Math.abs(wrap(r - sent.r)) < 0.03) return;
    sent.x = x; sent.y = y; sent.z = z; sent.r = r; sent.a = a; if (!car) { sent.t = now; net.send('pos', { p: [x, y, z], r, a }); return; }
    // Arabada tam 12 Hz: konum kareye değil adımın anına taşınır, öteki istemciler eşit aralıklı noktalar alır
    const over = Math.min(now - sent.t - every, every), k = sent.t ? over / 1000 : 0; sent.t = sent.t ? now - over : now; net.send('pos', { p: [Math.round((s.x - car.st.vx * k) * 1000) / 1000, 0, Math.round((s.z - car.st.vz * k) * 1000) / 1000], r: Math.round(wrap(s.bodyYaw - car.st.w * k) * 1000) / 1000, a });
  }

  // Son konum yolda reddedildiyse (ağ takılması) ve duruyorsak sunucu eski yerde sanır: fark sürerse yeniden gönder
  const resend = () => { sent.x = 1e9; }; let lost = 0;
  function reconcile(now, p) {
    // Arabada: sunucudaki yer uzun süre yetişemiyorsa (konum reddedildi) araba sunucunun bildiği yere döner
    if (car) { if (Math.hypot(p[0] - s.x, p[2] - s.z) < 16 + Math.abs(car.st.speed) * (0.8 + (net.rtt || 0) / 1000)) lost = 0; else if (!lost) lost = now; else if (now - lost > 2500) { lost = 0; place([p[0], 0, p[2]], car.st.r); } return; }
    if (s.active && s.placed && sent.x !== 1e9 && now - sent.t > 1000 && Math.hypot(p[0] - s.x, p[2] - s.z) > 0.6) resend(); }

  // Su ve araçlar yürüyeni iter
  function keepOut() { const w = shore(s.x, s.z, MOVE.radius, true); if (w) { s.x = w[0]; s.z = w[1]; } solids?.(s); }

  const pivot = new THREE.Vector3(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  // Masaya oturma: yerinde durur, yalnız bakar
  let koltuk = null; function sit(k) { koltuk = k; vx = vz = 0; if (k) { place(k.pos, k.r); s.anim = ANIM.sit; s.speed = 0; } }
  function update(dt, now, emoteId) {
    if (car) { drive(dt, now); return; } if (koltuk) { s.anim = ANIM.sit; s.speed = 0; s.bodyYaw = koltuk.r; if (s.active && s.placed) send(now); return; } const ok = free(); let mx = 0, mz = 0; if (ok) { const f = key.f - key.b, r = key.r - key.l; if (f || r) { const sy = Math.sin(s.yaw), cy = Math.cos(s.yaw); mx = sy * f - cy * r; mz = cy * f + sy * r; const l = Math.hypot(mx, mz); mx /= l; mz /= l; } }
    const max = (key.run ? MOVE.run : MOVE.walk), k = 1 - Math.exp(-dt * (mx || mz ? 14 : 18)); vx += (mx * max - vx) * k; vz += (mz * max - vz) * k; if (!mx && !mz && Math.hypot(vx, vz) < 0.05) vx = vz = 0;
    const ox = s.x, oz = s.z, dist = Math.hypot(vx, vz) * dt; if (dist > 0) { const n = Math.ceil(dist / (MOVE.radius * 0.6)); for (let i = 0; i < n; i++) { const o = colliders.resolve(s.x + vx * dt / n, s.z + vz * dt / n, MOVE.radius, false, s.y); s.x = o.x; s.z = o.z; keepOut(); } s.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, s.x)); s.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, s.z)); }
    else if (s.active) { const o = colliders.resolve(s.x, s.z, MOVE.radius, false, s.y); s.x = o.x; s.z = o.z; keepOut(); }
    // Zıplama: Boşluk, yalnız bir şeye basarken. Yaklaşık 1,2 m; kasa, banko, siper gibi alçak şeylerin üstüne çıkılır
    const taban = colliders.zemin(s.x, s.z, s.y); if (ok && key.hand && s.y <= taban + 0.01 && vy <= 0) vy = ZIPLA;
    if (vy || s.y > taban) { s.y += vy * dt - YERCEKIMI * dt * dt / 2; vy -= YERCEKIMI * dt; if (vy <= 0 && s.y <= taban) { s.y = taban; vy = 0; } }
    const real = dt > 0 ? Math.hypot(s.x - ox, s.z - oz) / dt : 0; s.speed = real; s.anim = real > (MOVE.walk + MOVE.run) / 2 ? ANIM.run : real > 0.35 ? ANIM.walk : emoteId || ANIM.idle;
    if (s.view === 'first') s.bodyYaw = s.yaw; else if (mx || mz) s.bodyYaw = wrap(s.bodyYaw + wrap(Math.atan2(mx, mz) - s.bodyYaw) * Math.min(1, dt * 12));
    if (s.active && s.placed) send(now);

    // Kamera
    const gy = groundY(s.x, s.z) + s.y, fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), rx = -fz, rz = fx; viewK += ((s.view === 'third' ? 1 : 0) - viewK) * Math.min(1, dt * 14); if (viewK < 0.02) viewK = 0;
    bob += real * dt * 2.1; const hy = gy + MOVE.eye, side = 0.42 * viewK * Math.min(1, s.dist / 3); const sf = colliders.ray(s.x, hy, s.z, s.x + rx * (side + 0.25), hy, s.z + rz * (side + 0.25)), sd = Math.max(0, Math.min(side, sf * (side + 0.25) - 0.25));
    pivot.set(s.x + rx * sd, hy + (viewK ? 0.12 * viewK : Math.sin(bob * 2) * 0.012 * Math.min(1, real / 3)), s.z + rz * sd); const want = s.dist * viewK;
    let lim = want; if (want > 0.05) { const bx = pivot.x - fx * cp * want, by = pivot.y - sp * want, bz = pivot.z - fz * cp * want; lim = Math.min(want, colliders.ray(pivot.x, pivot.y, pivot.z, bx, by, bz, 0.2) * want); if (sp > 0.02) lim = Math.min(lim, Math.max(0.3, (pivot.y - gy - 0.18) / sp)); }
    curDist = lim < curDist ? lim : curDist + (lim - curDist) * Math.min(1, dt * 6); camera.position.set(pivot.x - fx * cp * curDist, pivot.y - sp * curDist, pivot.z - fz * cp * curDist); s.hidden = curDist < 0.75;
    if (viewK === 0) { camera.position.x += fx * 0.12; camera.position.z += fz * 0.12; } camera.quaternion.setFromEuler(eul.set(s.pitch, s.yaw + Math.PI, 0));
  }

  // ---- Araba ---- chase: yaw kamera yönü, off/offP fareyle bakış payı, mode 0 yakın, 1 uzak, 2 kaput
  const chase = { yaw: 0, off: 0, offP: 0, idle: 9, mode: 0, zoom: 1, dist: 6, pull: 0, shake: 0, fov: 65 }, input = { gas: 0, brake: 0, steer: 0, hand: 0, ground: 1 };
  // c: {id, st (drive.js durumu), spec, solve, ground(x, z), height, hood: [y, z], auto?, frozen?}
  function startDrive(c) { car = c; s.car = c; chase.yaw = c.st.r; chase.off = chase.offP = 0; chase.idle = 9; chase.dist = 3; chase.fov = camera.fov; lost = 0; vx = vz = 0; key.f = key.b = 0; }
  function stopDrive(pos, r) { if (!car) return; car = s.car = null; s.hood = false; camera.fov = baseFov; camera.updateProjectionMatrix(); s.hidden = false; lost = 0; if (pos) place(pos, r); s.dist = Math.max(2.4, s.dist); curDist = 1.2; }
  function drive(dt, now) {
    const st = car.st, c = car, L = c.spec.size[2], g = c.ground(st.x, st.z), k = (r) => 1 - Math.exp(-dt * r);
    if (c.auto && free()) Object.assign(input, c.auto(st, c.spec)); else if (free() && !c.frozen) { input.gas = key.f; input.brake = key.b; input.steer = key.r - key.l; input.hand = key.hand; }
    else { input.gas = 0; input.steer = 0; input.brake = st.speed > 0.6 ? 0.7 : 0; input.hand = Math.abs(st.speed) <= 0.6 ? 1 : 0; } // pencere açık ya da iniliyor: kendiliğinden durur
    input.ground = g; c.input = input; step(st, input, c.spec, dt, c.solve);
    const v = Math.hypot(st.vx, st.vz); s.x = st.px; s.z = st.pz; s.y = 0; s.bodyYaw = s.yaw = wrap(st.pr); s.pitch = -0.1; s.speed = v; s.anim = ANIM.drive; s.hidden = true; if (s.active && s.placed) send(now);

    // Takip kamerası: yönü arabayla hız yönü arasında yumuşak izler; hızla geri çekilir, açılır ve titrer
    const hood = s.hood = chase.mode === 2, far = chase.mode === 1; chase.idle += dt; if (chase.idle > 1.6 && v > 2.5) { chase.off *= 1 - k(3); chase.offP *= 1 - k(3); }
    let aim = st.pr; if (!hood && st.speed > 4) aim += wrap(Math.atan2(st.vx, st.vz) - st.pr) * 0.4; chase.yaw = hood ? st.pr : wrap(chase.yaw + wrap(aim - chase.yaw) * k(4.4 + v * 0.07));
    const wide = Math.min(15, v * 0.3), fov = Math.min(100, baseFov + (hood ? wide * 0.6 : wide)); chase.fov += (fov - chase.fov) * k(3.5); if (Math.abs(camera.fov - chase.fov) > 0.02) { camera.fov = chase.fov; camera.updateProjectionMatrix(); }
    c.jolt = (c.jolt || 0) * Math.exp(-dt * 7); chase.shake += ((g < 0.8 ? Math.min(1, v / 14) * (1 - g) * 0.05 : Math.min(1, v / 60) ** 3 * 0.012) + c.jolt - chase.shake) * k(9); const t = now / 1000, sx = Math.sin(t * 41) * chase.shake, sy = Math.sin(t * 53 + 1) * chase.shake;
    const gy = groundY(s.x, s.z), yaw = chase.yaw + chase.off, fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (hood) { camera.position.set(s.x + Math.sin(st.pr) * c.hood[1], gy + c.hood[0] + sy, s.z + Math.cos(st.pr) * c.hood[1]); camera.quaternion.setFromEuler(eul.set(-0.05 - chase.offP + sy * 0.3, yaw + Math.PI, 0)); return; }
    chase.pull += (Math.max(-0.5, Math.min(0.9, st.lon * 0.05)) - chase.pull) * k(3); const pitch = (far ? -0.2 : -0.15) - chase.offP, cp = Math.cos(pitch), sp = Math.sin(pitch), want = ((far ? L * 1.05 + 4.6 : L * 0.72 + 2.7) + chase.pull) * chase.zoom;
    pivot.set(s.x, gy + c.height * 0.72 + (far ? 0.75 : 0.5), s.z); let lim = Math.min(want, colliders.ray(pivot.x, pivot.y, pivot.z, pivot.x - fx * cp * want, pivot.y - sp * want, pivot.z - fz * cp * want, 0.25) * want); if (sp > 0.02) lim = Math.min(lim, Math.max(0.5, (pivot.y - gy - 0.3) / sp));
    chase.dist = lim < chase.dist ? lim : chase.dist + (lim - chase.dist) * k(5); camera.position.set(pivot.x - fx * cp * chase.dist + sx, Math.max(gy + 0.35, pivot.y - sp * chase.dist) + sy, pivot.z - fz * cp * chase.dist); camera.quaternion.setFromEuler(eul.set(pitch, yaw + Math.PI, 0));
  }
  return { s, sit, get oturuyor() { return !!koltuk; }, chase, startDrive, stopDrive, setSolids(f) { solids = f; }, setFov(v) { baseFov = v; if (!car) { camera.fov = v; camera.updateProjectionMatrix(); } }, update, place, resend, reconcile, setView, setFocus, requestLock, setSens: (v) => { sens = v; }, get lockFail() { return lockFail; }, setActive(a) { s.active = a; if (!a) clear(); }, key, dispose() { for (const f of off) f(); if (document.pointerLockElement === canvas) document.exitPointerLock(); } };
}
