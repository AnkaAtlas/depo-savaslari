// Sürüş fiziği (saf): istemci her karede, testler ve madalya ayarı benzetimde kullanır.
// Yön kuralı layout.js ile aynı: ileri = (sin r, cos r), sağ = (-cos r, sin r). input: {gas 0-1, brake 0-1, steer -1 sol..1 sağ, hand, ground 0-1}
import { CARLOT, DEALER, PIER, PIT, ROADS, TRACK, TRACK_LINE, TRACK_LEN, WATER, trackAt, trackGrid } from './map.js';
export const STEP = 1 / 120;                                           // içerideki sabit alt adım: kare hızı sonucu değiştirmez
export const GROUND = { asfalt: 1, parke: 0.95, toprak: 0.72, cim: 0.45 }; // zemin katsayıları (input.ground)
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const POWER = 0.42;                                                    // azami hızın bu oranına kadar tam çekiş, sonra güç sınırı
const OFFROAD = { arazi: 0.7, kamyonet: 0.35, emektar: 0.15 };         // toprak ve çimen kaybının bu kadarını araç yutar
const GEARS = { Külüstür: 4, Günlük: 5, Klasik: 4, Lüks: 7, Spor: 6, Süper: 7, VIP: 7 }, SHIFT = { Külüstür: 0.34, Günlük: 0.24, Klasik: 0.28, Lüks: 0.12, Spor: 0.12, Süper: 0.05, VIP: 0.05 };
const YANAL = 2.1; // virajdaki tutuş payı: dar sokakta da dönülsün diye çekiş ve fren tutuşundan (pull) yüksek
const tuned = new Map();
// CARS satırından sürüş sabitleri: yanal tutuş (m/sn²), fren, direksiyon hızı, savrulma direnci
export function tune(spec) {
  let c = tuned.get(spec.id); if (c) return c; const g = spec.grip, n = GEARS[spec.cls] ?? 5;
  c = { a: spec.accel, top: spec.top, L: spec.size[2] * 0.6, lat: (3.4 + 15 * g ** 1.7) * YANAL, pull: 3.4 + 15 * g ** 1.7, brake: 5 + 14 * g ** 1.4, stiff: 8 + 12 * g, turn: 4.2 + 4.6 * g, yaw: 8 + 8 * g, align: 1.1 + 2.1 * g, lock: 0.62, rev: Math.min(9, spec.top * 0.3), gears: n, shift: SHIFT[spec.cls] ?? 0.2, soak: OFFROAD[spec.id] ?? 0 };
  c.red = Array.from({ length: n + 1 }, (_, i) => c.top * 1.04 * (i / n) ** 0.82); tuned.set(spec.id, c); return c;
}
export const createDrive = (x = 0, z = 0, r = 0) => ({ x, z, r, vx: 0, vz: 0, w: 0, steer: 0, acc: 0, speed: 0, gear: 1, cut: 0, rpm: 0, skid: 0, lon: 0, side: 0, px: x, pz: z, pr: r, braking: false });
export function placeDrive(s, x, z, r) { s.x = s.px = x; s.z = s.pz = z; s.r = s.pr = r; s.vx = s.vz = s.w = s.steer = s.acc = s.speed = s.skid = s.lon = s.side = s.cut = s.rpm = 0; s.gear = 1; s.braking = false; return s; }
function sub(s, i, c, h) {
  const sn = Math.sin(s.r), cs = Math.cos(s.r), vf = s.vx * sn + s.vz * cs, vl = s.vz * sn - s.vx * cs, v = Math.abs(vf);
  const g = 1 - (1 - (i.ground ?? 1)) * (1 - c.soak), hand = i.hand ? 1 : 0, gas = clamp(i.gas || 0, 0, 1), brake = clamp(i.brake || 0, 0, 1), mu = c.lat * (0.35 + 0.65 * g), mup = c.pull * (0.35 + 0.65 * g);
  // Direksiyon: tuş yumuşar, merkeze daha hızlı döner; hız arttıkça açı tutuşun biraz üstüne kadar sınırlanır
  const want = clamp(i.steer || 0, -1, 1), rate = c.turn * (want === 0 || want * s.steer < 0 ? 1.7 : 1) * h; s.steer += clamp(want - s.steer, -rate, rate);
  const lim = Math.min(c.lock, Math.atan(c.L * mu * (hand ? 1.7 : 1.16) / Math.max(1, v * v))), slip = Math.atan2(vl, Math.max(v, 3));
  let w = -vf * Math.tan(s.steer * lim) / c.L; w -= slip * c.align * (hand ? 0.3 : 1) * Math.min(1, v / 6); s.w += (w - s.w) * (1 - Math.exp(-c.yaw * h));
  // Boyuna: çekiş eğrisi, vites kesintisi, hava ve yuvarlanma direnci, fren, geri vites
  const u = v / c.top; let push = 0, stop = 0; s.braking = false;
  if (vf >= 0) { while (s.gear < c.gears && v > c.red[s.gear]) { s.gear++; if (gas > 0.2) s.cut = c.shift; } while (s.gear > 1 && v < c.red[s.gear - 1] * 0.82) s.gear--; } else s.gear = 1;
  if (s.cut > 0) s.cut -= h; const lo = s.gear > 1 ? c.red[s.gear - 1] * 0.6 : 0; s.rpm += (clamp(vf < -0.2 ? v / c.rev : (v - lo) / (c.red[s.gear] - lo), 0, 1) * 0.86 + gas * 0.14 - s.rpm) * (1 - Math.exp(-14 * h));
  if (gas) { if (vf < -0.4) stop = c.brake * gas; else push = c.a * gas * Math.min(1, POWER / Math.max(u, 0.01)) * (s.cut > 0 ? 0.12 : 1); }
  if (brake) { if (vf > 0.4) { stop = Math.max(stop, c.brake * brake); s.braking = true; } else if (!gas) push = -c.a * 0.75 * brake * Math.max(0, 1 - (v / c.rev) ** 2); }
  const grab = mup * 1.06, spin = Math.abs(push) > grab; if (spin) push = Math.sign(push) * grab;
  if (hand) { stop += 5.5 * (0.4 + 0.6 * g); s.braking = true; } stop = Math.min(stop * (0.45 + 0.55 * g), grab * 1.15);
  stop += c.a * POWER * u * u * u + 0.22 + (gas ? 0 : 0.35 + c.a * 0.07) + (1 - g) * (1.4 + 0.46 * v);
  let ax = push - Math.sign(vf) * Math.min(stop, v / h); if (!push && v < 0.12 && Math.abs(vl) < 0.12) { s.vx = s.vz = s.w = 0; ax = 0; }
  // Yanal: lastik kaymayı söndürür, tutuş sınırına kadar; el freni ve sert gaz arka tutuşu düşürür
  const room = mu * (hand ? 0.42 : 1 - 0.22 * Math.min(1, Math.abs(push) / grab) * Math.min(1, Math.abs(s.steer) * 1.4)), need = vl * c.stiff, al = -clamp(need, -room, room);
  s.vx += (ax * sn - al * cs) * h; s.vz += (ax * cs + al * sn) * h; s.x += s.vx * h; s.z += s.vz * h; s.r += s.w * h;
  const over = Math.max(Math.abs(need) / room - 1, 0) * 0.9 + (hand && v > 3 ? 0.55 : 0) + (spin && v < 9 ? 0.5 : 0) + (brake > 0.9 && vf > 9 ? 0.25 : 0);
  s.skid += (clamp(over, 0, 1) * Math.min(1, Math.hypot(vf, vl) / 4) - s.skid) * (1 - Math.exp(-12 * h)); s.lon += (ax - s.lon) * (1 - Math.exp(-9 * h)); s.side += (s.w * vf - s.side) * (1 - Math.exp(-9 * h)); s.speed = vf;
}
// dt boyunca ilerletir. solve(s): her alt adımdan sonra çarpışma çözümü (isteğe bağlı). px, pz, pr: çizilecek konum (artan süre kadar ileri taşınmış)
export function step(s, input, spec, dt, solve) {
  const c = tune(spec); s.acc += Math.min(0.25, dt); while (s.acc >= STEP - 1e-9) { s.acc -= STEP; sub(s, input, c, STEP); solve?.(s); }
  s.px = s.x + s.vx * s.acc; s.pz = s.z + s.vz * s.acc; s.pr = s.r + s.w * s.acc; return s;
}
// Engele çarpma: (nx, nz) engelden dışarı birim normal, (ox, oz) temas noktasının araca göre yeri. Dönüş: çarpma hızı (m/sn)
export function bump(s, nx, nz, ox = 0, oz = 0) {
  const vn = s.vx * nx + s.vz * nz; if (vn >= 0) return 0; const hit = -vn, back = 1 + (hit > 2 ? 0.28 : 0), tx = s.vx - vn * nx, tz = s.vz - vn * nz, keep = 1 - Math.min(0.3, hit * 0.022);
  s.vx = tx * keep + nx * hit * (back - 1); s.vz = tz * keep + nz * hit * (back - 1); s.w += clamp((oz * nx - ox * nz) * hit * 0.16, -2.2, 2.2); return hit;
}
// ---- Harita üstünde: zemin katsayısı ve su kıyısı ----
const PAVED = [[-50, -31, 54, 31], [54, -42, 101, -27], [54, -13, 98, 13], [DEALER.x0 - 6, DEALER.z0, DEALER.x1 + 5, -6], [CARLOT.x0 - 4, 6, CARLOT.x1 + 2, CARLOT.z1], [PIT.x - 16, -86, PIT.x + 16, PIT.z + 12], ];
const SEGS = ROADS.flatMap((r) => r.pts.slice(r.closed ? 0 : 1).map((b, i) => { const a = r.closed ? r.pts[(i + r.pts.length - 1) % r.pts.length] : r.pts[i], w = r.half + r.walk + 0.4; return { a, dx: b[0] - a[0], dz: b[1] - a[1], w, k: r.kind === 'toprak' ? GROUND.toprak : r.kind === 'asfalt' ? 1 : GROUND.parke, x0: Math.min(a[0], b[0]) - w, x1: Math.max(a[0], b[0]) + w, z0: Math.min(a[1], b[1]) - w, z1: Math.max(a[1], b[1]) + w }; }));
export function groundAt(x, z) {
  if (z < -80 && z > -214 && x > -106 && x < 120 && trackAt(x, z).d <= TRACK.half + 0.8) return 1; let best = GROUND.cim;
  for (const s of SEGS) { if (s.k <= best || x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue; const t = clamp(((x - s.a[0]) * s.dx + (z - s.a[1]) * s.dz) / (s.dx * s.dx + s.dz * s.dz), 0, 1); if (Math.hypot(x - s.a[0] - s.dx * t, z - s.a[1] - s.dz * t) <= s.w) best = s.k; }
  if (best < GROUND.parke) for (const [x0, z0, x1, z1] of PAVED) if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return GROUND.parke; return best;
}
// Suya giren daireyi kıyıya iter; değilse null. pier: iskelede yürünür (araba giremez)
export function shore(x, z, r, pier = false) {
  const S = WATER.sea, L = WATER.lake; if (x > S.x0 - r && z > S.z0 - r && z < S.z1 + r) {
    if (pier && x <= PIER.x1 - r && z >= PIER.z0 + r && z <= PIER.z1 - r) return null; const out = [[S.x0 - r, z], [x, S.z0 - r], [x, S.z1 + r]]; if (pier && x > S.x0 - r) out.push([Math.min(x, PIER.x1 - r), clamp(z, PIER.z0 + r, PIER.z1 - r)]);
    return out.reduce((a, b) => Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a);
  }
  const u = (x - L.x) / (L.rx + r), v = (z - L.z) / (L.rz + r), d = Math.hypot(u, v); return d < 1 ? [L.x + (d ? u / d : 1) * (L.rx + r), L.z + (d ? v / d : 0) * (L.rz + r)] : null;
}
// ---- Sanal sürücü: madalya ayarı, testler ve debug.auto kullanır ----
// skill: use pistin orta çizgiden sapma payı (m), push tutuşun kullanılan oranı
export const SKILLS = { temiz: { use: 0, push: 0.8 }, iyi: { use: 3, push: 0.9 }, usta: { use: 4.6, push: 0.97 } };
const lines = new Map();
export function racingLine(use) {
  let L = lines.get(use); if (L) return L; const N = TRACK_LINE.length, P = TRACK_LINE.map((p) => [p.x, p.z]);
  if (use) for (let k = 0; k < 900; k++) for (let i = 0; i < N; i++) { const a = P[(i + N - 4) % N], b = P[(i + 4) % N], c = TRACK_LINE[i]; let x = P[i][0] * 0.4 + (a[0] + b[0]) * 0.3, z = P[i][1] * 0.4 + (a[1] + b[1]) * 0.3; const o = clamp((z - c.z) * c.tx - (x - c.x) * c.tz, -use, use); P[i][0] = c.x - c.tz * o; P[i][1] = c.z + c.tx * o; }
  const O = 5; L = P.map(([x, z], i) => { const a = P[(i + N - O) % N], b = P[(i + O) % N], A = Math.hypot(x - a[0], z - a[1]), B = Math.hypot(b[0] - x, b[1] - z), C = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x, z, k: Math.abs(2 * ((x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0])) / (A * B * C || 1)), d: Math.hypot(P[(i + 1) % N][0] - x, P[(i + 1) % N][1] - z) }; });
  lines.set(use, L); return L;
}
const plans = new Map();
function plan(spec, skill) { // her örnekte güvenli hız: viraj sınırı + geriye doğru fren mesafesi
  const key = spec.id + skill.use + '|' + skill.push; let v = plans.get(key); if (v) return v; const c = tune(spec), L = racingLine(skill.use), N = L.length; v = L.map((p) => Math.min(c.top, Math.sqrt(c.lat * skill.push / Math.max(p.k, 1e-4))));
  for (let i = 2 * N; i > 0; i--) { const a = (i - 1) % N, b = i % N; v[a] = Math.min(v[a], Math.sqrt(v[b] ** 2 + 2 * c.brake * 0.78 * skill.push * L[a].d)); } plans.set(key, v); return v;
}
export function autoDrive(s, spec, skill = SKILLS.iyi) {
  const c = tune(spec), L = racingLine(skill.use), V = plan(spec, skill), N = L.length, v = Math.max(0, s.speed), i = trackAt(s.x, s.z).i; let j = i, left = 4.5 + v * 0.34; while (left > 0) { left -= L[j].d; j = (j + 1) % N; }
  let err = Math.atan2(L[j].x - s.x, L[j].z - s.z) - s.r; err = Math.atan2(Math.sin(err), Math.cos(err)); const D = Math.hypot(L[j].x - s.x, L[j].z - s.z), ang = -Math.atan(2 * c.L * Math.sin(err) / D), lim = Math.min(c.lock, Math.atan(c.L * c.lat * 1.16 / Math.max(1, v * v)));
  const want = V[(i + 1 + Math.round(v * 0.05)) % N], over = v - want; return { gas: over < 0 ? Math.min(1, 0.25 - over * 0.8) : 0, brake: over > 0.4 ? Math.min(1, over * 0.5) : 0, steer: clamp(ang / lim, -1, 1), hand: 0, ground: 1 };
}
// Bir arabanın tur süreleri (ms): durarak kalkışlı ilk tur ve uçan ikinci tur. off: orta çizgiden en büyük sapma
export function lapSim(spec, skill = SKILLS.temiz, dt = 1 / 60) {
  const g = trackGrid(0), s = createDrive(g.pos[0], g.pos[2], g.r), laps = []; let last = trackAt(s.x, s.z).s, t = 0, from = -1, off = 0, top = 0;
  while (laps.length < 2 && t < 400) { const x = s.x, z = s.z; step(s, autoDrive(s, spec, skill), spec, dt); t += dt; const p = trackAt(s.x, s.z); off = Math.max(off, p.d); top = Math.max(top, s.speed); if (last > TRACK_LEN * 0.9 && p.s < TRACK_LEN * 0.1) { const G = TRACK_LINE[0], a = (x - G.x) * G.tx + (z - G.z) * G.tz, b = (s.x - G.x) * G.tx + (s.z - G.z) * G.tz, at = t - dt * (b > a ? Math.max(0, Math.min(1, b / (b - a))) : 0); if (from >= 0) laps.push(Math.round((at - from) * 1000)); from = at; } last = p.s; }
  return { id: spec.id, first: laps[0] ?? null, fly: laps[1] ?? null, off, top, clean: laps.length === 2 && off <= TRACK.half };
}
