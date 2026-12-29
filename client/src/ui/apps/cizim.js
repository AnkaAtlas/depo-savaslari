// Dünya haritasının çizimi (shared/map.js ve layout.js'ten) ve kaydırılıp yakınlaştırılan harita yüzeyi. Birim metre, kuzey (-z) yukarıda.
import { h, s, setText } from '../dom.js';
import { icon } from '../icons.js';
import { BOUNDS, ROADS, WATER, PIER, DEALER, CARLOT, TRACK, TRACK_LINE, REGIONS } from '../../../../shared/map.js';
import { ARENA, CASINO, POLIGON, VIP_ALAN } from '../../../../shared/eglence.js';
import { BANK, CORE, SHOPS, SHOP, UNITS, UNIT, SCRAP, YARD } from '../../../../shared/layout.js';

const yolD = (r) => 'M' + r.pts.map((p) => p.join(' ')).join('L') + (r.closed ? 'Z' : '');
export const PIST_D = 'M' + TRACK_LINE.filter((_, i) => i % 3 === 0).map((p) => `${p.x.toFixed(1)} ${p.z.toFixed(1)}`).join('L') + 'Z';
const kutu = (x, z, w, d, rot, c, extra) => s('rect', { x: x - w / 2, y: rot === 0 ? z - d : z, width: w, height: d, class: c, ...extra });
// Ağaçlar: tohumlu, yola, suya ve yapılara değmeyen yerlere
function agaclar() {
  let t = 99; const r = () => (t = (t * 16807) % 2147483647) / 2147483647; const out = []; const near = (x, z, d) => { for (const y of ROADS) for (let i = 1; i < y.pts.length + (y.closed ? 1 : 0); i++) { const a = y.pts[i - 1], b = y.pts[i % y.pts.length], dx = b[0] - a[0], dz = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - a[0] - dx * k, z - a[1] - dz * k) < y.half + d) return true; } return false; };
  const ic = (x, z, q, p) => x > q[0] - p && x < q[2] + p && z > q[1] - p && z < q[3] + p; const kapali = [[-142, -28, -98, 28], [182, 6, 214, 28], [124, 56, 226, 166], [CORE.minX, CORE.minZ, CORE.maxX, CORE.maxZ], [-66, 57, 96, 192], [126, -50, 182, 50], [WATER.sea.x0 - 4, WATER.sea.z0, 400, WATER.sea.z1]];
  for (let n = 0; n < 900 && out.length < 230; n++) {
    const orman = n % 5 < 3, x = orman ? -262 + r() * 158 : BOUNDS.minX + 3 + r() * 542, z = orman ? -214 + r() * 200 : BOUNDS.minZ + 3 + r() * 416, b = 2.4 + r() * 2.6;
    if (near(x, z, 6) || kapali.some((q) => ic(x, z, q, 4)) || ((x - WATER.lake.x) / 48) ** 2 + ((z - WATER.lake.z) / 40) ** 2 < 1 || TRACK_LINE.some((p, i) => i % 6 === 0 && Math.hypot(p.x - x, p.z - z) < 15)) continue; out.push([x, z, b]);
  }
  return [s('path', { class: 'hr-agac', d: out.map(([x, z, b]) => `M${(x - b).toFixed(1)} ${z.toFixed(1)}a${b.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(2 * b).toFixed(1)} 0a${b.toFixed(1)} ${b.toFixed(1)} 0 1 0 ${(-2 * b).toFixed(1)} 0`).join('') }), s('path', { class: 'hr-agac2', d: out.map(([x, z, b]) => { const k = b * 0.55; return `M${(x - k - 0.6).toFixed(1)} ${(z - 0.7).toFixed(1)}a${k.toFixed(1)} ${k.toFixed(1)} 0 1 0 ${(2 * k).toFixed(1)} 0a${k.toFixed(1)} ${k.toFixed(1)} 0 1 0 ${(-2 * k).toFixed(1)} 0`; }).join('') })];
}
export const pistCiz = () => [s('path', { d: PIST_D, class: 'hr-kerb' }), s('path', { d: PIST_D, class: 'hr-pist' }), s('path', { d: PIST_D, class: 'hr-pist-c' }), s('path', { d: `M${TRACK.start[0]} ${TRACK.start[1] - TRACK.half}v${TRACK.half * 2}`, class: 'hr-basla' })];
export function dunyaCiz() {
  const L = WATER.lake, D = WATER.sea; const asf = ROADS.filter((r) => r.kind === 'asfalt'), top = ROADS.filter((r) => r.kind === 'toprak');
  return [
    s('rect', { x: BOUNDS.minX - 400, y: BOUNDS.minZ - 400, width: 1400, height: 1300, class: 'hr-zemin' }), s('rect', { x: BOUNDS.minX, y: BOUNDS.minZ, width: 161, height: 222, class: 'hr-orman' }), ...agaclar(),
    s('rect', { x: D.x0 - 5, y: D.z0 - 5, width: 400, height: D.z1 - D.z0 + 10, class: 'hr-kum' }), s('rect', { x: D.x0, y: D.z0, width: 400, height: D.z1 - D.z0, class: 'hr-su' }), s('ellipse', { cx: L.x, cy: L.z, rx: L.rx + 4, ry: L.rz + 4, class: 'hr-kum' }), s('ellipse', { cx: L.x, cy: L.z, rx: L.rx, ry: L.rz, class: 'hr-su' }),
    s('rect', { x: PIER.x0, y: PIER.z0, width: PIER.x1 - PIER.x0, height: PIER.z1 - PIER.z0, class: 'hr-iskele' }),
    top.map((r) => s('path', { d: yolD(r), class: 'hr-toprak', 'stroke-width': r.half * 2 })), s('rect', { x: CORE.minX, y: CORE.minZ, width: CORE.maxX - CORE.minX, height: CORE.maxZ - CORE.minZ, rx: 3, class: 'hr-carsi' }), s('rect', { x: YARD.minX, y: YARD.minZ, width: YARD.maxX - YARD.minX, height: YARD.maxZ - YARD.minZ, class: 'hr-avlu' }),
    asf.map((r) => s('path', { d: yolD(r), class: 'hr-kaldirim', 'stroke-width': (r.half + r.walk) * 2 })), ROADS.filter((r) => r.kind === 'parke').map((r) => s('path', { d: yolD(r), class: 'hr-parke', 'stroke-width': r.half * 2 })), asf.map((r) => s('path', { d: yolD(r), class: 'hr-yol', 'stroke-width': r.half * 2 })), s('path', { d: yolD(ROADS[0]), class: 'hr-yol', 'stroke-width': 10 }), [ROADS[0], ...asf].map((r) => s('path', { d: yolD(r), class: 'hr-cizgi' })),
    ...pistCiz(),
    SHOPS.map((b) => kutu(b.x, b.z, SHOP.halfW * 2, SHOP.depth, b.rot, 'hr-bina')), UNITS.map((b) => kutu(b.x, b.z, UNIT.halfW * 2, UNIT.depth, b.rot, 'hr-depo')), kutu(BANK.x, BANK.z, BANK.w, BANK.d, BANK.rot, 'hr-banka'), s('rect', { x: SCRAP.x - 6, y: SCRAP.z - 6, width: 11, height: 12, class: 'hr-hurda' }),
    [CASINO, VIP_ALAN, ARENA, POLIGON].map((a) => s('rect', { x: a.x0, y: a.z0, width: a.x1 - a.x0, height: a.z1 - a.z0, class: 'hr-galeri' })), s('rect', { x: DEALER.x0, y: DEALER.z0, width: DEALER.x1 - DEALER.x0, height: DEALER.z1 - DEALER.z0, class: 'hr-galeri' }), s('rect', { x: CARLOT.x0, y: CARLOT.z0, width: CARLOT.x1 - CARLOT.x0, height: CARLOT.z1 - CARLOT.z0, class: 'hr-otopark' }), CARLOT.spots.map(([x, z]) => s('rect', { x: x - 1.4, y: z - 2.5, width: 2.8, height: 5, class: 'hr-park' })),
  ].flat(3);
}
export const parsel = (l) => { const y = l.rot === 0 ? l.z - l.d : l.z; return { x: l.x - l.w / 2, y, w: l.w, d: l.d, cx: l.x, cy: y + l.d / 2 }; };
// Bölge adlarının haritadaki yeri
export const BOLGE_YER = { galeri: [156, -56], pazar: [156, 56], pist: [-20, -118], mahalle: [14, 116], kumarhane: [140, 109], vip: [206, 114], arena: [140, 161], poligon: [206, 157], liman: [262, -62], gol: [-214, 62], orman: [-206, -150] };
export const BOLGELER = REGIONS.filter((r) => r.id !== 'eglence'); // içindeki dört yerin adı zaten yazıyor

// Kaydırma (sürükle), yakınlaştırma (tekerlek, düğmeler). İğneler HTML'dir ve boyları sabit kalır.
export function haritaYuzu({ ciz = dunyaCiz, bak = [BOUNDS.minX, BOUNDS.minZ, BOUNDS.maxX, BOUNDS.maxZ], sinir = bak, buyut = 7, ad = 'Harita', onZemin } = {}) {
  const g = s('g', null, ciz()); const svg = s('svg', { class: 'hr-svg', role: 'img', 'aria-label': ad }, g); const ust = h('div', { class: 'hr-ust' }); const igneler = new Set();
  const dg = (ik, t, fn) => h('button', { class: 'hr-zum', type: 'button', title: t, 'aria-label': t, onclick: fn }, icon(ik)); const el = h('div', { class: 'hrt' }, svg, ust, h('div', { class: 'hr-dug' }, dg('arti', 'Yakınlaş', () => zum(1.5)), dg('eksi', 'Uzaklaş', () => zum(1 / 1.5)), dg('konum', 'Bütün harita', () => sig(bak))));
  let W = 0, H = 0, k = 1, cx = (bak[0] + bak[2]) / 2, cz = (bak[1] + bak[3]) / 2, oran = null; // k: piksel/metre
  const enAz = () => Math.min(W / (sinir[2] - sinir[0]), H / (sinir[3] - sinir[1]));
  const sinirla = () => { const mn = enAz(); k = Math.max(mn, Math.min(Math.max(mn * buyut, 9), k)); const sx = W / 2 / k, sz = H / 2 / k; cx = 2 * sx >= sinir[2] - sinir[0] ? (sinir[0] + sinir[2]) / 2 : Math.max(sinir[0] + sx, Math.min(sinir[2] - sx, cx)); cz = 2 * sz >= sinir[3] - sinir[1] ? (sinir[1] + sinir[3]) / 2 : Math.max(sinir[1] + sz, Math.min(sinir[3] - sz, cz)); };
  function koy(i) { i.el.style.transform = `translate(${((i.x - cx) * k + W / 2).toFixed(1)}px,${((i.z - cz) * k + H / 2).toFixed(1)}px)`; }
  function yaz() { if (!W) return; sinirla(); svg.setAttribute('viewBox', `${cx - W / 2 / k} ${cz - H / 2 / k} ${W / k} ${H / k}`); el.classList.toggle('yakin', k > enAz() * 1.7); el.style.setProperty('--k', k); for (const i of igneler) koy(i); }
  function zum(f, x = W / 2, y = H / 2) { const wx = cx + (x - W / 2) / k, wz = cz + (y - H / 2) / k; k *= f; sinirla(); cx = wx - (x - W / 2) / k; cz = wz - (y - H / 2) / k; oran = 1; yaz(); }
  function sig([x0, z0, x1, z1], pay = 1) { oran = null; cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; k = Math.min(W / (x1 - x0), H / (z1 - z0)) * pay; son = [x0, z0, x1, z1]; yaz(); } let son = bak;
  // clientWidth: açılış animasyonunun küçültmesi ölçüye karışmasın, yoksa iğneler çizimden kayar
  new ResizeObserver(() => { const w = el.clientWidth, hh = el.clientHeight; if (!w || (w === W && hh === H)) return; W = w; H = hh; if (oran === null) sig(son); else yaz(); }).observe(el);
  el.addEventListener('wheel', (e) => { e.preventDefault(); const r = el.getBoundingClientRect(); zum(Math.exp(-e.deltaY * 0.0016), e.clientX - r.x, e.clientY - r.y); }, { passive: false });
  let sur = null; el.addEventListener('pointerdown', (e) => { if (e.button || e.target.closest('.hr-dug,.hr-kart')) return; sur = { x: e.clientX, y: e.clientY, cx, cz, id: e.pointerId, oldu: false }; });
  el.addEventListener('pointermove', (e) => { if (!sur || e.pointerId !== sur.id) return; const dx = e.clientX - sur.x, dy = e.clientY - sur.y; if (!sur.oldu && Math.hypot(dx, dy) < 5) return; if (!sur.oldu) { sur.oldu = true; el.setPointerCapture(e.pointerId); el.classList.add('suruyor'); } cx = sur.cx - dx / k; cz = sur.cz - dy / k; oran = 1; yaz(); });
  const birak = (e) => { if (!sur) return; if (sur.oldu) { el.classList.remove('suruyor'); el.addEventListener('click', (x) => { x.stopPropagation(); x.preventDefault(); }, { capture: true, once: true }); setTimeout(() => el.dispatchEvent(new Event('hr-bitti')), 0); } else if (!e.target.closest('button,[role=button]')) onZemin?.(); sur = null; }; el.addEventListener('pointerup', birak); el.addEventListener('pointercancel', () => { sur = null; el.classList.remove('suruyor'); });
  return { el, svg, g, ust, sig, zum, yaz, git: (x, z) => { cx = x; cz = z; oran = 1; yaz(); }, get olcek() { return k; },
    igne(node, x, z) { const i = { el: node, x, z, tasi(nx, nz) { if (nx === i.x && nz === i.z) return; i.x = nx; i.z = nz; if (W) koy(i); }, sil() { igneler.delete(i); node.remove(); } }; node.classList.add('hr-igne'); ust.append(node); igneler.add(i); if (W) koy(i); return i; } };
}
export const yazi = (t, x, z, c = 'hr-ad') => h('span', { class: c }, t);
export { setText };
