// Ana ekranın duvar kâğıdı: çarşı silüeti. Gökyüzü oyun saatine göre değişir, akşam pencereler yanar.
import { h, s, setVar, cls } from '../dom.js';
const GOK = [[0, '#0b1a33', '#1f3a5f'], [5, '#1a2f57', '#8a5f73'], [6.500, '#5b86b8', '#f0b88a'], [9, '#6fb0db', '#dcebe6'], [14, '#5aa3d6', '#cfe5ea'], [17.500, '#6c93c6', '#f4cf94'], [19.500, '#3a4a80', '#e98f5e'], [21.500, '#13264a', '#4a4a74'], [24, '#0b1a33', '#1f3a5f']];
const kar = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// Binalar: [x, genişlik, yükseklik, çatı: 0 düz, 1 beşik, 2 kule]
const EV = [[0, 74, 78, 1], [74, 62, 60, 0], [136, 84, 92, 1], [220, 60, 70, 0], [280, 40, 132, 2], [320, 90, 66, 1], [410, 70, 88, 0], [480, 96, 58, 1], [576, 64, 96, 1], [640, 84, 68, 0], [724, 78, 84, 1], [802, 66, 62, 0], [868, 92, 90, 1], [960, 80, 72, 0]];
export function duvarKagidi() {
  const arka = [], on = [], cam = [];
  EV.forEach(([x, w, yk, t], i) => {
    const y = 200 - yk; on.push(`M${x} 200V${y}${t === 1 ? `L${x + w / 2} ${y - 20}L${x + w} ${y}` : t === 2 ? `H${x + 4}V${y - 8}L${x + w / 2} ${y - 34}L${x + w - 4} ${y - 8}V${y}H${x + w}` : `H${x + w}`}V200z`); arka.push(`M${x + 30} 200V${y - 26}H${x + w + 14}V200z`);
    if (t === 2) cam.push(`M${x + w / 2 - 7} ${y + 12}a7 7 0 1 1 14 0a7 7 0 1 1 -14 0z`); else for (let k = 0; k < Math.floor(w / 22); k++) if ((i * 7 + k * 5) % 4) cam.push(`M${x + 10 + k * 21} ${y + 12}h9v12h-9z`);
    if (t !== 2) on.push(`M${x + 6} ${200 - 26}h${w - 12}l4 9H${x + 2}z`);
  });
  const el = h('div', { class: 'duvar', 'aria-hidden': 'true' }, s('svg', { viewBox: '0 0 1040 200', preserveAspectRatio: 'xMidYMax slice' }, s('path', { d: arka.join(''), class: 'dv-arka' }), s('path', { d: on.join(''), class: 'dv-on' }), s('path', { d: cam.join(''), class: 'dv-cam' })));
  return { el, saat(hr) { let i = 0; while (GOK[i + 1][0] < hr) i++; const [a, b] = [GOK[i], GOK[i + 1]], t = Math.round((hr - a[0]) / (b[0] - a[0]) * 20) / 20; setVar(el, '--gok1', kar(a[1], b[1], t)); setVar(el, '--gok2', kar(a[2], b[2], t)); cls(el, 'gece', hr >= 18.500 || hr < 6.500); } };
}
