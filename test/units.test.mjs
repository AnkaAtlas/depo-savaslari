import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, createItem } from '../server/core.js';
import { createRng } from '../server/rng.js';
import { layoutUnit, rollContents, rollMult } from '../server/units.js';
import { ITEMS, ITEM_BY_ID } from '../shared/catalog.js';
import { UNIT } from '../shared/layout.js';

const EPS = 1e-3;
const corners = (o) => { const c = Math.cos(o.r), s = Math.sin(o.r), w = o.dims[0] / 2, d = o.dims[2] / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [o.pos[0] + x * c + z * s, o.pos[2] - x * s + z * c]); };
// Ayıran eksen testi (yatay) + düşey aralık
function overlap(a, b) {
  if (a.pos[1] + a.dims[1] <= b.pos[1] + EPS || b.pos[1] + b.dims[1] <= a.pos[1] + EPS) return false;
  const A = corners(a), B = corners(b);
  for (const r of [a.r, b.r]) for (const [ax, az] of [[Math.cos(r), -Math.sin(r)], [Math.sin(r), Math.cos(r)]]) {
    const pa = A.map(([x, z]) => x * ax + z * az), pb = B.map(([x, z]) => x * ax + z * az);
    if (Math.max(...pa) <= Math.min(...pb) + EPS || Math.max(...pb) <= Math.min(...pa) + EPS) return false;
  }
  return true;
}
const game = (seed) => createGame({ now: () => 0, rng: createRng(seed) });

test('yerleşim: çakışma yok, birimin içinde, ön sıra açık, örtülü bilgi yok', () => {
  const g = game(7); let stacked = 0;
  for (let n = 0; n < 1500; n++) {
    const { items } = rollContents(g, { kind: n % 4 ? 'normal' : 'gece', day: 1 + n % 5 });
    const { items: kept, view } = layoutUnit(g.rng, items);
    assert.equal(kept.length, items.length, 'içerik yerleşimde eksilmemeli'); assert.equal(view.length, kept.length);
    for (const o of view) {
      for (const [x, z] of corners(o)) assert.ok(Math.abs(x) <= UNIT.halfW - 0.2 && z <= -0.6 && z >= -UNIT.depth + 0.2, `birim dışı ${x} ${z}`);
      assert.ok(o.pos[1] + o.dims[1] <= UNIT.height - 0.5); if (o.pos[1] > 0) stacked++;
      if (o.cover) { assert.equal(o.def, null); assert.equal(o.cond, null); } else { assert.equal(o.def, kept[o.i].def); assert.deepEqual(o.dims, ITEM_BY_ID[o.def].dims); }
    }
    for (let i = 0; i < view.length; i++) for (let j = i + 1; j < view.length; j++) assert.ok(!overlap(view[i], view[j]), `çakışma ${JSON.stringify([view[i], view[j]])}`);
    const open = view.filter((o) => !o.cover), shut = view.filter((o) => o.cover);
    assert.ok(open.length >= 3 && shut.length >= 1);
    const ground = (l) => l.filter((o) => o.pos[1] === 0).map((o) => o.pos[2]);
    if (ground(open).length && ground(shut).length) assert.ok(Math.min(...ground(open)) > Math.max(...ground(shut)) - 1.2, 'açık sıra önde olmalı');
  }
  assert.ok(stacked > 1000, 'istif yapılmalı');
});

test('örtü ölçüsü eşyayı ele vermez: aynı örtüyü birçok eşya paylaşır', () => {
  const g = game(3), under = new Map();
  for (let n = 0; n < 400; n++) {
    const items = g.rng.shuffle(ITEMS).slice(0, 10).map((d) => createItem(g, d.id, 50)), { items: kept, view } = layoutUnit(g.rng, items);
    for (const o of view) if (o.cover) { const k = o.cover + o.dims; if (!under.has(k)) under.set(k, new Set()); under.get(k).add(kept[o.i].def); }
  }
  for (const [k, set] of under) assert.ok(set.size >= 4, `${k} yalnız ${[...set]} içeriyor`);
});

test('efsaneler 3. günden önce çıkmaz; çarpan dağılımı tasarımdaki gibi', () => {
  const g = game(11);
  for (let n = 0; n < 1500; n++) for (const it of rollContents(g, { kind: 'gece', day: 2 }).items) assert.ok(ITEM_BY_ID[it.def].base < 5000);
  const many = (id) => Array.from({ length: 20000 }, () => rollMult(g.rng, ITEM_BY_ID[id]));
  const share = (l, f) => l.filter(f).length / l.length;
  const common = many('komodin'), rare = many('gramofon'), legend = many('kraliyet_taci');
  assert.equal(share(common, (m) => m < 0.85), 0); assert.ok(Math.abs(share(common, (m) => m > 1.5) - 0.06) < 0.01);
  assert.ok(Math.abs(share(rare, (m) => m < 0.4) - 0.12) < 0.01); assert.ok(Math.max(...legend) <= 1.4);
});
