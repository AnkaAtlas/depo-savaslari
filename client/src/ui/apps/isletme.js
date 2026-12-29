// İşletmeler: solda arsaların, sağda seçilenin yönetimi; boş arsada yeni işletme kurma.
import { h, setAttr } from '../dom.js';
import { setText, show, cls, bilgi, bos, eksik, isle } from './ortak.js';
import { keyed } from '../dom.js';
import { icon } from '../icons.js';
import { confirmBtn } from '../parts.js';
import { fmtMoney, oyunSure } from '../format.js';
import { LOTS, LOT_SIZES, lotName } from '../../../../shared/map.js';
import { BIZ_BY_ID, BIZ_NAME_MAX, BUSINESSES, LEVEL_NAMES, MAX_LEVEL, bizDaily, bizRefund, fits, levelCost } from '../../../../shared/business.js';

const boyAd = (l) => LOT_SIZES[l.size].name.toLocaleLowerCase('tr');
export function isletmeApp(ctx, st) {
  const { store } = ctx; const secili = () => store.me.lots.find((l) => l.lot === st.lot);
  // ---- Sol liste ----
  const toplam = h('b', { class: 'tabela-yazi sayi' }), hesap = h('p', { class: 'alan-ipucu' }), liste = h('div', { class: 'gj-liste' }), sol = h('div', { class: 'il-sol' }, h('div', { class: 'il-toplam' }, 'Bütün işletmelerin', toplam), hesap, liste, h('button', { class: 'btn genis', type: 'button', onclick: () => ctx.tablet.open('arsa') }, icon('arti'), 'Yeni arsa al'));
  const yok = h('div', { class: 'il-yok' }, bos('Henüz arsan yok', "Yeni Mahalle'den bir arsa al, üstüne işletmeni kur. Her oyun günü kâr getirir.", h('div', { class: 'satir' }, h('button', { class: 'btn ana', type: 'button', onclick: () => ctx.tablet.open('arsa') }, 'Arsalara bak'))));
  // ---- Kurma ----
  const kN = h('p'), izgara = h('div', { class: 'araba-izgara biz' }, BUSINESSES.map((b) => { const e = h('button', { class: 'araba-kart', type: 'button', onclick: () => { st.tur = b.id; st.ad = null; refresh(); } }, ctx.thumb('biz', b.id, {}), h('span', { class: 'ak-ad' }, b.name), h('span', { class: 'sayi ton-good' }, `günde ${fmtMoney(bizDaily({ type: b.id, level: 1 }))}`), h('span', { class: 'fiyat' }, fmtMoney(b.cost))); e.b = b; return e; }));
  const kR = ctx.thumb('biz', 'simit', {}, 'araba-buyuk'), kAd = h('h3', { class: 'tabela-yazi' }), kSoz = h('p'), kDl = bilgi([['bedel', 'Kuruluş bedeli'], ['kar', 'Beklenen günlük kâr'], ['geri', 'Parasını çıkarır']]), adK = h('input', { class: 'girdi', id: 'iz-ad', maxlength: BIZ_NAME_MAX, autocomplete: 'off', oninput: () => { st.ad = adK.value; kurYaz(); } }), oner = h('div', { class: 'iz-oner' });
  const ac = isle('', async () => { const b = BIZ_BY_ID[st.tur], name = adK.value.trim(); if (await ctx.act('biz.open', { lot: st.lot, type: b.id, name })) { ctx.audio.play('odul'); ctx.toast('good', `${name} açıldı. İlk kârın bir oyun günü sonra gelir.`); st.ad = null; } });
  const kur = h('div', { class: 'iki-sutun' }, h('div', { class: 'sutun-ana' }, kN, izgara), h('aside', { class: 'ayrinti' }, kR, kAd, kSoz, kDl.el, h('label', { class: 'alan-ad', for: 'iz-ad' }, 'Tabeladaki adı'), adK, oner, ac));
  function kurYaz() { const b = BIZ_BY_ID[st.tur], n = adK.value.trim().length, e = eksik(ctx, b.cost); ac.set(n < 2 ? 'Tabelaya bir ad yaz' : e ? `Kur: ${e}` : `${fmtMoney(b.cost)} öde ve aç`, n < 2 || !!e); }
  // ---- Yönetim ----
  const yR = ctx.thumb('biz', 'simit', {}, 'araba-buyuk'), yAd = h('h3', { class: 'tabela-yazi kes' }), yTur = h('span', { class: 'cins' }), yYer = h('p', { class: 'gj-nerede' }), yDl = bilgi([['kar', 'Beklenen günlük kâr'], ['son', 'Son günün kârı'], ['toplam', 'Bugüne kadar'], ['hesap', 'Sıradaki hesap']]);
  const git = isle('İşletmeye git', () => ctx.travel('lot:' + st.lot), ''), sv = LEVEL_NAMES.map((t, i) => { const k = h('b', { class: 'sayi' }), e = h('li', null, h('span', { class: 'iz-no' }, i + 1), h('span', null, t), k); return { e, k }; }), sN = h('p', { class: 'alan-ipucu' });
  const gel = isle('', async () => { const r = await ctx.act('biz.upgrade', { lot: st.lot }); if (r) { ctx.audio.play('win'); ctx.toast('good', `${secili().biz.name} artık ${r.level}. seviye`); } }), yeniAd = h('input', { class: 'girdi', id: 'iz-yeni', maxlength: BIZ_NAME_MAX, autocomplete: 'off', oninput: () => adYaz() }), adB = isle('Adı değiştir', async () => { const name = yeniAd.value.trim(); if (await ctx.act('biz.rename', { lot: st.lot, name })) ctx.toast('info', `Tabela değişti: ${name}`); }, '');
  const kapat = confirmBtn('', () => `Bina yıkılır, ${fmtMoney(bizRefund(secili().biz))} alırsın`, async () => { const r = await ctx.act('biz.close', { lot: st.lot }); if (r) { ctx.audio.play('coin'); ctx.toast('money', `İşletme kapandı: ${fmtMoney(r.total)}`); } });
  const adYaz = () => { const n = yeniAd.value.trim(); adB.set('Adı değiştir', n.length < 2 || n === secili()?.biz?.name); };
  const yon = h('div', { class: 'gj kaydir' }, h('div', { class: 'gj-bas' }, yR, h('div', { class: 'gj-kim' }, h('div', { class: 'satir ara' }, yAd, yTur), yYer, yDl.el, h('div', { class: 'satir' }, git))), h('div', { class: 'ikili' }, h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Geliştir'), h('ol', { class: 'iz-sev' }, sv.map((x) => x.e)), sN, gel), h('section', { class: 'kart' }, h('h3', { class: 'tabela-yazi' }, 'Tabela ve kapanış'), h('label', { class: 'alan-ad', for: 'iz-yeni' }, 'Tabeladaki adı'), h('div', { class: 'satir' }, h('div', { class: 'esne' }, yeniAd), adB), h('p', { class: 'alan-ipucu' }, 'Kapatınca harcadığının yarısı geri gelir, arsa sende kalır.'), kapat)));
  const el = h('div', { class: 'il' }, sol, kur, yon, yok); let son = null;
  function hesapYaz() { const m = store.me; if (!m) return; const t = m.payAt == null ? null : oyunSure(m.payAt - ctx.mins()); setText(hesap, t ? `Günlük hesap ${t} sonra kapanır. Süre yalnız sen oyundayken işler.` : 'İşletme kurunca günlük kârın burada görünür.'); yDl.set({ hesap: t && `${t} sonra` }); }
  function refresh() {
    const m = store.me; if (!m) return; const ls = m.lots, var_ = ls.length > 0; show(yok, !var_); show(sol, var_); cls(el, 'yalniz', !var_); if (!var_) { show(kur, false); show(yon, false); return; } if (!secili()) st.lot = (ls.find((l) => l.biz) ?? ls[0]).lot;
    setText(toplam, `günde ${fmtMoney(ls.reduce((t, l) => t + (l.biz ? bizDaily(l.biz) : 0), 0))}`); hesapYaz();
    keyed(liste, ls, (l) => l.lot, (l) => { const pic = ctx.thumb('biz', l.biz?.type ?? 'bos', {}, 'il-kucuk'), a = h('b', { class: 'kes' }), y = h('span', { class: 'kes' }), k = h('span', { class: 'kes' }); return Object.assign(h('button', { class: 'il-satir', type: 'button', onclick: () => { st.lot = l.lot; refresh(); } }, pic, h('span', { class: 'gd-yazi' }, a, y, k)), { pic, a, y, k }); }, (e, l) => { const L = LOTS[l.lot]; e.pic.set(l.biz?.type ?? 'bos', {}); setText(e.a, l.biz ? l.biz.name : 'Boş arsa'); setText(e.y, `${L.street} ${L.no}, ${boyAd(L)}`); setText(e.k, l.biz ? `günde ${fmtMoney(bizDaily(l.biz))}` : 'İşletme kur'); cls(e.k, 'ton-good', l.biz); setAttr(e, 'aria-pressed', l.lot === st.lot ? 'true' : 'false'); });
    const s = secili(), L = LOTS[s.lot], b = s.biz; show(kur, !b); show(yon, b); const yeni = son !== s.lot + (b?.name ?? ''); son = s.lot + (b?.name ?? '');
    if (!b) {
      if (!st.tur || !fits(st.tur, L.size)) st.tur = BUSINESSES.filter((x) => fits(x.id, L.size) && x.cost <= ctx.free()).at(-1)?.id ?? 'simit'; const B = BIZ_BY_ID[st.tur], kar = bizDaily({ type: B.id, level: 1 }); setText(kN, `${lotName(L)}: ${boyAd(L)} arsa. Bir işletme seç, rakamlar beklenen günlük kârdır. İşletmeyi hazır bir ekip çalıştırır.`);
      for (const e of izgara.children) { show(e, fits(e.b.id, L.size)); setAttr(e, 'aria-pressed', e.b.id === B.id ? 'true' : 'false'); cls(e, 'uzak', e.b.cost > ctx.free()); }
      kR.set(B.id, {}); setText(kAd, B.name); setText(kSoz, B.desc); kDl.set({ bedel: fmtMoney(B.cost), kar: fmtMoney(kar), geri: `yaklaşık ${Math.ceil(B.cost / kar)} oyun gününde` }); if (oner.tur !== B.id) { oner.tur = B.id; oner.replaceChildren(...B.names.map((n) => h('button', { class: 'oneri', type: 'button', onclick: () => { adK.value = st.ad = n; kurYaz(); } }, n))); adK.value = st.ad ?? B.names[s.lot % B.names.length]; } kurYaz(); return;
    }
    const B = BIZ_BY_ID[b.type], kar = bizDaily(b); yR.set(b.type, {}); setText(yAd, b.name); setText(yTur, B.name); setText(yYer, `${lotName(L)}, ${boyAd(L)} arsa`); yDl.set({ kar: fmtMoney(kar), son: b.last ? fmtMoney(b.last) : 'İlk hesap bekleniyor', toplam: b.total ? fmtMoney(b.total) : null }); if (yeni) yeniAd.value = b.name; adYaz();
    sv.forEach((x, i) => { setText(x.k, `günde ${fmtMoney(bizDaily({ type: b.type, level: i + 1 }))}`); cls(x.e, 'gecti', i + 1 < b.level); cls(x.e, 'simdi', i + 1 === b.level); }); const ust = b.level >= MAX_LEVEL, c = levelCost(b.type, b.level), e = eksik(ctx, c), art = ust ? 0 : bizDaily({ type: b.type, level: b.level + 1 }) - kar; setText(sN, ust ? 'İşletmen en üst seviyede.' : `Sonraki seviye günde ${fmtMoney(art)} daha kazandırır, bedelini yaklaşık ${Math.ceil(c / art)} oyun gününde çıkarır.`); gel.set(ust ? 'En üst seviye' : e ? `Geliştir ${fmtMoney(c)}: ${e}` : `Geliştir: ${fmtMoney(c)}`, ust || !!e); kapat.setLabel(`İşletmeyi kapat: ${fmtMoney(bizRefund(b))}`);
  }
  return { el, refresh, tick: hesapYaz, show(o) { if (o.lot != null) { st.lot = o.lot; refresh(); } } };
}
