// Gökyüzü kubbesi, güneş/ay, sis, PMREM ortam ışığı, texel'e sabitli gölge ve havuzlu nokta ışıklar.
import * as THREE from 'three';
import { pbrUniforms } from '../models/geo.js';
import { worldUniforms } from './materials.js';
import { isikUniforms } from '../models/sade.js';

// saat, başucu, ufuk, ışık rengi, ışık şiddeti, ortam, pozlama, parıltı, pencere, hale, iç dolgu, bulut
const KEYS = [
  [0, '#0b1636', '#263a66', '#a9bcff', 0.95, 3.6, 1.12, 1.55, 0.22, 1, 0.8, '#2c3a5e'],
  [4.8, '#0c1838', '#2a3a62', '#a9bcff', 0.9, 3.4, 1.12, 1.55, 0.15, 1, 0.8, '#33426a'],
  [6, '#34558f', '#e0a27c', '#ffb27a', 0.3, 1.6, 1.04, 1.3, 0.45, 0.75, 0.42, '#d9a08c'],
  [7, '#3a7cc6', '#f3cfa0', '#ffc987', 3.0, 0.9, 0.98, 0.8, 0.2, 0.12, 0.3, '#ffe3c4'],
  [9, '#2370cc', '#c4dfee', '#ffe9c2', 4.5, 0.74, 0.9, 0.6, 0.0, 0, 0.26, '#ffffff'],
  [13, '#1f69c8', '#c2deef', '#fff0d6', 4.8, 0.74, 0.88, 0.5, 0.0, 0, 0.26, '#ffffff'],
  [16.5, '#2c70c0', '#dfd8c0', '#ffdda4', 4.6, 0.76, 0.9, 0.6, 0.05, 0, 0.28, '#fff4e0'],
  [18.6, '#3a66ab', '#f5bd80', '#ffb060', 3.6, 0.9, 0.96, 0.9, 0.3, 0.25, 0.36, '#ffd2a0'],
  [19.8, '#324682', '#e5906c', '#ff8a4c', 1.4, 1.3, 1.02, 1.2, 0.6, 0.7, 0.52, '#e88e78'],
  [20.8, '#1a2a5c', '#7a5c80', '#a9a4e8', 0.3, 2.3, 1.1, 1.5, 0.8, 1, 0.72, '#6d5c86'],
  [22, '#0c1739', '#273963', '#a9bcff', 0.95, 3.6, 1.12, 1.55, 0.62, 1, 0.8, '#2f3d64'],
  [24, '#0b1636', '#263a66', '#a9bcff', 0.95, 3.6, 1.12, 1.55, 0.22, 1, 0.8, '#2c3a5e'],
].map((k) => k.map((v) => typeof v === 'string' ? new THREE.Color(v) : v));

const SKY_FRAG = /* glsl */`
varying vec3 vDir; uniform vec3 uZen, uHor, uSunCol, uCloud, uGround; uniform vec3 uSun; uniform float uNight, uTime, uDay;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; 
#ifdef SADE
  for (int i = 0; i < 2; i++) { s += a * n2(p); p = p * 2.07 + 3.1; a *= .5; } return s * 1.25;
#else
  for (int i = 0; i < 4; i++) { s += a * n2(p); p = p * 2.07 + 3.1; a *= .5; } return s;
#endif
}
void main() {
  vec3 d = normalize(vDir); float y = max(d.y, 0.);
  vec3 c = mix(uHor, uZen, pow(smoothstep(0., .75, y), .62));
  float sd = max(dot(d, uSun), 0.); vec3 sc = uSunCol * uDay;
  c += sc * (pow(sd, 6.) * .16 + pow(sd, 48.) * .3);
  {
    if (d.y > .015) {
      vec2 p = d.xz / (d.y + .22) * 1.15; float f = fbm(p + uTime * .006); float cov = smoothstep(.5, .82, f + .06 * sin(p.x * .7)); if (cov > 0.) {
#ifdef SADE
      float lit = .5;
#else
      float lit = smoothstep(.3, .75, fbm(p + uSun.xz * .14 + uTime * .006));
#endif
     
      vec3 cc = mix(uCloud * 1.08, uCloud * mix(.62, .78, uDay), lit); c = mix(c, cc + sc * pow(sd, 10.) * .3, cov * .78 * smoothstep(.015, .2, d.y)); }
      if (uNight > .01) { vec2 g = vec2(atan(d.z, d.x) * 60., d.y * 90.); vec2 id = floor(g); float r = h(id); vec2 o = fract(g) - .5 - (vec2(h(id + 3.), h(id + 7.)) - .5) * .6; float tw = .7 + .3 * sin(uTime * 2. + r * 60.);
        c += vec3(.9, .95, 1.) * step(.955, r) * (.35 + .65 * fract(r * 91.)) * smoothstep(.11, 0., length(o)) * tw * uNight * (1. - cov) * smoothstep(.05, .3, d.y) * 1.3; }
    }
    float a = dot(d, uSun); c += uSunCol * uDay * smoothstep(.99930, .99965, a) * 6.; c = mix(c, vec3(1.25, 1.22, 1.1), uNight * smoothstep(.99955, .99972, a)); c += vec3(.5, .6, .9) * uNight * pow(max(a, 0.), 900.) * .35;
  }
  if (d.y < 0.) c = mix(uHor, uGround, smoothstep(0., -.12, d.y));
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Çözümsel ortam haritası: three'nin PMREM küpüyle aynı düzende (mip = pürüz) ama örnekleme yerine kapalı formülle doldurulur.
// PMREMGenerator her güncellemede ~35M örnek alıyor; bu 24 minik çizim ve karelere yayılıyor.
const ENV_FRAG = /* glsl */`
varying vec3 vWorldDirection; uniform vec3 uZen, uHor, uSunCol, uCloud, uGround, uSun; uniform float uDay, uR, uK;
void main() {
  vec3 d = normalize(vWorldDirection); float r = uR, y = d.y;
  float t = mix(pow(smoothstep(0., .75, max(y, 0.)), .62), .34 + .3 * y, r);
  vec3 sky = mix(uHor, uZen, t); sky = mix(sky, uCloud, .16);
  sky = mix(sky, vec3(dot(sky, vec3(.3, .5, .2))) * vec3(.92, .8, .68), (1. - r) * .5 * (1. - smoothstep(.06, .3, y))); // karşı cepheler
  float w = mix(.04, 1., r); vec3 c = mix(uGround, sky, smoothstep(-w, w, y));
  c += uSunCol * uDay * pow(max(dot(d, uSun), 0.), mix(40., 1.6, sqrt(r))) * mix(.5, .16, r);
  gl_FragColor = vec4(c * uK, 1.);
}`;
function createEnv(renderer, u) {
  const SIZE = 64, MAX = 3; const rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false });
  for (let l = 0; l <= MAX; l++) rt.texture.mipmaps.push({ width: SIZE >> l, height: SIZE >> l }); rt.texture.isPMREMTexture = true; rt.texture.name = 'ortam';
  const cu = { ...u, uR: { value: 0 }, uK: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({ uniforms: cu, vertexShader: THREE.ShaderChunk.cube_vert, fragmentShader: ENV_FRAG, side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false }));
  const cam = new THREE.CubeCamera(1, 10, rt); let lod = 99, last = -99, first = true;
  const render = (l) => { cu.uR.value = 1 - Math.sqrt(1 - l / MAX); cam.activeMipmapLevel = l; const s = SIZE >> l; rt.viewport.set(0, 0, s, s); cam.update(renderer, mesh); rt.viewport.set(0, 0, SIZE, SIZE); };
  return { texture: rt.texture, update(hour, k) {
    let dh = Math.abs(hour - last); if (dh > 12) dh = 24 - dh; cu.uK.value = k;
    if (first || dh > 1) { first = false; last = hour; for (let l = 0; l <= MAX; l++) render(l); lod = 99; return; }
    if (lod > MAX && dh > 0.03) { last = hour; lod = 0; } if (lod <= MAX) render(lod++);
  }, dispose() { rt.dispose(); mesh.geometry.dispose(); mesh.material.dispose(); } };
}

const HALF = 34, _r = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function createSky(scene, renderer) {
  const u = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 }, uDay: { value: 1 }, uTime: worldUniforms.uTime };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }', fragmentShader: SKY_FRAG }));
  dome.frustumCulled = false; dome.renderOrder = 900; dome.matrixAutoUpdate = false; scene.add(dome);

  for (const k of ['uZen', 'uHor', 'uSunCol', 'uCloud', 'uGround', 'uSun', 'uDay']) isikUniforms[k] = u[k]; isikUniforms.uGunesR.value = new THREE.Color();
  const env = createEnv(renderer, u); scene.environment = env.texture;

  const fog = scene.fog = new THREE.Fog('#cde', 90, 640);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; scene.add(sun, sun.target);
  const sh = sun.shadow; sh.mapSize.set(2048, 2048); sh.bias = -0.0007; sh.normalBias = 0.05; sh.radius = 2.2;
  Object.assign(sh.camera, { left: -HALF, right: HALF, top: HALF, bottom: -HALF, near: 1, far: 190 }); sh.camera.updateProjectionMatrix();
  sun.matrixAutoUpdate = true;

  const cur = { hour: 12, night: 0, halo: 0, glow: 1, exposure: 1 }; const dir = new THREE.Vector3(0.3, 0.8, 0.5); let lastA = 99, lastSnapA = 1e9, lastSnapB = 1e9;
  const A = new Array(12).fill(0); const cA = new THREE.Color();
  function palette(hour) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= hour) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = (hour - a[0]) / (b[0] - a[0]);
    u.uZen.value.lerpColors(a[1], b[1], f); u.uHor.value.lerpColors(a[2], b[2], f); u.uSunCol.value.lerpColors(a[3], b[3], f); u.uCloud.value.lerpColors(a[11], b[11], f);
    for (let k = 4; k <= 10; k++) A[k] = a[k] + (b[k] - a[k]) * f;
  }
  function update(gameMinute, now, focus, shadowStep) {
    const hour = ((gameMinute / 60) % 24 + 24) % 24; cur.hour = hour; palette(hour);
    const night = hour < 5.6 || hour > 20.4 ? 1 : hour < 6.4 ? (6.4 - hour) / 0.8 : hour > 19.6 ? (hour - 19.6) / 0.8 : 0;
    cur.night = night; cur.halo = A[9]; cur.glow = A[7]; cur.exposure = A[6]; u.uNight.value = night; u.uDay.value = 1 - night;
    // Güneş 06-20 arası doğudan batıya, güneye (+z) yatık; gece ay
    const moon = hour < 6 || hour > 20; let a = moon ? 0.9 + ((hour + 4) % 24) / 10 * 1.1 : 0.06 + (hour - 6) / 14 * (Math.PI - 0.12);
    a = Math.round(a / 0.0045) * 0.0045; const key = a + (moon ? 10 : 0);
    if (key !== lastA) { lastA = key; dir.set(Math.cos(a), Math.max(0.12, Math.sin(a) * 0.88), moon ? 0.35 : 0.52).normalize(); u.uSun.value.copy(dir); lastSnapA = 1e9; }
    sun.color.copy(u.uSunCol.value); sun.intensity = A[4] * (moon ? Math.min(1, Math.min(Math.abs(hour - 20), Math.abs(hour - 6)) * 2) : 1);
    isikUniforms.uGunesR.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); isikUniforms.uOrtamK.value = A[5];
    u.uGround.value.copy(u.uHor.value).multiplyScalar(0.62).lerp(cA.set('#8a7f6c'), 0.35 * (1 - night));
    fog.color.copy(u.uHor.value).lerp(u.uZen.value, 0.12);
    renderer.toneMappingExposure = A[6]; pbrUniforms.uGlow.value = A[7]; worldUniforms.uWin.value = A[8];
    worldUniforms.uInside.value.setRGB(1, 0.76, 0.48).multiplyScalar(A[10]); worldUniforms.uItemFill.value.setRGB(1, 0.86, 0.68).multiplyScalar(A[10]);
    worldUniforms.uInK.value = 0.72 - 0.52 * night; env.update(hour, A[5]);
    // Gölge kutusu odağı izler, texel'e oturur
    if (shadowStep) {
      _r.crossVectors(UP, dir).normalize(); _u.crossVectors(dir, _r); const t = HALF * 2 / sh.mapSize.x;
      const sa = Math.round(focus.dot(_r) / t) * t, sb = Math.round(focus.dot(_u) / t) * t;
      if (sa !== lastSnapA || sb !== lastSnapB) { lastSnapA = sa; lastSnapB = sb; _c.copy(_r).multiplyScalar(sa).addScaledVector(_u, sb).addScaledVector(dir, focus.dot(dir)); sun.target.position.copy(_c); sun.position.copy(_c).addScaledVector(dir, 95); }
    }
  }
  return { update, cur, sun, dir, dome, uniforms: u, dispose() { env.dispose(); dome.geometry.dispose(); dome.material.dispose(); sun.dispose(); } };
}

// Nokta ışık havuzu: en yakın lambalara atanır, geçişte söner/yanar. Sayı sabit olduğundan gölgelendirici yeniden derlenmez.
export function createLightPool(scene, sky) {
  let pool = []; const lamps = []; let acc = 1; for (let i = 0; i < 2; i++) { isikUniforms.uLamba.value[i] = new THREE.Vector4(0, -99, 0, 1); isikUniforms.uLambaR.value[i] = new THREE.Color(0, 0, 0); }
  function setCount(n) { for (const p of pool) { scene.remove(p.l); p.l.dispose(); } pool = []; for (let i = 0; i < n; i++) { const l = new THREE.PointLight('#ffd9a0', 0, 12, 1.6); scene.add(l); pool.push({ l, lamp: null, k: 0 }); } acc = 1; }
  // lamp: {x,y,z,color,power,range,inside,on}
  const add = (lamp) => { lamp.on ??= true; lamp.taken = false; lamp.color = new THREE.Color(lamp.color ?? '#ffcf90'); lamps.push(lamp); return lamp; };
  const level = (l) => !l.on ? 0 : l.inside ? 0.5 + 0.4 * sky.cur.halo : sky.cur.halo;
  function update(dt, x, z) {
    acc += dt;
    if (acc > 0.2) {
      acc = 0; for (const l of lamps) { l.d = level(l) < 0.04 ? 1e9 : Math.hypot(l.x - x, l.z - z) - (l.bias || 0); l.want = false; }
      for (let i = 0; i < pool.length; i++) { let b = null; for (const l of lamps) if (!l.want && l.d < 40 && (!b || l.d < b.d)) b = l; if (!b) break; b.want = true; }
    }
    for (const p of pool) {
      if (p.lamp && !p.lamp.want) { p.k -= dt * 3; if (p.k <= 0) { p.lamp.taken = false; p.lamp = null; p.k = 0; } }
      if (!p.lamp) for (const l of lamps) if (l.want && !l.taken) { p.lamp = l; l.taken = true; p.l.position.set(l.x, l.y, l.z); p.l.color.copy(l.color); p.l.distance = l.range; break; }
      if (p.lamp?.want) p.k = Math.min(1, p.k + dt * 3); p.l.intensity = p.lamp ? p.k * p.lamp.power * level(p.lamp) : 0;
    }
    let n = 0; for (const p of pool) if (p.l.intensity > 0 && n < 2) { isikUniforms.uLamba.value[n].set(p.l.position.x, p.l.position.y, p.l.position.z, 1 / (p.l.distance * p.l.distance)); isikUniforms.uLambaR.value[n].copy(p.l.color).multiplyScalar(p.l.intensity / Math.PI); n++; } // hafif yolun lambaları
    isikUniforms.uLambaVar.value = n; for (; n < 2; n++) isikUniforms.uLambaR.value[n].setRGB(0, 0, 0);
  }
  return { add, setCount, update, lamps };
}
