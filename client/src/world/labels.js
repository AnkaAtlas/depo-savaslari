// İsim, fiyat etiketi ve konuşma balonları: tek 2048 atlas, iki örneklenmiş dörtgen katmanı (baş üstü + fiyat).
import * as THREE from 'three';
import { SANS } from './text.js';

const SIZE = 2048, HIGH = 2560, SW = 256, SH = 64, BW = 512, BH = 128, BIG_Y = 2048; // üstte 8x32 küçük (208 fiyat + adlar), altta 4x4 büyük göz
const VERT = /* glsl */`
attribute vec4 aPos, aUv, aDim; varying vec2 vUv; varying float vA; uniform float uFade;
void main(){
  vec3 c = aPos.xyz; float a = aPos.w; vec2 q = position.xy;
  #ifdef OVER
    vec4 mv = viewMatrix * vec4(c, 1.); float d = length(mv.xyz); float s = clamp(d / 7.5, .12, 2.6);
    mv.xy += vec2(q.x * aDim.x, (q.y + .5) * aDim.y) * s; mv.z += .25; gl_Position = projectionMatrix * mv;
  #else
    vec3 n = vec3(sin(aDim.z), 0., cos(aDim.z)); vec3 to = cameraPosition - c; float sd = dot(to, n) < 0. ? -1. : 1.; n *= sd; vec3 r = vec3(n.z, 0., -n.x);
    vec3 up = normalize(vec3(0., 1., 0.) - n * .28); vec3 p = c + n * aDim.w + r * q.x * aDim.x + up * q.y * aDim.y; float d = length(to);
    a *= 1. - smoothstep(uFade * .72, uFade, d); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  #endif
  vUv = mix(aUv.xy, aUv.zw, vec2(position.x + .5, .5 - position.y)); vA = a; if (a < .01) gl_Position = vec4(2., 2., 2., 1.);
}`;
const FRAG = /* glsl */`uniform sampler2D uMap; uniform float uLum; varying vec2 vUv; varying float vA; void main(){ vec4 t = texture2D(uMap, vUv) * vA; if (t.a < .01) discard; gl_FragColor = vec4(t.rgb * uLum, t.a);
#include <colorspace_fragment>
}`;
function layer(scene, map, cap, over) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {}; for (const k of ['aPos', 'aUv', 'aDim']) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  const m = new THREE.ShaderMaterial({ uniforms: { uMap: { value: map }, uLum: { value: 1 }, uFade: { value: 11 } }, vertexShader: VERT, fragmentShader: FRAG, defines: over ? { OVER: 1 } : {}, transparent: true, depthWrite: false, depthTest: !over, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = over ? 30 : 12; scene.add(mesh); g.instanceCount = 0; const items = [];
  return { mesh, A, items, cap, dirty: { aPos: false, aUv: false, aDim: false } };
}

export function createLabels(renderer, scene) {
  const atlas = new THREE.DataTexture(new Uint8Array(SIZE * HIGH * 4), SIZE, HIGH); atlas.colorSpace = THREE.SRGBColorSpace; atlas.flipY = false; atlas.premultiplyAlpha = true; atlas.generateMipmaps = true; atlas.minFilter = THREE.LinearMipmapLinearFilter; atlas.magFilter = THREE.LinearFilter; atlas.anisotropy = 4; atlas.needsUpdate = true;
  const over = layer(scene, atlas, 140, true), tags = layer(scene, atlas, 480, false);
  const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH; const g = cv.getContext('2d', { willReadFrequently: false }); const src = new THREE.CanvasTexture(cv); const region = new THREE.Box2(), at = new THREE.Vector2();
  const freeS = [], freeB = []; for (let y = BIG_Y / SH - 1; y >= 0; y--) for (let x = 7; x >= 0; x--) freeS.push([x * SW, y * SH]); for (let y = 3; y >= 0; y--) for (let x = 3; x >= 0; x--) freeB.push([x * BW, BIG_Y + y * BH]);
  const cells = new Map(), queue = [];

  function acquire(style, text, extra) {
    const key = style + '|' + text + '|' + (extra ?? ''); let c = cells.get(key); if (c) { c.ref++; return c; }
    const big = style === 'bubble', pool = big ? freeB : freeS; if (!pool.length) for (const [k, v] of cells) if (v.ref <= 0 && v.big === big) { cells.delete(k); pool.push(v.at); if (pool.length > 6) break; }
    if (!pool.length) return null; c = { key, ref: 1, at: pool.pop(), big, w: 0, h: 0, style, text, extra, drawn: false, uv: [0, 0, 0, 0] }; measure(c); cells.set(key, c); queue.push(c); return c;
  }
  const release = (c) => { if (c) c.ref--; }; // göz, yer gerekene kadar önbellekte kalır
  const FONT = { name: `700 30px ${SANS}`, price: `800 36px ${SANS}`, bubble: `600 31px ${SANS}`, icon: `700 30px ${SANS}`, sold: `800 32px ${SANS}` };
  function measure(c) {
    g.font = FONT[c.style] ?? FONT.name; const W = c.big ? BW : SW;
    if (c.big) { const words = c.text.split(/\s+/).flatMap((w) => { const o = []; while (w && g.measureText(w).width > W - 56) { let k = w.length - 1; while (k > 1 && g.measureText(w.slice(0, k)).width > W - 56) k--; o.push(w.slice(0, k)); w = w.slice(k); } if (w) o.push(w); return o; }), lines = ['']; for (const w of words) { const t = lines[lines.length - 1]; if (t && g.measureText(t + ' ' + w).width > W - 56) { if (lines.length === 2) { lines[1] = t + '…'; break; } lines.push(w); } else lines[lines.length - 1] = t ? t + ' ' + w : w; } c.lines = lines; c.w = Math.min(W - 4, Math.max(...lines.map((l) => g.measureText(l).width)) + 48); c.h = lines.length > 1 ? 116 : 76; }
    else if (c.style === 'soru') { c.w = 60; c.h = 60; }
    else if (c.style === 'icon') { c.w = c.text ? Math.min(W - 4, 62 + g.measureText(c.text).width + 14) : 60; c.h = 60; }
    else { c.w = Math.min(W - 4, g.measureText(c.text).width + (c.style === 'price' ? 40 : 34)); c.h = c.style === 'price' ? 52 : 48; }
    c.w = Math.ceil(c.w); c.uv = [(c.at[0] + 1) / SIZE, (c.at[1] + 1) / HIGH, (c.at[0] + 1 + c.w) / SIZE, (c.at[1] + 1 + c.h) / HIGH];
  }
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function paint(c) {
    const W = c.big ? BW : SW, HH = c.big ? BH : SH; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BW, BH); g.save(); g.translate(1, 1); g.font = FONT[c.style] ?? FONT.name; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = c.w, h = c.h;
    if (c.style === 'name') { rr(1, 1, w - 2, h - 2, 22); g.fillStyle = 'rgba(20,24,28,.72)'; g.fill(); if (c.extra) { g.strokeStyle = c.extra; g.lineWidth = 3; g.stroke(); } g.fillStyle = '#fff8ea'; g.fillText(c.text, w / 2, h / 2 + 2, w - 26); }
    else if (c.style === 'soru') { rr(3, 3, w - 6, h - 6, 27); g.fillStyle = '#f5b91d'; g.fill(); g.strokeStyle = '#12304f'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#12304f'; g.font = `900 44px ${SANS}`; g.fillText('?', w / 2, h / 2 + 3); }
    else if (c.style === 'price') { rr(1, 1, w - 2, h - 2, 9); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = 'rgba(40,30,20,.55)'; g.lineWidth = 2; g.stroke(); g.save(); g.clip(); g.fillStyle = c.extra || '#9aa39b'; g.fillRect(0, 0, 12, h); g.restore(); g.fillStyle = '#2a2320'; g.fillText(c.text, w / 2 + 6, h / 2 + 2, w - 26); }
    else if (c.style === 'sold') { rr(1, 1, w - 2, h - 2, 10); g.fillStyle = '#b3261e'; g.fill(); g.strokeStyle = '#fff3d8'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#fff3d8'; g.fillText(c.text, w / 2, h / 2 + 2, w - 22); }
    else if (c.style === 'bubble') { const bh = h - 14; rr(2, 2, w - 4, bh, 20); g.fillStyle = c.extra || '#fffaf0'; g.fill(); g.beginPath(); g.moveTo(w / 2 - 12, bh); g.lineTo(w / 2, h - 1); g.lineTo(w / 2 + 12, bh); g.fill(); g.fillStyle = '#28231f'; c.lines.forEach((l, i) => g.fillText(l, w / 2, 2 + bh / 2 + (i - (c.lines.length - 1) / 2) * 38 + 2, w - 30)); }
    else if (c.style === 'icon') { const K = ICON[c.extra] ?? ICON.dusunuyor; rr(2, 2, w - 4, h - 4, 27); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = K[1]; g.lineWidth = 4; g.stroke(); K[2](g, 30, 30, K[1]); if (c.text) { g.fillStyle = '#28231f'; g.font = FONT.icon; g.textAlign = 'left'; g.fillText(c.text, 58, h / 2 + 2, w - 68); } }
    g.restore(); region.min.set(0, 0); region.max.set(W, HH); at.set(c.at[0], c.at[1]); c.drawn = true;
  }
  function add(L, style, text, extra, scale = 0.0042) {
    if (L.items.length >= L.cap) return null; const h = { L, i: L.items.length, cell: null, x: 0, y: 0, z: 0, a: 1, rot: 0, off: 0, scale, style, text: '', extra };
    L.items.push(h); h.setText = (t, e = h.extra) => { if (t === h.text && e === h.extra && h.cell) return; const o = h.cell; h.cell = acquire(style, t, e); release(o); h.text = t; h.extra = e; put(h, true); };
    h.set = (x, y, z) => { h.x = x; h.y = y; h.z = z; const p = L.A.aPos.array, k = h.i * 4; p[k] = x; p[k + 1] = y; p[k + 2] = z; L.dirty.aPos = true; };
    h.alpha = (a) => { if (a === h.a) return; h.a = a; L.A.aPos.array[h.i * 4 + 3] = h.cell ? a : 0; L.dirty.aPos = true; };
    h.remove = () => { if (h.i < 0) return; release(h.cell); const last = L.items.pop(); if (last !== h) { last.i = h.i; L.items[h.i] = last; put(last, true); } h.i = -1; };
    h.setText(text, extra); return h;
  }
  function put(h) {
    const k = h.i * 4, L = h.L; let a = L.A.aPos.array; a[k] = h.x; a[k + 1] = h.y; a[k + 2] = h.z; a[k + 3] = h.cell ? h.a : 0; a = L.A.aUv.array; const u = h.cell?.uv; for (let j = 0; j < 4; j++) a[k + j] = u ? u[j] : 0;
    a = L.A.aDim.array; a[k] = (h.cell?.w ?? 0) * h.scale; a[k + 1] = (h.cell?.h ?? 0) * h.scale; a[k + 2] = h.rot; a[k + 3] = h.off; L.dirty.aPos = L.dirty.aUv = L.dirty.aDim = true;
  }
  function flush(lum) {
    let n = Math.min(8, queue.length); while (n-- > 0) { const c = queue.shift(); if (cells.get(c.key) !== c) continue; /* gözü çoktan geri verildi */ if (c.ref <= 0) { cells.delete(c.key); (c.big ? freeB : freeS).push(c.at); continue; } paint(c); atlas.generateMipmaps = n === 0; renderer.copyTextureToTexture(src, atlas, region, at); } atlas.generateMipmaps = true;
    tags.mesh.material.uniforms.uLum.value = lum;
    for (const L of [over, tags]) { const N = L.items.length; L.mesh.geometry.instanceCount = N; L.mesh.visible = N > 0; for (const k in L.dirty) if (L.dirty[k]) { L.dirty[k] = false; const A = L.A[k]; A.clearUpdateRanges(); A.addUpdateRange(0, N * 4); A.needsUpdate = true; } }
  }
  return { over: (style, text, extra, s) => add(over, style, text, extra, s), tag: (text, extra, s) => add(tags, 'price', text, extra, s), place(h, rot, off) { if (!h) return; h.rot = rot; h.off = off; put(h); }, flush, stats: () => ({ over: over.items.length, tags: tags.items.length, cells: cells.size, queue: queue.length }), dispose() { atlas.dispose(); src.dispose(); for (const L of [over, tags]) { L.mesh.geometry.dispose(); L.mesh.material.dispose(); } } };
}

const T = (s, size) => (g, x, y, c) => { g.fillStyle = c; g.font = `900 ${size}px ${SANS}`; g.textAlign = 'center'; g.fillText(s, x, y + 2); };
const face = (mouth, brow) => (g, x, y, c) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(x - 8, y - 5, 3, 0, 7); g.arc(x + 8, y - 5, 3, 0, 7); g.fill(); g.beginPath(); if (mouth > 0) g.arc(x, y + 1, 11, 0.4, Math.PI - 0.4); else g.arc(x, y + 17, 10, Math.PI + 0.5, -0.5); g.stroke(); if (brow) { g.beginPath(); g.moveTo(x - 15, y - 15); g.lineTo(x - 4, y - 10); g.moveTo(x + 15, y - 15); g.lineTo(x + 4, y - 10); g.stroke(); } };
const ICON = {
  dusunuyor: [0, '#4a7fb5', (g, x, y, c) => { g.fillStyle = c; for (const d of [-13, 0, 13]) { g.beginPath(); g.arc(x + d, y, 5, 0, 7); g.fill(); } }],
  pahali: [0, '#c9412f', (g, x, y, c) => { T('₺', 32)(g, x - 7, y, c); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 14, y + 12); g.lineTo(x + 14, y - 11); g.moveTo(x + 6, y - 3); g.lineTo(x + 14, y - 12); g.lineTo(x + 22, y - 3); g.stroke(); }],
  mutlu: [0, '#3f9a4f', face(1)], kizgin: [0, '#c0281d', face(-1, true)], bos: [0, '#8a857c', face(-1)], pazarlik: [0, '#d08a1a', T('₺?', 27)],
};
