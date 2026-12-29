// Geliştirmeler: etki, maliyet ve müşteri oranına katkı açıkça gösterilir.
import { h, add, setText, show, cls, noRepeat } from '../dom.js';
import { icon } from '../icons.js';
import { UPGRADES, UPGRADE_KEYS } from '../../../../shared/constants.js';
import { rateBreakdown, RATE_BONUS, RAF_SLOTS, invCap, repairMax, estimateSpread, customersPerMinute } from '../../../../shared/economy.js';
import { fmtMoney, num, pct } from '../format.js';

const EFFECT = {
  raf: (l) => `${RAF_SLOTS[l]} yuva`, depo: (l) => `${invCap({ depo: l })} eşya`, atolye: (l) => (l ? `%${repairMax({ atolye: l })} duruma kadar onarım` : 'Onarım yok'),
  eksper: (l) => `Tahmin payı ±%${Math.round(estimateSpread({ eksper: l }) * 100)}, ücret %${[8, 5, 3, 1][l]}`, tezgahtar: (l) => (l ? `Tezgâhtar ${l}. kademe` : 'Tezgâhtar yok'),
};
export function upgradesTab(ctx) {
  const { store } = ctx; const top = h('div', { class: 'tabela-yazi oran-sayi sayi' }); const parca = h('div', { class: 'oran-parca' }); const dl = {}; const formul = h('div', { class: 'oran-formul sayi' });
  const part = (k, ad) => { const v = h('b', { class: 'sayi' }); const s = h('span', { class: 'sayi' }); const bar = h('i'); const el = h('div', { class: 'op' }, h('span', null, ad), h('div', { class: 'op-cubuk' }, bar), v); dl[k] = { v, s, bar }; return el; };
  add(parca, [Object.keys(RATE_BONUS).map((k) => part(k, UPGRADES[k].name)), part('rep', 'Saygınlık')]);
  const oran = h('section', { class: 'oran' }, h('div', { class: 'oran-sol' }, top, h('p', null, 'müşteri, dakikada'), formul, h('p', { class: 'oran-not' }, 'Gelme oranı yalnız geliştirmeler ve saygınlıktan gelir. Saat, stok ve fiyat bu oranı değiştirmez.')), parca);
  const rows = UPGRADE_KEYS.map((k) => {
    const u = UPGRADES[k]; const pips = h('span', { class: 'kademe' }, Array.from({ length: u.max }, () => h('i'))); const lv = h('span', { class: 'gl-seviye' }); const et = h('p', { class: 'gl-etki sayi' }); const y = h('span', { class: 'sayi' });
    let bought = -1e9; // çift tıklama ya da basılı Enter bir sonraki seviyeyi de almasın
    const b = h('button', { class: 'btn ana', type: 'button', onkeydown: noRepeat, onclick: async (e) => { if (e.detail > 1 || performance.now() - bought < 700) return; b.disabled = true; const r = await ctx.act('upgrade', { key: k }); b.disabled = false; if (r) { bought = performance.now(); ctx.audio.play('win'); ctx.toast('good', r.level ? `${u.name} ${r.level}. seviye oldu` : `${u.name} geliştirildi`); ctx.tasks?.done('gelistirme'); } refresh(); } }, y);
    const el = h('article', { class: 'gl' }, h('div', { class: 'gl-ik' }, icon(u.icon)), h('div', { class: 'gl-orta' }, h('div', { class: 'gl-ust' }, h('h3', null, u.name), pips, lv), h('p', null, u.desc), et), b); return { k, u, pips, lv, et, y, b, el };
  });
  const esik = h('input', { type: 'range', min: 50, max: 100, step: 1, id: 'esik', oninput: () => { setText(esikY, `%${esik.value}`); ray(); }, onchange: () => ctx.act('autoPct', { pct: +esik.value }).then((r) => r && ctx.toast('info', `Tezgâhtar en az %${esik.value} teklifleri kabul eder`)) }); const esikY = h('b', { class: 'sayi' }); const ray = () => esik.style.setProperty('--dolu', (esik.value - 50) * 2 + '%');
  const tez = h('div', { class: 'tezgahtar-ayar' }, h('label', { for: 'esik' }, 'Tezgâhtar, etiketin en az şu kadarını veren müşteriye satar'), h('div', { class: 'satir' }, h('div', { class: 'esne' }, esik), esikY));
  rows.find((r) => r.k === 'tezgahtar').el.querySelector('.gl-orta').append(tez);
  const el = h('div', { class: 'kaydir' }, oran, h('div', { class: 'gl-liste' }, rows.map((r) => r.el)));
  function refresh() {
    const m = store.me; if (!m) return; const r = rateBreakdown(m.upgrades, m.rep); setText(top, num(r.perMinute, 2)); setText(formul, `${num(r.base, 1)} temel × ${num(r.upgradeMult, 2)} geliştirme × ${num(r.repMult, 2)} saygınlık`);
    for (const k in RATE_BONUS) { const mx = RATE_BONUS[k] * UPGRADES[k].max; setText(dl[k].v, `+${pct(r.parts[k])}`); dl[k].bar.style.transform = `scaleX(${r.parts[k] / 0.4})`; dl[k].bar.parentNode.style.setProperty('--tavan', mx / 0.4 * 100 + '%'); }
    setText(dl.rep.v, `× ${num(r.repMult, 2)}`); dl.rep.bar.style.transform = `scaleX(${(r.repMult - 0.6) / 1.2})`; dl.rep.bar.parentNode.style.setProperty('--tavan', '100%');
    for (const x of rows) {
      const l = m.upgrades[x.k] || 0, max = l >= x.u.max; [...x.pips.children].forEach((p, i) => cls(p, 'dolu', i < l)); setText(x.lv, max ? 'Tamamlandı' : `${l} / ${x.u.max}`); const parts = [];
      if (EFFECT[x.k]) parts.push(max ? EFFECT[x.k](l) : `${EFFECT[x.k](l)}; sonraki: ${EFFECT[x.k](l + 1)}`);
      if (RATE_BONUS[x.k]) { if (max) parts.push(`Müşteriye katkısı +${pct(RATE_BONUS[x.k] * l)}`); else { const d = customersPerMinute({ ...m.upgrades, [x.k]: l + 1 }, m.rep) - r.perMinute; parts.push(`Müşteriye katkısı +${pct(RATE_BONUS[x.k] * l)}, sonraki +${pct(RATE_BONUS[x.k] * (l + 1))} (dakikada ${num(d, 2)} fazla)`); } } else parts.push('Müşteri gelme oranını değiştirmez');
      setText(x.et, parts.join('. ') + '.'); show(x.b, !max); if (!max) { const c = x.u.costs[l]; setText(x.y, `${l ? 'Geliştir' : 'Al'} ${fmtMoney(c)}`); const f = ctx.free(); x.b.disabled = f < c; x.b.title = f < c ? `${fmtMoney(c - f)} daha gerekli` : ''; }
    }
    show(tez, m.upgrades.tezgahtar > 0); if (document.activeElement !== esik) { esik.value = m.autoPct ?? 85; setText(esikY, `%${esik.value}`); ray(); }
  }
  return { el, refresh };
}
