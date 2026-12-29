import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from './harness.mjs';

test('kayıt, PIN, belirteç, ikinci bağlantı eskisini düşürür', async () => {
  const w = createWorld(), a = await w.join('Ali', { shopName: 'Ali Baba', look: { skin: 3, hat: 99, __proto__: { x: 1 } } });
  const wel = a.last('welcome'); assert.deepEqual(Object.keys(wel).sort(), ['assets', 'auctions', 'board', 'chat', 'clock', 'customers', 'haggles', 'laps', 'lots', 'me', 'olay', 'players', 's', 'sellers', 'shops', 't', 'used', 'v', 'vehs']);
  assert.equal(a.inbox[0].t, 'res'); assert.equal(a.inbox[1].t, 'welcome'); assert.equal(wel.shops.length, 16); assert.equal(wel.shops[a.p.shopId].name, 'Ali Baba'); assert.equal(wel.me.look.skin, 3); assert.equal(wel.me.look.hat, 0); assert.equal(wel.me.money, 2500);
  const c = w.client(); assert.match(await c.err('hello', { name: 'ALİ', pin: '9999' }), /PIN yanlış/); assert.match(await c.err('hello', { token: 'uydurma' }), /Oturum/);
  const r = await c.ok('hello', { name: 'ALİ', pin: '1234' }); assert.equal(r.id, a.id); assert.equal(a.closed, 4001); assert.match(a.last('kicked').reason, /başka/);
  assert.equal(w.g.players.get(a.id).online, true); const d = w.client(); await d.ok('hello', { token: a.token }); assert.equal(c.closed, 4001); assert.match(await d.err('hello', { token: a.token }), /Zaten/);
});

test('geçersiz giriş ve girişsiz istek reddedilir; 9. oyuncuya anlaşılır hata', async () => {
  const w = createWorld(), c = w.client();
  for (const d of [{}, { name: 'A', pin: '1234' }, { name: 'Ali', pin: '12' }, { name: 'Ali', pin: 1234 }, { name: 'A<b>', pin: '1234' }, { name: {}, pin: '1234' }, { name: 'x'.repeat(500), pin: '1234' }, { name: 'Ali', pin: '1234', v: 99 }, { token: {} }, { token: null }]) await c.err('hello', d);
  for (const t of ['bid', 'place', 'chat', 'upgrade', 'travel', 'admin.do']) assert.match(await c.err(t, {}), /giriş|yetki/); assert.match(await c.err('yok', {}), /Bilinmeyen/);
  for (let i = 0; i < 16; i++) await w.join('Oyuncu ' + i); assert.equal(new Set(w.g.shops.map((p) => p.id)).size, 16); assert.match(await c.err('hello', { name: 'Fazla', pin: '1234' }), /dolu/);
});

test('aynı anda aynı adla kayıt tek hesap açar', async () => {
  const w = createWorld(), cs = Array.from({ length: 4 }, () => w.client()), rs = await Promise.all(cs.map((c, i) => c.req('hello', { name: 'Ali', pin: '111' + i })));
  assert.equal(rs.filter((r) => r.ok).length, 1); assert.equal(w.g.players.size, 1);
});

test('PIN denemesi yavaşlatılır', async () => {
  const w = createWorld(); await w.join('Ali'); const c = w.client(); const errs = [];
  for (let i = 0; i < 6; i++) errs.push(await c.err('hello', { name: 'Ali', pin: '000' + i })); assert.match(errs.at(-1), /bekle/); assert.match(await c.err('hello', { name: 'Ali', pin: '1234' }), /bekle/); w.step(70000, 1000); await c.ok('hello', { name: 'Ali', pin: '1234' });
});

test('konum: yürüyüş ve gecikmeli paket geçer, ışınlanma geçmez, sonra kendini toparlar; snap yalnız hareket edeni taşır', async () => {
  const w = createWorld(), a = await w.join('Ali'), b = await w.join('Banu'); let [x, , z] = a.p.p; w.hub.snap(); b.clear();
  for (let i = 0; i < 40; i++) { x += 0.56; a.send('pos', { p: [x, 0, z], r: 1, a: 2 }); w.clock.t += 83; } assert.ok(Math.abs(a.p.p[0] - x) < 0.01);
  w.clock.t += 1500; for (let i = 0; i < 18; i++) { x -= 0.56; a.send('pos', { p: [x, 0, z], r: 1, a: 2 }); } assert.ok(Math.abs(a.p.p[0] - x) < 0.01, 'toplu gelen paket');
  w.hub.snap(); const s = b.last('snap'); assert.equal(s.p.length, 1); assert.equal(s.p[0][0], a.id); const n = b.all('snap').length; w.hub.snap(); assert.equal(b.all('snap').length, n);
  const keep = [...a.p.p]; a.send('pos', { p: [60, 0, 0], r: 0, a: 0 }); assert.deepEqual(a.p.p, keep);
  for (const p of [[NaN, 0, 0], [1e9, 0, 0], ['1', 0, 0], [1, 2], null, [Infinity, 0, 0], {}]) a.send('pos', { p, r: 0, a: 0 }); a.send('pos', { p: keep, r: 'x' }); assert.deepEqual(a.p.p, keep);
  for (let i = 0; i < 150; i++) { w.clock.t += 83; a.send('pos', { p: [60, 0, 0], r: 0, a: 0 }); } assert.deepEqual(a.p.p, [60, 0, 0]);
  const r = await a.ok('travel', { to: 'hurda' }); assert.deepEqual(r.pos, a.p.p); for (const to of ['ay', 'shop:16', null, {}]) await a.err('travel', { to });
});

test('sohbet, hareket, görünüm, dükkan adı; ayrılan oyuncu bildirilir', async () => {
  const w = createWorld(), a = await w.join('Ali'), b = await w.join('Banu');
  await a.ok('chat', { text: '  selam\u202e\n<b>x</b>  ' }); assert.equal(b.last('chat').text, 'selam <b>x</b>'); await a.err('chat', { text: ' ' }); await a.err('chat', { text: 'x'.repeat(201) }); await a.err('chat', { text: { length: 5 } });
  let slow = 0; for (let i = 0; i < 12; i++) if (!(await a.req('chat', { text: 'n' + i })).ok) slow++; assert.ok(slow >= 5); assert.ok(w.g.chat.length <= 30);
  await a.ok('emote', { e: 'wave' }); assert.deepEqual(b.last('emote'), { t: 'emote', id: a.id, e: 'wave' }); await a.err('emote', { e: 'toString' });
  await a.ok('look', { look: { hat: 2 } }); assert.equal(b.last('player').p.look.hat, 2); await a.err('look', { look: 5 }); await a.ok('shopName', { name: 'Yeni Ad' }); await a.err('shopName', { name: 'x' }); await a.ok('autoPct', { pct: 70 }); for (const pct of [49, 101, 70.5]) await a.err('autoPct', { pct });
  w.step(200); assert.equal(b.shop(a.p.shopId).name, 'Yeni Ad'); a.disconnect(); assert.deepEqual(b.last('left'), { t: 'left', id: a.id }); w.step(200); assert.equal(b.shop(a.p.shopId).open, false);
  b.clear(); const again = w.client(); await again.ok('hello', { token: a.token }); assert.ok(!b.all('chat').length, 'hızlı dönüş sohbeti kirletmemeli'); again.disconnect(); w.step(20000); assert.match(b.last('chat').text, /gitti/);
  w.step(6000); assert.equal(b.last('board').rows.length, 2);
});

test('kimse yokken saat durur, bağlanınca sürer', async () => {
  const w = createWorld({ pauseWhenEmpty: true }); w.hub.closed(w.client().conn); const m = w.g.minute; w.step(60000); assert.equal(w.g.minute, m); const a = await w.join('Ali'); assert.ok(a.last('welcome').clock.speed > 0); w.step(10000); assert.ok(w.g.minute > m + 10);
});
