// Mezatlar. Her sınıfın kendi hattı vardır (g.lanes[tier]): ucuz, orta ve pahalı bloklarda birer depo aynı anda açılır, VIP kendi takvimiyle.
// Hat: önizleme -> teklif -> satış/satılmadı -> kapanış. Üç blok da boşalınca AUCTION.turMs sayılır, sonra yeni tur.
import { AUCTION, VIP, bidResetMs, isNightAuction, startPriceFor } from '../shared/constants.js';
import { nextMinBid, fmtMoney, itemValue, invCap } from '../shared/economy.js';
import { UNITS, inYard, unitTier } from '../shared/layout.js';
import { VIP_ARABA } from '../shared/cars.js';
import { fail, int, MAX_MONEY } from './check.js';
import { itemView, note, onlineCount, setMoney, setReserved, systemChat, toast, touch } from './core.js';
import { vipCar } from './cars.js';
import { dayOf, sendClock } from './clock.js';
import { AUCTIONEER, say } from './lines.js';
import { layoutUnit, rollContents } from './units.js';

const LANES = 4, TUR = [0, 1, 2];
export function initLanes(g) {
  g.lanes = Array(LANES).fill(null); g.turAt = null; g.lastUnits = Array(LANES).fill(-1);
  // Tek hatla çalışan yerler için: açık olan ilk mezat. null yazmak hepsini kapatır
  Object.defineProperty(g, 'auction', { get: () => g.lanes.find(Boolean) ?? null, set: (v) => { if (v) g.lanes[v.tier] = v; else g.lanes.fill(null); }, configurable: true });
}
export function auctionView(a) {
  return a && {
    id: a.id, unit: a.unit, tier: a.tier, kind: a.kind, phase: a.phase, endsAt: a.endsAt, hint: a.hint, count: a.items.length, items: a.view,
    startPrice: a.startPrice, bid: a.bid, history: a.history, result: a.result, ...(a.tier === VIP.tier && { sahte: a.sahte, araba: !!a.araba }),
  };
}
export const auctionViews = (g) => g.lanes.map(auctionView);
export const sendAuction = (g, tier) => g.net.broadcast({ t: 'auction', tier, auction: auctionView(g.lanes[tier]) });
export const auctioneer = (g, a, lines, vars) => g.net.broadcast({ t: 'say', who: 'auctioneer', tier: a.tier, text: say(g.rng, lines, vars) });

export function openAuction(g, kind, tier = 1) {
  const vip = tier === VIP.tier, day = dayOf(g.minute), { theme, items: rolled, sahte } = rollContents(g, { kind, day, tier }), { items, view } = layoutUnit(g.rng, rolled);
  const birim = UNITS.map((_, i) => i).filter((i) => unitTier(i) === tier), unit = g.rng.pick(birim.length > 1 ? birim.filter((i) => i !== g.lastUnits[tier]) : birim); g.lastUnits[tier] = unit; // VIP'in tek birimi var
  const araba = vip && g.rng.chance(VIP.arabaSans) ? VIP_ARABA : null;
  const a = g.lanes[tier] = {
    id: 'a' + g.seq.auction++, unit, tier, kind, phase: 'preview', endsAt: g.now() + (vip ? VIP.previewMs : AUCTION.previewMs), hint: theme.hint, items, view, sahte, araba,
    startPrice: startPriceFor(items.length, tier) + (araba ? VIP.arabaFark : 0), trueValue: Math.round(items.reduce((s, it) => s + itemValue(it, g.trend), 0)),
    bid: null, bidCount: 0, history: [], result: null, hardEnd: 0, called: 0, warned: new Set(),
  };
  sendAuction(g, tier); if (vip) systemChat(g, `VIP depo açıldı! Başlangıç ${fmtMoney(a.startPrice)}, sahtelik oranı %${sahte}${araba ? '. İçinde özel araba var!' : ''}`);
  auctioneer(g, a, kind === 'gece' ? AUCTIONEER.night : AUCTIONEER.open, { ipucu: theme.hint }); return a;
}

function startBidding(g, a) {
  const now = g.now();
  a.phase = 'bidding'; a.endsAt = now + AUCTION.firstBidMs; a.hardEnd = now + AUCTION.maxBiddingMs; a.called = 0;
  sendAuction(g, a.tier); auctioneer(g, a, AUCTIONEER.start, { tutar: fmtMoney(a.startPrice) });
}

// Oyuncunun bütün hatlardaki açık teklifleri (except: bu hat sayılmaz)
const ayrilan = (g, id, except = null) => g.lanes.reduce((s, a) => s + (a && a !== except && a.phase === 'bidding' && a.bid?.by.id === id ? a.bid.amount : 0), 0);
const rezerv = (g, id) => { const p = g.players.get(id); if (p) setReserved(g, p, ayrilan(g, id)); };

export function placeBid(g, a, by, amount) {
  const now = g.now(), prev = a.bid?.amount ?? a.startPrice, eski = a.bid?.by.id;
  a.bid = { amount, by }; a.bidCount++; a.called = 0; if (eski) rezerv(g, eski); rezerv(g, by.id);
  a.history.push({ name: by.name, amount, kind: by.kind }); if (a.history.length > 10) a.history.shift();
  a.endsAt = Math.min(now + bidResetMs(a.bidCount), a.hardEnd);
  sendAuction(g, a.tier);
  if (amount - prev >= Math.max(200, prev * 0.35)) auctioneer(g, a, AUCTIONEER.jump, { ad: by.name, tutar: fmtMoney(amount) });
  else if (g.rng.chance(0.22)) auctioneer(g, a, AUCTIONEER.bid, { ad: by.name, tutar: fmtMoney(amount) });
}

const uzak = (p, a) => { const u = UNITS[a.unit]; return Math.hypot(p.p[0] - u.x, p.p[2] - u.z); };
// tier verilmezse oyuncuya en yakın açık depo
export function playerBid(g, p, amount, tier) {
  const a = tier === undefined ? g.lanes.filter(Boolean).sort((x, y) => (y.phase === 'bidding') - (x.phase === 'bidding') || uzak(p, x) - uzak(p, y))[0] : g.lanes[int(tier, 0, LANES - 1, 'Depo sınıfı')];
  if (a?.phase !== 'bidding' || g.now() >= a.endsAt) fail(a?.phase === 'preview' ? 'Açık arttırma henüz başlamadı' : 'Şu an teklif alınmıyor');
  int(amount, 1, MAX_MONEY, 'Teklif');
  if (!inYard(p.p[0], p.p[2])) fail('Teklif vermek için depo avlusunda olmalısın');
  if (a.bid?.by.id === p.id) fail('En yüksek teklif zaten senin');
  const min = nextMinBid(a), baska = ayrilan(g, p.id, a);
  if (amount < min) fail(`Teklif en az ${fmtMoney(min)} olmalı`);
  if (amount > p.money - baska) fail(baska ? 'Paranın bir kısmı öteki depodaki teklifinde' : 'Paran bu teklife yetmiyor');
  const over = p.inv.length + a.items.length - invCap(p.upgrades);
  if (over > 0 && !a.warned.has(p.id)) { a.warned.add(p.id); toast(g, p, 'info', `Kazanırsan stok odan ${over} eşya taşacak; yer açana kadar başka oyuncudan alamaz, yuvadan indiremezsin.`); }
  placeBid(g, a, { kind: 'player', id: p.id, name: p.name }, amount);
  g.net.broadcast({ t: 'emote', id: p.id, e: 'bid' });
}

// Hesabı silinen ya da sıfırlanan oyuncunun teklifleri düşer, arttırma sürer
export function voidBid(g, playerId) {
  for (const a of g.lanes) {
    if (a?.bid?.by.id !== playerId || a.phase !== 'bidding') continue;
    a.bid = null; a.history = []; a.called = 0; a.endsAt = g.now() + AUCTION.firstBidMs; a.hardEnd = Math.max(a.hardEnd, a.endsAt); sendAuction(g, a.tier);
  }
  rezerv(g, playerId);
}

function settle(g, a) {
  a.endsAt = g.now() + AUCTION.soldMs;
  if (!a.bid) { a.phase = 'unsold'; sendAuction(g, a.tier); auctioneer(g, a, AUCTIONEER.unsold); return; }
  const { amount, by } = a.bid; a.phase = 'sold'; a.result = { ...by, amount }; rezerv(g, by.id);
  const p = g.players.get(by.id);
  if (p) {
    setMoney(g, p, p.money - amount); p.inv.push(...a.items); p.stats.unitsWon++; p.stats.spent += amount;
    touch(g, p, 'inv', 'stats'); note(g, p, 'auction', `Depo ${a.unit + 1} kazanıldı (${a.items.length} eşya)`, -amount);
  }
  sendAuction(g, a.tier); auctioneer(g, a, AUCTIONEER.sold, { ad: by.name, tutar: fmtMoney(amount) });
  if (p) {
    const loot = { t: 'loot', unit: a.unit, price: amount, items: a.items.map((it) => itemView(it, p.upgrades)), hint: a.hint };
    if (p.online) g.net.toPlayer(p.id, loot); else p.missedLoot = loot;
    if (a.araba) { const ad = vipCar(g, p, a.araba); systemChat(g, `${p.name} VIP depodan ${ad} çıkardı!`); toast(g, p, 'good', `${ad} senin! Garajında duruyor.`); }
    if (p.inv.length > invCap(p.upgrades)) toast(g, p, 'info', `Stok odan taştı (${p.inv.length}/${invCap(p.upgrades)}). Eşyaların güvende ama yer açman gerek.`);
    systemChat(g, `${p.name}, depo ${a.unit + 1} için ${fmtMoney(amount)} verdi ve kazandı.`);
  }
}

function tickLane(g, a) {
  const now = g.now();
  if (a.phase === 'bidding') { if (now < a.endsAt) callOut(g, a, a.endsAt - now); else settle(g, a); }
  else if (now >= a.endsAt) { if (a.phase === 'preview') startBidding(g, a); else { g.lanes[a.tier] = null; g.gapUntil = now + AUCTION.gapMs; sendAuction(g, a.tier); } }
}
export function tickAuction(g) {
  const now = g.now(); for (const a of g.lanes) if (a) tickLane(g, a);
  // Elle ya da takvimle istenenler: hattı boşsa açılır. Düz metin 'normal' ya da 'gece' orta sınıftır
  for (let i = 0; i < g.queue.length && now >= g.gapUntil; i++) { const q = typeof g.queue[i] === 'string' ? { kind: g.queue[i], tier: 1 } : g.queue[i]; if (g.lanes[q.tier]) continue; g.queue.splice(i--, 1); openAuction(g, q.kind, q.tier); }
  if (!g.config.otoMezat || !onlineCount(g)) { g.turAt = null; return; }
  if (TUR.some((t) => g.lanes[t])) { if (g.turAt !== null) { g.turAt = null; sendClock(g); } return; }
  if (g.turAt === null) { g.turAt = now + AUCTION.turMs; sendClock(g); return; }
  if (now < g.turAt) return; g.turAt = null; const gece = isNightAuction(Math.floor(g.minute % 1440 / 60));
  for (const t of TUR) openAuction(g, gece && t === 2 ? 'gece' : 'normal', t); sendClock(g);
}
function callOut(g, a, left) {
  if (!a.bid) return;
  const stage = left < 1300 ? 2 : left < 3000 ? 1 : 0;
  if (stage > a.called) { a.called = stage; auctioneer(g, a, stage === 2 ? AUCTIONEER.twice : AUCTIONEER.once, { tutar: fmtMoney(a.bid.amount) }); }
}
