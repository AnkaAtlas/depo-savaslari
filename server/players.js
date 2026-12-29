// Hesaplar (ad + PIN), oturum belirteci, konum denetimi.
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { ANIM, MOVE, NAME_RE, PROTOCOL_VERSION } from '../shared/constants.js';
import { KOLTUKLAR } from '../shared/eglence.js';
import { BOUNDS } from '../shared/layout.js';
import { fail, look, text } from './check.js';
import { addPlayer } from './core.js';
import { carMoved, topSpeedOf } from './cars.js';

const scryptAsync = promisify(scrypt);
const sha = (s) => createHash('sha256').update(s).digest('hex');
export const nameKey = (name) => name.normalize('NFKC').toLocaleLowerCase('tr');
export const safeEqual = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export const checkPin = (pin) => typeof pin === 'string' && /^\d{4,8}$/.test(pin) ? pin : fail('PIN 4-8 rakam olmalı');
export async function hashPin(pin, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: (await scryptAsync(pin, salt, 32)).toString('hex') };
}
const verifyPin = async (p, pin) => p.pin && safeEqual((await hashPin(pin, p.pin.salt)).hash, p.pin.hash);

// Yanlış denemeye artan gecikme. `free` deneme serbest, sonra her hata kilidi ikiye katlar.
export function createThrottle(now, { free = 3, baseMs = 1000, maxMs = 60000 } = {}) {
  const map = new Map();
  return {
    check(k) { const e = map.get(k); if (e && now() < e.until) fail(`Çok fazla yanlış deneme. ${Math.ceil((e.until - now()) / 1000)} sn bekle.`); },
    miss(k) {
      if (map.size > 5000) map.clear();
      const e = map.get(k) || { n: 0, until: 0 }; e.n++;
      if (e.n >= free) e.until = now() + Math.min(maxMs, baseMs * 2 ** (e.n - free)); map.set(k, e);
    },
    hit(k) { map.delete(k); },
  };
}

function newToken(p) { const token = randomBytes(24).toString('base64url'); p.tokens.push(sha(token)); p.tokens = p.tokens.slice(-4); return token; }
const byName = (g, key) => { for (const p of g.players.values()) if (nameKey(p.name) === key) return p; return null; };
const freeShop = (g) => g.players.size >= g.config.maxPlayers ? -1 : g.shops.indexOf(null);

// Girişi doğrular, gerekirse hesabı açar. Bağlantıya takma işi hub'dadır.
// adKilidi: aynı ada farklı adreslerden yapılan PIN denemelerini de yavaşlatır (belirteçle girenleri etkilemez)
export async function authenticate(g, throttle, ip, m, adKilidi = null) {
  if (m.v !== undefined && m.v !== PROTOCOL_VERSION) fail('Oyun güncellendi, sayfayı yenile (Ctrl+F5)');
  if (m.token !== undefined) {
    if (typeof m.token !== 'string' || m.token.length > 100) fail('Oturum geçersiz');
    const h = sha(m.token); for (const p of g.players.values()) if (p.tokens.includes(h)) return { p, token: m.token };
    fail('Oturum bulunamadı, ad ve PIN ile gir');
  }
  const name = text(m.name, 2, 16, 'Ad'); if (!NAME_RE.test(name)) fail('Adda yalnız harf, rakam, boşluk ve _ . - olabilir');
  const pin = checkPin(m.pin), key = nameKey(name), lock = ip + '|' + key;
  const found = byName(g, key);
  if (found) {
    throttle.check(lock); adKilidi?.check(key); throttle.miss(lock); adKilidi?.miss(key); // beklemeden önce say: aynı anda gelen denemeler de kilide takılsın
    if (!await verifyPin(found, pin)) fail('Bu ad kayıtlı ve PIN yanlış');
    throttle.hit(lock); adKilidi?.hit(key);
    if (!g.players.has(found.id)) fail('Hesap silinmiş, yeniden dene');
    return { p: found, token: newToken(found) };
  }
  const full = 'Bütün dükkanlar dolu. Yönetici panelinden bir hesap silinirse yer açılır.';
  if (g.config.girisSifresi) { const s = 'sifre|' + ip; throttle.check(s); if (typeof m.sifre !== 'string' || !m.sifre) fail('Bu sunucuda yeni hesap için sunucu şifresi gerekir'); if (!safeEqual(m.sifre, g.config.girisSifresi)) { throttle.miss(s); fail('Sunucu şifresi yanlış'); } throttle.hit(s); }
  if (freeShop(g) < 0) fail(full);
  const face = look(m.look), shopName = m.shopName ? text(m.shopName, 2, 24, 'Dükkan adı') : `${name} Ticaret`, hashed = await hashPin(pin);
  // Karma hesaplanırken başkası aynı adı ya da son dükkanı almış olabilir
  const shopId = freeShop(g);
  if (byName(g, key)) fail('Bu ad az önce alındı'); if (shopId < 0) fail(full);
  const p = addPlayer(g, { id: 'p' + g.seq.player++, name, look: face, shopId, shopName, pin: hashed });
  return { p, token: newToken(p), created: true };
}

// Kaba ışınlanma reddedilir. Bütçe, son kabul edilen konumdan beri geçen süreyle dolar; gecikip toplu gelen
// paketler geçer. Reddedilen istemci beklerse bütçe sınırsız birikir ve kendiliğinden eşitlenir.
const SPEED = MOVE.run * 1.4, SLACK = 14;
const carSlack = (top) => 20 + top * 0.9; // sürerken yaklaşık bir saniyelik gecikme payı
export function movePlayer(g, p, m) {
  if (!Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(Number.isFinite) || !Number.isFinite(m.r)) return false;
  const now = g.now(), [x, y, z] = m.p, top = topSpeedOf(g, p), t0 = p.posT;
  p.posBudget += (top ? top * 1.4 : SPEED) * Math.max(0, now - p.posT) / 1000; p.posT = now;
  if (!p.posLost) p.posBudget = Math.min(top ? carSlack(top) : SLACK, p.posBudget);
  if (x < BOUNDS.minX - 2 || x > BOUNDS.maxX + 2 || z < BOUNDS.minZ - 2 || z > BOUNDS.maxZ + 2 || y < -1 || y > 8) return false;
  const [ax, , az] = p.p, d = Math.hypot(x - ax, z - az);
  if (d > p.posBudget) { p.posLost = true; return false; }
  p.posBudget -= d; p.posLost = false;
  p.p = [x, y, z].map((v) => Math.round(v * 1000) / 1000);
  p.r = Math.round(Math.atan2(Math.sin(m.r), Math.cos(m.r)) * 1000) / 1000;
  p.a = top ? ANIM.drive : Number.isInteger(m.a) && m.a >= 0 && m.a <= 7 ? m.a : m.a === ANIM.sit && p.koltuk !== null ? m.a : 0; if (p.koltuk !== null && Math.hypot(x - KOLTUKLAR[p.koltuk].x, z - KOLTUKLAR[p.koltuk].z) > 1) p.koltuk = null; p.moved = true;
  if (top) carMoved(g, p, ax, az, p.p[0], p.p[2], t0, now);
  return true;
}
export function teleport(g, p, pos, r) { p.p = [...pos]; p.r = r; p.a = 0; p.posT = g.now(); p.posBudget = p.veh ? carSlack(topSpeedOf(g, p)) : SLACK; if (p.veh) p.a = ANIM.drive; p.posLost = false; p.moved = true; }
