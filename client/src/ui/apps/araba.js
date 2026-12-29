// Araba ekranlarının ortak parçaları: özellik çubukları ve durum göstergesi.
import { h, setText, setVar, show, cls } from './ortak.js';
import { num } from '../format.js';
import { CARS, CAR_BY_ID, kmh } from '../../../../shared/cars.js';

const uc = (k) => CARS.reduce(([a, b], c) => [Math.min(a, c[k]), Math.max(b, c[k])], [1e9, 0]), SINIR = { top: uc('top'), accel: uc('accel'), grip: uc('grip') };
const pay = (c, k) => { const [a, b] = SINIR[k]; return 0.12 + 0.88 * (c[k] - a) / (b - a); }; // en zayıf araba da boş çubuk göstermez
export function ozellikler() {
  const satir = [['top', 'Hız'], ['accel', 'İvme'], ['grip', 'Yol tutuş']].map(([k, ad]) => { const c = h('i'), v = h('span', { class: 'sayi' }); return { k, c, v, el: h('div', { class: 'oz-satir' }, h('span', null, ad), h('div', { class: 'oz-cubuk' }, c), v) }; });
  return { el: h('div', { class: 'oz-liste' }, satir.map((s) => s.el)), set(model) { const c = CAR_BY_ID[model]; for (const s of satir) { const p = pay(c, s.k); setVar(s.c, '--k', p.toFixed(3)); setText(s.v, s.k === 'top' ? `${kmh(c.top)} km/sa` : `${Math.max(1, Math.round(p * 10))} / 10`); } } };
}
export function durum() {
  const c = h('i'), yazi = h('span', { class: 'sayi' }), km = h('span', { class: 'sayi dr-km' }), el = h('span', { class: 'dr' }, h('span', { class: 'dr-cubuk' }, c), yazi, km);
  return { el, set(cond, yol) { const n = Math.round(cond); setVar(c, '--k', n / 100); setText(yazi, '%' + n); show(km, yol != null); if (yol != null) setText(km, `${num(Math.round(yol))} km`); cls(el, 'orta', n <= 60 && n > 30); cls(el, 'kotu', n <= 30); } };
}
