// Tablet uygulamalarının ortak parçaları.
import { h, setText, setAttr, setVar, show, cls, noRepeat } from '../dom.js';
import { fmtMoney, signed } from '../format.js';
import { inBranch } from '../../../../shared/layout.js';
import { regionAt } from '../../../../shared/map.js';
export { h, setText, setAttr, setVar, show, cls };

export const isaretli = signed;
export const bos = (baslik, yazi, ...ek) => h('div', { class: 'bos-durum' }, h('strong', null, baslik), h('p', null, yazi), ek);
// Oyuncu banka şubesinde mi (sunucuyla aynı kural)
export function subede(ctx) { const m = ctx.store.me, p = m && ctx.store.players.get(m.id)?.p; return !!p && inBranch(p[0], p[2]); }

// Özet şeridi: rows [[anahtar, başlık]...]; set({anahtar: metin}); v[anahtar] değer öğesi
export function ozet(rows, ek) {
  const v = {}; const el = h('div', { class: 'oz' }, h('dl', null, rows.map(([k, t]) => h('div', null, h('dt', null, t), v[k] = h('dd', { class: 'tabela-yazi sayi' })))), ek);
  return { el, v, set(o) { for (const k in o) setText(v[k], o[k]); } };
}
// Seçim düğmeleri: secenekler [[değer, ad]...]
export function secim(secenekler, oku, yaz, ek = '') {
  const bs = secenekler.map(([d, ad]) => h('button', { type: 'button', onclick: () => yaz(d) }, ad)); const el = h('div', { class: 'secim-dizi ' + ek, role: 'group' }, bs);
  return { el, sync() { const s = oku(); bs.forEach((b, i) => b.setAttribute('aria-pressed', secenekler[i][0] === s)); } };
}
// İşlem düğmesi: istek sürerken kilitlenir, çift tıklama iki istek yollamaz
export function isle(yazi, fn, ek = 'ana genis') {
  const y = h('span', null, yazi); let mesgul = false, kapali = false; const el = h('button', { class: 'btn ' + ek, type: 'button', onkeydown: noRepeat, onclick: async () => { if (mesgul || kapali) return; mesgul = true; el.disabled = true; try { await fn(); } finally { mesgul = false; el.disabled = kapali; } } }, y);
  el.set = (t, k, neden) => { setText(y, t); setAttr(el, 'title', neden || null); kapali = !!k; el.disabled = kapali || mesgul; }; return el;
}
// Tutar girdisi: hızlı pay düğmeleri, sınır denetimi. ok: yazılan tutar [min, max] içinde
export function tutar({ min, step = 1, label, onChange }) {
  const id = 't' + Math.random().toString(36).slice(2); let max = min;
  const input = h('input', { class: 'girdi', id, type: 'number', min, step: 1, inputmode: 'numeric', value: String(min), oninput: () => degisti() });
  const paylar = [[0.25, '%25'], [0.5, '%50'], [1, 'En çok']].map(([p, ad]) => { const b = h('button', { class: 'btn kucuk', type: 'button', onclick: () => { input.value = String(Math.max(min, p === 1 ? max : Math.floor(max * p / step) * step)); degisti(); } }, ad); return b; });
  const degisti = () => { ton(); onChange?.(); };
  const T = {
    el: h('div', { class: 'tutar' }, h('label', { class: 'alan-ad', for: id }, label), h('div', { class: 'para-girdi' }, input), h('div', { class: 'satir tutar-pay' }, paylar)), input,
    get value() { return input.value.trim() === '' ? 0 : Math.floor(+input.value) || 0; }, get max() { return max; }, get ok() { const v = T.value; return v >= min && v <= max; },
    set(v) { input.value = String(v); degisti(); }, setMax(m) { max = Math.max(0, Math.floor(m)); for (const b of paylar) b.disabled = max < min; ton(); },
  };
  const ton = () => { if (T.ok || max < min) input.removeAttribute('aria-invalid'); else input.setAttribute('aria-invalid', 'true'); };
  return T;
}
export const para = fmtMoney;
// Bilgi listesi: rows [[anahtar, başlık]...]; set({anahtar: metin}), boş değer satırı gizler
export function bilgi(rows) {
  const v = {}, el = h('dl', { class: 'bilgi' }, rows.map(([k, t]) => { const d = h('dd', { class: 'sayi' }), r = h('div', null, h('dt', null, t), d); v[k] = { d, r }; return r; }));
  return { el, set(o) { for (const k in o) { show(v[k].r, o[k] != null); setText(v[k].d, o[k]); } } };
}
// Para yetmiyorsa ne kadar eksik; yetiyorsa boş
export const eksik = (ctx, tutar) => { const e = tutar - ctx.free(); return e > 0 ? `${fmtMoney(e)} eksik` : ''; };
// Renk seçici: renkler [{name, hex}...], oku ve yaz sıra numarasıyla
export function renkSec(renkler, oku, yaz, ad) {
  const bs = renkler.map((r, i) => h('button', { type: 'button', role: 'radio', title: r.name, 'aria-label': r.name, style: `--r:${r.hex}`, onclick: () => yaz(i) })), el = h('div', { class: 'renkler', role: 'radiogroup', 'aria-label': ad }, bs);
  return { el, sync() { const s = oku(); bs.forEach((b, i) => setAttr(b, 'aria-checked', i === s ? 'true' : 'false')); } };
}
// Oyuncunun bulunduğu bölge (shared/map.js REGIONS)
export function bolgem(ctx) { const m = ctx.store.me, p = m && ctx.store.players.get(m.id)?.p; return p ? regionAt(p[0], p[2]) : null; }
