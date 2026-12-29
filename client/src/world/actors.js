// Bütün karakterler: ben, öteki oyuncular (tamponlu ara değer; araçtayken yalnız konum ve ad), müşteriler (yol + zamandan belirlenir), mezatçı, tezgahtarlar, hurdacı, görevliler.
import * as THREE from 'three';
import { makeCrowd } from './models.js';
import { ANIM, EMOTES, NET, lookFromSeed } from '../../../shared/constants.js';
import { SHOPS, SCRAP, UNITS, UNIT_AUCTIONEER, unitToWorld, shopToWorld, shopRot, shopAt, BANK } from '../../../shared/layout.js';
import { CARLOT, DEALER, PIT } from '../../../shared/map.js';
import { fmtMoney } from '../../../shared/economy.js';
import { SELLER, SELLER_SPOTS } from '../../../shared/sellers.js';
import { MASALAR } from '../../../shared/eglence.js';
import { CAR_BY_ID } from '../../../shared/cars.js';
import { getCarGeometry } from '../models/index.js';
import { groundY } from './town.js';


const DELAY = 150, SNAPS = 10, DESKS = [{ x: 60.4, z: -8.4, r: -0.6 }, { x: 60.4, z: 8.4, r: -Math.PI / 2 - 0.5 }, { x: 59, z: -31, r: Math.PI }, { x: 197, z: 95, r: Math.PI }]; // blok sırasıyla mezatçıların bekleme yeri
const lerpA = (a, b, t) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const STEP_MS = 1000 / NET.posHz, clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = (l) => l[Math.random() * l.length | 0];
// Yerinde duran görevliler: [ad, görünüm, x, z, yön, sözler]
const STAFF = [
  ['Galerici Nejat', { skin: 1, hair: 5, shirt: 3, pants: 3, hairStyle: 1, extra: 1, build: 2 }, DEALER.door[0] - 2.4, DEALER.door[1] + 1.2, 0, ['Buyur, sıfır kilometre hepsi. Önce pistte dene, sonra al.', 'Direksiyona geçmeden karar verme derim.', 'Şu köşedekine iyi bak, haftaya kalmaz.']],
  ['Pazarcı Sadık', { skin: 3, hair: 1, shirt: 9, pants: 1, hairStyle: 2, hat: 1, extra: 1, build: 1 }, CARLOT.desk[0], CARLOT.desk[1] + 0.9, Math.PI, ['İkinci el ama birinci sınıf, gel bir tur at.', 'Boyası var mı diye sorma, cilası var.', 'Pazarlık yok, etikette ne yazıyorsa o.']],
  ['Pist Sorumlusu Ferda', { skin: 2, hair: 3, shirt: 0, pants: 4, hairStyle: 3, hat: 1, extra: 0, build: 0 }, PIT.x + 7.6, PIT.z, -Math.PI / 2, ['Kask tamamsa pist senin. Kapıları sırayla geç.', 'Viraja girmeden frene bas, çıkarken gaza.', 'Altın madalya sabır ister, bir tur daha at.']],
];
const AUCT_LOOK = { skin: 1, hair: 5, shirt: 6, pants: 3, hairStyle: 1, hat: 2, build: 2, extra: 1 }, SCRAP_LOOK = { skin: 3, hair: 0, shirt: 9, pants: 1, hairStyle: 1, hat: 1, build: 2, extra: 1 };

// Banka görevlileri ve silahçı: [ad, görünüm, x, z, yön, sözler]
const KRUPIYE = { hair: 1, shirt: 5, pants: 3, hairStyle: 1, hat: 0, extra: 0, build: 1 };
const POSTS = [
  ...MASALAR.filter((m) => m.tur !== 'makine').map((m, i) => ['', { ...KRUPIYE, skin: i % 5, hair: i % 5, hairStyle: 1 + i % 4, build: i % 2 }, m.x + (m.tur === 'rulet' ? 2.0 : 0), m.z + (m.tur === 'rulet' ? 0 : 1.15), m.tur === 'rulet' ? -Math.PI / 2 : Math.PI, ['Bahisler açık.', 'Şansın bol olsun.', 'Otur, bir el oyna.']]),
  ['Kapı Görevlisi Rıfat', { skin: 3, hair: 0, shirt: 6, pants: 3, hairStyle: 0, hat: 0, extra: 0, build: 2 }, 144.6, 70.6, Math.PI, ['Hoş geldin. Yalnız oyun parası geçer.', 'Makineler solda, masalar ortada.']],
  ['VIP Görevlisi Selin', { skin: 1, hair: 6, shirt: 4, pants: 3, hairStyle: 3, hat: 0, extra: 0, build: 0 }, 206.8, 72.6, Math.PI, ['Sahtelik oranı kapının üstünde yazar, oku da öyle ver parayı.', 'Altın Sultan bazen kasadan çıkar.']],
  ['Poligon Ustası Haydar', { skin: 2, hair: 5, shirt: 8, pants: 2, hairStyle: 1, hat: 1, extra: 1, build: 1 }, 184.5, 120.4, 0, ['Çizgide E ile başla, tıkla ya da F ile at.', 'Uzak hedef çok puan.']],
  ['Silahçı Cemal', { skin: 1, hair: 5, shirt: 8, pants: 2, hairStyle: 1, hat: 1, extra: 1, build: 2 }, -44, 10.3, Math.PI, ['Hırsızlar dadanmış diyorlar. Eli boş kalma.', 'Bunlar korkutmak için, kimse incinmez.', 'Süpürgeyle olmaz o iş, gel bak.']],
  ['Gişe Görevlisi', { skin: 1, hair: 2, shirt: 5, pants: 0, hairStyle: 4, hat: 0, extra: 2, build: 0 }, BANK.x - 1.7, BANK.z - 9.7, 0, ['Hoş geldin, hangi işlemi yapalım?', 'Vadeli hesap açana çay bizden.', 'Sıra yok, buyur hemen bakalım.']],
  ['Kredi Uzmanı', { skin: 2, hair: 0, shirt: 6, pants: 3, hairStyle: 1, hat: 0, extra: 0, build: 1 }, BANK.x + 1.7, BANK.z - 9.7, 0, ['Kredi mi lazım? Limitine bir bakalım.', 'Taksidi gününde ödeyenin saygınlığı düşmez.', 'Yatırımda acele yok, fiyatlar her saat oynar.']],
];

export function createActors({ scene, store, net, labels, colliders }) {
  const crowd = makeCrowd(180); // 8 dolu dükkanda ~150 karakter; kalabalık dolarsa kendi büyür
  scene.add(crowd.object); const list = [];
  const blob = blobs(scene, 64);
  // Ortak varlık: karakter + isim + balon
  function actor(look, name, o = {}) {
    const a = { h: crowd.add(look), x: 0, y: 0, z: 0, r: 0, name: null, bubble: null, bubbleT: 0, emote: 0, emoteT: 0, los: 1, see: 1, shown: true, hideSelf: false, far: o.far ?? 70, nameFar: o.nameFar ?? 26, anim: 0, speed: 0, sx: 0, sy: 0, sd: 0, sw: 0, ...o };
    if (name) { a.name = labels.over(o.style ?? 'name', name, o.tint, o.size); a.nameLen = name.length; } list.push(a); return a;
  }
  function kill(a) { a.h.remove(); a.name?.remove(); a.bubble?.remove(); const i = list.indexOf(a); if (i >= 0) { list[i] = list[list.length - 1]; list.pop(); } }
  function say(a, style, text, extra, sec) { if (!a) return; if (a.bubble && a.bubble.style !== style) { a.bubble.remove(); a.bubble = null; } if (a.bubble) a.bubble.setText(text, extra); else a.bubble = labels.over(style, text, extra, style === 'bubble' ? 0.0044 : 0.0062); a.bubbleT = sec; a.pop = 0; }
  const emote = (a, id, sec = 2.4) => { if (a && id) { a.emote = id; a.emoteT = sec; } };

  // ---- Ben ve öteki oyuncular ----
  let me = null; const players = new Map();
  function syncPlayers() {
    if (!store.me) return; if (!me) me = actor(store.me.look, null, { far: 1e9 }); else me.h.setLook(store.me.look);
    for (const [id, p] of store.players) {
      if (id === store.me.id) continue; let a = players.get(id); if (p.online === false) { if (a) { kill(a); players.delete(id); } continue; }
      if (!a) { a = actor(p.look, p.name, { tint: '#6fd0c0', nameFar: 45, kind: 'player', id }); a.buf = Array.from({ length: SNAPS }, () => ({ s: 0, x: 0, y: 0, z: 0, r: 0, a: 0 })); a.n = a.dv = a.lag = a.pt = a.ex = a.ez = a.er = 0; push(a, 0, p.p, p.r, p.veh ? ANIM.drive : p.a); players.set(id, a); } else { a.h.setLook(p.look); a.name?.setText(p.name, '#6fd0c0'); }
    }
    for (const [id, a] of players) if (!store.players.has(id)) { kill(a); players.delete(id); }
  }
  // Sürücü konumunu tam 12 Hz'lik adımlarla yollar, sunucunun yayın aralığına 0, 1 ya da 2 adım düşer. Düşen adım sayısı hem alınan yoldan (hız
  // sürekliliği) hem geçen süreden kestirilip gerçek gönderim anı bulunur: hız dalgalanmaz. Oynatma saati ağ gecikmesine uyar, boşluk kısa süre ileri taşımayla dolar, düzeltme kareler boyunca erir.
  const OUT = { x: 0, z: 0, r: 0, a: 0 };
  function locate(a, t) {
    const b = a.buf, hi = a.n - 1, lo = Math.max(0, a.n - SNAPS); let k = hi; while (k > lo && b[k % SNAPS].s > t) k--; const D = ANIM.drive, p = b[k % SNAPS], o = k > lo ? b[(k - 1) % SNAPS] : null, po = o && o.a === D && p.a === D && p.s - o.s < 1300; OUT.x = p.x; OUT.z = p.z; OUT.r = p.r; OUT.a = p.a; if (p.a !== D) return;
    if (k === hi) { if (!po || t <= p.s) return; const h = p.s - o.s, v = Math.hypot(p.x - o.x, p.z - o.z) / h * 1000, e = 240 * (1 - Math.exp((p.s - t) / 240)) * clamp((v - 1) / 3, 0, 1); OUT.x += (p.x - o.x) / h * e; OUT.z += (p.z - o.z) / h * e; OUT.r += lerpA(0, p.r - o.r, 1) / h * Math.min(100, e); return; }
    const q = b[(k + 1) % SNAPS], h = q.s - p.s; if (q.a !== D || h <= 0 || Math.hypot(q.x - p.x, q.z - p.z) > 34) return; const u = k + 2 <= hi ? b[(k + 2) % SNAPS] : null, qu = u && u.a === D && u.s - q.s < 1300, f = clamp((t - p.s) / h, 0, 1), f2 = f * f, f3 = f2 * f, hp = f3 - 2 * f2 + f, hq = f3 - f2, e = 3 * f2 - 2 * f3, kp = po ? h / (q.s - o.s) : 1, kq = qu ? h / (u.s - p.s) : 1;
    OUT.x = p.x + (q.x - p.x) * e + hp * kp * (q.x - (po ? o.x : p.x)) + hq * kq * ((qu ? u.x : q.x) - p.x); OUT.z = p.z + (q.z - p.z) * e + hp * kp * (q.z - (po ? o.z : p.z)) + hq * kq * ((qu ? u.z : q.z) - p.z); OUT.r = lerpA(p.r, q.r, f);
  }
  function pushDrive(a, s, p, r) {
    const l = a.n ? a.buf[(a.n - 1) % SNAPS] : null; let t = s; const live = a.driving && a.pt > 0, chain = l && l.a === ANIM.drive && s - l.s < 1200;
    if (chain) {
      const d = Math.hypot(p[0] - l.x, p[2] - l.z), gap = s - l.s - STEP_MS / 2; if (d < 0.02 && a.dv > 3) return; /* bu aralığa konum düşmemiş */ let m = 1, low = 1e9;
      for (let k = 1, top = Math.ceil(gap / STEP_MS) + 3; k <= top; k++) { const h = k * STEP_MS / 1000, c = ((d / h - a.dv) / (1 + a.dv * 0.06 + 12 * h)) ** 2 + ((gap - k * STEP_MS) / 70) ** 2; if (c < low) { low = c; m = k; } }
      const e = gap - m * STEP_MS; t = Math.max(l.s + 20, l.s + m * STEP_MS + (Math.abs(e) > 260 ? e : e * 0.05)); a.dv += (d / (m * STEP_MS) * 1000 - a.dv) * 0.8;
    } else a.dv = 0;
    if (live) locate(a, a.pt); const bx = OUT.x, bz = OUT.z, br = OUT.r; const k = a.buf[a.n++ % SNAPS]; k.s = t; k.x = p[0]; k.y = p[1]; k.z = p[2]; k.r = r; k.a = ANIM.drive;
    if (live) { locate(a, a.pt); a.ex += bx - OUT.x; a.ez += bz - OUT.z; a.er = lerpA(0, a.er + br - OUT.r, 1); if (Math.hypot(a.ex, a.ez) > 14) a.ex = a.ez = a.er = 0; }
    if (s) { const late = net.serverNow() - t; a.lag = !chain || !a.lag ? late : a.lag + (late - a.lag) * (late > a.lag ? 0.5 : 0.012); }
  }
  function sampleDrive(a, now, dt) {
    const want = now - Math.min(900, a.lag || 0) - STEP_MS - 14, ms = dt * 1000; if (!a.pt || Math.abs(want - a.pt) > 700) a.pt = want; else { a.pt += ms; const far = Math.abs(want - a.pt) > 110 ? 0.12 : 0.05; a.pt += clamp((want - a.pt) * dt * 3, -ms * far, ms * far); }
    locate(a, a.pt); const k = Math.exp(-dt * 7), was = a.driving; a.ex *= k; a.ez *= k; a.er *= k; a.driving = OUT.a === ANIM.drive; a.anim = OUT.a; a.speed = 0; if (!a.driving) { a.pt = 0; a.ex = a.ez = a.er = 0; return; } if (!was) a.ex = a.ez = a.er = 0; a.x = OUT.x + a.ex; a.y = 0; a.z = OUT.z + a.ez; a.r = OUT.r + a.er;
  }
  function push(a, s, p, r, an) { if (an === ANIM.drive) return pushDrive(a, s, p, r); const b = a.buf; if (a.n && s && s - b[(a.n - 1) % SNAPS].s > 260) { const l = b[(a.n - 1) % SNAPS], k = b[a.n++ % SNAPS]; k.s = s - 90; k.x = l.x; k.y = l.y; k.z = l.z; k.r = l.r; k.a = l.a; } const k = b[a.n++ % SNAPS]; k.s = s; k.x = p[0]; k.y = p[1]; k.z = p[2]; k.r = r; k.a = an; }
  function onSnap(m) { for (let i = 0; i < m.p.length; i++) { const e = m.p[i], a = players.get(e[0]); if (a) { TP[0] = e[1]; TP[1] = e[2]; TP[2] = e[3]; push(a, m.s, TP, e[4], e[5]); } } }
  const TP = [0, 0, 0];
  function samplePlayer(a, t, now, dt0) {
    if (a.driving || a.buf[(a.n - 1) % SNAPS].a === ANIM.drive) return sampleDrive(a, now, dt0); const b = a.buf, hi = a.n - 1, lo = Math.max(0, a.n - SNAPS); let k = hi; while (k > lo && b[k % SNAPS].s > t) k--; const p = b[k % SNAPS], q = b[Math.min(hi, k + 1) % SNAPS]; const f = q.s > p.s ? Math.min(1, Math.max(0, (t - p.s) / (q.s - p.s))) : 1;
    const jump = Math.abs(q.x - p.x) + Math.abs(q.z - p.z) > 6; const g = jump ? 1 : f; const x = p.x + (q.x - p.x) * g, z = p.z + (q.z - p.z) * g; a.x = x; a.y = p.y + (q.y - p.y) * g; a.z = z; a.r = lerpA(p.r, q.r, g); a.anim = f >= 1 ? q.a : p.a; const dt = (q.s - p.s) / 1000; a.speed = f < 1 && dt > 0 && !jump ? Math.hypot(q.x - p.x, q.z - p.z) / dt : a.anim === ANIM.run ? 6.8 : a.anim === ANIM.walk ? 3.6 : 0;
  }

  // ---- Müşteriler ----
  const cust = new Map();
  function syncCustomer(c) {
    let a = cust.get(c.id); if (!a) { a = actor(c.ad ? { ...lookFromSeed(c.seed), shirt: 6, pants: 3, hat: c.ad === 'Hırsız' ? 3 : 2, build: 2 } : lookFromSeed(c.seed), c.ad ?? null, { tint: '#e0564a', nameFar: 40, kind: 'cust', id: c.id, far: 62 }); cust.set(c.id, a); a.r = 0; }
    a.c = c; const P = c.path; a.len = 0; for (let i = 1; i < P.length; i++) a.len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); a.doorIn = P.length > 1 && Math.abs(P[0][0]) === 44; const e = P[P.length - 1]; a.doorOut = P.length > 1 && Math.abs(e[0]) === 44 && Math.abs(e[1]) === 8;
  }
  function dropCustomer(id) { const a = cust.get(id); if (a) { kill(a); cust.delete(id); } }
  function sampleCustomer(a, now, dt) {
    const c = a.c, P = c.path; let d = Math.max(0, (now - c.t0) / 1000 * c.speed); const end = d >= a.len; if (end) d = a.len; const d0 = d; let i = 1, x = P[0][0], z = P[0][1], want = a.r;
    for (; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dz); if (d <= L || i === P.length - 1) { const f = L ? Math.min(1, d / L) : 1; x = P[i - 1][0] + dx * f; z = P[i - 1][1] + dz * f; if (L) want = Math.atan2(dx, dz); break; } d -= L; }
    if (a.doorIn && d0 < 2.6) z += Math.sign(z) * (1 - d0 / 2.6) ** 2 * 3; if (a.doorOut && a.len - d0 < 2.6) z += Math.sign(z) * (1 - (a.len - d0) / 2.6) ** 2 * 3;
    a.x = x; a.z = z; a.y = 0; if (end && c.face !== null && c.face !== undefined) want = c.face; a.r = a.fresh ? lerpA(a.r, want, Math.min(1, dt * 9)) : want; a.fresh = true; a.anim = end ? c.anim ?? 0 : c.speed > 3.4 ? ANIM.run : ANIM.walk; a.speed = end ? 0 : c.speed;
  }

  // ---- Mezatçı ----
  const auctioneers = [['Mezatçı Şükrü', AUCT_LOOK], ['Mezatçı Nuran', { ...AUCT_LOOK, hair: 2, shirt: 7, hairStyle: 4, hat: 0, build: 1, extra: 2 }], ['Mezatçı Kenan', { ...AUCT_LOOK, skin: 3, hair: 0, shirt: 4, hat: 1, build: 1 }], ['Mezatçı Vildan', { ...AUCT_LOOK, hair: 6, shirt: 1, hairStyle: 3, hat: 0, build: 0, extra: 2 }]].map(([ad, look], i) => Object.assign(actor(look, ad, { tint: '#ffcf5a', nameFar: 24, far: 90 }), DESKS[i], { goal: { ...DESKS[i] } })); 
  const dinlen = (i) => goTo(auctioneers[i], DESKS[i].x, DESKS[i].z, DESKS[i].r);
  const goTo = (a, x, z, r) => { a.goal = { x, z, r }; };
  const hat = [null, null, null, null], ilk = [true, true, true, true];
  function syncAuction(a, tier) {
    const old = hat[tier]; hat[tier] = a; const fresh = a && (!old || old.id !== a.id), jump = ilk[tier] || (fresh && a.phase !== 'preview'); ilk[tier] = false;
    if (a) {
      const auctioneer = auctioneers[tier], rot = UNITS[a.unit].rot; const d = unitToWorld(a.unit, [UNIT_AUCTIONEER[0], 0, UNIT_AUCTIONEER[1]]); goTo(auctioneer, d[0], d[2], rot + 0.35); if (jump) { auctioneer.x = d[0]; auctioneer.z = d[2]; auctioneer.r = auctioneer.goal.r; }
      const b = a.bid; if (b && b.amount !== (old?.id === a.id ? old?.bid?.amount : undefined) && !jump) { const who = b.by.id === store.me?.id ? me : players.get(b.by.id); if (who) { emote(who, ANIM.bid, 1.5); say(who, 'bubble', fmtMoney(b.amount), '#ffe9b0', 1.9); } }
      if (a.result && !old?.result) { const who = a.result.id === store.me?.id ? me : players.get(a.result.id); emote(who, ANIM.cheer, 4); }
    }
    if (!a) dinlen(tier);
  }
  function walker(a, dt) {
    const g = a.goal, dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz); if (a.wait > 0) { a.wait -= dt; a.anim = 0; a.speed = 0; return d; }
    if (d > 0.04) { const v = d > 12 ? 4.2 : d > 1 ? 2.4 : 1.5, s = Math.min(d, v * dt); a.x += dx / d * s; a.z += dz / d * s; a.r = lerpA(a.r, Math.atan2(dx, dz), Math.min(1, dt * 8)); a.anim = v > 3.5 ? ANIM.run : ANIM.walk; a.speed = v; } else { a.r = lerpA(a.r, g.r, Math.min(1, dt * 7)); a.anim = a.out ? ANIM.sad : a.idle ?? 0; a.speed = 0; } return d;
  }

  // ---- Tezgahtarlar ve hurdacı ----
  const clerks = SHOPS.map(() => null); const dealer = actor(SCRAP_LOOK, 'Hurdacı', { tint: '#c98a4a', nameFar: 20, far: 60 }); dealer.x = SCRAP.counter[0] - 1.55; dealer.z = 0.15; dealer.r = Math.PI / 2;
  function syncClerk(sh) { const i = sh.id, want = !!sh.ownerId && sh.upgrades.tezgahtar > 0 && sh.open; if (want && !clerks[i]) { const a = clerks[i] = actor({ ...lookFromSeed(7001 + i * 131), extra: 3, hat: 0 }, null, { far: 34 }); const w = shopToWorld(i, [2.45, 0, -13.85]); a.x = w[0]; a.z = w[2]; a.r = shopRot(i, 0); } else if (!want && clerks[i]) { kill(clerks[i]); clerks[i] = null; } }

  // ---- Raf işçileri: sunucunun yolladığı yolu yürür, iş yokken stok odasının önünde bekler ----
  const workers = SHOPS.map(() => null);
  function syncWorker(sh) {
    const i = sh.id, want = !!sh.worker && sh.open; if (want && !workers[i]) { const a = workers[i] = actor({ ...lookFromSeed(9001 + i * 173), shirt: 3, extra: 3, hat: 1 }, null, { far: 34 }); setWalk(a, { path: [shopToWorld(i, [0, 0, -13.9])].map((w) => [w[0], w[2]]), t0: 0, speed: 1, face: shopRot(i), anim: 0 }); } else if (!want && workers[i]) { kill(workers[i]); workers[i] = null; }
  }
  // Koruma: kapının yanında durur, hırsız kovalarken el kaldırır
  const korumalar = SHOPS.map(() => null);
  function syncKoruma(sh) { const i = sh.id, want = !!sh.koruma && sh.open; if (want && !korumalar[i]) { const a = korumalar[i] = actor({ skin: 2, hair: 0, shirt: 6, pants: 3, hairStyle: 1, hat: 0, extra: 2, build: 2 }, 'Koruma', { tint: '#8fc3e6', nameFar: 12, far: 36 }), w = shopToWorld(i, [1.75, 0, -1.9]); a.x = w[0]; a.z = w[2]; a.r = shopRot(i, -0.5); } else if (!want && korumalar[i]) { kill(korumalar[i]); korumalar[i] = null; } }
  function setWalk(a, c) { a.c = c; a.len = 0; for (let i = 1; i < c.path.length; i++) a.len += Math.hypot(c.path[i][0] - c.path[i - 1][0], c.path[i][1] - c.path[i - 1][1]); }
  const onWorker = (m) => { if (workers[m.shop]) setWalk(workers[m.shop], m); };

  // ---- Kuytu satıcılar: başlarında soru işareti ----
  const sellers = new Map(), PSST = ['Hişt! Gel, ucuza mal var.', 'Fiyatı duyunca şaşırma.', 'Soru sorma, fiyata bak.', 'Acele et, birazdan yokum.'];
  function syncSellers() {
    for (const [id, a] of sellers) if (!store.sellers.some((s) => s.id === id)) { kill(a); sellers.delete(id); }
    for (const s of store.sellers) if (!sellers.has(s.id)) { const [x, z, r] = SELLER_SPOTS[s.spot]; sellers.set(s.id, Object.assign(actor({ ...lookFromSeed(s.seed), shirt: 6, pants: 3, hat: 2, extra: 1 }, '?', { style: 'soru', size: 0.0105, nameFar: 75, far: 70 }), { x, z, r, r0: r, near: false })); }
  }
  function tickSellers(dt, px, pz) { for (const a of sellers.values()) { const d = Math.hypot(px - a.x, pz - a.z), near = d < SELLER.near + 2; a.r = lerpA(a.r, near ? Math.atan2(px - a.x, pz - a.z) : a.r0, Math.min(1, dt * 4)); if (near && !a.near && me && !me.driving) { say(a, 'bubble', pick(PSST), '#fff1c9', 4); emote(a, ANIM.wave, 1.6); } a.near = d < SELLER.near + (a.near ? 5 : 2); } }

  // ---- Banka görevlileri: yanlarına gelen oyuncuyla arada bir konuşur ----
  const staff = STAFF.map(([ad, look, x, z, r, soz]) => Object.assign(actor(look, ad, { tint: '#8fd0b8', nameFar: 12, far: 26 }), { x, z, r, soz, sonra: 0 }));
  function greet(self, time) { for (const a of staff) if (time > a.sonra && self.active && Math.hypot(self.x - a.x, self.z - a.z) < 4.5) { say(a, 'bubble', a.soz[Math.random() * a.soz.length | 0], null, 3.6); for (const b of staff) b.sonra = Math.max(b.sonra, time + 7); a.sonra = time + 26; break; } }

  // ---- Görevliler ---- yalnız yakındayken var olurlar
  const posts = POSTS.map(([name, look, x, z, r, hello]) => ({ name, look, x, z, r, hello, hear: 5.5, a: null, near: false, next: 0 })); let postT = 0, clock = 0;
  function syncPosts(dt, selfX, selfZ) {
    clock += dt; postT -= dt; const slow = postT <= 0; if (slow) postT = 0.4;
    for (const p of posts) {
      const d = Math.hypot(selfX - p.x, selfZ - p.z); if (slow) { if (!p.a && d < 62) { p.a = actor(p.look, p.name || null, { tint: '#8fc3e6', nameFar: 22, far: 60 }); p.a.x = p.x; p.a.z = p.z; p.a.r = p.r; } else if (p.a && d > 72) { kill(p.a); p.a = null; } } if (!p.a) continue;
      const near = d < p.hear; p.a.r = lerpA(p.a.r, near && d > 0.4 ? Math.atan2(selfX - p.x, selfZ - p.z) : p.r, Math.min(1, dt * 4)); if (near && !p.near && clock > p.next && me && !me.driving) { p.next = clock + 40; say(p.a, 'bubble', pick(p.hello), '#fff1c9', 4.6); emote(p.a, ANIM.wave, 1.8); } p.near = near || (p.near && d < p.hear + 3);
    }
  }

  // ---- Olaylar ----
  const kimlik = (id) => id === store.me?.id ? me : players.get(id) ?? cust.get(id) ?? (String(id).startsWith('koruma:') ? korumalar[+id.slice(7)] : null);
  function onKutla(m) { const a = kimlik(m.id); say(a, 'bubble', `+${fmtMoney(m.win)}`, '#fff1a8', 3); emote(a, ANIM.cheer, 2); }
  function onSay(m) { if (m.who !== 'auctioneer') return; const a = auctioneers[m.tier ?? 0]; say(a, 'bubble', m.text, '#fff1c9', Math.min(5, 1.8 + m.text.length * 0.045)); emote(a, ANIM.bid, 1.2); }
  function onChat(m) { if (!m.id || m.kind !== 'player') return; say(m.id === store.me?.id ? me : players.get(m.id), 'bubble', m.text, null, Math.min(7, 2.5 + m.text.length * 0.06)); }
  const custA = { mutlu: ANIM.cheer, kizgin: ANIM.sad, pahali: ANIM.sad };
  function onCustSay(m) { const a = cust.get(m.id); if (m.uzun) return say(a, 'bubble', m.text, '#ffe1d6', 4.5); say(a, 'icon', (m.text ?? '').slice(0, 14), m.icon, 2.8); if (custA[m.icon]) emote(a, custA[m.icon], 1.6); }
  function onEmote(m) { if (m.id !== store.me?.id) emote(players.get(m.id), EMOTES[m.e], 2.4); }

  // ---- Kare ----
  // Ekranda üst üste binen isimlerden yakın olan kalır (küçük n, kare içinde nesne yaratmaz)
  const pv = new THREE.Vector3();
  // Kamera ile oyuncu arasına giren karakter gizlenir
  function blocking(a, cx, cz, self) { const ex = self.x - cx, ez = self.z - cz, L = Math.hypot(ex, ez), dx = a.x - cx, dz = a.z - cz; if (dx * dx + dz * dz < 0.5) return true; if (!self.active || L < 0.8) return false; const t = (dx * ex + dz * ez) / L; return t > 0 && t < L - 0.05 && Math.abs(dx * ez - dz * ex) / L < 0.42; }
  function crowded(a, d, k, cam) {
    if (k < 0.02) { a.sw = 0; return false; } pv.set(a.x, a.y + 2, a.z).project(cam); a.sx = pv.x; a.sy = pv.y; a.sd = d; a.sw = (0.4 + 0.085 * (a.nameLen ?? 10)) / Math.max(3, d);
    for (const o of list) if (o !== a && o.sw && o.name && o.sd < d && o.name.a > 0 && Math.abs(o.sx - a.sx) < (o.sw + a.sw) * 0.52 && Math.abs(o.sy - a.sy) < 0.055) return true; return false;
  }
  // Uzaktaki başka dükkanın içindeki karakter camdan seçilmez: çizme (dükkan sorgusu 8 karede bir)
  let farMax = 70, shMax = 36, tickN = 0, shOff = false; function indoors(a, i, camShop) { if (a.shopN === undefined || (tickN + i) % 8 === 0) a.shopN = shopAt(a.x, a.z); return a.shopN >= 0 && a.shopN !== camShop; }
  // Çok kalabalıkta karakterlerin güneş gölgesi kapanır, ayak altı lekesi kalır (iki eşik: gidip gelmesin)
  function shadowsFor() { const n = crowd.mesh?.count ?? 0, off = shOff ? n > shMax * 0.8 : n > shMax; if (off !== shOff || (crowd.mesh && crowd.mesh.castShadow === off)) { shOff = off; if (crowd.mesh) crowd.mesh.castShadow = !off; } }
  // Üstü açık arabada sürücü görünür: karakter koltuğa indirilir, bacakları gövdenin içinde kalır
  const OPEN = new Set(['klasik']), SIT = 0.96, SP = { x: 0, y: 0, z: 0 }, carOf = (a) => store.vehs.get(a === me ? store.players.get(store.me.id)?.veh : store.players.get(a.id)?.veh);
  function seated(a, self) {
    const v = carOf(a); if (!v || !OPEN.has(v.model) || (a === me && (!self.car || self.hood))) return false; const s = (a.seat ??= getCarGeometry(v.model, '#e6dcc0').seat), c = Math.cos(a.r), n = Math.sin(a.r); SP.x = a.x + c * s[0] + n * s[2]; SP.z = a.z + c * s[2] - n * s[0]; SP.y = groundY(a.x, a.z) + s[1] - SIT; return true;
  }
  let rr = 0; const camDir = new THREE.Vector3(), carTop = (a) => { const v = store.vehs.get(store.players.get(a.id)?.veh); return (v ? CAR_BY_ID[v.model].size[1] : 1.6) + 0.3; };
  function update(dt, now, time, cam, self) {
    const t = now - DELAY; for (const a of players.values()) samplePlayer(a, t, now, dt); for (const a of cust.values()) sampleCustomer(a, now, dt);
    if (me) { me.x = self.x; me.y = self.y; me.z = self.z; me.r = self.bodyYaw; me.anim = self.anim; me.speed = self.speed; me.hideSelf = self.hidden; me.driving = !!self.car; } syncPosts(dt, self.x, self.z);
    for (const a of workers) if (a) sampleCustomer(a, now, dt); tickSellers(dt, self.x, self.z); greet(self, now / 1000); for (const a of auctioneers) walker(a, dt);
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z; cam.getWorldDirection(camDir); blob.begin();
    const camShop = shopAt(cx, cz); tickN++; shadowsFor();
    for (let i = 0; i < list.length; i++) {
      const a = list[i], dx = a.x - cx, dz = a.z - cz, d = Math.hypot(dx, dz); const front = dx * camDir.x + dz * camDir.z > -6; const sit = a.driving && d < 60 && seated(a, self), v = (sit || (!a.hideSelf && !a.driving)) && d < Math.min(a.far, farMax) && front && (d < 24 || !indoors(a, i, camShop)) && (a === me || sit || !blocking(a, cx, cz, self)); if (v !== a.shown) { a.shown = v; a.h.setVisible(v); }
      const y = a.y + groundY(a.x, a.z); if (sit) a.h.set(SP.x, SP.y, SP.z, a.r); else a.h.set(a.x, y, a.z, a.r); let an = a.anim === ANIM.drive ? 0 : a.anim, sp = a.speed; if (a.emoteT > 0) { a.emoteT -= dt; if (an !== ANIM.walk && an !== ANIM.run) { an = a.emote; sp = 0; } } a.h.anim(an, sp); if (v && !sit && d < 40) blob.add(a.x, y - a.y + 0.02, a.z); /* gölge yerde kalır */
      // baş üstü yazılar: uzaklık ve görüş hattına göre yumuşak sönüm
      const has = a.name || a.bubble; if (!has) continue; a.see += (a.los - a.see) * Math.min(1, dt * 10); const base = front && !a.hideSelf ? a.see : 0; let top = a.driving ? carTop(a) : 1.98;
      if (a.name) { a.name.set(a.x, y + top, a.z); const k = base * Math.min(1, Math.max(0, (a.nameFar - d) / 4)); a.name.alpha(k < 0.02 || crowded(a, d, k, cam) ? 0 : k); top += 0.2 + Math.min(0.34, d * 0.02); }
      if (a.bubble) { a.bubbleT -= dt; a.pop = Math.min(1, a.pop + dt * 6); a.bubble.set(a.x, y + top + 0.06 + 0.08 * (1 - a.pop), a.z); const k = base * Math.min(1, a.bubbleT * 4) * a.pop * Math.min(1, Math.max(0, (34 - d) / 6)); a.bubble.alpha(k < 0.02 ? 0 : k); if (a.bubbleT <= 0) { a.bubble.remove(); a.bubble = null; } }
    }
    for (let k = 0, left = 5; k < list.length && left > 0; k++) { const a = list[rr = (rr + 1) % list.length]; if ((a.name || a.bubble) && (a.shown || a.driving) && left--) a.los = colliders.ray(cx, cy, cz, a.x, a.y + 1.75, a.z) >= 0.995 ? 1 : 0; }
    blob.end(); crowd.update(dt, time, cam);
  }
  // Yeniden bağlanınca: kopukken durmuş oyuncular için snap gelmez, konumu welcome'dan al
  function reset() { for (const [id, a] of players) { const p = store.players.get(id); if (p) { a.n = a.dv = a.lag = a.pt = a.ex = a.ez = a.er = 0; a.driving = false; push(a, 0, p.p, p.r, p.veh ? ANIM.drive : p.a); } } for (const id of [...cust.keys()]) if (!store.customers.has(id)) dropCustomer(id); }
  return { setLimits(far, shadows) { farMax = far; shMax = shadows; }, crowd, players, cust, auctioneers, dealer, get me() { return me; }, syncPlayers, onSnap, syncCustomer, dropCustomer, syncAuction, syncClerk, syncWorker, onWorker, onKutla, syncSellers, sellers, workers, kimlik, syncKoruma, korumalar, emoteOf(id, e) { emote(kimlik(id), e, 0.9); }, posts, onSay, onChat, onCustSay, onEmote, emoteMe: (id) => emote(me, id, 2.4), get myEmote() { return me && me.emoteT > 0 ? me.emote : 0; }, update, reset, count: () => list.length, dispose() { crowd.dispose?.(); blob.dispose(); } };
}

// Ayak altı yumuşak gölge: iç mekanda ve gölge kapalıyken karakteri yere oturtur
function blobs(scene, cap) {
  const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * vec4(position * .95 + instanceMatrix[3].xyz, 1.); }', fragmentShader: 'varying vec2 q; void main(){ float a = 1. - smoothstep(.1, 1., length(q)); gl_FragColor = vec4(0., 0., 0., a * a * .5); }' });
  let mesh, A, n = 0; const alloc = (c) => { const old = A; if (mesh) { scene.remove(mesh); mesh.dispose(); } cap = c; mesh = new THREE.InstancedMesh(g, m, cap); mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh); A = mesh.instanceMatrix.array; if (old) A.set(old); else A.fill(0); for (let i = 0; i < cap; i++) A[i * 16] = A[i * 16 + 5] = A[i * 16 + 10] = 1; }; alloc(cap);
  return { begin() { n = 0; }, add(x, y, z) { if (n >= cap) alloc(cap * 2); const k = n++ * 16; A[k + 12] = x; A[k + 13] = y; A[k + 14] = z; }, end() { mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, n * 16); mesh.instanceMatrix.needsUpdate = true; }, dispose() { g.dispose(); m.dispose(); mesh.dispose(); } };
}
