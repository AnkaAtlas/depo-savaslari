// Çarpışma: eksene hizalı kutular + (büyük haritada) çapsül ve elips engeller. 8 m'lik ızgara: maliyet haritanın büyüklüğüne değil çevredeki engele bağlı.
// add(...) kutu döndürür: `on` ile açılıp kapanır, x0/x1/z0/z1 değiştirilirse kutu kendiliğinden "hareketli" listesine geçer; remove(kutu) siler.
// addSeg: eğik duvar/bariyer (yarıçaplı doğru parçası), addEllipse: göl. İkisi de yalnız yürüyüşü ve arabayı durdurur, kamerayı durdurmaz.
const S = 8, OFF = 512, N = 160, PAD = 0.35; // hücre boyu, kayma, bir kenardaki hücre sayısı (-512..768 m), ışın şişirme payı
const cell = (v) => { const c = (v + OFF) / S | 0; return c < 0 ? 0 : c >= N ? N - 1 : c; };

export function createColliders() {
  const boxes = [], grid = new Map(), moving = []; let stamp = 0;
  const touch = (b) => { if (b.fixed) { b.fixed = false; unlink(b); moving.push(b); } };
  class Box {
    constructor(x0, z0, x1, z1, y0, y1, walk, cam) { this.a0 = Math.min(x0, x1); this.a1 = Math.max(x0, x1); this.c0 = Math.min(z0, z1); this.c1 = Math.max(z0, z1); this.y0 = y0; this.y1 = y1; this.walk = walk && y0 < 1.7; this.cam = cam; this.on = true; this.kind = 0; this.fixed = false; this.seen = 0; this.carOnly = false; }
    get x0() { return this.a0; } set x0(v) { this.a0 = v; touch(this); } get x1() { return this.a1; } set x1(v) { this.a1 = v; touch(this); }
    get z0() { return this.c0; } set z0(v) { this.c0 = v; touch(this); } get z1() { return this.c1; } set z1(v) { this.c1 = v; touch(this); }
  }
  const span = (b, fn) => { for (let j = cell(b.c0 - PAD), je = cell(b.c1 + PAD); j <= je; j++) for (let i = cell(b.a0 - PAD), ie = cell(b.a1 + PAD); i <= ie; i++) fn(j * N + i); };
  function link(b) { b.fixed = true; boxes.push(b); span(b, (k) => { const l = grid.get(k); if (l) l.push(b); else grid.set(k, [b]); }); return b; }
  function unlink(b) { for (const l of grid.values()) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } }
  // walk: oyuncuyu ve arabayı durdurur, cam: kamerayı/görüşü durdurur, car: yalnız arabayı durdurur (kapı boşlukları)
  const add = (x0, z0, x1, z1, y0 = 0, y1 = 4, { walk = true, cam = true, car = false } = {}) => { const b = new Box(x0, z0, x1, z1, y0, y1, walk, cam); b.carOnly = car; return link(b); };
  function addSeg(x0, z0, x1, z1, r, y1 = 1) { const b = new Box(Math.min(x0, x1) - r, Math.min(z0, z1) - r, Math.max(x0, x1) + r, Math.max(z0, z1) + r, 0, y1, true, false); b.kind = 1; b.p = [x0, z0, x1 - x0, z1 - z0, r, (x1 - x0) ** 2 + (z1 - z0) ** 2 || 1e-9]; return link(b); }
  function addEllipse(x, z, rx, rz, y1 = 1) { const b = new Box(x - rx, z - rz, x + rx, z + rz, 0, y1, true, false); b.kind = 2; b.p = [x, z, rx, rz]; return link(b); }
  const out = { x: 0, z: 0, hit: false };
  // Tek engel: iç içeyse out.x/z'yi dışarı iter
  // yuk: ayakların yüksekliği; engelin üstündeysek çarpmayız
  let yuk = 0; const PAY = 0.12;
  function push(b, r, car) {
    if (yuk > 0 && b.y1 <= yuk + PAY) return false;
    let x = out.x, z = out.z; if (!b.on || !b.walk || (b.carOnly && !car) || x + r <= b.a0 || x - r >= b.a1 || z + r <= b.c0 || z - r >= b.c1) return false;
    if (b.kind === 2) { const [ex, ez, rx, rz] = b.p, u = (x - ex) / (rx + r), v = (z - ez) / (rz + r), d = Math.hypot(u, v); if (d >= 1) return false; if (d < 1e-6) out.x = ex + rx + r; else { out.x = ex + u / d * (rx + r); out.z = ez + v / d * (rz + r); } return out.hit = true; }
    let cx, cz, R = r;
    if (b.kind === 1) { const p = b.p; let t = ((x - p[0]) * p[2] + (z - p[1]) * p[3]) / p[5]; t = t < 0 ? 0 : t > 1 ? 1 : t; cx = p[0] + p[2] * t; cz = p[1] + p[3] * t; R += p[4]; }
    else { cx = x < b.a0 ? b.a0 : x > b.a1 ? b.a1 : x; cz = z < b.c0 ? b.c0 : z > b.c1 ? b.c1 : z; }
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
    if (d2 > 0) { if (d2 >= R * R) return false; const d = Math.sqrt(d2), k = (R - d) / d; x += dx * k; z += dz * k; }
    else if (b.kind === 1) x += R;
    else { // merkez kutunun içinde: en yakın kenardan çıkar
      const l = x - b.a0, q = b.a1 - x, n = z - b.c0, f = b.c1 - z, m = Math.min(l, q, n, f);
      if (m === l) x = b.a0 - r; else if (m === q) x = b.a1 + r; else if (m === n) z = b.c0 - r; else z = b.c1 + r;
    }
    out.x = x; out.z = z; return out.hit = true;
  }
  function resolve(x, z, r, car = false, y = 0) {
    yuk = y;
    out.hit = false; out.x = x; out.z = z;
    for (let it = 0; it < 3; it++) {
      let moved = false; const s = ++stamp, i0 = cell(out.x - r), i1 = cell(out.x + r), j0 = cell(out.z - r), j1 = cell(out.z + r);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const l = grid.get(j * N + i); if (l) for (let k = 0; k < l.length; k++) { const b = l[k]; if (b.seen !== s) { b.seen = s; if (push(b, r, car)) moved = true; } } }
      for (let k = 0; k < moving.length; k++) if (push(moving[k], r, car)) moved = true;
      if (!moved) break;
    }
    return out;
  }
  // a -> b doğru parçasında ilk isabet oranı (1 = engel yok). grow: kutu şişirme payı (en çok PAD)
  let best = 1;
  function hit(b, ax, ay, az, dx, dy, dz, grow) {
    if (!b.on || !b.cam) return; let t0 = 0, t1 = best, a, c;
    if (dx > 1e-7 || dx < -1e-7) { a = (b.a0 - grow - ax) / dx; c = (b.a1 + grow - ax) / dx; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return; } else if (ax < b.a0 - grow || ax > b.a1 + grow) return;
    if (dz > 1e-7 || dz < -1e-7) { a = (b.c0 - grow - az) / dz; c = (b.c1 + grow - az) / dz; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return; } else if (az < b.c0 - grow || az > b.c1 + grow) return;
    if (dy > 1e-7 || dy < -1e-7) { a = (b.y0 - grow - ay) / dy; c = (b.y1 + grow - ay) / dy; if (a > c) { const s = a; a = c; c = s; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return; } else if (ay < b.y0 - grow || ay > b.y1 + grow) return;
    if (t0 > 0) best = t0;
  }
  // Ayağın altındaki en yüksek engelin üstü (yoksa 0): y'nin üstündekiler sayılmaz
  function zemin(x, z, y, r = 0.14) {
    let en = 0; const bak = (b) => { if (b.on && b.walk && !b.carOnly && b.kind === 0 && b.y1 <= y + PAY && b.y1 > en && x + r > b.a0 && x - r < b.a1 && z + r > b.c0 && z - r < b.c1) en = b.y1; };
    const l = grid.get(cell(z) * N + cell(x)); if (l) for (const b of l) bak(b); for (const b of moving) bak(b); return en;
  }
  function ray(ax, ay, az, bx, by, bz, grow = 0) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, s = ++stamp; best = 1; for (let k = 0; k < moving.length; k++) hit(moving[k], ax, ay, az, dx, dy, dz, grow);
    let i = cell(ax), j = cell(az); const ie = cell(bx), je = cell(bz), si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(S / (dx || 1e-9)), tj = Math.abs(S / (dz || 1e-9)); // hücreler boyunca ilerle, bulunandan uzağa bakma
    let ni = Math.abs(((i + (dx > 0 ? 1 : 0)) * S - OFF - ax) / (dx || 1e-9)), nj = Math.abs(((j + (dz > 0 ? 1 : 0)) * S - OFF - az) / (dz || 1e-9));
    for (let g = 0; g < 2 * N; g++) {
      const l = grid.get(j * N + i); if (l) for (let k = 0; k < l.length; k++) { const b = l[k]; if (b.seen !== s) { b.seen = s; hit(b, ax, ay, az, dx, dy, dz, grow); } }
      if (i === ie && j === je) break; const t = Math.min(ni, nj); if (t > best || t > 1) break; if (ni < nj) { i += si; ni += ti; } else { j += sj; nj += tj; }
    }
    return best;
  }
  return { boxes, add, addSeg, addEllipse, resolve, zemin, ray, remove(b) { let i = boxes.indexOf(b); if (i < 0) return; boxes.splice(i, 1); if (b.fixed) unlink(b); else if ((i = moving.indexOf(b)) >= 0) moving.splice(i, 1); b.on = false; } };
}
