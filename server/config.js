// data/config.json: yoksa oluşturulur. Geçersiz alan varsayılana döner, sunucu yine açılır.
import { randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PORT, MAX_PLAYERS } from '../shared/constants.js';
import { setAside } from './save.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORDS = 'ayna balta bakir ceviz cinar defter dolap elmas fener firin gemi gramofon halat hali inci iskele kalay kandil kasket keman kilim kiraz koltuk kupa lamba liman mangal mermer nane nehir orman pazar pirinc plak pusula radyo sandik saz sedef semaver sikke tabela tambur tren usta vagon vazo vitrin yelken zeytin'.split(' ');
const makePassword = () => [0, 1, 2].map(() => WORDS[randomInt(WORDS.length)]).join('-') + '-' + randomInt(100, 1000);

const RULES = {
  name: [(v) => typeof v === 'string' && v.length > 0 && v.length <= 60, () => 'Depo Savaşları'],
  port: [(v) => Number.isInteger(v) && v >= 0 && v <= 65535, () => DEFAULT_PORT],
  adminPassword: [(v) => typeof v === 'string' && v.length >= 6, makePassword],
  dayMult: [(v) => Number.isFinite(v) && v >= 0.25 && v <= 10, () => 1],
  otoMezat: [(v) => typeof v === 'boolean', () => true], // üç blokta kendiliğinden açılan depolar
  olaylar: [(v) => typeof v === 'boolean', () => true], // haraç ve hırsız olayları
  girisSifresi: [(v) => typeof v === 'string' && v.length <= 40, () => ''], // doluysa yeni hesap açmak için gerekir (internetteki sunucu için)
  maxPlayers: [(v) => Number.isInteger(v) && v >= 1 && v <= MAX_PLAYERS, () => MAX_PLAYERS],
};

export function loadConfig({ env = process.env, log = console } = {}) {
  const dir = path.resolve(ROOT, env.DATA_DIR || 'data'), file = path.join(dir, 'config.json');
  mkdirSync(dir, { recursive: true });
  let raw = {}, changed = false;
  try { const o = JSON.parse(readFileSync(file, 'utf8')); if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('nesne bekleniyordu'); raw = o; } catch (e) {
    changed = true; if (e.code !== 'ENOENT') log.warn(`config.json okunamadı (${e.message}), yedeklendi: ${setAside(file)}`);
  }
  // Sürüm 3: oyuncu sınırı 8'den 16'ya çıktı. Sürüm 4: depolar saate değil 20 saniyelik turlara bağlı, saat listesi kalktı
  if (raw.v !== 4) { if (raw.v !== 3 && raw.maxPlayers === 8) delete raw.maxPlayers; delete raw.auctionHours; raw.v = 4; changed = true; }
  const config = {};
  for (const [k, [valid, make]] of Object.entries(RULES)) {
    const given = Object.hasOwn(raw, k); config[k] = given && valid(raw[k]) ? raw[k] : make();
    if (config[k] !== raw[k]) { changed = true; if (given) log.warn(`config.json: "${k}" geçersiz, varsayılan kullanılıyor.`); }
  }
  if (changed) writeFileSync(file, JSON.stringify({ ...raw, ...config }, null, 2) + '\n', { mode: 0o600 });
  if (env.PORT !== undefined && env.PORT !== '') { const p = Number(env.PORT); if (!Number.isInteger(p) || p < 0 || p > 65535) throw new Error(`PORT geçersiz: ${env.PORT}`); config.port = p; }
  if (env.ADMIN_PASSWORD) config.adminPassword = env.ADMIN_PASSWORD;
  // Yalnız ortamdan gelenler dosyaya yazılmaz. VDS=1: ekranı olmayan sunucu (kapı değiştirmez, tarayıcı açmaz, parolayı günlüğe yazmaz)
  if (env.GIRIS_SIFRESI !== undefined) config.girisSifresi = String(env.GIRIS_SIFRESI).slice(0, 40); const acik = (v) => v === '1' || v === 'true';
  config.vds = acik(env.VDS); config.host = env.HOST || null; config.vekil = acik(env.TRUST_PROXY); config.adresBasina = Math.max(1, Number.parseInt(env.MAX_PER_IP, 10) || (config.vds ? 24 : 64));
  return { config, dir };
}
