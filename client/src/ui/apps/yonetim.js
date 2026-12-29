// Yönetim: F2 penceresinin tablet hâli, yalnız yöneticiye görünür.
import { h } from './ortak.js';
import { mountAdmin } from '../admin.js';
export function yonetimApp(ctx) { const el = h('div', { class: 'yn-tablet' }); let m = null; return { el, refresh() { m ||= mountAdmin(el, { net: ctx.net, iconFor: ctx.iconFor, me: () => ctx.store.me, toast: ctx.toast, embedded: true }); }, destroy: () => m?.dispose() }; }
