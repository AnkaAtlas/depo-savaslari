// Sürüş fiziği: kare hızından bağımsızlık, araba farkı, fren, drift, zemin, çarpma ve tur süreleri.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARS, CAR_BY_ID, MEDALS } from '../shared/cars.js';
import { autoDrive, bump, createDrive, GROUND, groundAt, lapSim, placeDrive, shore, SKILLS, step, tune } from '../shared/drive.js';
import { DEALER, PIER, PLACES, ROADS, TRACK_LINE } from '../shared/map.js';

const run = (spec, sec, input, s = createDrive(), dt = 1 / 60) => { for (let t = 0; t < sec - 1e-9; t += dt) step(s, typeof input === 'function' ? input(t, s) : input, spec, dt); return s; };
const vel = (s) => Math.hypot(s.vx, s.vz);

test('kare hızı sonucu değiştirmez (1/20 ile 1/240 arası)', () => {
  // Tuşlar 0,1 sn'lik adımlarla değişir: her dt aynı girdi dizisini görür
  const plan = (t) => { const k = Math.floor(t * 10 + 1e-6); return { gas: k < 40 ? 1 : 0.4, brake: k > 55 && k < 62 ? 1 : 0, steer: k > 20 && k < 34 ? 1 : k > 44 && k < 52 ? -1 : 0, hand: k > 64 && k < 70, ground: 1 }; };
  for (const id of ['minik', 'kas', 'hiper']) {
    const spec = CAR_BY_ID[id], ref = run(spec, 9, plan, createDrive(), 1 / 120);
    for (const dt of [1 / 20, 1 / 30, 1 / 60, 1 / 240]) { const s = run(spec, 9, plan, createDrive(), dt); assert.ok(Math.hypot(s.px - ref.px, s.pz - ref.pz) < 0.4, `${id} dt ${dt}: ${Math.hypot(s.px - ref.px, s.pz - ref.pz)}`); assert.ok(Math.abs(s.pr - ref.pr) < 0.03); }
  }
});

test('hızlanma: azami hıza yaklaşır, aşmaz; pahalı araba daha çabuk', () => {
  let prev = 0; for (const id of ['minik', 'aile', 'sporhb', 'super', 'hiper']) { const spec = CAR_BY_ID[id], two = run(spec, 2, { gas: 1 }); assert.ok(two.speed > prev, id); prev = two.speed; const s = run(spec, 60, { gas: 1 }); assert.ok(s.speed > spec.top * 0.93 && s.speed <= spec.top * 1.001, `${id}: ${s.speed} / ${spec.top}`); assert.ok(Math.abs(s.x) < 1e-6 && s.gear === tune(spec).gears); }
});

test('fren durdurur, geri vites sınırlıdır, bırakınca araba kendiliğinden durur', () => {
  for (const spec of CARS) {
    const s = run(spec, 6, { gas: 1 }), v = s.speed, z = s.z; run(spec, 6, (_, q) => ({ brake: q.speed > 0.5 ? 1 : 0 }), s); assert.ok(vel(s) < 0.6 && s.z - z < v * v / 8 + 6, `${spec.id} fren ${s.z - z}`);
    const b = run(spec, 5, { brake: 1 }); assert.ok(b.speed < -2 && b.speed > -9.5, `${spec.id} geri ${b.speed}`); const c = run(spec, 25, {}, run(spec, 3, { gas: 1 })); assert.equal(vel(c), 0);
  }
});

test('ucuz ile pahalı araba farkı ilk virajda hissedilir', () => {
  const turn = (id) => { const s = createDrive(); s.vz = s.speed = 20; run(CAR_BY_ID[id], 1.2, { gas: 0.5, steer: 1 }, s); return { ang: Math.atan2(-s.vx, s.vz), side: -s.x }; };
  const a = turn('emektar'), b = turn('hiper'); assert.ok(a.ang > 0 && b.ang > a.ang * 1.7, `${a.ang} ${b.ang}`); assert.ok(b.side > a.side * 1.4);
});

test('sağa kırınca sağa döner; geri giderken ters döner', () => {
  const s = run(CAR_BY_ID.aile, 3, { gas: 1, steer: 1 }); assert.ok(s.r < -0.5 && s.x < 0); const b = run(CAR_BY_ID.aile, 3, { brake: 1, steer: 1 }); assert.ok(b.r > 0.2);
});

test('el freni arkayı savurur, bırakınca araba toparlanır', () => {
  const spec = CAR_BY_ID.kas, go = (hand) => { const s = createDrive(); s.vz = s.speed = 20; let slip = 0; run(spec, 1.1, (_, q) => { slip = Math.max(slip, Math.abs(Math.atan2(q.vz * Math.sin(q.r) - q.vx * Math.cos(q.r), Math.max(1, q.speed)))); return { gas: 0.3, steer: 1, hand }; }, s); return { s, slip }; };
  const dry = go(0), drift = go(1); assert.ok(drift.slip > 0.35 && drift.slip > dry.slip * 1.8, `${drift.slip} / ${dry.slip}`); assert.ok(drift.s.skid > 0.4);
  const s = run(spec, 1.6, { gas: 0.4 }, drift.s); assert.ok(Math.abs(s.vz * Math.sin(s.r) - s.vx * Math.cos(s.r)) < 0.6 && Math.abs(s.w) < 0.2);
});

test('asfalt dışı yavaşlatır; arazi aracı daha az etkilenir', () => {
  const top = (id, ground) => run(CAR_BY_ID[id], 40, { gas: 1, ground }).speed; for (const id of ['aile', 'hiper']) assert.ok(top(id, GROUND.cim) < top(id, 1) * 0.6 && top(id, GROUND.toprak) < top(id, 1) * 0.85, id);
  assert.ok(top('arazi', GROUND.cim) / top('arazi', 1) > top('aile', GROUND.cim) / top('aile', 1) * 1.3);
});

test('çarpma: hız kırılır, araba duvardan geri seker, çarpma hızı döner', () => {
  const s = createDrive(); s.vz = 18; assert.equal(Math.round(bump(s, 0, -1)), 18); assert.ok(s.vz < 0 && s.vz > -8); assert.equal(bump(s, 0, -1), 0);
  const t = createDrive(); t.vz = 20; t.vx = 4; bump(t, -1, 0); assert.ok(t.vz > 17 && t.vx <= 0, 'sıyırma hızın çoğunu korur');
  // Alt adımda çözüm: 72 m/sn'de bile ince duvarın içinden geçilmez
  const h = createDrive(); h.vz = 72; for (let i = 0; i < 40; i++) step(h, { gas: 1 }, CAR_BY_ID.hiper, 1 / 20, (q) => { if (q.z > 30 && q.z < 32) { q.z = 30; bump(q, 0, -1); } }); assert.ok(h.z <= 30.7);
});

test('uzun süreli rastgele sürüş kararlı kalır', () => {
  let n = 7; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
  for (const spec of CARS) { const s = createDrive(); let inp = {}; for (let i = 0; i < 1800; i++) { if (i % 12 === 0) inp = { gas: rnd() > 0.3 ? 1 : 0, brake: rnd() > 0.8 ? 1 : 0, steer: Math.round(rnd() * 2 - 1), hand: rnd() > 0.85, ground: rnd() > 0.8 ? 0.45 : 1 }; step(s, inp, spec, 1 / 20 + rnd() / 20); assert.ok(vel(s) <= spec.top * 1.02 && Number.isFinite(s.x + s.z + s.r + s.w) && Math.abs(s.w) < 6, spec.id); } }
  assert.deepEqual(placeDrive(run(CARS[3], 2, { gas: 1, steer: 1 }), 1, 2, 0.5), { ...createDrive(1, 2, 0.5) });
});

test('tur süreleri: her araba pistte kalır, madalyalar doğru sınıfa düşer', () => {
  const T = Object.fromEntries(CARS.map((c) => [c.id, { temiz: lapSim(c, SKILLS.temiz), iyi: lapSim(c, SKILLS.iyi) }])), [altin, gumus, bronz] = MEDALS.map((m) => m.ms);
  for (const c of CARS) { assert.ok(T[c.id].iyi.clean, c.id + ' pistten çıktı'); assert.ok(T[c.id].iyi.fly < T[c.id].temiz.fly); }
  for (const id of ['sehirli', 'aile', 'arazi']) assert.ok(T[id].temiz.fly < bronz && T[id].temiz.fly > gumus, id + ' temiz turu bronz'); for (const id of ['sporhb', 'luks', 'kas']) assert.ok(T[id].iyi.fly < gumus && T[id].iyi.fly > altin, id + ' iyi turu gümüş');
  for (const id of ['super', 'hiper']) assert.ok(T[id].iyi.fly < altin && T[id].temiz.fly > altin, id + ' altın ister iyi sürüş'); for (const id of ['minik', 'emektar', 'kamyonet']) assert.ok(T[id].temiz.fly > bronz, id);
  assert.ok(Math.abs(lapSim(CAR_BY_ID.aile, SKILLS.iyi, 1 / 20).fly - T.aile.iyi.fly) < 900); assert.ok(autoDrive(createDrive(14, -92, 1.57), CAR_BY_ID.aile).gas > 0);
});

test('zemin: yollar ve pist asfalt, patika toprak, kalanı çimen; su kıyıya iter, iskelede yalnız yürünür', () => {
  for (const p of TRACK_LINE) assert.equal(groundAt(p.x, p.z), 1); for (const r of ROADS) for (const [x, z] of r.pts) assert.equal(groundAt(x, z) >= (r.kind === 'toprak' ? GROUND.toprak : GROUND.parke), true, r.id);
  assert.equal(groundAt(-200, 150), GROUND.cim); assert.equal(groundAt(-190, -24), GROUND.toprak); assert.ok(groundAt(DEALER.door[0], DEALER.door[1]) >= GROUND.parke);
  assert.equal(shore(0, 0, 1), null); assert.equal(shore(260, 40, 0.32, true), null); assert.ok(shore(260, 40, 0.9)[0] < 246); assert.deepEqual(shore(260, 43, 0.32, true), [260, PIER.z1 - 0.32]); const g = shore(-214, 70, 0.3); assert.ok(Math.abs(((g[0] + 214) / 42.3) ** 2 + ((g[1] - 62) / 34.3) ** 2 - 1) < 1e-6);
  for (const k in PLACES) assert.equal(shore(PLACES[k].pos[0], PLACES[k].pos[2], 0.32), null, k);
});
