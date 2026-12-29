// Görünüm seçici: giriş ekranı ve ayarlar aynı parçayı kullanır.
import { h } from './dom.js';
import { LOOK, DEFAULT_LOOK } from '../../../shared/constants.js';
const COLORS = [['skin', 'Ten'], ['hair', 'Saç rengi'], ['shirt', 'Üst'], ['pants', 'Alt']];
const CHOICES = [['hairStyle', 'Saç', ['Kel', 'Kısa', 'Dağınık', 'Uzun', 'Topuz']], ['hat', 'Şapka', ['Yok', 'Kasket', 'Fötr', 'Bere', 'Baret']], ['build', 'Yapı', ['İnce', 'Orta', 'İri']], ['extra', 'Aksesuar', ['Yok', 'Bıyık', 'Gözlük', 'Önlük']]];
export function lookPicker(initial, onChange) {
  const look = { ...DEFAULT_LOOK, ...initial }; const all = [];
  const group = (key, ad, items, mk) => { const btns = items.map((v, i) => { const b = mk(v, i); b.addEventListener('click', () => { look[key] = i; sync(); onChange({ ...look }); }); return b; }); all.push([key, btns]); return h('div', { class: 'gr-satir', role: 'group', 'aria-label': ad }, h('span', { class: 'gr-ad' }, ad), h('div', { class: 'gr-sec' }, btns)); };
  const sync = () => { for (const [k, bs] of all) bs.forEach((b, i) => b.setAttribute('aria-pressed', look[k] === i)); };
  const el = h('div', { class: 'gorunum' }, COLORS.map(([k, ad]) => group(k, ad, LOOK[k], (c, i) => h('button', { class: 'renk', type: 'button', style: `background:${c}`, 'aria-label': `${ad} ${i + 1}` }))), CHOICES.map(([k, ad, t]) => group(k, ad, t, (x) => h('button', { class: 'sec', type: 'button' }, x)))); sync();
  return { el, get value() { return { ...look }; }, set(v) { Object.assign(look, v); sync(); onChange({ ...look }); }, random() { const r = (n) => Math.floor(Math.random() * n); this.set({ skin: r(LOOK.skin.length), hair: r(LOOK.hair.length), shirt: r(LOOK.shirt.length), pants: r(LOOK.pants.length), hairStyle: r(5), hat: r(5), build: r(3), extra: r(4) }); } };
}
