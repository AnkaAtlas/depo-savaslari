// Gece ışıltısı: lamba haleleri, yerdeki ışık havuzları, vitrin önü ışığı ve neon parlaması. Tek toplamalı mesh.
import * as THREE from 'three';
import { SHOPS } from '../../../shared/layout.js';

export function createHalos(scene, halos, pools) {
  const nS = SHOPS.length * 2, FREE = 900, N = halos.length + pools.length + nS + FREE; /* FREE: bölgeler kuruldukça town.halos/pools'a eklenenlere yer */ const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const P = new Float32Array(N * 4), S = new Float32Array(N * 4), C = new Float32Array(N * 3), c = new THREE.Color(); let i = 0; // S: genişlik, yükseklik, kip (0 hale, 1 yer, 2 cephe), sabit parlaklık
  const add = (x, y, z, w, h, mode, col, k, always = 0) => { P.set([x, y, z, k], i * 4); S.set([w, h, mode, always], i * 4); c.set(col); C.set([c.r, c.g, c.b], i * 3); return i++; };
  let nh = 0, np = 0; const grow = () => { for (; nh < halos.length && i < N; nh++) { const h = halos[nh]; add(h[0], h[1], h[2], h[3], h[3], 0, h[4], 0.5); } for (; np < pools.length && i < N; np++) { const p = pools[np]; add(p[0], p[1], p[2], p[3], p[3], 1, p[4], 0.3); } };
  const shop = SHOPS.map((s) => { const f = s.rot === 0 ? 1 : -1; return [add(s.x, 0.02, s.z + f * 2.1, 6.6, 3.2, 1, '#ffcf8c', 0), add(s.x, 3.46, s.z + f * 0.5, 5.6, 1.7, 2, '#ffffff', 0, 0.25)]; });
  const A = { iP: new THREE.InstancedBufferAttribute(P, 4), iS: new THREE.InstancedBufferAttribute(S, 4), iC: new THREE.InstancedBufferAttribute(C, 3) }; for (const k in A) g.setAttribute(k, A[k]); grow(); g.instanceCount = i;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { uK: { value: 0 } }, vertexShader: /* glsl */`attribute vec4 iP, iS; attribute vec3 iC; uniform float uK; varying vec2 q; varying vec3 vC; varying float vM;
      void main(){ q = position.xy; vM = iS.z; float k = iP.w * max(uK, iS.w); vC = iC * k; vec4 mv; if (iS.z < .5) { mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += position.xy * iS.xy * (1. - mv.z * .006); mv.z += .35; } else if (iS.z < 1.5) mv = viewMatrix * vec4(iP.xyz + vec3(position.x * iS.x, 0., -position.y * iS.y), 1.); else mv = viewMatrix * vec4(iP.xyz + vec3(position.x * iS.x, position.y * iS.y, 0.), 1.);
        float far = iS.z < .5 ? 1. - smoothstep(180., 420., -mv.z) : 1. - smoothstep(60., 130., -mv.z); vC *= far; gl_Position = k * far < .005 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`varying vec2 q; varying vec3 vC; varying float vM; void main(){ float r = length(q); float a = max(0., 1. - r); a = vM < .5 ? a * a * a * 1.1 + pow(a, 9.) : a * a * (3. - 2. * a) * .75; if (a < .004) discard; gl_FragColor = vec4(vC * a, 1.); }`, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 10; scene.add(mesh); let sig = '';
  function update(cur, glows) {
    if (nh < halos.length || np < pools.length) { grow(); g.instanceCount = i; for (const k in A) A[k].needsUpdate = true; }
    m.uniforms.uK.value = cur.halo; mesh.visible = cur.halo > 0.02 || glows.some((o) => o.w > 0); let s = ''; for (const o of glows) s += o.c + o.w + '|' + o.spill; if (s === sig) return; sig = s;
    glows.forEach((o, k) => { const [a, b] = shop[k]; P[a * 4 + 3] = o.spill * 0.34; P[b * 4 + 3] = o.w ? 0.3 : 0; S[b * 4] = o.w * 0.72; c.set(o.c); C.set([c.r, c.g, c.b], b * 3); }); for (const k in A) A[k].needsUpdate = true;
  }
  return { update, dispose() { g.dispose(); m.dispose(); } };
}
