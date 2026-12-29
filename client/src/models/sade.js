// Zayıf ekran kartı için hafif gölgelendirme. Aynı malzemeler, aynı renkler; fark hesabın yerinde: güneş ve gökyüzü ışığı köşede hesaplanır,
// piksele yalnız çarpma kalır. Parlama ve ortam yansıması çizilmez. Açılıp kapanınca malzemeler bir kez yeniden derlenir (world/guc.js yönetir).
export const sade = { acik: false, zayif: false }; // zayif: hafif yol kalıcı (açılıştaki geçici kullanım değil)
// Gökyüzü değerleri sky.js'ten, yakındaki lambalar ışık havuzundan gelir
export const isikUniforms = {
  uZen: null, uHor: null, uSunCol: null, uCloud: null, uGround: null, uSun: null, uDay: null, // sky.js kendi nesnelerini koyar
  uOrtamK: { value: 1 }, uGunesR: { value: null }, uLambaVar: { value: 0 }, uLamba: { value: [] }, uLambaR: { value: [] },
};
const ISIK = /* glsl */`
uniform vec3 uZen, uHor, uSunCol, uCloud, uGround, uSun, uGunesR; uniform float uDay, uOrtamK;
void isikla(vec3 n, out vec3 gunes, out vec3 ortam) { // sky.js ENV_FRAG'ın en pürüzlü basamağıyla aynı formül
  float s = max(dot(n, uSun), 0.); vec3 g = mix(mix(uHor, uZen, .34 + .3 * n.y), uCloud, .16);
  ortam = (mix(uGround, g, smoothstep(-1., 1., n.y)) + uSunCol * uDay * pow(s, 1.6) * .16) * uOrtamK * 1.04; gunes = uGunesR * s;
}`;
const VARY = 'varying vec3 vGunes, vOrtam, vNd, vWp; varying float vDerin;';
const FRAG = /* glsl */`
uniform vec3 diffuse; uniform float opacity, roughness, metalness;
uniform vec3 fogColor; uniform float fogNear, fogFar, uLambaVar; uniform vec4 uLamba[2]; uniform vec3 uLambaR[2];
varying vec3 vViewPosition;
${VARY}
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
//ISIK
void main() {
  vec4 diffuseColor = vec4(diffuse, opacity); vec3 totalEmissiveRadiance = vec3(0.), normal = vNd, gunes = vGunes, ortam = vOrtam; float faceDirection = 1.;
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.), vec3(0.), vec3(0.), vec3(0.));
  #include <map_fragment>
  #include <color_fragment>
  #include <roughnessmap_fragment>
  #include <metalnessmap_fragment>
  #include <normal_fragment_maps>
  #include <emissivemap_fragment>
  //SU
  if (uLambaVar > 0.) for (int i = 0; i < 2; i++) { vec3 L = uLamba[i].xyz - vWp; float d2 = dot(L, L) + .05, k = d2 * uLamba[i].w; if (k < 1.) { k = 1. - k * k; gunes += uLambaR[i] * (k * k * max(dot(vNd, L), 0.) * pow(d2, -1.3)); } }
  reflectedLight.directDiffuse = diffuseColor.rgb * gunes; reflectedLight.indirectDiffuse = diffuseColor.rgb * ortam;
  #include <aomap_fragment>
  vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
  #include <opaque_fragment>
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vDerin));
}`;
function sadele(s, su) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VARY}\n${ISIK}`).replace('#include <fog_vertex>', `
  vNd = normalize((vec4(transformedNormal, 0.) * viewMatrix).xyz); isikla(vNd, vGunes, vOrtam); vDerin = -mvPosition.z;
  { vec4 w = vec4(transformed, 1.);
  #ifdef USE_BATCHING
    w = batchingMatrix * w;
  #endif
  #ifdef USE_INSTANCING
    w = instanceMatrix * w;
  #endif
    vWp = (modelMatrix * w).xyz; }`);
  // Suyun yüzeyi pikselde dalgalanır: ışığı da pikselde hesaplanır
  s.fragmentShader = su ? FRAG.replace('//ISIK', ISIK).replace('//SU', 'isikla(normalize((vec4(normal, 0.) * viewMatrix).xyz), gunes, ortam); float yan = pow(1. - max(dot(normalize(cameraPosition - vWp), vec3(0., 1., 0.)), 0.), 3.); totalEmissiveRadiance += mix(uHor, uCloud, .3) * uOrtamK * yan; diffuseColor.rgb *= 1. - .8 * yan;') : FRAG;
}
// Malzemenin kendi yamasından önce çalışır; yamalar aynı dayanak satırlarını burada da bulur
export function hafifle(m, { su = false } = {}) {
  const yama = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, isikUniforms); /* iki sürümde de: three derlenmiş programa dönünce son derlenenin değer listesini kullanır */ if (sade.acik) sadele(s, su); yama?.call(m, s, r); }; m.customProgramCacheKey = () => key.call(m) + (sade.acik ? '-sade' : ''); return m;
}
