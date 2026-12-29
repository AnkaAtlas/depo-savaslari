// Bütün karakterler tek InstancedMesh. İskelet pozu vertex shader'da animasyon ağırlıkları ve yürüyüş fazından hesaplanır;
// bacaklar iki kemikli ters kinematikle ayak hedefini izler, bu yüzden yürürken ayak kaymaz.
import * as THREE from 'three';
import { hafifle } from './sade.js';
import { patchPbr } from './geo.js';
import { LOOK, DEFAULT_LOOK, ANIM } from '../../../shared/constants.js';
import { buildBody } from './body.js';

const N_SKIN = LOOK.skin.length, N_HAIR = LOOK.hair.length, N_SHIRT = LOOK.shirt.length, N_PANTS = LOOK.pants.length, N_PAL = N_SKIN + N_HAIR + N_SHIRT + N_PANTS;
const PAL = [...LOOK.skin, ...LOOK.hair, ...LOOK.shirt, ...LOOK.pants].map((c) => new THREE.Color(c));

const GLSL_PARS = /* glsl */`
attribute vec4 aPart;   // kemik, renk yuvası, görünürlük grubu, değer
#ifndef CROWD_PBR
attribute vec4 aPbr;
#endif
attribute vec4 iLook;   // saç stili, şapka, ek, yapı
attribute vec4 iCol;    // ten, saç, gömlek, pantolon sırası
attribute vec4 iW0;     // idle, walk, run, wave
attribute vec4 iW1;     // bid, cheer, think, sad
attribute vec4 iMisc;   // yürüyüş fazı, adım boyu, tohum, hız
uniform float uTime;
uniform vec3 uPal[${N_PAL}];

const vec3 cPelvis = vec3(0., .92, 0.), cWaist = vec3(0., 1.0, 0.), cNeck = vec3(0., 1.43, 0.);
const float cHipY = .88, cHipX = .088, cL1 = .40, cL2 = .395, cAnkleY = .085, cShX = .195, cShY = 1.345, cElY = 1.07;
vec3 pRoot, pPel, pTor, pHead, pAL, pAR, pFL, pFR; vec2 pEl; float pApron;

mat3 rX(float a){ float s = sin(a), c = cos(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 rY(float a){ float s = sin(a), c = cos(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
mat3 rZ(float a){ float s = sin(a), c = cos(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
void acc(float w, vec3 root, vec3 pel, vec3 tor, vec3 head, vec3 aL, vec3 aR, vec2 el, vec3 fL, vec3 fR){
  pRoot += root*w; pPel += pel*w; pTor += tor*w; pHead += head*w; pAL += aL*w; pAR += aR*w; pEl += el*w; pFL += fL*w; pFR += fR*w;
}
// Ayak yörüngesi: (z, y, burun aşağı açısı). u: 0-1 faz, st: basma oranı, E: basarken alınan yol
vec3 footPath(float u, float st, float E, float lift){
  u = fract(u); float z, y, p;
  if (u < st) { float q = u/st; z = E*(.46 - q); y = 0.; p = -.28*(1. - smoothstep(0., .18, q)) + .75*smoothstep(.55, 1., q); }
  else { float q = (u - st)/(1. - st); float e = q*q*(3. - 2.*q); z = E*(-.54 + e); y = lift*sin(3.14159*pow(q, .8)); p = mix(.75 + lift*1.6*sin(3.14159*q), -.28, smoothstep(.1, .95, q)); }
  // tabanın ucu yerde: bilek, uca göre döner
  float s = sin(p), c = cos(p); return vec3(z + .11 + .085*s - .11*c, y + .085*c + .11*s*step(0., p) - .03*s*step(p, 0.), p);
}
void crowdPose(){
  pRoot = pPel = pTor = pHead = pAL = pAR = pFL = pFR = vec3(0.); pEl = vec2(0.);
  float sd = iMisc.z*6.283, t = uTime + iMisc.z*37.; vec3 F = vec3(0., cAnkleY, 0.);
  float br = sin(t*1.7 + sd), slow = sin(t*.47 + sd), look = sin(t*.31 + sd*2.)*sin(t*.17 + sd);
  if (iMisc.w < -.5) { if (iW0.x > .001) acc(iW0.x, vec3(0., -.42, -.02), vec3(-.05, .03*slow, 0.), vec3(.12 + .014*br, .05*look, 0.), vec3(.04, .45*look, .02*slow), vec3(.62 + .02*br, -.18, .1), vec3(.66 - .02*br, -.18, .1), vec2(.85, .8 + .05*slow), vec3(.40, cAnkleY, 0.), vec3(.43, cAnkleY, 0.)); }
  else if (iW0.x > .001) acc(iW0.x, vec3(.014*slow, -.006 + .003*br, 0.), vec3(0., .04*slow, .02*slow), vec3(.01 + .014*br, .05*look, -.03*slow), vec3(.02*br, .5*look, .02*slow),
    vec3(.05 + .02*br, -.1, .1 + .015*br), vec3(.03 - .02*br, -.1, .1 + .015*br), vec2(.24, .2), F, F);
  float mv = iW0.y + iW0.z;
  if (mv > .001) {
    float ph = iMisc.x, L = iMisc.y, v = iMisc.w, E = min(L*.6, .8), st = E/max(L, .1), jog = smoothstep(.52, .36, st), rn = iW0.z/mv, u = ph/6.28318, c = cos(ph), s = sin(ph);
    vec3 fl = footPath(u, st, E, mix(.07, .24, jog)), fr = footPath(u + .5, st, E, mix(.07, .24, jog));
    float bob = mix(-.014, .042, jog)*-cos(2.*(ph - 3.14159*st));
    float A = mix(.42, .8, max(jog*.6, rn)), fx = mix(.35, 1.45, max(jog*.45, rn));
    acc(mv, vec3(.012*s*(1. - jog), -.03 - .015*jog + bob, 0.), vec3(.04 + .06*jog, -.12*c, .03*s*(1. - jog)), vec3(.03 + .08*jog + .1*rn, .2*c, -.02*s), vec3(-.03 - .1*rn, -.08*c, 0.),
      vec3(-A*c + .08, -.25, .1 + .05*rn), vec3(A*c + .08, -.25, .1 + .05*rn), vec2(fx - .22*c, fx + .22*c), fl, fr);
  }
  if (iW0.w > .001) { float k = sin(t*8.5); acc(iW0.w, vec3(.01, -.004 + .004*br, 0.), vec3(0., .05, .02), vec3(0., .04, .05 + .02*k), vec3(-.04, .06, .07),
    vec3(.05, -.1, .12), vec3(.25, 1.45, 1.75 + .06*k), vec2(.25, 1.0 + .5*k), F, F); }
  if (iW1.x > .001) { float k = sin(t*5.); acc(iW1.x, vec3(.015, .004 + .006*k, 0.), vec3(0., .1, .03), vec3(-.04, .1, .09), vec3(-.1, .02, -.05),
    vec3(.1, -.4, .32), vec3(2.95 + .05*k, 0., .12), vec2(.75, .14 + .06*k), F, F); }
  if (iW1.y > .001) { float k = t*6.2, j = max(0., sin(k)), q = max(0., -sin(k)); acc(iW1.y, vec3(0., .15*j - .07*q, 0.), vec3(-.02, 0., 0.), vec3(-.08 + .12*q, .06*sin(k*.5), 0.), vec3(-.18, 0., .08*sin(k*.5)),
    vec3(.35, .9, 2.45 + .15*j), vec3(.35, .9, 2.45 + .15*j), vec2(.95 - .6*j), vec3(-.05*j, cAnkleY + .11*j, .55*j), vec3(-.05*j, cAnkleY + .11*j, .55*j)); }
  if (iW1.z > .001) { acc(iW1.z, vec3(-.02, -.006 + .003*br, 0.), vec3(0., -.05, -.03), vec3(.05 + .01*br, -.05, .02), vec3(.1 + .03*sin(t*.9), .12 + .1*look, .1),
    vec3(.62, -1.12, -.02), vec3(.86, -.52, .02), vec2(1.52, 2.33 + .03*sin(t*1.3)), F, F); }
  if (iW1.w > .001) { float k = sin(t*1.1); acc(iW1.w, vec3(0., -.02 + .005*k, -.02), vec3(.08, 0., 0.), vec3(.26 + .02*k, .03*k, 0.), vec3(.42, .16*sin(t*2.1)*smoothstep(.2, .9, sin(t*.6)), 0.),
    vec3(.36 + .02*k, -.2, .03), vec3(.36 + .02*k, -.2, .03), vec2(.18), F, F); }
}
void legIK(float side, vec3 foot, mat3 Rp, vec3 Tp, float gl, out float a1, out float a2, out float roll, out vec3 hip){
  hip = Rp*vec3(side*cHipX*gl, cHipY, 0.) + Tp; vec3 d = vec3(side*cHipX*gl, foot.y, foot.x) - hip;
  roll = atan(d.x, max(.1, -d.y)); vec2 q = vec2(d.z, -length(d.xy)); float D = clamp(length(q), .3, cL1 + cL2 - .0015), f = atan(q.x, -q.y);
  a1 = f + acos(clamp((cL1*cL1 + D*D - cL2*cL2)/(2.*cL1*D), -1., 1.)); a2 = f - acos(clamp((cL2*cL2 + D*D - cL1*cL1)/(2.*cL2*D), -1., 1.));
}
void boneMat(float b, mat3 Rp, vec3 Tp, float gx, float gl, out mat3 R, out vec3 T){
  R = Rp; T = Tp; if (b < .5) return;
  if (b > 6.5) {
    float a1, a2, ro; vec3 hip;
    if (b > 12.5) { float b1, h2; vec3 hh; legIK(1., pFL, Rp, Tp, gl, a1, a2, ro, hh); legIK(-1., pFR, Rp, Tp, gl, b1, h2, ro, hh); R = Rp*rX(-max(0., max(a1, b1))*.92); vec3 c = vec3(0., .9, .02); T = Rp*c + Tp - R*c; return; }
    float side = b < 9.5 ? 1. : -1.; vec3 ft = side > 0. ? pFL : pFR; legIK(side, ft, Rp, Tp, gl, a1, a2, ro, hip); float k = b < 9.5 ? b - 7. : b - 10.;
    mat3 Z = rZ(ro); R = Z*rX(-a1); vec3 c = vec3(side*cHipX*gl, cHipY, 0.); T = hip - R*c; if (k < .5) return;
    vec3 kn = c - vec3(0., cL1, 0.), kw = R*kn + T; R = Z*rX(-a2); T = kw - R*kn; if (k < 1.5) return;
    vec3 an = kn - vec3(0., cL2, 0.), aw = R*an + T; R = rX(ft.z); T = aw - R*an; return;
  }
  mat3 Lt = rY(pTor.y)*rX(pTor.x)*rZ(pTor.z); T = Rp*(cWaist - Lt*cWaist) + Tp; R = Rp*Lt; if (b < 1.5) return;
  mat3 Rt = R; vec3 Tt = T, c;
  if (b < 2.5) { mat3 L = rY(pHead.y)*rX(pHead.x)*rZ(pHead.z); T = Rt*(cNeck - L*cNeck) + Tt; R = Rt*L; return; }
  float side = b < 4.5 ? 1. : -1.; vec3 a = side > 0. ? pAL : pAR; mat3 L = rZ(side*a.z)*rX(-a.x)*rY(side*a.y); c = vec3(side*cShX*gx, cShY, 0.);
  T = Rt*(c - L*c) + Tt; R = Rt*L; if (b < 3.5 || (b > 4.5 && b < 5.5)) return;
  mat3 E = rX(-(side > 0. ? pEl.x : pEl.y)); c = vec3(side*cShX*gx, cElY, 0.); T = R*(c - E*c) + T; R = R*E;
}
vec3 crowdVertex(vec3 p, inout vec3 n){
  float g = aPart.z, v = aPart.w;
  bool hide = (g > .5 && g < 1.5 && abs(iLook.x - v) > .5) || (g > 1.5 && g < 2.5 && abs(iLook.y - v) > .5) || (g > 2.5 && g < 3.5 && abs(iLook.z - v) > .5) || (g > 4.5 && (abs(iLook.x - v) > .5 || iLook.y > .5));
  if (hide) return vec3(0., 1.55, 0.);
  if (g > 3.5 && g < 4.5) { float k = fract(uTime*.21 + iMisc.z*3.7); p.y = mix(p.y, 1.615, .9*smoothstep(.955, .97, k)*(1. - smoothstep(.985, 1., k))); }
  float b = aPart.x, B = iLook.w, thin = step(B, .5), big = step(1.5, B), gx = 1. - .09*thin + .14*big, gz = 1. - .1*thin + .2*big, ga = 1. - .1*thin + .16*big, gl = 1. - .07*thin + .1*big;
  if (b < 1.5 || b > 12.5) { float tk = smoothstep(1.46, 1.38, p.y); p.x *= mix(1., gx, tk); p.z *= mix(1., gz, tk); p.z += big*.05*exp(-pow((p.y - 1.03)*7., 2.))*smoothstep(-.02, .09, p.z); }
  else if (b > 2.5 && b < 6.5) { float sx = p.x > 0. ? cShX : -cShX; p.x = sx*gx + (p.x - sx)*ga; p.z *= ga; }
  else if (b > 6.5) { float sx = p.x > 0. ? cHipX : -cHipX; p.x = sx*gl + (p.x - sx)*(b == 9. || b == 12. ? 1. : gl); if (b != 9. && b != 12.) p.z *= gl; }
  crowdPose();
  mat3 Rp = rY(pPel.y)*rX(pPel.x)*rZ(pPel.z); vec3 Tp = cPelvis - Rp*cPelvis + pRoot;
  mat3 R; vec3 T; boneMat(b, Rp, Tp, gx, gl, R, T); vec3 q = R*p + T, m = R*n;
  if (aPbr.w > .002) { mat3 R2; vec3 T2; boneMat(b + 1., Rp, Tp, gx, gl, R2, T2); q = mix(q, R2*p + T2, aPbr.w); m = mix(m, R2*n, aPbr.w); }
  n = normalize(m); return q;
}
vec3 crowdColor(vec3 c){
  float s = aPart.y; if (s < .5) return c; int i;
  if (s < 1.5) i = int(iCol.x + .5); else if (s < 2.5) i = ${N_SKIN} + int(iCol.y + .5); else if (s < 3.5) i = ${N_SKIN + N_HAIR} + int(iCol.z + .5);
  else if (s < 4.5) i = ${N_SKIN + N_HAIR + N_SHIRT} + int(iCol.w + .5); else i = ${N_SKIN + N_HAIR} + int(mod(iCol.z + 3.5, ${N_SHIRT}.));
  return c*uPal[i];
}
`;

function patchVisible(uniforms) {
  return (shader) => {
    patchPbr(shader); Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('varying vec3 vPbr;', 'varying vec3 vPbr;\n#define CROWD_PBR\n' + GLSL_PARS)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = crowdColor(vColor.rgb);')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 crowdPos = crowdVertex(position, objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = crowdPos;');
  };
}
function patchDepth(uniforms) {
  return (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_PARS)
      .replace('#include <begin_vertex>', 'vec3 crowdN = vec3(0., 1., 0.); vec3 transformed = crowdVertex(position, crowdN);');
  };
}

let bodyCache = null;
const cadence = (v) => 0.55 + 0.35 * v; // saniyedeki tam adım çevrimi
const FADE = 0.2;                       // sn, durumlar arası geçiş

export function createCrowd(max = 32) {
  const body = (bodyCache ??= buildBody());
  const uniforms = { uTime: { value: 0 }, uPal: { value: PAL } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, name: 'crowd' }); material.onBeforeCompile = patchVisible(uniforms); material.customProgramCacheKey = () => 'crowd'; hafifle(material);
  const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = patchDepth(uniforms); depth.customProgramCacheKey = () => 'crowd-depth';
  const distance = new THREE.MeshDistanceMaterial(); distance.onBeforeCompile = patchDepth(uniforms); distance.customProgramCacheKey = () => 'crowd-dist';
  const object = new THREE.Group(); object.name = 'crowd';
  const list = []; let mesh = null, cap = 0, A = null, seedN = 1;
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 2.4);

  function allocate(n) {
    if (mesh) { object.remove(mesh); mesh.geometry.dispose(); mesh.dispose(); }
    cap = n; const g = new THREE.BufferGeometry(); for (const k in body.attributes) g.setAttribute(k, body.attributes[k]); g.setIndex(body.index);
    A = {}; for (const k of ['iLook', 'iCol', 'iW0', 'iW1', 'iMisc']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); A[k] = a; }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); g.boundingBox = new THREE.Box3(new THREE.Vector3(-0.6, 0, -0.6), new THREE.Vector3(0.6, 2.1, 0.6));
    mesh = new THREE.InstancedMesh(g, material, n); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth; mesh.customDistanceMaterial = distance; mesh.name = 'crowd'; mesh.raycast = () => {}; object.add(mesh);
  }
  allocate(Math.max(1, max | 0));

  function add(look = DEFAULT_LOOK) {
    const h = {
      x: 0, y: 0, z: 0, r: 0, look: { ...DEFAULT_LOOK, ...look }, visible: true, cur: ANIM.idle, speed: 0, w: new Float32Array(8), phase: 0, v: 0, moved: 0, still: 1, placed: false, seed: ((seedN++ * 0.61803) % 1), alive: true,
      set(x, y, z, rotY = h.r) {
        if (h.placed) { const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < 2) h.moved += d * (dx * Math.sin(rotY) + dz * Math.cos(rotY) < -0.25 * d ? -1 : 1); } // geri yürüyüşte faz geri sarar; ışınlanma sayılmaz
        h.x = x; h.y = y; h.z = z; h.r = rotY; h.placed = true; return h;
      },
      anim(id, speed = 0) { h.cur = id | 0; h.speed = speed; return h; },
      setLook(l) { h.look = { ...DEFAULT_LOOK, ...l }; return h; },
      setVisible(v) { h.visible = !!v; return h; },
      remove() { if (!h.alive) return; h.alive = false; const i = list.indexOf(h); if (i >= 0) { list[i] = list[list.length - 1]; list.pop(); } },
    };
    h.w[0] = 1; list.push(h); if (list.length > cap) allocate(Math.ceil(cap * 1.5) + 4); return h;
  }

  // camera verilirse görüş dışındakiler atlanır (isteğe bağlı)
  function update(dt, timeSec, camera = null) {
    uniforms.uTime.value = timeSec % 3600; const step = Math.min(1, dt / FADE); let n = 0; const M = mesh.instanceMatrix.array;
    if (camera) frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const h of list) {
      let sum = 0; for (let i = 0; i < 8; i++) { const t = i === (h.cur === ANIM.sit ? 0 : h.cur) ? 1 : 0; h.w[i] += Math.max(-step, Math.min(step, t - h.w[i])); sum += h.w[i]; }
      let d = h.moved; h.moved = 0; const walking = h.cur === ANIM.walk || h.cur === ANIM.run;
      if (Math.abs(d) > 1e-5) h.still = 0; else h.still += dt;
      if (walking && h.still > 0.35) d = h.speed * dt; // yerinde yürüme (önizleme)
      if (dt > 0) { const inst = Math.min(9, Math.abs(d) / dt), want = h.still > 0.35 ? h.speed : inst; h.v += (want - h.v) * (1 - Math.exp(-dt * 9)); }
      const v = Math.max(0.35, h.v), stride = v / cadence(v), scale = 0.97 + 0.05 * ((h.look.hair * 7 + h.look.shirt * 3 + h.look.pants * 5 + h.look.build * 2) % 7) / 6;
      h.phase = (h.phase + (d / (stride * scale)) * Math.PI * 2) % (Math.PI * 2);
      if (!h.visible) continue; if (camera) { ball.center.set(h.x, h.y + 0.9, h.z); if (!frustum.intersectsSphere(ball)) continue; }
      const c = Math.cos(h.r) * scale, s = Math.sin(h.r) * scale, m = n * 16, q = n * 4, L = h.look, k = 1 / (sum || 1);
      M[m] = c; M[m + 1] = 0; M[m + 2] = -s; M[m + 3] = 0; M[m + 4] = 0; M[m + 5] = scale; M[m + 6] = 0; M[m + 7] = 0; M[m + 8] = s; M[m + 9] = 0; M[m + 10] = c; M[m + 11] = 0; M[m + 12] = h.x; M[m + 13] = h.y; M[m + 14] = h.z; M[m + 15] = 1;
      let a = A.iLook.array; a[q] = L.hairStyle; a[q + 1] = L.hat; a[q + 2] = L.extra; a[q + 3] = L.build;
      a = A.iCol.array; a[q] = L.skin % N_SKIN; a[q + 1] = L.hair % N_HAIR; a[q + 2] = L.shirt % N_SHIRT; a[q + 3] = L.pants % N_PANTS;
      a = A.iW0.array; a[q] = h.w[0] * k; a[q + 1] = h.w[1] * k; a[q + 2] = h.w[2] * k; a[q + 3] = h.w[3] * k;
      a = A.iW1.array; a[q] = h.w[4] * k; a[q + 1] = h.w[5] * k; a[q + 2] = h.w[6] * k; a[q + 3] = h.w[7] * k;
      a = A.iMisc.array; a[q] = h.phase; a[q + 1] = stride; a[q + 2] = h.seed; a[q + 3] = h.cur === ANIM.sit ? -1 : v; n++;
    }
    mesh.count = n; mesh.visible = n > 0; if (!n) return;
    for (const a of [mesh.instanceMatrix, ...Object.values(A)]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  return {
    object, add, update, get count() { return list.length; }, get mesh() { return mesh; }, triangles: body.index.count / 3,
    dispose() { list.length = 0; mesh.geometry.dispose(); mesh.dispose(); material.dispose(); depth.dispose(); distance.dispose(); object.clear(); },
  };
}
