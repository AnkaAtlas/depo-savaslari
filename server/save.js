// Kalıcı kayıt: atomik yazım (geçici dosya + rename), bozuk dosyayı .bak'a ayırma.
// Mezatta ayrılan para `reserved` alanındadır ve kayda girmez; yarım kalan mezat böylece kendiliğinden iade olur.
import { closeSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeSync } from 'node:fs';
import { open, rename } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { MAX_REP, UPGRADES, emptyUpgrades } from '../shared/constants.js';
import { ITEM_BY_ID } from '../shared/catalog.js';
import { slotCount } from '../shared/economy.js';
import { SHOPS } from '../shared/layout.js';
import { cleanText, look, MAX_MONEY, MAX_PRICE } from './check.js';
import { addPlayer, freshState } from './core.js';
import { nextAuctionAfter } from './clock.js';
import { readCars, restoreCars, saveCars } from './cars.js';
import { readLots } from './lots.js';
import { readWorker } from './worker.js';
import { eldeki, readArms } from './olay.js';
import { readArena } from './arena.js';
import { readBank, restoreMarket, saveMarket } from './bank.js';

const PLAYER_KEYS = ['id', 'name', 'look', 'shopId', 'shopName', 'money', 'rep', 'inv', 'slots', 'upgrades', 'autoPct', 'stats', 'history', 'pin', 'tokens', 'bailoutDay', 'mins', 'bank', 'cars', 'best', 'medals', 'lots', 'payAt', 'worker', 'silah', 'hasar', 'atis', 'koruma'];
export const serialize = (g) => JSON.stringify({
  v: 1, savedAt: g.now(), minute: g.minute, trend: g.trend, seq: g.seq, market: saveMarket(g), garage: saveCars(g),
  players: [...g.players.values()].map((p) => Object.fromEntries(PLAYER_KEYS.map((k) => [k, k === 'money' ? p.money + (p.masa?.bet ?? 0) : k === 'inv' ? [...p.inv, ...eldeki(g, p)] : p[k]])) /* açık kağıt masasındaki bahis kayda iade edilmiş girer */),
});

const n = (v, min, max, def) => typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
function readItem(o) {
  if (!o || typeof o !== 'object' || typeof o.uid !== 'string' || !Object.hasOwn(ITEM_BY_ID, o.def)) return null;
  const mult = n(o.mult, 0.05, 5, 1);
  return { uid: o.uid, def: o.def, cond: Math.round(n(o.cond, 0, 100, 50)), mult, guise: n(o.guise, 0.5, 1.5, 1), skew: n(o.skew, -1, 1, 0), appraised: o.appraised === true, repairEnd: n(o.repairEnd, 0, 1e15, null), repairTo: n(o.repairTo, 0, 100, null), ...(o.keep === true && { keep: true }) };
}
function readPlayer(o) {
  if (typeof o?.id !== 'string' || typeof o.name !== 'string' || !Number.isInteger(o.shopId) || o.shopId < 0 || o.shopId >= SHOPS.length) throw new Error('oyuncu kaydı geçersiz');
  const base = freshState(), upgrades = emptyUpgrades();
  for (const k in UPGRADES) upgrades[k] = Math.round(n(o.upgrades?.[k], 0, UPGRADES[k].max, 0));
  const inv = (Array.isArray(o.inv) ? o.inv : []).map(readItem).filter(Boolean), slots = {};
  for (const [k, s] of Object.entries(o.slots || {})) {
    const item = readItem(s?.item); if (!item) continue;
    if (/^\d+$/.test(k) && +k < slotCount(upgrades)) slots[+k] = { item, price: Math.round(n(s.price, 1, MAX_PRICE, 1)) }; else inv.push(item);
  }
  const stats = { ...base.stats }; for (const k in stats) stats[k] = Math.round(n(o.stats?.[k], 0, 1e12, 0));
  return {
    id: o.id, name: o.name, look: look(o.look), shopId: o.shopId, shopName: cleanText(String(o.shopName ?? o.name)).slice(0, 24) || o.name,
    money: Math.round(n(o.money, 0, MAX_MONEY, base.money)), rep: Math.round(n(o.rep, 0, MAX_REP, base.rep)), inv, slots, upgrades, autoPct: Math.round(n(o.autoPct, 50, 100, 85)),
    stats, history: (Array.isArray(o.history) ? o.history : []).filter((h) => h && typeof h.text === 'string').slice(-40).map((h) => ({ ts: n(h.ts, 0, 1e15, 0), kind: String(h.kind), text: h.text, amount: n(h.amount, -1e12, 1e12, 0) })),
    pin: typeof o.pin?.salt === 'string' && typeof o.pin.hash === 'string' ? { salt: o.pin.salt, hash: o.pin.hash } : null,
    tokens: (Array.isArray(o.tokens) ? o.tokens : []).filter((t) => typeof t === 'string').slice(-4), bailoutDay: n(o.bailoutDay, 0, 1e9, 0),
    mins: n(o.mins, 0, 1e9, 0), bank: readBank(o.bank, n(o.mins, 0, 1e9, 0)), ...readCars(o), ...readLots(o, n(o.mins, 0, 1e9, 0)), ...readArms(o), ...readArena(o), ...readWorker(o, n(o.mins, 0, 1e9, 0)),
  };
}

export function restore(g, json) {
  const d = JSON.parse(json);
  if (d?.v !== 1 || !Array.isArray(d.players)) throw new Error('kayıt biçimi tanınmadı');
  const players = d.players.map(readPlayer), taken = new Set();
  for (const p of players) { if (taken.has(p.shopId)) throw new Error('iki oyuncu aynı dükkanda'); taken.add(p.shopId); }
  for (const k in g.seq) g.seq[k] = Math.max(g.seq[k], Math.round(n(d.seq?.[k], 1, 1e12, 1)));
  g.minute = n(d.minute, 0, 1e9, g.minute);
  if (d.trend && typeof d.trend.hot === 'string' && typeof d.trend.cold === 'string') g.trend = { hot: d.trend.hot, cold: d.trend.cold };
  g.nextAuction = nextAuctionAfter(g.minute - 1e-6);
  restoreMarket(g, d.market); g.bankMinute = g.minute;
  const lots = new Set(); for (const p of players) p.lots = p.lots.filter((l) => !lots.has(l.lot) && lots.add(l.lot)); // bir arsanın tek sahibi olur
  for (const p of players) addPlayer(g, p); restoreCars(g, d.garage);
  g.dirty = false;
}

// Bozuk dosyayı .bak yapar; eski yedek varsa üzerine yazmaz
export function setAside(file, now = Date.now()) {
  let bak = file + '.bak'; try { closeSync(openSync(bak, 'r')); bak = `${file}.${now}.bak`; } catch { /* boşta */ }
  renameSync(file, bak); return bak;
}

export function createStore(g, dir, log = console) {
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'save.json'), tmp = file + '.tmp';
  let busy = null;
  async function write() {
    g.dirty = false; const json = serialize(g);
    try {
      const fh = await open(tmp, 'w'); try { await fh.writeFile(json); await fh.sync(); } finally { await fh.close(); }
      // Windows'ta virüs tarayıcı dosyayı kısa süre tutabilir
      for (let i = 0; ; i++) try { await rename(tmp, file); break; } catch (e) { if (i >= 5) throw e; await sleep(60 * (i + 1)); }
    } catch (e) { g.dirty = true; throw e; }
  }
  const store = {
    file,
    load() {
      let json; try { json = readFileSync(file, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; return 'yeni'; }
      try { restore(g, json); return 'yüklendi'; } catch (e) { const bak = setAside(file, g.now()); log.error(`Kayıt okunamadı (${e.message}). Yedeklendi: ${bak}. Yeni dünya açılıyor.`); return 'bozuk'; }
    },
    async save(force = false) {
      if (!force && !g.dirty) return;
      while (busy) await busy.catch(() => {});
      busy = write(); try { await busy; } finally { busy = null; }
    },
    // Süren kaydın bitmesini bekler: kapanış kaydının üstüne eski hâli yazılmasın
    async idle() { while (busy) await busy.catch(() => {}); },
    // Kapanışta: süreç bitmeden diske insin
    saveSync() {
      const t = file + '.exit.tmp', fd = openSync(t, 'w'); try { writeSync(fd, serialize(g)); fsyncSync(fd); } finally { closeSync(fd); }
      for (let i = 0; ; i++) try { renameSync(t, file); break; } catch (e) { if (i >= 7) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 60 * (i + 1)); }
      g.dirty = false;
    },
  };
  g.save = store.save;
  return store;
}
