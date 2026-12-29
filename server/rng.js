// Tohumlanabilir rastgelelik (mulberry32). Testler sabit tohum verir.
import { randomBytes } from 'node:crypto';

export function createRng(seed = randomBytes(4).readUInt32LE()) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    exp: () => -Math.log(1 - next()),
    normal: (m, sd) => m + sd * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()),
    weighted(arr, weightOf) {
      let total = 0; const w = arr.map((x) => { const v = Math.max(0, weightOf(x)); total += v; return v; });
      let r = next() * total;
      for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r < 0) return arr[i]; }
      return arr[arr.length - 1];
    },
    shuffle(arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  };
  return rng;
}
