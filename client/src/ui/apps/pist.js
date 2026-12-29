// Pist: tur rekorları, madalyalar ve kendi arabalarının en iyi turları.
import { h, setText, show, cls, bos, isle } from './ortak.js';
import { s, keyed } from '../dom.js';
import { fmtMoney, turSure } from '../format.js';
import { pistCiz } from './cizim.js';
import { CARS, CAR_BY_ID, MEDALS } from '../../../../shared/cars.js';
import { BOUNDS, TRACK, TRACK_LEN } from '../../../../shared/map.js';

export function pistApp(ctx) {
  const { store } = ctx; const govde = h('tbody'), yok = bos('Henüz tur atılmadı', 'İlk rekor senin olabilir.'), tablo = h('table', { class: 'tablo' }, h('thead', null, h('tr', null, ['', 'Sürücü', 'Araba'].map((x) => h('th', null, x)), h('th', { class: 'sag' }, 'Süre'))), govde);
  const madalya = MEDALS.map((m) => { const d = h('span', { class: 'alan-ipucu' }), el = h('li', { class: 'pt-mad ' + m.id }, s('svg', { viewBox: '0 0 64 80', 'aria-hidden': 'true' }, s('path', { class: 'kurdele', d: 'M18 2h28l-8 30H26z' }), s('circle', { class: 'disk', cx: 32, cy: 50, r: 25 }), s('path', { class: 'yildiz', d: 'M32 34l4.700 10.200 11.100 1.300-8.200 7.600 2.200 11L32 58.600l-9.800 5.500 2.200-11-8.200-7.600 11.100-1.300z' })), h('div', null, h('b', null, `${m.name}: ${turSure(m.ms)} altı`), d)); return { m, d, el }; });
  const benim = h('div', { class: 'pt-benim' }), benimYok = h('p', { class: 'alan-ipucu' }, 'Pistte tam bir tur atınca süren buraya yazılır.'), burada = h('p', { class: 'alan-ipucu' }), git = isle('Piste git', () => ctx.travel('pist'));
  const kroki = s('svg', { viewBox: `${BOUNDS.minX + 156} ${BOUNDS.minZ + 2} 228 142`, class: 'pt-kroki', role: 'img', 'aria-label': 'Pistin krokisi' }, pistCiz());
  const el = h('div', { class: 'bk kaydir' }, h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Tur rekorları'), tablo, yok), h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Çarşı Pisti'), kroki, h('p', { class: 'alan-ipucu' }, `${Math.round(TRACK_LEN)} metre, ${TRACK.gates} kapı. Start çizgisinden geçince süre başlar, kapıları sırayla geç. Rekor ve madalya kendi arabanla sayılır, deneme arabasıyla alıştırma yapabilirsin.`), git, burada),
    h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Madalyalar'), h('ul', { class: 'pt-madalyalar' }, madalya.map((m) => m.el))), h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'En iyi turların'), benim, benimYok));
  function refresh() {
    const m = store.me; if (!m) return; const rows = store.laps.slice(0, 10).map((r, i) => ({ ...r, i })); show(tablo, rows.length); show(yok, !rows.length);
    keyed(govde, rows, (r) => r.id, () => { const c = [h('td', { class: 'sayi' }), h('td', { class: 'kes', style: 'max-width:11rem' }), h('td', { class: 'kes', style: 'max-width:12rem' }), h('td', { class: 'sag sayi' })], tr = h('tr', null, c); tr.c = c; return tr; }, (tr, r) => { cls(tr, 'ben', r.id === m.id); [r.i + 1 + '.', r.name, CAR_BY_ID[r.model]?.name ?? '', turSure(r.ms)].forEach((v, i) => setText(tr.c[i], v)); });
    for (const x of madalya) { const var_ = m.medals.includes(x.m.id); cls(x.el, 'alindi', var_); setText(x.d, var_ ? 'Senin' : `Ödülü ${fmtMoney(x.m.prize)}`); }
    const en = CARS.filter((c) => m.best?.[c.id]).sort((a, b) => m.best[a.id] - m.best[b.id]); show(benim, en.length); show(benimYok, !en.length); keyed(benim, en, (c) => c.id, (c) => { const t = h('b', { class: 'sayi' }), e = h('div', { class: 'satir ara' }, h('span', null, c.name), t); e.t = t; return e; }, (e, c) => setText(e.t, turSure(m.best[c.id])));
    const b = ctx.zone === 'pist'; show(git, !b); show(burada, b); setText(burada, 'Pisttesin. Arabanı Garajım ekranından çağırabilirsin.');
  }
  return { el, refresh };
}
