// Eşya ikonları: tek küçük ekran dışı renderer, kuyruk, önbellek. Renderer yüklenirken hazırlanır ve kalır: oyun içinde kurmak ~0,3 sn dondurur.
import * as THREE from 'three';
import { patchPbr } from './geo.js';
import { sade } from './sade.js';
import { getCarGeometry, getItemGeometry, getPropGeometry } from './index.js';

const SIZE = 160, cache = new Map(), queue = []; let ctx = null, busy = false;

function setup() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false); renderer.setClearColor(0, 0); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.01, 60), env = studioEnv(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight('#fff0d8', 2.6); key.position.set(-2, 3.2, 3); const rim = new THREE.DirectionalLight('#bcd4ff', 1.1); rim.position.set(3, 1.5, -2.5); scene.add(key, rim, new THREE.HemisphereLight('#fff6e6', '#8a7a68', 0.7));
  const material = new THREE.MeshStandardMaterial({ vertexColors: true }); material.onBeforeCompile = patchPbr; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), material); scene.add(mesh); renderer.compile(scene, camera); // boş geometri olmaz: normalsiz mesh başka program ister
  return { renderer, scene, camera, mesh };
}
// Zayıf kartta stüdyo: ortam üretici saniyeler aldığından ışık panelleri kapalı formülle, her pürüz basamağına bir kez çizilir (sky.js createEnv ile aynı düzen)
function sadeStudyo(renderer) {
  const SIZE = 32, MAX = 3, rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false }); for (let l = 0; l <= MAX; l++) rt.texture.mipmaps.push({ width: SIZE >> l, height: SIZE >> l }); rt.texture.isPMREMTexture = true;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({ uniforms: { uR: { value: 0 } }, vertexShader: THREE.ShaderChunk.cube_vert, side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, fragmentShader: `varying vec3 vWorldDirection; uniform float uR;
float p(vec3 d, vec3 y, float en){ return pow(max(dot(d, normalize(y)), 0.), mix(en, 1.8, sqrt(uR))) * mix(1., .16, uR); }
void main(){ vec3 d = normalize(vWorldDirection), c = mix(vec3(.27, .23, .19), vec3(.06, .05, .04), smoothstep(.1, -.6, d.y));
c += vec3(1., .9, .73) * 5. * p(d, vec3(-4., 6., 4.), 14.) + vec3(.71, .81, 1.) * 3. * p(d, vec3(7., 2., -2.), 18.) + vec3(2.5) * p(d, vec3(-7., 1., -3.), 24.); gl_FragColor = vec4(c, 1.); }` }));
  const cam = new THREE.CubeCamera(1, 10, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; for (let l = 0; l <= MAX; l++) { mesh.material.uniforms.uR.value = 1 - Math.sqrt(1 - l / MAX); cam.activeMipmapLevel = l; rt.viewport.set(0, 0, SIZE >> l, SIZE >> l); cam.update(renderer, mesh); } rt.viewport.set(0, 0, SIZE, SIZE); renderer.toneMapping = tm; mesh.geometry.dispose(); mesh.material.dispose(); return rt;
}
// Metallerin parlaması için küçük stüdyo ortamı
export function studioEnv(renderer) {
  if (sade.zayif) return sadeStudyo(renderer);
  const s = new THREE.Scene(); const m = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide });
  const add = (g, mt, p) => { const o = new THREE.Mesh(g, mt); o.position.set(...p); o.lookAt(0, 0, 0); s.add(o); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 10), new THREE.MeshBasicMaterial({ color: '#8d8478', side: THREE.BackSide })));
  add(new THREE.PlaneGeometry(9, 5), m('#fff3dc', 5), [-4, 6, 4]); add(new THREE.PlaneGeometry(3, 7), m('#dbe8ff', 3), [7, 2, -2]); add(new THREE.PlaneGeometry(14, 14), m('#5b4a3a', 0.6), [0, -6, 0]); add(new THREE.PlaneGeometry(2, 6), m('#ffffff', 2.5), [-7, 1, -3]);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.03, 0.1, 100, { size: 64 }); p.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return rt;
}
// Gövde ve dört tekerlek tek geometride (yalnız resim için)
function carGeo(id, hex) {
  const G = getCarGeometry(id, hex), P = [[G.body, new THREE.Matrix4()], ...G.wheels.map(([x, y, z]) => [G.wheel, new THREE.Matrix4().makeRotationY(x > 0 ? 0 : Math.PI).setPosition(x, y, z)])], out = {}, idx = []; let base = 0;
  for (const [g, m] of P) { const n = g.attributes.position.count; for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aPbr', 4]]) { let a = g.attributes[k]; if (k === 'position') a = a.clone().applyMatrix4(m); else if (k === 'normal') a = a.clone().transformDirection(m); (out[k] ||= []).push(a.array.subarray(0, n * s)); } for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base); base += n; }
  const o = new THREE.BufferGeometry(); for (const k in out) { const T = out[k][0].constructor, a = new T(out[k].reduce((s, x) => s + x.length, 0)); let at = 0; for (const x of out[k]) { a.set(x, at); at += x.length; } o.setAttribute(k, new THREE.BufferAttribute(a, k === 'aPbr' ? 4 : 3, k === 'aPbr')); } o.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); o.computeBoundingBox(); return o;
}
function draw(src, W = SIZE, H = SIZE, yon = [0.62, 0.48, 1]) {
  const { renderer, scene, camera, mesh } = ctx; if (ctx.w !== W || ctx.h !== H) { ctx.w = W; ctx.h = H; renderer.setSize(W, H, false); camera.aspect = W / H; }
  // Ana sahneyle paylaşılan geometriye bu renderer bağlanmasın diye aynı dizilerle geçici kopya
  const g = new THREE.BufferGeometry(); for (const k in src.attributes) { const a = src.attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(a.array, a.itemSize, a.normalized)); } g.setIndex(new THREE.BufferAttribute(src.index.array, 1));
  mesh.geometry = g; const bb = src.boundingBox, c = bb.getCenter(new THREE.Vector3()), dir = new THREE.Vector3(...yon).normalize();
  camera.position.copy(dir); camera.up.set(0, 1, 0); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); const inv = camera.quaternion.clone().invert(), t = Math.tan((camera.fov * Math.PI) / 360), v = new THREE.Vector3();
  // Kutunun sekiz köşesini kadraja sığdır (önce ortala, sonra mesafe)
  const P = src.attributes.position; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const pts = []; for (let i = 0; i < P.count; i += 1) { v.fromBufferAttribute(P, i).sub(c).applyQuaternion(inv); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); pts.push(v.x, v.y, v.z); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; let dist = 0; for (let i = 0; i < pts.length; i += 3) dist = Math.max(dist, pts[i + 2] + Math.max(Math.abs(pts[i] - cx) / camera.aspect, Math.abs(pts[i + 1] - cy)) / t);
  dist *= 1.06; const off = new THREE.Vector3(cx, cy, 0).applyQuaternion(camera.quaternion); camera.position.copy(c).add(off).addScaledVector(dir, dist); camera.near = dist * 0.05; camera.far = dist * 4; camera.updateProjectionMatrix();
  renderer.render(scene, camera); g.dispose(); return grab(renderer.getContext(), W, H);
}
// Resmi ekran kartından beklemeden okur (tampon + çit): toDataURL kart meşgulken oyunu 20-150 ms durduruyordu
async function grab(gl, W, H) {
  const b = gl.createBuffer(), px = new Uint8Array(W * H * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, px.length, gl.STREAM_READ); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) { if (gl.isContextLost()) throw new Error('bağlam kayboldu'); await new Promise((r) => setTimeout(r, 8)); }
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); gl.deleteSync(f);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }), im = x.createImageData(W, H), row = W * 4; // satırlar ters, renk alfa ile çarpılmış gelir
  for (let i = 0; i < px.length; i += 4) { const o = px.length - row - (i - i % row) + i % row, a = px[i + 3]; if (!a) continue; for (let k = 0; k < 3; k++) im.data[o + k] = px[i + k] * 255 / a; im.data[o + 3] = a; }
  x.putImageData(im, 0, 0); return new Promise((ok) => c.toBlob((p) => ok(URL.createObjectURL(p)), 'image/png'));
}
const ready = () => ctx.renderer.info.programs.every((p) => p.isReady() && p.getUniforms());
export function prepareIcons() { if (!ctx || ctx.renderer.getContext().isContextLost()) { ctx = setup(); const wait = () => ready() || setTimeout(wait, 30); wait(); } }
function pump() {
  prepareIcons(); if (!ready()) return void setTimeout(pump, 16);
  const t0 = performance.now(); // her turda birkaç ms; oyun karesini bölmesin
  do { const j = queue.shift(); if (!j) break; try { j.ok(j.draw()); } catch (e) { j.no(e); } } while (performance.now() - t0 < 6);
  if (queue.length) setTimeout(pump, 12); else busy = false;
}
function ask(key, draw) { let p = cache.get(key); if (!p) { p = new Promise((ok, no) => queue.push({ draw, ok, no })); cache.set(key, p); p.catch(() => cache.delete(key)); if (!busy) { busy = true; setTimeout(pump, 0); } } return p; }
export const iconFor = (defId) => ask(defId, () => draw(getItemGeometry(defId)));
// Büyük resimler: araba (seçenek: {hex}) ve işletme binası
export const thumbFor = (kind, id, o) => kind === 'biz' && id !== 'bos' ? ask('biz|' + id, () => draw(getPropGeometry('biz_' + id), 416, 260, [0.5, 0.26, 1])) : kind === 'car' ? ask(`car|${id}|${o?.hex ?? ''}`, () => { const g = carGeo(id, o?.hex); const r = draw(g, 416, 260, [0.95, 0.42, 1]); g.dispose(); return r; }) : Promise.resolve(null);
export const renderIcons = (ids) => Promise.all(ids.map(iconFor));
