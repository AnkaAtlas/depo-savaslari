// Tabela yazı atlası: tek canvas dokusu, bütün tabelalar tek malzeme. Yuvalar raflara dizilir; her levha sığdığı en alçak rafa girer.
// Dünyada üç atlas var: çarşı (signs), harita (map/index.js) ve arsalar (map/arsa.js: arsa başına sabit yuva, aynı yere yeniden çizilir).
import * as THREE from 'three';

export const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export function createSignAtlas(maxAniso, W = 2048, H = 2560) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, maxAniso);
  const rows = []; let cy = 0;
  function alloc(w, h) { let q = null; for (const s of rows) if (s.h >= h && s.x + w <= W && (!q || s.h < q.h)) q = s; if (!q) { rows.push(q = { x: 0, y: cy, h }); cy += h; if (cy > H) console.warn('Tabela atlası doldu'); } const x = q.x, y = q.y; q.x += w; return { x, y, w, h, uv: [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H] }; }
  function draw(r, fn) { g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); g.translate(r.x, r.y); g.clearRect(0, 0, r.w, r.h); g.textAlign = 'center'; g.textBaseline = 'middle'; fn(g, r.w, r.h); g.restore(); tex.needsUpdate = true; return r; }
  return { tex, alloc, draw, used: () => cy / H, dispose: () => tex.dispose() };
}
// Metni genişliğe sığdır, punto döndür
export function fit(g, text, font, size, maxW) { g.font = `${font.replace('$', size)}`; const w = g.measureText(text).width; if (w > maxW) { size = Math.floor(size * maxW / w); g.font = font.replace('$', size); } return size; }

const iki = (l) => [...l, ...l]; // 16 dükkan: renkler ikinci sekizde yinelenir (başka sokaktalar)
export const SHOP_COLORS = iki(['#b8402c', '#1f6f68', '#c98a1e', '#3c5fa0', '#7b3f6d', '#4f7a35', '#b3562a', '#2d5a78']);
export const NEON = iki(['#ff5a4a', '#3fe0d0', '#ffb52e', '#6fa8ff', '#ff6fc0', '#8dff6a', '#ff8b3d', '#58c8ff']);

export function drawShopSign(g, w, h, name, level, shop) {
  const col = SHOP_COLORS[shop], neon = NEON[shop], mid = h / 2 + 3;
  const plain = (font, size, fill, max = w - 90) => { fit(g, name, font, size, max); g.fillStyle = fill; g.fillText(name, w / 2, mid); };
  if (level <= 0) {
    g.fillStyle = '#7d5a3a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { g.fillStyle = ['#86623f', '#765335', '#8a6643'][i]; g.fillRect(0, i * h / 3, w, h / 3 - 3); }
    g.strokeStyle = 'rgba(50,30,15,.35)'; for (let i = 0; i < 26; i++) { g.beginPath(); const y = (i * 37) % h; g.moveTo((i * 131) % w, y); g.lineTo((i * 131) % w + 170, y + 2); g.stroke(); } plain(`italic 700 $px ${SERIF}`, 66, '#f4e6c8');
  } else if (level === 1) {
    g.fillStyle = col; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4e6c8'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20); plain(`700 $px ${SERIF}`, 66, '#fbf1d8');
  } else if (level === 2) {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#22302f'); k.addColorStop(1, '#141c1d'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a94c'; g.lineWidth = 4; g.strokeRect(9, 9, w - 18, h - 18); g.lineWidth = 1.5; g.strokeRect(17, 17, w - 34, h - 34); plain(`700 $px ${SERIF}`, 68, '#f0c566');
  } else if (level === 3) {
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#fff6df'); k.addColorStop(0.5, '#ffffff'); k.addColorStop(1, '#ffeec8'); g.fillStyle = k; g.fillRect(0, 0, w, h); g.fillStyle = col; g.fillRect(0, 0, w, 11); g.fillRect(0, h - 11, w, 11); plain(`800 $px ${SANS}`, 70, col);
  } else {
    g.fillStyle = '#12101c'; g.fillRect(0, 0, w, h); const two = level >= 5; const c2 = NEON[(shop + 3) % 8];
    const size = fit(g, name, `700 $px ${SANS}`, 74, w - (two ? 220 : 110)); g.lineJoin = 'round';
    for (const [blur, lw, style] of [[26, 9, neon], [12, 6, neon], [0, 2.5, '#fffdf2']]) { g.shadowColor = neon; g.shadowBlur = blur; g.strokeStyle = style; g.lineWidth = lw; g.strokeText(name, w / 2, mid); }
    g.shadowBlur = 14; g.shadowColor = two ? c2 : neon; g.strokeStyle = two ? c2 : neon; g.lineWidth = 5; g.beginPath(); g.roundRect(12, 12, w - 24, h - 24, 24); g.stroke(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
    if (two) for (const x of [64, w - 64]) { g.fillStyle = '#fff6d0'; g.shadowBlur = 20; g.shadowColor = c2; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 27; g.lineTo(x + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.fill(); }
    void size;
  }
}
