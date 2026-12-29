import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { createApp } from '../server/app.js';
import { loadConfig, ROOT } from '../server/config.js';
import { createHandler } from '../server/http.js';

const quiet = { error() {}, warn() {}, log() {} };
async function start(t) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'depo-srv-')); const { config } = loadConfig({ env: { DATA_DIR: dir, PORT: '0', ADMIN_PASSWORD: 'parola-123' }, log: quiet });
  const app = createApp({ config, dir, log: quiet }); const port = await app.listen('127.0.0.1'); t.after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); }); return { app, port };
}
// fetch yolu normalleştirdiği için ham istek
const get = (port, p, headers = {}, method = 'GET') => new Promise((ok, no) => { const r = http.request({ port, path: p, method, headers, agent: false }, (res) => { const b = []; res.on('data', (d) => b.push(d)); res.on('end', () => ok({ code: res.statusCode, h: res.headers, body: Buffer.concat(b).toString() })); }); r.on('error', no); r.end(); });
const connect = (port, opt) => new Promise((ok, no) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, opt); ws.inbox = []; ws.on('message', (d) => ws.inbox.push(JSON.parse(d))); ws.on('open', () => ok(ws)); ws.on('error', no); });
const wait = async (fn) => { for (let i = 0; i < 300; i++) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 10)); } throw new Error('zaman aşımı'); };

test('http: sayfalar, CSP, ETag/304, bilgi, dizin dışına çıkma koruması', async (t) => {
  const { port } = await start(t), idx = await get(port, '/'); assert.equal(idx.code, 200); assert.match(idx.h['content-type'], /text\/html/); assert.match(idx.h['content-security-policy'], /script-src 'self';/); assert.ok(idx.h['content-security-policy'].includes(`ws://localhost:${port}`)); assert.equal(idx.h['cache-control'], 'no-cache');
  assert.equal((await get(port, '/', { 'If-None-Match': idx.h.etag })).code, 304); assert.equal((await get(port, '/admin')).code, 200); assert.equal((await get(port, '/', {}, 'HEAD')).body, '');
  const info = JSON.parse((await get(port, '/api/info')).body); assert.deepEqual(Object.keys(info), ['kimlik', 'name', 'players', 'max', 'lan', 'surum', 'sifreli']); assert.equal(info.max, 16);
  for (const p of ['/../package.json', '/dist/../../package.json', '/dist/%2e%2e/%2e%2e/package.json', '/dist/..%2f..%2fserver/index.js', '/..%5c..%5cpackage.json', '/dist/%2e%2e%2f%2e%2e%2fdata%2fconfig.json', '//etc/passwd', '/dist/C:/Windows/win.ini', '/%00', '/%', '/dist/', '/server/index.js', '/index.html.br']) { const r = await get(port, p); assert.ok([400, 403, 404].includes(r.code), p + ' ' + r.code); assert.ok(!/adminPassword|depo-savaslari/.test(r.body)); }
  assert.equal((await get(port, '/', {}, 'POST')).code, 405); assert.equal((await get(port, '/dist/yok.js')).code, 404);
});

test('http: ön sıkıştırılmış paket, uzun önbellek, bayat sıkıştırma kullanılmaz', async (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'depo-http-')), dist = path.join(root, 'client', 'dist'); mkdirSync(dist, { recursive: true }); const put = (f, b) => writeFileSync(path.join(dist, f), b);
  put('main.js', 'ham'); put('main.js.br', 'brotli'); put('main.js.gz', 'gzip'); put('chunk-ABCD1234.js', 'c'); put('asset-yazi-QWER5678.woff2', 'f'); put('admin.css', 'yeni'); put('admin.css.br', 'eski'); utimesSync(path.join(dist, 'admin.css.br'), 1, 1);
  const srv = http.createServer(createHandler({ root, info: () => ({}) })); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); t.after(() => { srv.close(); rmSync(root, { recursive: true, force: true }); }); const { port } = srv.address();
  const br = await get(port, '/dist/main.js', { 'Accept-Encoding': 'gzip, deflate, br' }); assert.deepEqual([br.body, br.h['content-encoding'], br.h['cache-control'], br.h.vary], ['brotli', 'br', 'no-cache', 'Accept-Encoding']); assert.match(br.h['content-type'], /javascript/);
  assert.equal((await get(port, '/dist/main.js', { 'Accept-Encoding': 'gzip, br;q=0' })).body, 'gzip'); const raw = await get(port, '/dist/main.js'); assert.equal(raw.body, 'ham'); assert.notEqual(raw.h.etag, br.h.etag);
  assert.equal((await get(port, '/dist/main.js', { 'Accept-Encoding': 'br', 'If-None-Match': br.h.etag })).code, 304); for (const f of ['chunk-ABCD1234.js', 'asset-yazi-QWER5678.woff2']) assert.match((await get(port, '/dist/' + f)).h['cache-control'], /immutable/);
  assert.equal((await get(port, '/dist/admin.css', { 'Accept-Encoding': 'br' })).body, 'yeni');
});

test('ws: giriş, yayın, 16 KB tavanı, yabancı köken reddi; bozuk çerçeve sunucuyu düşürmez', async (t) => {
  const { app, port } = await start(t), a = await connect(port), b = await connect(port); const hello = (ws, name) => ws.send(JSON.stringify({ t: 'hello', rid: 1, name, pin: '1234', v: 1 })); hello(a, 'Ali'); hello(b, 'Banu');
  await wait(() => a.inbox.find((m) => m.t === 'welcome') && b.inbox.find((m) => m.t === 'welcome')); a.send(JSON.stringify({ t: 'travel', to: 'depo', rid: 2 })); await wait(() => b.inbox.find((m) => m.t === 'snap')); await wait(() => b.inbox.find((m) => m.t === 'shop'));
  const code = new Promise((r) => a.on('close', r)); a.on('error', () => {}); a.send('x'.repeat(17 * 1024)); assert.equal(await code, 1009); await wait(() => b.inbox.find((m) => m.t === 'left'));
  await assert.rejects(connect(port, { origin: 'http://kotu.example' })); (await connect(port, { origin: `http://127.0.0.1:${port}` })).close();
  await new Promise((r) => { const s = net.connect(port, '127.0.0.1', () => { s.write('GET /ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'); setTimeout(() => s.write(Buffer.from([0xff, 0xff, 0xff, 0x00, 0x01])), 30); }); s.on('close', r); s.on('error', () => {}); s.on('data', () => {}); });
  b.send(Buffer.from([1, 2, 3])); b.send('{}'); b.send(JSON.stringify({ t: 'ping', c: 5 })); await wait(() => b.inbox.find((m) => m.t === 'pong' && m.c === 5)); assert.equal(app.g.players.size, 2);
});

test('port doluysa anlaşılır Türkçe hata ve çıkış kodu 1', async (t) => {
  const { port } = await start(t), dir = mkdtempSync(path.join(os.tmpdir(), 'depo-port-')); t.after(() => rmSync(dir, { recursive: true, force: true }));
  // 0.0.0.0 ile çakışsın diye aynı portu tüm arayüzlerde tut
  const hold = http.createServer().listen(0, '0.0.0.0'); await new Promise((r) => hold.on('listening', r)); t.after(() => hold.close()); assert.ok(port);
  const child = spawn(process.execPath, [path.join(ROOT, 'server', 'index.js')], { env: { ...process.env, PORT: String(hold.address().port), DATA_DIR: dir } }); let err = ''; child.stderr.on('data', (d) => { err += d; }); assert.equal(await new Promise((r) => child.on('exit', r)), 1); assert.match(err, /port dolu/);
});

test('yedek yol: WebSocket olmadan giriş ve istek; başka site ve yanlış kimlik reddedilir', async (t) => {
  const { port } = await start(t), u = `http://127.0.0.1:${port}/api/yol/`, iste = (is, b, h = {}) => fetch(u + is, { method: 'POST', body: JSON.stringify(b), headers: h });
  assert.equal((await iste('ac', {}, { Origin: 'http://kotu.site' })).status, 403); assert.equal((await fetch(u + 'ac')).status, 403); assert.equal((await iste('al', { id: 'yok' })).status, 410); const { id } = await (await iste('ac', {})).json();
  assert.equal((await iste('ver', { id, m: [JSON.stringify({ t: 'hello', rid: 1, name: 'Yedekci', pin: '1234', v: 1 }), 'bozuk', 5] })).status, 200); const gelen = []; for (let i = 0; i < 20 && !gelen.some((m) => m.t === 'welcome'); i++) gelen.push(...(await (await iste('al', { id })).json()).m); assert.ok(gelen.find((m) => m.t === 'res').ok); await iste('kapat', { id }); assert.ok((await (await iste('al', { id })).json()).son);
});

test('internet: vekil adresi yalnız güvenilince ve özel ağdan gelince kabul edilir', async () => {
  const { istemciIp } = await import('../server/adres.js'); const r = (remoteAddress, xff) => ({ socket: { remoteAddress }, headers: { 'x-forwarded-for': xff } });
  assert.equal(istemciIp(r('::ffff:127.0.0.1', '1.1.1.1, 9.8.7.6'), true), '9.8.7.6'); assert.equal(istemciIp(r('127.0.0.1', '9.8.7.6'), false), '127.0.0.1'); assert.equal(istemciIp(r('5.5.5.5', '9.8.7.6'), true), '5.5.5.5', 'dışarıdan gelen başlık uyduramaz'); assert.equal(istemciIp(r('172.18.0.3', 'bozuk değer'), true), '172.18.0.3');
});

test('internet: ortam ayarları dosyaya sızmaz; giriş şifresi yalnız yeni hesapta istenir, tek adres bütün yerleri tutamaz', async (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'depo-vds-')); const { config } = loadConfig({ env: { DATA_DIR: dir, PORT: '0', ADMIN_PASSWORD: 'gizli-yonetici', GIRIS_SIFRESI: 'arkadaslar', VDS: '1', MAX_PER_IP: '3' }, log: quiet }); const yazili = readFileSync(path.join(dir, 'config.json'), 'utf8'); assert.ok(!yazili.includes('gizli-yonetici') && !yazili.includes('arkadaslar'));
  const app = createApp({ config, dir, log: quiet }), port = await app.listen('127.0.0.1'); t.after(async () => { await app.close(); rmSync(dir, { recursive: true, force: true }); }); const info = JSON.parse((await get(port, '/api/info')).body); assert.equal(info.sifreli, true); assert.deepEqual(info.lan, [], 'iç ağ adresleri dışarı verilmez');
  const giris = async (d) => { const ws = await connect(port); ws.send(JSON.stringify({ t: 'hello', rid: 1, v: 1, name: 'Ali', pin: '1234', ...d })); const r = await wait(() => ws.inbox.find((m) => m.t === 'res')); ws.close(); await new Promise((ok) => ws.on('close', ok)); return r; };
  assert.match((await giris({})).err, /sunucu şifresi gerekir/); assert.match((await giris({ sifre: 'yanlis' })).err, /yanlış/); assert.ok((await giris({ sifre: 'arkadaslar' })).ok); assert.ok((await giris({})).ok, 'hesabı olan şifresiz girer');
  await wait(() => app.hub.conns.size === 0); const acik = [await connect(port), await connect(port), await connect(port)]; await assert.rejects(connect(port)); acik.forEach((w) => w.close());
});
