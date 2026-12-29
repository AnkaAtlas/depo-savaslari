// Sürüş göstergesi: kadran (hız, devir, vites, durum), tur levhası, madalya, deneme sayacı, tuşlar. Dünya `drive` olayını saniyede ~15 kez yollar.
import { h, s, add, setText, show, cls, setVar } from './dom.js';
import { fmtMoney, mmss, turSure } from './format.js';
import { CAR_BY_ID, MEDALS, kmh } from '../../../shared/cars.js';
import { TRACK } from '../../../shared/map.js';

const A0 = -128, SWEEP = 256; // kadran: sıfırın açısı (saat 12'ye göre) ve tam açıklık
const polar = (a, r) => { const t = (a - 90) * Math.PI / 180; return [(100 + Math.cos(t) * r).toFixed(1), (100 + Math.sin(t) * r).toFixed(1)]; };
const arc = (a, b, r) => `M${polar(a, r).join(' ')}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${polar(b, r).join(' ')}`;
const KEYS = [['Gaz, fren', 'W', 'S'], ['Direksiyon', 'A', 'D'], ['El freni', 'Boşluk'], ['Yola dön', 'R'], ['Kamera', 'V'], ['Arabadan in', 'E']];

export function createDriveHud(ctx) {
  const { root, store, bus, settings, audio } = ctx; let on = null, view = null;

  // ---- Kadran ----
  const kadran = s('svg', { viewBox: '0 0 200 200', class: 'kadran-svg', 'aria-hidden': 'true' }), olcek = s('g'), devir = s('path', { class: 'kadran-devir', d: arc(A0, A0 + SWEEP, 91), pathLength: 100 }), ibre = s('g', { class: 'kadran-ibre' }, s('path', { d: 'M96.6 100L99 22h2l2.4 78z' }), s('circle', { cx: 100, cy: 100, r: 9 }));
  add(kadran, [s('circle', { class: 'kadran-zemin', cx: 100, cy: 100, r: 98 }), s('circle', { class: 'kadran-serit', cx: 100, cy: 100, r: 95.5 }), s('path', { class: 'kadran-yol', d: arc(A0, A0 + SWEEP, 91), pathLength: 100 }), devir, olcek, ibre]);
  const hiz = h('b', { class: 'tabela-yazi sayac' }, '0'), vites = h('span', { class: 'kadran-vites tabela-yazi' }, 'B'), durumYazi = h('span', { class: 'sayac' }), durumCubuk = h('i'), durum = h('div', { class: 'surus-durum' }, h('span', null, 'Durum'), h('div', { class: 'surus-cubuk' }, durumCubuk), durumYazi), ad = h('div', { class: 'surus-ad kes' });
  const tuslar = h('div', { class: 'surus-tuslar' }), kutu = h('div', { class: 'surus', hidden: true }, tuslar, h('div', { class: 'surus-alt' }, h('div', { class: 'kadran' }, kadran, h('div', { class: 'kadran-orta' }, hiz, h('small', null, 'km/sa')), vites), h('div', { class: 'surus-levha' }, ad, durum)));
  let tam = 0; function scale(max) { // sayılar: aracın azami hızına göre
    const top = kmh(max), adim = top > 170 ? 40 : 20; tam = Math.ceil(top * 1.04 / adim) * adim; olcek.textContent = ''; for (let v = 0; v <= tam; v += adim / 2) { const a = A0 + v / tam * SWEEP, big = v % adim === 0; add(olcek, [s('path', { class: big ? 'kadran-cizgi' : 'kadran-cizgi ince', d: `M${polar(a, big ? 74 : 78).join(' ')}L${polar(a, 84).join(' ')}` })]); if (big) { const [x, y] = polar(a, 61); add(olcek, [s('text', { x, y, class: 'kadran-sayi' }, v)]); } }
  }
  function keys() { tuslar.textContent = ''; show(tuslar, settings.data.help); add(tuslar, KEYS.map(([ad, ...k]) => h('div', null, h('span', null, ad), h('span', { class: 'tus-grup' }, k.map((x) => h('kbd', { class: 'tus' }, x)))))); } keys();

  // ---- Tur levhası, deneme şeridi, madalya ----
  const sure = h('b', { class: 'tur-sure tabela-yazi sayac' }), son = h('span', { class: 'sayac' }), enIyi = h('span', { class: 'sayac' }), hedef = h('span', { class: 'tur-hedef' }), kapilar = h('div', { class: 'tur-kapilar' }, Array.from({ length: TRACK.gates }, () => h('i')));
  const tur = h('div', { class: 'levha tur', hidden: true }, h('div', { class: 'tur-ust' }, sure, h('div', { class: 'tur-yan' }, son, enIyi)), kapilar, hedef);
  const kalan = h('b', { class: 'sayac' }), dAd = h('span', { class: 'kes' }), bitir = h('button', { class: 'btn ana kucuk', type: 'button', onclick: () => { bitir.disabled = true; ctx.act('car.testEnd', {}).then(() => { bitir.disabled = false; }); } }, 'Bitir', h('kbd', { class: 'tus' }, 'E')), deneme = h('div', { class: 'deneme', hidden: true }, h('span', { class: 'deneme-ad' }, 'Deneme sürüşü'), dAd, kalan, bitir);
  const madalya = h('div', { class: 'madalya', hidden: true, role: 'status' }), ust = h('div', { class: 'surus-ust' }, tur, deneme, madalya); add(root, [kutu, ust]);

  let lap = null, last = null, best = null, msg = '', msgT = 0, gate = 0, medT = 0; // lap: tur başlangıcı (performance.now)
  const medalOf = (ms) => MEDALS.find((m) => ms <= m.ms), nextMedal = () => { const have = store.me?.medals ?? []; return [...MEDALS].reverse().find((m) => !have.includes(m.id)); };
  function target() { const m = nextMedal(); if (msg && performance.now() < msgT) { setText(hedef, msg); cls(hedef, 'kotu', true); return; } msg = ''; cls(hedef, 'kotu', false); setText(hedef, m ? `${m.name} madalya: ${turSure(m.ms)} altı, ${fmtMoney(m.prize)}` : 'Bütün madalyalar sende'); }
  function drawTrack() {
    const now = performance.now(), live = !!on && (lap !== null || now < msgT || (last !== null && ctx.zone === 'pist')); show(tur, live); layout(); if (!live) return;
    setText(sure, turSure(lap === null ? last ?? 0 : now - lap)); setText(son, 'Son ' + (last === null ? '-' : turSure(last))); setText(enIyi, 'En iyi ' + (best ? turSure(best) : '-')); for (let i = 0; i < TRACK.gates; i++) cls(kapilar.children[i], 'gecti', lap !== null && i <= gate); target();
  }
  const layout = () => { cls(root, 'turda', !tur.hidden); cls(root, 'denemede', !deneme.hidden); cls(root, 'madalyada', !madalya.hidden); };
  function celebrate(m, ms, prize) {
    clearTimeout(medT); madalya.textContent = ''; madalya.className = 'madalya ' + m.id; add(madalya, [s('svg', { viewBox: '0 0 64 80', class: 'madalya-ik' }, s('path', { class: 'kurdele', d: 'M18 2h28l-8 30H26z' }), s('circle', { class: 'disk', cx: 32, cy: 50, r: 25 }), s('path', { class: 'yildiz', d: 'M32 34l4.7 10.2 11.1 1.3-8.2 7.6 2.2 11L32 58.6l-9.8 5.5 2.2-11-8.2-7.6 11.1-1.3z' })), h('div', null, h('b', { class: 'tabela-yazi' }, `${m.name} madalya`), h('span', { class: 'sayac' }, `${turSure(ms)}${prize ? ', ' + fmtMoney(prize) : ''}`))]); show(madalya, true); layout(); audio.play('odul'); medT = setTimeout(() => { show(madalya, false); layout(); }, 5200);
  }
  store.on('lap', (m) => {
    const now = performance.now(); if (m.best) best = m.best;
    if (m.ev === 'start') { lap = now - (m.ms || 0); gate = 0; msg = ''; msgT = 0; }
    else if (m.ev === 'gate') { lap = now - m.ms; gate = m.gate; audio.play('tick', 60); }
    else if (m.ev === 'lap') { last = m.ms; lap = null; gate = 0; const md = m.medal && MEDALS.find((x) => x.id === m.medal); if (md) celebrate(md, m.ms, m.prize); else audio.play(m.ms <= (m.best ?? 0) ? 'win' : 'onay'); cls(tur, 'bitti', false); void tur.offsetWidth; cls(tur, 'bitti', true); }
    else if (m.ev === 'cancel') { if (lap !== null) { msg = 'Tur sayılmadı: pistten uzaklaştın'; msgT = now + 3500; audio.play('uyari'); } lap = null; gate = 0; }
    drawTrack();
  });

  // ---- Olaylar ----
  function start(d) {
    const c = CAR_BY_ID[d.model]; on = d.veh; view = settings.data.view; scale(d.max); setText(ad, c.name); cls(root, 'suruste', true); show(kutu, true); show(durum, !d.test); show(deneme, d.test); if (d.test) setText(dAd, `${c.name}, ${fmtMoney(c.price)}`); last = lap = null; best = store.me?.best?.[d.model] ?? null; audio.play('kapi'); layout();
  }
  function stop() { on = null; lap = null; show(kutu, false); show(deneme, false); show(tur, false); cls(root, 'suruste', false); layout(); audio.engine(null); audio.play('kapi'); }
  bus.on('drive', (d) => {
    if (!d) { if (on) stop(); return; } if (on !== d.veh) start(d);
    const v = Math.abs(d.speed), k = kmh(v); setText(hiz, k); ibre.style.transform = `rotate(${(A0 + Math.min(1.02, k / tam) * SWEEP).toFixed(1)}deg)`; devir.style.strokeDashoffset = (100 - Math.min(1, d.rpm) * 100).toFixed(1); cls(devir, 'kirmizi', d.rpm > 0.9); setText(vites, v < 0.4 && !d.gas ? 'B' : d.reverse ? 'G' : d.gear);
    if (!d.test) { const c = Math.round(d.cond); setText(durumYazi, '%' + c); setVar(durumCubuk, '--k', c / 100); cls(durum, 'orta', c <= 60 && c > 30); cls(durum, 'kotu', c <= 30); }
    if (d.test) { const ms = Math.max(0, d.until - ctx.net.serverNow()); setText(kalan, mmss(ms)); cls(deneme, 'az', ms < 15000); }
    audio.engine(d); drawTrack();
  });
  bus.on('carNear', (o) => audio.engine(o, 1)); bus.on('carHit', (m) => audio.crash(m.v));
  settings.on('change', (k) => { if (k === 'help') keys(); });
  // V arabada kamerayı değiştirir, kayıtlı yürüyüş bakışı aynı kalır
  window.addEventListener('keydown', (e) => { if (on && view && e.key.toLowerCase() === 'v') queueMicrotask(() => { if (settings.data.view !== view) settings.set('view', view); }); });
  return { get driving() { return on; }, medalOf };
}
