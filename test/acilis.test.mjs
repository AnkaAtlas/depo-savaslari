// Açılış: kapı başka programdayken ya da oyun zaten açıkken bile doğru adres verilir.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from '../server/config.js';

const dinle = (port, host, ipv6Only) => new Promise((ok, no) => { const s = http.createServer((q, r) => r.end('başka program')).on('error', no); s.listen({ port, host, ipv6Only }, () => ok(s)); });
// index.js'i ayrı süreçte açar; "açık" ya da çıkış satırına kadar bekler
function oyna(t, dir) {
  const env = { ...process.env, DATA_DIR: dir, ADMIN_PASSWORD: 'deneme-parola' }; delete env.PORT; delete env.DEPO_TARAYICI;
  const c = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env }); let out = ''; t.after(() => { c.kill(); });
  return new Promise((ok) => { const bak = (d) => { out += d; if (/Oyun bitene kadar/.test(out)) ok({ c, out }); }; c.stdout.on('data', bak); c.stderr.on('data', bak); c.on('exit', (kod) => ok({ c, out, kod })); });
}
const klasor = (t, port) => { const d = mkdtempSync(path.join(os.tmpdir(), 'depo-')); writeFileSync(path.join(d, 'config.json'), JSON.stringify({ port })); t.after(() => setTimeout(() => rmSync(d, { recursive: true, force: true }), 300)); return d; };
const adres = (out) => /Bu bilgisayar : (\S+)/.exec(out)?.[1];
const bizim = async (url) => typeof (await (await fetch(url + '/api/info')).json()).kimlik === 'string';
const bosKapi = async () => { const s = await dinle(0, '127.0.0.1'), p = s.address().port; await new Promise((r) => s.close(r)); return p; };

test('boş kapıda localhost, oyun açıkken ikinci açılış ona yönlendirir', async (t) => {
  const p = await bosKapi(), d = klasor(t, p), a = await oyna(t, d); assert.equal(adres(a.out), `http://localhost:${p}`); assert.ok(await bizim(adres(a.out))); assert.ok(await bizim(`http://127.0.0.1:${p}`));
  const b = await oyna(t, d); assert.equal(b.kod, 0); assert.match(b.out, /zaten açık/); assert.ok(await bizim(`http://127.0.0.1:${p}`));
});
test('IPv6 tarafı başka programdaysa 127.0.0.1 verilir, kapı değişmez', async (t) => {
  const p = await bosKapi(); let s; try { s = await dinle(p, '::', true); } catch { return t.skip('IPv6 yok'); } t.after(() => s.close()); const a = await oyna(t, klasor(t, p)); assert.equal(adres(a.out), `http://127.0.0.1:${p}`); assert.ok(await bizim(adres(a.out)));
});
test('kapı tümüyle doluysa sıradakine geçer', async (t) => {
  const p = await bosKapi(), s = await dinle(p, '0.0.0.0'); t.after(() => s.close()); const a = await oyna(t, klasor(t, p)); assert.match(adres(a.out) ?? a.out, new RegExp(`:${p + 1}$|:${p + 2}$`)); assert.ok(await bizim(adres(a.out))); assert.match(a.out, /başka bir program/);
});
