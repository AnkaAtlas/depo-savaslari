import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWorld, onune } from './harness.mjs';
import { createItem } from '../server/core.js';
import { loadConfig } from '../server/config.js';
import { createStore } from '../server/save.js';

const quiet = { error() {}, warn() {}, log() {} };
const tmp = (t) => { const d = mkdtempSync(path.join(os.tmpdir(), 'depo-test-')); t.after(() => rmSync(d, { recursive: true, force: true })); return d; };

test('kaydet/yükle: hesap, eşya, saat aynen döner; yarım kalan mezatta para iade', async (t) => {
  const dir = tmp(t), w = createWorld({ seed: 5 }), store = createStore(w.g, dir, quiet), a = await w.join('Ali');
  a.p.inv.push(createItem(w.g, 'gramofon', 70, 1.9)); a.p.slots[0] = { item: createItem(w.g, 'kanepe', 60), price: 450 }; a.p.upgrades.raf = 2; a.p.rep = 321;
  await a.ok('travel', { to: 'depo' }); w.g.queue.push('normal'); w.until(() => w.g.auction?.phase === 'bidding'); onune(a, w.g.auction); await a.ok('bid', { amount: 1500 }); assert.equal(a.p.reserved, 1500);
  await store.save(); assert.equal(w.g.dirty, false); assert.deepEqual(readdirSync(dir), ['save.json']);
  const w2 = createWorld({ seed: 6 }); assert.equal(createStore(w2.g, dir, quiet).load(), 'yüklendi'); const p = w2.g.players.get(a.id);
  assert.deepEqual([p.money, p.reserved, p.rep, p.upgrades.raf, p.shopName, p.online], [2500, 0, 321, 2, a.p.shopName, false]); assert.deepEqual(p.inv, a.p.inv); assert.deepEqual(p.slots, a.p.slots); assert.equal(w2.g.minute, w.g.minute); assert.equal(w2.g.auction, null); assert.equal(w2.g.seq.item, w.g.seq.item);
  const c = w2.client(); await c.ok('hello', { token: a.token }); assert.equal(c.last('welcome').me.money, 2500); const d = w2.client(); await d.ok('hello', { name: 'ali', pin: '1234' }).catch(() => assert.fail('PIN kayıttan sonra çalışmalı'));
});

test('değişiklik yoksa yazmaz, eşzamanlı kayıtlar dosyayı bozmaz, kapanış kaydı yazılır', async (t) => {
  const dir = tmp(t), w = createWorld(), store = createStore(w.g, dir, quiet); w.g.dirty = false; await store.save(); assert.equal(existsSync(store.file), false);
  await w.join('Ali'); await Promise.all(Array.from({ length: 8 }, () => store.save(true))); JSON.parse(readFileSync(store.file, 'utf8')); w.g.minute = 999; store.saveSync(); assert.equal(JSON.parse(readFileSync(store.file, 'utf8')).minute, 999); assert.deepEqual(readdirSync(dir), ['save.json']);
});

test('bozuk kayıt .bak olur, sunucu açılır; eski yedek ezilmez', async (t) => {
  const dir = tmp(t), file = path.join(dir, 'save.json');
  for (const [i, bad] of ['{yarım', '[]', 'null', '{"v":2,"players":[]}', '{"v":1,"players":[{"id":5}]}'].entries()) { writeFileSync(file, bad); const w = createWorld(); w.clock.t += i; assert.equal(createStore(w.g, dir, quiet).load(), 'bozuk'); assert.equal(w.g.players.size, 0); assert.equal(existsSync(file), false); w.step(500); }
  assert.equal(readFileSync(file + '.bak', 'utf8'), '{yarım'); assert.equal(readdirSync(dir).length, 5);
});

test('kayıttaki geçersiz alanlar süzülür', async (t) => {
  const dir = tmp(t), w = createWorld(); writeFileSync(path.join(dir, 'save.json'), JSON.stringify({ v: 1, minute: 'x', players: [{ id: 'p1', name: 'Ali', shopId: 2, money: -50, rep: 1e9, inv: [{ uid: 'i1', def: 'yok' }, null, { uid: 'i2', def: 'radyo', cond: 500 }], slots: { 25: { item: { uid: 'i3', def: 'radyo', cond: 5 }, price: 3 } }, upgrades: { raf: 99 } }] }));
  assert.equal(createStore(w.g, dir, quiet).load(), 'yüklendi'); const p = w.g.shops[2]; assert.deepEqual([p.money, p.rep, p.upgrades.raf, p.inv.length, p.inv[0].cond, p.slots[25].price], [0, 1000, 5, 1, 100, 3]); w.step(500);
});

test('config: oluşturulur, parola korunur, geçersiz alan varsayılana döner, ortam değişkeni geçersiz kılar', (t) => {
  const dir = tmp(t), load = (env = {}) => loadConfig({ env: { DATA_DIR: dir, ...env }, log: quiet }).config; const a = load(); assert.match(a.adminPassword, /^[a-z]+-[a-z]+-[a-z]+-\d{3}$/); assert.deepEqual([a.port, a.dayMult, a.maxPlayers], [3000, 1, 16]); assert.equal(load().adminPassword, a.adminPassword);
  const e = load({ PORT: '3105', ADMIN_PASSWORD: 'baska' }); assert.deepEqual([e.port, e.adminPassword], [3105, 'baska']); assert.throws(() => load({ PORT: 'abc' })); assert.equal(load().adminPassword, a.adminPassword);
  writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ port: 'x', adminPassword: 'uzun-parola', dayMult: 99, otoMezat: 'evet', maxPlayers: 4 })); const b = load(); assert.deepEqual([b.port, b.adminPassword, b.dayMult, b.maxPlayers, b.otoMezat], [3000, 'uzun-parola', 1, 4, true]);
  // Eski sürümün saat listesi ve 8 kişilik sınırı bir kez temizlenir
  const file = path.join(dir, 'config.json'); writeFileSync(file, JSON.stringify({ adminPassword: 'uzun-parola', auctionHours: [8, 11], maxPlayers: 8 })); assert.equal(load().maxPlayers, 16); assert.ok(!/auctionHours/.test(readFileSync(file, 'utf8')));
  writeFileSync(path.join(dir, 'config.json'), '{bozuk'); assert.equal(load().port, 3000); assert.ok(existsSync(path.join(dir, 'config.json.bak')));
});

test('kapanış, süren otomatik kaydı bekler; eski hâl yeninin üstüne yazılmaz', async (t) => {
  for (let i = 0; i < 12; i++) {
    const dir = tmp(t), w = createWorld(), store = createStore(w.g, dir, quiet), a = await w.join('Ali'); a.p.money = 100; w.g.dirty = true;
    const auto = store.save(); a.p.money = 9999; await store.idle(); store.saveSync(); await auto; await new Promise((r) => setTimeout(r, 15));
    assert.equal(JSON.parse(readFileSync(store.file, 'utf8')).players[0].money, 9999);
  }
});
