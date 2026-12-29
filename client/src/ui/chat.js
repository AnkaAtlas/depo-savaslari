// Sohbet: Enter açar, gönderince ya da Esc ile kapanır. Metin yalnız textContent.
import { h, add, cls, show } from './dom.js';
export function createChat(ctx) {
  const { store, net, root } = ctx; const list = h('div', { class: 'sohbet-liste', role: 'log', 'aria-label': 'Sohbet' });
  const input = h('input', { class: 'girdi', type: 'text', maxlength: 200, placeholder: 'Çarşıya yaz', autocomplete: 'off', 'aria-label': 'Sohbet mesajı' });
  const form = h('form', { class: 'sohbet-giris', hidden: true, onsubmit: (e) => { e.preventDefault(); const t = input.value.trim(); if (t) net.request('chat', { text: t.slice(0, 200) }).catch((x) => ctx.toast('bad', x.message)); close(); } }, input);
  const ipucu = h('p', { class: 'sohbet-ipucu' }, h('kbd', { class: 'tus' }, 'Enter'), 'Sohbete yaz');
  const el = h('div', { class: 'sohbet', hidden: true }, list, form, ipucu); root.append(el);
  function line(m, old) {
    const k = m.kind === 'system' ? 'soz sistem' : m.kind === 'announce' ? 'soz duyuru' : 'soz'; const d = h('div', { class: k + (old ? ' eski' : '') });
    if (m.kind === 'player') add(d, [h('b', null, m.name), ' ', m.text]); else add(d, [m.text]);
    list.append(d); while (list.children.length > 60) list.firstChild.remove(); if (!old) setTimeout(() => d.classList.add('eski'), 12000); list.scrollTop = list.scrollHeight;
  }
  function open() { if (!form.hidden) return; show(form, true); show(ipucu, false); cls(el, 'acik', true); ctx.focus.set('sohbet', true); input.value = ''; input.focus(); list.scrollTop = list.scrollHeight; }
  function close() { if (form.hidden) return false; show(form, false); show(ipucu, true); cls(el, 'acik', false); input.blur(); ctx.focus.set('sohbet', false); return true; }
  input.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== input) close(); }, 0));
  store.on('ready', () => { list.textContent = ''; show(el, true); const now = net.serverNow(); for (const m of store.chat) line(m, now - (m.ts || 0) > 15000); });
  store.on('chat', (m) => { line(m); if (m.kind === 'announce') { ctx.toast('duyuru', m.text, 8000); ctx.audio.play('notify'); } });
  return { open, close, get isOpen() { return !form.hidden; } };
}
