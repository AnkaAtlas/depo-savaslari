// Giriş noktası: node server/index.js   (PORT, DATA_DIR, ADMIN_PASSWORD; VDS için ayrıca VDS, HOST, TRUST_PROXY, GIRIS_SIFRESI, MAX_PER_IP: docs/VDS.md)
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createApp, lanAddresses } from './app.js';
import { loadConfig, ROOT } from './config.js';

// Bu adreste kim yanıt veriyor: oyunsa bilgisi, başka programsa {}, kimse yoksa null
const kim = (host, port) => new Promise((ok) => {
  const q = http.get({ host, port, path: '/api/info', timeout: 1500 }, (res) => { let s = ''; res.setEncoding('utf8'); res.on('data', (d) => { s += d; if (s.length > 1e5) { q.destroy(); ok({}); } }); res.on('end', () => { try { ok(JSON.parse(s)); } catch { ok({}); } }); });
  q.on('timeout', () => { q.destroy(); ok({}); }); q.on('error', () => ok(null));
});
const oyunMu = (i) => typeof i?.max === 'number' && Array.isArray(i.lan);
const tarayici = (url) => {
  if (!process.env.DEPO_TARAYICI) return; const [k, a] = { win32: ['cmd', ['/c', 'start', '', url]], darwin: ['open', [url]] }[process.platform] ?? ['xdg-open', [url]];
  spawn(k, a, { stdio: 'ignore', windowsHide: true }).on('error', () => {}); // tarayıcı açılamazsa adres ekranda yazıyor
};
// Kapı başka programdaysa sıradakini dener; oyun zaten açıksa ikinci kez açmaz, ona gider. PORT elle verildiyse yalnız o denenir
async function kapiAc(app, ilk) {
  let bekle = 3; // az önce kapanan oyunun kapısı hemen boşalmayabilir: arkadaşların adresi değişmesin diye birkaç kez denenir
  for (let p = ilk; ; p++) {
    // Windows, IPv6 tarafı doluyken IPv4 tarafını ikinci bir programa verir: önce orada oyunun olmadığından emin olunur, yoksa iki sunucu aynı kayda yazar
    const acik = async (yerler) => { for (const h of yerler) if (oyunMu(await kim(h, p))) return `http://${h === '::1' ? 'localhost' : h}:${p}`; return null; };
    let hata = null, url = null; try { await app.listen(undefined, p); } catch (e) { hata = e; }
    if (hata?.code === 'EADDRINUSE' && !(url = await acik(['::1'])) /* IPv4'ten bakılırsa Windows kapıyı artık vermez */) { hata = null; try { await app.listen('0.0.0.0', p); } catch (e) { hata = e; } }
    if (!hata) { const [v4, v6] = await Promise.all([kim('127.0.0.1', app.port), kim('::1', app.port)]); if (v4?.kimlik === app.kimlik && (v6?.kimlik === app.kimlik || !oyunMu(v6))) return !v6 || v6.kimlik === app.kimlik ? 'localhost' : '127.0.0.1'; await app.unlisten(); hata = Object.assign(new Error('kapı dolu'), { code: 'EADDRINUSE', port: p }); }
    if (!['EADDRINUSE', 'EACCES'].includes(hata.code) || process.env.PORT) throw hata;
    if (url ??= await acik(['127.0.0.1', '::1'])) { console.log(`\n  Oyun zaten açık: ${url}\n  Tarayıcıda o açılıyor, bu pencereyi kapatabilirsin.\n`); tarayici(url); return null; }
    if (p === ilk && bekle-- > 0) { await new Promise((r) => setTimeout(r, 700)); p--; continue; }
    if (p >= ilk + 9) throw hata; console.log(`  ${p} numaralı kapıyı başka bir program kullanıyor, ${p + 1} deneniyor.`);
  }
}

// Kısa günlük (data/sunucu.log): sunucu neden durdu sorusunun yanıtı. Parola yazılmaz
let gunluk = null;
function yaz(m) { if (!gunluk) return; try { if (existsSync(gunluk) && statSync(gunluk).size > 300000) writeFileSync(gunluk, ''); appendFileSync(gunluk, `${new Date().toLocaleString('tr-TR')}  ${m}\n`); } catch { /* günlük oyunu durdurmasın */ } }

// Kim hangi yoldan bağlandı (adres başına bir satır): bağlantı sorunlarını bulmak için
const gorulen = new Set();
function baglandi(ip, tur, req) { const k = ip + tur; if (gorulen.has(k)) return; gorulen.add(k); yaz(`Bağlandı: ${ip} (${tur}) ${/(Edg|OPR|Firefox|Chrome|Version)\/[\d.]+/.exec(req.headers['user-agent'] || '')?.[0] ?? 'tarayıcı?'}`); }

let app;
try {
  const { config, dir } = loadConfig(); gunluk = path.join(dir, 'sunucu.log');
  app = createApp({ config, dir, onOpen: baglandi });
  if (config.vds) await vdsAc(app, config, dir); else await evdeAc(app, config);
} catch (e) {
  yaz(`Açılamadı: ${e.stack || e}`);
  if (e.code === 'EADDRINUSE') console.error(`\n  ${e.port} numaralı port dolu. Oyun zaten açık olabilir; değilse başka port dene:\n    PowerShell: $env:PORT=3005; npm start\n    Bash:       PORT=3005 npm start\n`);
  else if (e.code === 'EACCES') console.error(`\n  ${e.port} numaralı portu açma izni yok. 1024 üstü bir port dene (PORT=3005).\n`);
  else console.error('Sunucu açılamadı:', e);
  process.exit(1);
}

// İnternetteki sunucu: verilen kapıyı açar ya da hata verir; parola ekrana ve günlüğe yazılmaz
async function vdsAc(app, config, dir) {
  await app.listen(config.host ?? undefined, config.port); yaz(`Açıldı (VDS): ${config.host ?? '*'}:${app.port}, ${app.g.players.size} hesap, kayıt ${app.loaded}`);
  console.log(`${config.name} açık: ${config.host ?? '*'}:${app.port}, ${app.g.players.size} hesap (${app.loaded}). Yönetim: /admin, parolası ${path.join(dir, 'config.json')} içinde ya da ADMIN_PASSWORD.`);
  if (!config.girisSifresi) console.log('Uyarı: GIRIS_SIFRESI boş, adresi bilen herkes hesap açabilir.');
  if (!existsSync(path.join(ROOT, 'client', 'dist', 'main.js'))) console.log('Uyarı: istemci paketi yok, önce "npm run build" çalıştır.');
}
async function evdeAc(app, config) {
  const ev = await kapiAc(app, config.port); if (!ev) process.exit(0);
  const { port, g } = app, lan = lanAddresses(), adres = `http://${ev}:${port}`;
  console.log(`\n  ${config.name} açık.\n\n  Bu bilgisayar : ${adres}`);
  const real = lan.filter((a) => !a.virtual);
  for (const a of real.length ? real : lan) console.log(`  Arkadaşların  : http://${a.address}:${port}   (${a.name})`);
  if (!lan.length) console.log('  Arkadaşların  : bağlantı bulunamadı, yalnız bu bilgisayardan oynanır.');
  console.log(`  Yönetim       : ${adres}/admin\n  Yönetici parolası: ${config.adminPassword}\n`);
  console.log(`  Kayıt: ${app.store.file} (${app.loaded}, ${g.players.size} hesap)`);
  if (!existsSync(path.join(ROOT, 'client', 'dist', 'main.js'))) console.log('  Uyarı: istemci paketi yok. Önce "npm run build" çalıştır.');
  console.log('  Arkadaşların bağlanamıyorsa bu bilgisayarda AG_IZNI_VER.bat dosyasını bir kez çalıştır.\n  Oyun bitene kadar bu pencereyi kapatma.\n');
  if (port !== config.port) console.log(`  Not: ağ izni ${config.port} numaralı kapıya verilir. Arkadaşların bağlanacaksa o kapıyı kullanan programı kapatıp oyunu yeniden aç.\n`);
  yaz(`Açıldı: kapı ${port}, ${g.players.size} hesap, kayıt ${app.loaded}`);
  if (real.length && (await kim(real[0].address, port))?.kimlik !== app.kimlik) { console.log('  UYARI: Ağ adresinden oyuna ulaşılamıyor. Arkadaşların bağlanamaz; aynı kapıyı kullanan programı kapatıp yeniden aç.\n'); yaz('Ağ adresinden kendine ulaşamadı'); }
  tarayici(adres); // BASLAT.bat ile açıldıysa oyunu tarayıcıda da aç
}

let closing = false;
async function shutdown(why) {
  if (closing) return; closing = true; yaz(`Kapanıyor (${why})`);
  console.log(`\n${why}: kaydediliyor...`);
  try { await app.close(); console.log('Kaydedildi. Görüşmek üzere!'); process.exit(0); } catch (e) { console.error('Kapanışta hata:', e); process.exit(1); }
}
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => shutdown(s));
// Beklenmeyen hata oyunu düşürmesin: kaydı yaz, günlüğe düş, sürdür
for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, (e) => { console.error(`[${ev}]`, e); yaz(`[${ev}] ${e?.stack || e}`); try { app.store.saveSync(); } catch (x) { console.error('Kayıt yazılamadı:', x.message); } });
