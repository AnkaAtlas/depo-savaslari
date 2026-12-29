// Dünya malzemeleri. townMaterial: ortak PBR köşe malzemesi + prosedürel yüzey desenleri (doku yok, tek çizim).
// Desen kimliği aPbr.w baytında: alt 5 bit desen, üst 3 bit çeşit (pencere tohumu ya da "iç mekan" bayrağı).
import * as THREE from 'three';
import { patchPbr, propMaterial } from '../models/geo.js';
import { hafifle, sade } from '../models/sade.js';

export const PAT = {
  none: 0, brick: 1, stucco: 2, planksH: 3, parquet: 4, tile: 5, paving: 6, cobble: 7, asphalt: 8, roof: 9, corrug: 10,
  grass: 11, soil: 12, window: 13, facade: 14, planksV: 15, herring: 16, concrete: 17, stripes: 18, corrugH: 19,
};
export const INSIDE = 32; // çeşit bitlerinden biri: iç mekan dolgu ışığı alır

export const worldUniforms = {
  uWin: { value: 0 },                                  // yanan pencere oranı 0-1
  uInside: { value: new THREE.Color(0.1, 0.09, 0.07) }, // iç mekan dolgu ışığı (sıcak)
  uItemFill: { value: new THREE.Color(0.1, 0.09, 0.07) },
  uInK: { value: 0.6 },                                 // iç mekanda gökyüzü ortam ışığının payı
  uTime: { value: 0 },
};

const GLSL_COMMON = /* glsl */`
varying float vPat; varying vec3 vWPos; varying vec3 vWN;
uniform float uWin, uInK; uniform vec3 uInside;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
// x: derz maskesi (0 derz, 1 yüz), y: taş tohumu, z: uzaklık sönümü
vec3 bond(vec2 uv, vec2 sz, float gap, float aa, float shift){
  vec2 q = uv / sz; q.x += mod(floor(q.y), 2.) * shift; vec2 c = floor(q), f = fract(q);
  vec2 d = min(f, 1. - f) * sz; float fade = 1. - smoothstep(.18, .6, aa / min(sz.x, sz.y));
  return vec3(mix(.92, smoothstep(gap - aa, gap + aa, min(d.x, d.y)), fade), h21(c), fade); }
`;

const GLSL_PATTERN = /* glsl */`
float patRough = 0., patIn = 1.; vec3 patGlow = vec3(0.); vec3 patN = vec3(0.);
{
  float pv = floor(vPat * 255. + .5); int pat = int(mod(pv, 32.)); float pvar = floor(pv / 32.);
  // Türev dallanmanın dışında: içeride kalırsa D3D derleyicisi bütün desenleri her piksel için hesaplar
  vec3 an = abs(vWN); bool top = an.y > .7; vec2 uv = top ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy); vec2 fw = fwidth(uv);
  if (pat > 0) {
    float aa = max(fw.x, fw.y) + 1e-5;
    vec3 col = diffuseColor.rgb;
    float ground = top ? 1. : mix(.72, 1., smoothstep(0., .55, vWPos.y + .1));
    if (pat == 1) { vec3 b = bond(uv, vec2(.42, .16), .009, aa, .5); col = mix(col * 1.35 + .05, col * (.82 + .36 * b.y * b.z), b.x) * ground; }
    else if (pat == 2) { float n = vnoise(uv * 1.3) * .6 + vnoise(uv * 5.) * .25 + vnoise(uv * 23.) * .15 * (1. - smoothstep(.01, .05, aa)); col *= (.9 + .2 * n) * ground; patRough = .05 * n; }
    else if (pat == 3 || pat == 15) { vec2 p = pat == 3 ? uv : uv.yx; float w = .16; float row = floor(p.y / w); float f = fract(p.y / w) * w; float fd = 1. - smoothstep(.18, .6, aa / w);
      float g = vnoise(vec2(p.x * 1.6 + row * 7., p.y * 34.)); float e = smoothstep(.004 - aa, .006 + aa, min(f, w - f));
      col *= mix(.96, (.8 + .26 * h21(vec2(row, 3.)) + .16 * (g - .5)) * mix(.5, 1., e), fd) * mix(1., ground, .6); patRough = .08 * (g - .5); }
    else if (pat == 4) { vec2 q = uv.yx; vec3 b = bond(q, vec2(1.1, .13), .003, aa, .37); float g = vnoise(vec2(q.x * 3. + b.y * 40., q.y * 60.)); col *= mix(.94, (.76 + .34 * b.y + .14 * (g - .5)), b.z) * mix(.55, 1., b.x); patRough = -.1 + .12 * g; }
    else if (pat == 5) { vec2 q = uv / .6; vec3 b = bond(uv, vec2(.6), .006, aa, 0.); float ch = mod(floor(q.x) + floor(q.y), 2.); float fd = 1. - smoothstep(.2, .6, aa / .6); col = mix(col * .8, mix(col, col * vec3(.42, .5, .5), ch) * (.95 + .08 * b.y), fd) * mix(.62, 1., b.x); patRough = -.15; }
    else if (pat == 6) { vec3 b = bond(uv, vec2(.8, .4), .008, aa, .5); float n = vnoise(uv * 2.1); col *= mix(1., .88 + .2 * b.y, b.z) * mix(.66, 1., b.x) * (.93 + .14 * n); }
    else if (pat == 7) { vec2 q = uv; q.y += .06 * cos(q.x * 2.618); vec3 b = bond(q, vec2(.24, .17), .012, aa, .5); float n = vnoise(uv * .45) * .6 + vnoise(uv * 1.7) * .4;
      vec2 f = fract(vec2(q.x / .24 + mod(floor(q.y / .17), 2.) * .5, q.y / .17)) - .5; float dome = 1. - dot(f, f) * 1.1; col *= mix(.94, (.74 + .42 * b.y) * mix(.52, 1., b.x) * (.7 + .36 * dome), b.z) * (.86 + .26 * n); patRough = -.12 * b.y; }
    else if (pat == 8) { float n = vnoise(uv * .5) * .5 + vnoise(uv * 2.3) * .3; float s = h21(floor(uv * 42.)); col *= .84 + .22 * n + (s - .5) * .2 * (1. - smoothstep(.008, .03, aa)); }
    else if (pat == 9) { vec2 q = an.x > an.z ? vWPos.zx : vWPos.xz; float w = fract(q.x / .24) - .5; float fd = 1. - smoothstep(.05, .16, aa); float r = fract(q.y / .34); float hs = h21(floor(q / vec2(.24, .34)));
      col *= mix(.92, (.6 + .55 * sqrt(max(0., 1. - w * w * 3.4))) * (.82 + .3 * hs) * mix(.72, 1.04, smoothstep(0., .25, r)), fd); }
    else if (pat == 10 || pat == 19) { float c = pat == 10 ? uv.x : uv.y; float P = pat == 10 ? .16 : .13; float w = sin(c / P * 6.2832); float fd = 1. - smoothstep(.15, .5, aa / P); col *= (1. + .2 * w * fd) * mix(1., ground, .7); vec3 t = pat == 19 ? vec3(0., 1., 0.) : (an.x > an.z ? vec3(0., 0., 1.) : vec3(1., 0., 0.)); patN = t * cos(c / P * 6.2832) * .55 * fd; }
    else if (pat == 11) { float n = vnoise(uv * .18) * .5 + vnoise(uv * .9) * .3 + vnoise(uv * 7.) * .2 * (1. - smoothstep(.03, .12, aa)); col *= .72 + .5 * n; col.r *= .92 + .22 * vnoise(uv * .33 + 9.); }
    else if (pat == 12) { float n = vnoise(uv * .4) * .5 + vnoise(uv * 2.7) * .3 + h21(floor(uv * 18.)) * .2 * (1. - smoothstep(.02, .07, aa)); col *= .74 + .46 * n; }
    else if (pat == 13) { float on = step((pvar + .5) / 8., uWin); patGlow = vec3(1., .58, .2) * on * (.36 + .07 * pvar) * (.7 + .5 * vnoise(uv * 2.2)); col = mix(col, vec3(.4, .27, .13), on * .7); }
    else if (pat == 14) { if (!top) { vec2 cs = vec2(2.4, 3.); vec2 c = floor(uv / cs), f = fract(uv / cs) * cs; vec2 d = abs(f - vec2(1.2, 1.65)) - vec2(.55, .8); float fd = 1. - smoothstep(.25, .8, aa / 1.1);
        float win = 1. - smoothstep(-aa, aa, max(d.x, d.y)); float fr = 1. - smoothstep(-aa, aa, max(d.x, d.y) - .1); float mull = smoothstep(.03 - aa, .03 + aa, abs(f.x - 1.2));
        float h = h21(c + floor(vWPos.xz * .02) * 7.); float on = step(h, uWin * .75) * step(1., c.y + 1.); float n = vnoise(uv * .8); col *= .9 + .18 * n; vec3 base = col;
        col = mix(col, vec3(.82, .8, .74) * .8, fr * fd); col = mix(col, mix(vec3(.62), vec3(.09, .13, .17) * (.8 + .5 * h21(c + 5.)), mull), win * fd); col = mix(base * mix(1., .78, 1. - fd), col, fd);
        patGlow = vec3(1., .58, .22) * win * on * mull * (.3 + .4 * h21(c + 2.)) * mix(.45, 1., fd); patRough = -.5 * win * fd; } }
    else if (pat == 16) { vec2 q = uv * 3.2; vec2 r = vec2(q.x + q.y, q.y - q.x) * .7071; float k = mod(floor(r.x) + floor(r.y), 2.); vec2 p2 = k < .5 ? r : r.yx; float w = fract(p2.y * 3.); float id = h21(vec2(floor(p2.y * 3.), floor(p2.x)) + k * 11.); float fd = 1. - smoothstep(.02, .09, aa);
      col *= mix(.92, (.74 + .4 * id) * mix(.6, 1., smoothstep(0., .1, min(w, 1. - w))), fd); patRough = -.12; }
    else if (pat == 17) { float n = vnoise(uv * .8) * .5 + vnoise(uv * 3.1) * .3 + vnoise(uv * 15.) * .2 * (1. - smoothstep(.02, .08, aa)); vec3 b = bond(uv, vec2(3., 3.), .012, aa, 0.); col *= (.8 + .34 * n) * mix(1., mix(.72, 1., b.x), top ? 1. : 0.) * ground; }
    else if (pat == 18) { float s = smoothstep(-.02 - aa * 3., .02 + aa * 3., sin(uv.x * 3.14159 / .3) * .1); col = mix(vec3(.86, .82, .72), col, s); }
    if (pat != 13 && pat != 14 && pvar > .5) { patGlow += col * uInside; patIn = uInK; }
    diffuseColor.rgb = col;
  } else if (pv > 31.5) { patGlow += diffuseColor.rgb * uInside; patIn = uInK; }
}
`;

// Hafif yol: desen başına ayrı gürültü yerine tek derz hesabı (ölçüsü tablodan) ve yalnız yakında. Pencereler uzakta da çizilir
const GLSL_PATTERN_SADE = /* glsl */`
float patRough = 0., patIn = 1.; vec3 patGlow = vec3(0.); vec3 patN = vec3(0.);
{
  float pv = floor(vPat * 255. + .5); int pat = int(mod(pv, 32.)); float pvar = floor(pv / 32.); vec3 col = diffuseColor.rgb;
  if (pat == 13) { float on = step((pvar + .5) / 8., uWin); patGlow = vec3(1., .58, .2) * on * (.6 + .07 * pvar); col = mix(col, vec3(.4, .27, .13), on * .7); }
  else if (pat == 14) { vec3 an = abs(vWN); if (an.y < .7) { vec2 uv = an.x > an.z ? vWPos.zy : vWPos.xy, cs = vec2(2.4, 3.), c = floor(uv / cs), f = uv - c * cs, d = abs(f - vec2(1.2, 1.65)) - vec2(.55, .8); float k = max(d.x, d.y), h = h21(c + floor(vWPos.xz * .02) * 7.);
    if (k < 0.) { float on = step(h, uWin * .75) * step(1., c.y + 1.); col = abs(f.x - 1.2) < .04 ? vec3(.62) : vec3(.09, .13, .17) * (.8 + .5 * h); patGlow = vec3(1., .58, .22) * on * (.3 + .3 * h); } else col = k < .1 ? vec3(.656, .64, .592) : col * .96; } }
  else if (pat > 0) {
    vec3 an = abs(vWN); bool top = an.y > .7;
    if (vDerin < 26.) {
      vec2 uv = top ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy), sz = vec2(.8, .4); float kay = .5, derz = .02, oy = .22;
      if (pat == 1) sz = vec2(.42, .16); else if (pat == 3) { sz = vec2(3.1, .16); oy = .3; } else if (pat == 15) { uv = uv.yx; sz = vec2(3.1, .16); oy = .3; } else if (pat == 4) { uv = uv.yx; sz = vec2(1.1, .13); kay = .37; oy = .34; derz = .008; } else if (pat == 5) { sz = vec2(.6); kay = 0.; oy = .1; }
      else if (pat == 7) { sz = vec2(.24, .17); oy = .36; } else if (pat == 9) { uv = an.x > an.z ? vWPos.zx : vWPos.xz; sz = vec2(.24, .34); kay = 0.; oy = .3; derz = .03; } else if (pat == 10) { sz = vec2(.16, 40.); kay = 0.; oy = 0.; derz = .04; } else if (pat == 19) { sz = vec2(40., .13); kay = 0.; oy = 0.; derz = .035; } else if (pat == 16) { sz = vec2(.44, .1); oy = .34; }
      else if (pat == 17) { sz = vec2(3.); kay = 0.; oy = .08; derz = top ? .02 : 0.; } else if (pat == 18) { sz = vec2(.3, 40.); kay = 0.; oy = 0.; derz = 0.; } else if (pat != 6) { sz = vec2(.5); kay = 0.; oy = pat == 2 ? 0. : .045; derz = 0.; }
      vec2 q = uv / sz; q.x += mod(floor(q.y), 2.) * kay; vec2 c = floor(q), f = q - c, d = min(f, 1. - f) * sz; float son = 1. - smoothstep(12., 26., vDerin), h = h21(c), k = .93 + oy * (h - .5) * son; if (min(d.x, d.y) < derz) k *= 1. - .3 * son;
      if (pat == 5) col *= mix(vec3(1.), vec3(.42, .5, .5), mod(c.x + c.y, 2.) * son + .5 * (1. - son)); else if (pat == 18) col = mod(c.x, 2.) < 1. ? vec3(.86, .82, .72) : col; col *= k;
    } else col *= pat == 5 ? vec3(.66, .7, .7) : vec3(.93);
    if (!top) col *= mix(.8, 1., min(1., vWPos.y * 2.)); if (pvar > .5) { patGlow += col * uInside; patIn = uInK; }
  } else if (pv > 31.5) { patGlow += col * uInside; patIn = uInK; }
  diffuseColor.rgb = col;
}
`;

function patchTown(shader) {
  patchPbr(shader);
  Object.assign(shader.uniforms, { uWin: worldUniforms.uWin, uInside: worldUniforms.uInside, uInK: worldUniforms.uInK });
  shader.vertexShader = shader.vertexShader
    .replace('varying vec3 vPbr;', 'varying vec3 vPbr;\nvarying float vPat; varying vec3 vWPos; varying vec3 vWN;')
    .replace('vPbr = aPbr.xyz;', 'vPbr = aPbr.xyz; vPat = aPbr.w; vWPos = position; vWN = normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('uniform float uGlow;', 'uniform float uGlow;' + GLSL_COMMON)
    .replace('#include <color_fragment>', '#include <color_fragment>\n' + (sade.acik ? GLSL_PATTERN_SADE : GLSL_PATTERN))
    .replace('roughnessFactor = vPbr.x;', 'roughnessFactor = clamp(vPbr.x + patRough, .05, 1.);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dot(patN, patN) > 0.) normal = normalize(normal + (viewMatrix * vec4(patN, 0.)).xyz * faceDirection);')
    .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= patIn; reflectedLight.indirectSpecular *= patIn;')
    .replace('* vPbr.z * uGlow;', '* vPbr.z * uGlow + patGlow;');
}
// Derinlik ön geçişi: mesh önce renksiz çizilir, arkada kalan yüzeylerin pahalı gölgelendiricisi hiç çalışmaz (dünya koordinatına pişmiş meshler
// kendi içinde sıralanamaz). Derinlik biraz geriye itilir; yalnız zaten görünmeyecek pikseller elenir, resim değişmez.
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, name: 'derinlik' });
// Hafif gölgelendirmede piksel zaten ucuz: ön geçiş kazandırmaz, geometriyi iki kez çizdirir
export const onGecis = (on) => { depthOnly.visible = on; };
export function prepass(mesh) { const m = new THREE.Mesh(mesh.geometry, depthOnly); m.name = 'ön'; m.renderOrder = -10; m.matrixAutoUpdate = false; mesh.add(m); return mesh; }
// Tür başına ayrı kopya ('' düz, 'örnekli', 'toplu'): tek malzeme farklı tür meshler arasında gidip gelirse three her karede programı yeniden arar
const kinds = (make) => { const m = new Map(); return (k = '') => m.get(k) ?? m.set(k, make()).get(k); };
// Gölge haritasının yalnız derinliği okunur: renk yazılmaz (index.js rengi temizlemez de). Arka yüz: three de gölgede böyle çizer, ön derleme aynı programı bulsun
export const shadowMaterial = kinds(() => new THREE.MeshDepthMaterial({ colorWrite: false, side: THREE.BackSide, name: 'gölge' }));
export const townMaterial = kinds(() => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'town' }); m.onBeforeCompile = patchTown; m.customProgramCacheKey = () => 'town-pat'; return hafifle(m); });

// Zemin katmanları (hepsi y=0): 0 çizgi, 1 asfalt/parke, 2 kaldırım/saha, 3 toprak yol, 4 çim. Alt katman derinlikte geriye itilir, üstteki önce çizilir:
// uzakta bile titreşim olmaz ve örtülen piksel boyanmaz. Program townMaterial ile aynıdır.
export function groundMaterial(k) { const m = townMaterial('zemin' + k); m.polygonOffset = k > 0; m.polygonOffsetFactor = k; m.polygonOffsetUnits = k * 4; return m; }

// Örneklenen modeller (ağaç, çit, konteyner...): ortak köşe malzemesi + örnek başına renk çarpanı ve rüzgâr payı (aTint = r,g,b,salınım)
let flora = null;
export function floraMaterial() {
  if (!flora) {
    flora = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'flora' });
    flora.onBeforeCompile = (s) => { patchPbr(s); s.uniforms.uTime = worldUniforms.uTime;
      s.vertexShader = s.vertexShader.replace('attribute vec4 aPbr;', 'attribute vec4 aPbr, aTint; uniform float uTime;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= aTint.rgb;')
        .replace('vPbr = aPbr.xyz;', 'vPbr = aPbr.xyz; if (aTint.a > 0.) { vec3 io = instanceMatrix[3].xyz; float hh = max(position.y, 0.); transformed.xz += aTint.a * hh * hh * vec2(sin(uTime * 1.3 + io.x * .35 + io.z * .2), cos(uTime * 1.1 + io.z * .4)); }'); };
    flora.customProgramCacheKey = () => 'flora-pbr'; hafifle(flora);
  }
  return flora;
}

// Su: açısı değişen dört dalganın türevinden normal, sığ kıyıda köpük (aPbr.w = kıyıya yakınlık), gökyüzü yansıması ortam haritasından
let water = null;
export function waterMaterial() {
  if (!water) {
    water = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'su', roughness: 0.1, metalness: 0.05 });
    water.onBeforeCompile = (s) => { patchPbr(s); s.uniforms.uTime = worldUniforms.uTime;
      s.vertexShader = s.vertexShader.replace('varying vec3 vPbr;', 'varying vec3 vPbr; varying vec3 vW; varying float vShore;').replace('vPbr = aPbr.xyz;', 'vPbr = aPbr.xyz; vW = position; vShore = aPbr.w;');
      s.fragmentShader = s.fragmentShader.replace('uniform float uGlow;', `uniform float uGlow, uTime; varying vec3 vW; varying float vShore; vec2 wN;
float w21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(w21(i), w21(i+vec2(1,0)), f.x), mix(w21(i+vec2(0,1)), w21(i+vec2(1,1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 p = vW.xz; float t = uTime, d = length(vViewPosition), n = wn(p * .11 + t * .05), m = wn(p * .5 - t * .12);
  float ph = n * 5.; wN = vec2(.8, .6) * cos(dot(p, vec2(.8, .6)) * .9 + t * 1.1 + ph) * .5 + vec2(-.5, .86) * cos(dot(p, vec2(-.5, .86)) * 1.7 + t * 1.5 + ph) * .4 + vec2(.95, -.3) * cos(dot(p, vec2(.95, -.3)) * 3.1 - t * 2.1 + m * 6.) * .35 + vec2(.2, .98) * cos(dot(p, vec2(.2, .98)) * 5.3 + t * 2.8 + m * 9.) * .25;
  wN *= .16 / (1. + d * .022); diffuseColor.rgb *= .82 + .3 * n + .12 * m;
  float f = smoothstep(.62, .95, vShore + .22 * sin(vShore * 16. - t * 1.3 + n * 6.) * vShore + .25 * (m - .5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .92, .9), f * .75); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(normalize(vec3(wN.x, 1., wN.y)), 0.)).xyz);'); };
    water.customProgramCacheKey = () => 'su'; hafifle(water, { su: true });
  }
  return water;
}

// Eşya malzemesi: propMaterial + iç mekan dolgusu (dükkan ve depo içindeki eşyalar gece de okunur)
let item = null;
export function itemMaterial() {
  if (!item) {
    item = propMaterial().clone(); item.name = 'item';
    item.onBeforeCompile = (s) => {
      patchPbr(s); s.uniforms.uItemFill = worldUniforms.uItemFill; s.uniforms.uInK = worldUniforms.uInK;
      s.fragmentShader = s.fragmentShader.replace('uniform float uGlow;', 'uniform float uGlow, uInK; uniform vec3 uItemFill;').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= uInK; reflectedLight.indirectSpecular *= mix(uInK, 1., .4);').replace('* vPbr.z * uGlow;', '* vPbr.z * uGlow + diffuseColor.rgb * uItemFill;');
    };
    item.customProgramCacheKey = () => 'item-pbr'; hafifle(item);
  }
  return item;
}

// Yazı atlaslı tabela malzemesi (map x köşe rengi, ışıma aPbr.z)
export function signMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map, name: 'sign' });
  m.onBeforeCompile = patchPbr; m.customProgramCacheKey = () => 'sign-pbr'; return hafifle(m);
}
