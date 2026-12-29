// Giriş ekranı: solda tabela ve form, sağda görünüm; ortada 3D sahnedeki karakter görünür.
import { h, setText, show } from './dom.js';
import { storage } from './settings.js';
import { lookPicker } from './look.js';
import { NAME_RE, PROTOCOL_VERSION, DEFAULT_LOOK, ANIM } from '../../../shared/constants.js';

// Sekme başına oturum: aynı tarayıcıda ikinci sekme başka oyuncu olabilir.
const tab = { get() { try { return sessionStorage.getItem('depo.token'); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('depo.token', v) : sessionStorage.removeItem('depo.token'); } catch { /* depolama kapalı */ } } };
function otherTabPlaying(ready) {
  return new Promise((res) => { let ch; try { ch = new BroadcastChannel('depo'); } catch { return res(false); } const id = Math.random(); const t = setTimeout(() => res(false), 160); ch.onmessage = (e) => { if (e.data?.q && e.data.q !== id && ready()) ch.postMessage({ a: e.data.q }); if (e.data?.a === id) { clearTimeout(t); res(true); } }; ch.postMessage({ q: id }); });
}
export function createLogin(ctx) {
  const { store, net, bus, root } = ctx; const saved = storage.get('giris', {}) || {}; let busy = false, auto = false, session = null, model = null;
  const field = (id, ad, attrs, ipucu) => { const hata = h('p', { class: 'alan-hata', id: id + '-h', hidden: true, role: 'alert' }); const input = h('input', { class: 'girdi', id, 'aria-describedby': id + '-h', ...attrs, oninput: () => err(f, '') }); const f = { input, hata, el: h('div', { class: 'alan' }, h('label', { for: id }, ad), input, hata, ipucu && h('p', { class: 'alan-ipucu' }, ipucu)) }; return f; };
  const err = (f, t) => { setText(f.hata, t); show(f.hata, t); if (t) f.input.setAttribute('aria-invalid', 'true'); else f.input.removeAttribute('aria-invalid'); };
  const ad = field('g-ad', 'Adın', { type: 'text', maxlength: 16, autocomplete: 'off', spellcheck: 'false', value: typeof saved.name === 'string' ? saved.name : '' }); const pin = field('g-pin', 'PIN', { type: 'password', maxlength: 8, inputmode: 'numeric', autocomplete: 'off' }, '4 ile 8 rakam. Aynı ad ve PIN ile kaldığın yerden devam edersin.'); const dukkan = field('g-dukkan', 'Dükkanının adı', { type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', placeholder: 'Boş bırakırsan adınla açılır' });
  const sifre = field('g-sifre', 'Sunucu şifresi', { type: 'password', maxlength: 40, autocomplete: 'off' }, 'Yalnız ilk girişte, yeni hesap açarken gerekir.'); show(sifre.el, false);
  const genel = h('p', { class: 'alan-hata', role: 'alert', hidden: true }); const gy = h('span', null, 'Dükkanı aç'); const gir = h('button', { class: 'btn ana genis buyuk', type: 'submit' }, gy); const kisi = h('p', { class: 'gr-kisi' });
  const look = lookPicker(saved.look && typeof saved.look === 'object' ? saved.look : DEFAULT_LOOK, (l) => { bus.emit('preview', { look: l }); model?.setLook(l); });
  const form = h('form', { class: 'gr-form', novalidate: true, onsubmit: (e) => { e.preventDefault(); submit(); } }, ad.el, pin.el, dukkan.el, sifre.el, genel, gir, kisi);
  const orta = h('div', { class: 'gr-orta', 'aria-hidden': 'true' });
  const el = h('div', { class: 'giris' }, h('div', { class: 'gr-sol' }, h('div', { class: 'levha gr-tabela' }, h('h1', { class: 'tabela-yazi' }, 'Depo Savaşları'), h('p', null, 'Depoyu mezattan al, dükkanında sat.')), form), orta,
    h('section', { class: 'gr-sag', 'aria-label': 'Görünüm' }, h('div', { class: 'gr-sag-bas' }, h('h2', { class: 'tabela-yazi' }, 'Görünüm'), h('button', { class: 'btn kucuk', type: 'button', onclick: () => look.random() }, 'Rastgele')), look.el)); root.append(el);
  const busyOn = (on) => { busy = on; gir.disabled = on; setText(gy, on ? 'Dükkan açılıyor' : 'Dükkanı aç'); };
  async function submit() {
    if (busy) return; const name = ad.input.value.trim(), p = pin.input.value, sn = dukkan.input.value.trim(); err(ad, NAME_RE.test(name) ? '' : name.length < 2 ? 'En az 2 harf yaz.' : 'Yalnız harf, rakam, boşluk, nokta ve tire kullan.'); err(pin, /^\d{4,8}$/.test(p) ? '' : 'PIN 4 ile 8 rakam olmalı.'); err(dukkan, !sn || sn.length >= 2 ? '' : 'En az 2 harf yaz.'); show(genel, false);
    const bad = [ad, pin, dukkan].find((f) => !f.hata.hidden); if (bad) { ctx.audio.play('error'); return bad.input.focus(); }
    busyOn(true); try { const r = await net.request('hello', { name, pin: p, look: look.value, ...(sn ? { shopName: sn } : {}), ...(sifre.input.value ? { sifre: sifre.input.value } : {}), v: PROTOCOL_VERSION }); keep(r.token); storage.set('giris', { name, look: look.value }); pin.input.value = ''; }
    catch (e) { const f = /sunucu şifresi/i.test(e.message) ? sifre : /dolu/i.test(e.message) ? null : /pin/i.test(e.message) ? pin : /dükkan/i.test(e.message) ? dukkan : /\bad(ı|ın|la)?\b|isim/i.test(e.message) ? ad : null; if (f) { err(f, e.message); f.input.focus(); f.input.select(); } else { setText(genel, e.message); show(genel, true); } ctx.audio.play('error'); } finally { busyOn(false); }
  }
  function keep(t) { if (!t) return; session = t; tab.set(t); storage.set('token', t); }
  // Karakter önizlemesi kendi tuvalinde; ekran kapanınca bırakılır
  function figure(on) {
    if (!on) { const c = orta.querySelector('canvas'); try { model?.dispose(); if (model && c) (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext(); /* ekran belleği çöp toplamayı beklemesin */ } catch { /* bırakılamadı */ } model = null; orta.textContent = ''; return; } if (model || orta.firstChild || !ctx.createPreview) return;
    const tuval = h('canvas'); orta.append(tuval);
    // Önizleme dünya çizilmeye başlayınca hazırlanır; o arada ekran kapanmış ya da görünüm değişmiş olabilir
    ctx.createPreview(tuval, () => look.value, () => tuval.isConnected).then((m) => { if (!m) return; if (!tuval.isConnected) return m.dispose(); model = m; m.setLook(look.value); m.setAnim?.(ANIM.wave, 1800); }).catch((e) => { console.warn('Önizleme açılamadı', e); tuval.remove(); });
  }
  function visible(on) { show(el, on); root.classList.toggle('giriste', on); ctx.focus.set('giris', on); if (on) bus.emit('login'); figure(on); if (on) { bus.emit('preview', { look: look.value }); setTimeout(() => (ad.input.value ? pin : ad).input.focus({ preventScroll: true }), 50); } }
  // Bağlantı açılınca: bu sekmenin oturumu, yoksa kayıtlı oturum (başka sekme oynamıyorsa)
  async function resume() {
    if (store.ready || auto) return; let t = session || tab.get(); if (!t) { t = storage.get('token'); if (t && await other) t = null; } if (!t || store.ready) { ctx.onLoginNeeded?.(); return; }
    auto = true; try { const r = await net.request('hello', { token: t, v: PROTOCOL_VERSION }); keep(r.token || t); } catch (e) { if (!/bağlan|bağlı|yanıt/i.test(e.message)) { session = null; tab.set(null); storage.del('token'); setText(genel, /PIN/.test(e.message) ? `${e.message}.` : `${e.message}. Adın ve PIN ile gir.`); show(genel, true); } ctx.onLoginNeeded?.(); } finally { auto = false; }
  }
  const other = otherTabPlaying(() => store.ready); ctx.serverInfo().then((i) => i && show(sifre.el, i.sifreli)); ctx.serverInfo().then((i) => i && setText(kisi, i.players ? `Çarşıda şu an ${i.players} esnaf var, en çok ${i.max} kişi oynar.` : `En çok ${i.max} kişi oynar.`));
  show(el, false);
  return { visible, resume, forget() { session = null; tab.set(null); storage.del('token'); }, get shown() { return !el.hidden; }, el };
}
