// Oyun saati: dakika sayacı, gece hızı, gün dönümü, mezat saatleri.
import { DAY_SPEED, NIGHT_MULT, NIGHT_END, VIP, nextVip } from '../shared/constants.js';
import { CATEGORIES } from '../shared/catalog.js';
import { systemChat } from './core.js';

const DAY = 1440, NIGHT_END_MIN = NIGHT_END * 60;
export const dayOf = (minute) => Math.floor(minute / DAY) + 1;
export const clockSpeed = (g) => g.paused ? 0 : DAY_SPEED * g.dayMult * (g.minute % DAY < NIGHT_END_MIN ? NIGHT_MULT : 1);
// Sıradaki VIP mezadı
export const nextAuctionAfter = (minute) => ({ hour: VIP.hour, at: nextVip(minute), kind: 'normal', tier: VIP.tier });

export function clockView(g) {
  return { now: Math.round(g.minute * 1000) / 1000, speed: clockSpeed(g), s: g.now(), day: dayOf(g.minute), next: g.nextAuction, trend: g.trend, tur: g.turAt };
}
export function sendClock(g) {
  g.sentSpeed = clockSpeed(g); g.clockAt = g.now();
  g.net.broadcast({ t: 'clock', clock: clockView(g) });
}

export function rollTrend(g) {
  const cats = Object.keys(CATEGORIES).filter((c) => c !== 'hurda');
  const hot = g.rng.pick(cats.filter((c) => c !== g.trend?.hot));
  return { hot, cold: g.rng.pick(cats.filter((c) => c !== hot)) };
}
function newDay(g) {
  g.trend = rollTrend(g); g.dirty = true;
  systemChat(g, `${dayOf(g.minute)}. gün başladı. Bugün ${CATEGORIES[g.trend.hot].name} çok aranıyor, ${CATEGORIES[g.trend.cold].name} pek ilgi görmüyor.`);
  if (dayOf(g.minute) % VIP.every === 0 ) systemChat(g, `Bugün saat ${VIP.hour}.00'de VIP depo açılıyor. Para biriktir!`);
}

export function advanceClock(g, dt) {
  if (g.paused) { if (g.sentSpeed !== 0) sendClock(g); return; }
  const day = dayOf(g.minute);
  // Hız gece/gündüz sınırında değişir; büyük adımlarda sınır atlanmasın diye parça parça ilerle
  for (let left = dt; left > 1e-9;) {
    const speed = clockSpeed(g), inDay = g.minute % DAY;
    const edge = g.minute - inDay + (inDay < NIGHT_END_MIN ? NIGHT_END_MIN : DAY);
    const need = (edge - g.minute) / speed;
    if (need <= left) { g.minute = edge; left -= need; } else { g.minute += left * speed; left = 0; }
  }
  g.dirty = true;
  const changedDay = dayOf(g.minute) !== day;
  if (changedDay) newDay(g);
  let opened = false;
  while (g.minute >= g.nextAuction.at) { g.queue.push({ kind: g.nextAuction.kind, tier: g.nextAuction.tier }); g.nextAuction = nextAuctionAfter(g.nextAuction.at); opened = true; }
  if (changedDay || opened || clockSpeed(g) !== g.sentSpeed) sendClock(g);
}

// Yönetici: bir sonraki `hour` saatine atla. Aradaki VIP mezadı açılmaz, tam o saatteki açılır.
export function skipTo(g, hour) {
  const day = dayOf(g.minute), start = Math.floor(g.minute / DAY) * DAY;
  let at = start + hour * 60; if (at <= g.minute) at += DAY;
  g.minute = at; g.dirty = true;
  if (dayOf(at) !== day) newDay(g);
  g.nextAuction = nextAuctionAfter(at - 1e-6);
  sendClock(g);
}
