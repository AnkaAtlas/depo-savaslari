export function createBus() {
  const map = new Map();
  return {
    on(name, fn) { let s = map.get(name); if (!s) map.set(name, (s = new Set())); s.add(fn); return () => s.delete(fn); },
    emit(name, data, extra) { const s = map.get(name); if (s) for (const fn of [...s]) { try { fn(data, extra); } catch (e) { console.error(`[bus:${name}]`, e); } } },
  };
}
