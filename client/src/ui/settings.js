// Yerel tercihler. localStorage kapalıysa ya da bozuksa oyun yine çalışır.
import { createBus } from '../bus.js';
export const storage = {
  get(k, d = null) { try { const v = localStorage.getItem('depo.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('depo.' + k, JSON.stringify(v)); } catch { /* depolama kapalı */ } },
  del(k) { try { localStorage.removeItem('depo.' + k); } catch { /* depolama kapalı */ } },
};
export const DEFAULTS = { quality: 'orta', sensitivity: 1, view: 'third', fov: 65, shadows: true, mute: false, music: false, master: 0.8, fx: 0.9, amb: 0.5, mus: 0.4, help: true, showFps: false, cozunurluk: 0 };
export const COZUNURLUK = [0, 360, 480, 600, 720, 900, 1080, 1440, 2160]; // çizim yüksekliği (piksel); 0: kalite ayarı ve bilgisayarın hızı belirler
export const PIKSEL = [144, 4320]; // elle yazılabilen çizim yüksekliği sınırı
const LIMITS = { sensitivity: [0.2, 3], fov: [50, 95], master: [0, 1], fx: [0, 1], amb: [0, 1], mus: [0, 1] };
export function createSettings() {
  const bus = createBus(); const data = { ...DEFAULTS }; const saved = storage.get('ayarlar', {});
  if (saved && typeof saved === 'object') for (const k in DEFAULTS) if (typeof saved[k] === typeof DEFAULTS[k]) data[k] = saved[k];
  for (const k in LIMITS) data[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], data[k]));
  if (!['dusuk', 'orta', 'yuksek'].includes(data.quality)) data.quality = DEFAULTS.quality;
  if (!['third', 'first'].includes(data.view)) data.view = DEFAULTS.view;
  if (!Number.isInteger(data.cozunurluk) || (data.cozunurluk !== 0 && (data.cozunurluk < PIKSEL[0] || data.cozunurluk > PIKSEL[1]))) data.cozunurluk = 0;
  let timer = 0;
  return {
    data, on: bus.on, LIMITS,
    set(k, v, force) { if (data[k] === v && !force) return; data[k] = v; bus.emit('change', k); clearTimeout(timer); timer = setTimeout(() => storage.set('ayarlar', data), 150); },
    world: () => ({ quality: data.quality, sensitivity: data.sensitivity, view: data.view, fov: data.fov, shadows: data.shadows, cozunurluk: data.cozunurluk }),
  };
}
