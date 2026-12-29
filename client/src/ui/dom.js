// Küçük DOM yardımcıları. Metinler her zaman metin düğümü olarak yazılır (innerHTML yok).
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'data') Object.assign(el.dataset, v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && k !== 'list' && k !== 'form' && typeof v !== 'string') el[k] = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k); else el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}
// SVG öğesi: özellikler olduğu gibi yazılır, on... dinleyicidir
export function s(tag, props, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v); }
  return add(el, kids);
}
// Basılı tutulan Enter/boşluk art arda tıklama üretmesin (satın alma ve onay düğmeleri)
export const noRepeat = (e) => { if (e.repeat) e.preventDefault(); };
export const setText = (el, v) => { v = v == null ? '' : String(v); if (el.__t !== v) { el.__t = v; el.textContent = v; } };
export const setAttr = (el, k, v) => { if (v == null || v === false) { if (el.hasAttribute(k)) el.removeAttribute(k); } else { v = v === true ? '' : String(v); if (el.getAttribute(k) !== v) el.setAttribute(k, v); } };
export const show = (el, on) => { if (el.hidden === !!on) el.hidden = !on; };
export const cls = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };
export const setVar = (el, k, v) => { v = String(v); const c = el.__v || (el.__v = {}); if (c[k] !== v) { c[k] = v; el.style.setProperty(k, v); } };

// Anahtarlı liste: düğümleri korur, yalnız değişeni oluşturur, taşır ya da siler.
export function keyed(box, items, key, create, update) {
  const old = box.__k || (box.__k = new Map()); const next = new Map(); let ref = box.firstChild;
  while (ref && !ref.__key) ref = ref.nextSibling;
  for (const it of items) {
    const k = key(it); if (next.has(k)) continue;
    let el = old.get(k);
    if (!el) { el = create(it); el.__key = true; }
    next.set(k, el); update?.(el, it);
    if (el === ref) { ref = ref.nextSibling; } else box.insertBefore(el, ref);
  }
  for (const [k, el] of old) if (!next.has(k)) el.remove();
  box.__k = next;
}

// Aynı karede gelen çok sayıda olayı tek yenilemeye indirir.
export function batch(fn) { let q = false; return () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(); }); }; }

export const isTyping = (t) => !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'range', 'button'].includes(t.type)));
export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Türkçe arama: büyük/küçük ve aksan farkını yok sayar.
export const fold = (s) => s.toLocaleLowerCase('tr').replace(/[çğışöüâî]/g, (c) => 'cgisouai'['çğışöüâî'.indexOf(c)]);
