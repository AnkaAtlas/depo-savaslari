// Pencere yöneticisi: yığın, odak, Esc, kepenk açılışı. Odak nedenleri tek yerde toplanır.
import { h, setText } from './dom.js';
import { icon } from './icons.js';

export function createFocus(bus) {
  const reasons = new Set(); let active = false;
  return {
    set(key, on) {
      if (on) reasons.add(key); else reasons.delete(key);
      const next = reasons.size > 0; if (next === active) return; active = next;
      bus.emit('uiFocus', { active }); if (!active) bus.emit('requestLock');
    },
    get active() { return active; },
  };
}

const FOCUSABLE = 'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea,a[href],[tabindex="0"]';
export function createWindows(ctx) {
  const stack = []; const layer = h('div', { class: 'pencereler' }); ctx.root.append(layer);
  const top = () => stack[stack.length - 1];

  // o: {id, title, icon, size, comp:{el, refresh?, tick?, escape?, destroy?}, focus?, onClose?, money?, box? (kendi çerçevesi olan pencere: tablet), perde? (perdenin ek sınıfı)}
  function open(o) {
    const same = stack.find((w) => w.id === o.id); if (same) close(same, true);
    const back = document.activeElement; const id = 'pb-' + o.id;
    const money = o.money === false ? null : h('span', { class: 'pencere-para tabela-yazi sayi' });
    const box = o.box || h('section', { class: 'pencere ' + (o.size || ''), role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': id, tabindex: '-1' },
      h('header', { class: 'pencere-bas' }, o.icon && icon(o.icon), h('h2', { class: 'tabela-yazi kes', id }, o.title), money,
        h('button', { class: 'yalniz-ik', type: 'button', 'aria-label': 'Kapat', title: 'Kapat (Esc)', onclick: () => close(w) }, icon('kapat'))),
      h('div', { class: 'pencere-govde' }, o.comp.el), h('div', { class: 'kepenk', 'aria-hidden': 'true' }));
    const el = h('div', { class: 'perde ' + (o.perde || ''), onmousedown: (e) => { if (e.target === el) close(w); } }, box);
    const w = { id: o.id, el, box, comp: o.comp, back, onClose: o.onClose, money };
    stack.push(w); layer.append(el); ctx.root.classList.add('pencere-acik'); ctx.focus.set('pencere', true); ctx.audio.play('open');
    w.refresh = () => { if (money && ctx.store.me) setText(money, ctx.fmtMoney(ctx.store.me.money)); w.comp.refresh?.(); };
    w.refresh(); (o.focus?.() || box.querySelector('[data-odak]') || box).focus({ preventScroll: true });
    return w;
  }
  function close(w = top(), silent) {
    const i = stack.indexOf(w); if (i < 0) return false; stack.splice(i, 1); w.comp.destroy?.(); w.el.remove(); w.onClose?.();
    if (!stack.length && !silent) { ctx.root.classList.remove('pencere-acik'); if (w.back?.isConnected && w.back !== document.body) w.back.blur?.(); ctx.focus.set('pencere', false); }
    else if (stack.length) top().box.focus({ preventScroll: true });
    return true;
  }
  layer.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !top()) return; const f = [...top().box.querySelectorAll(FOCUSABLE)].filter((x) => x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === top().box)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
  return {
    open, close, layer, top, get count() { return stack.length; }, has: (id) => stack.some((w) => w.id === id),
    closeId: (id) => close(stack.find((w) => w.id === id)), closeAll() { while (stack.length) close(); },
    refresh() { for (const w of stack) w.refresh(); }, tick() { for (const w of stack) w.comp.tick?.(); },
    escape() { const w = top(); if (!w) return false; if (w.comp.escape?.()) return true; return close(w); },
  };
}
