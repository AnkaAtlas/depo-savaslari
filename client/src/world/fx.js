// Tek havuzlu parçacık efektleri: hareket tamamen shader'da, işlemci yalnız doğurur. Lastik izleri ayrı bir halka tamponda tutulur.
import * as THREE from 'three';
const N = 900, MARKS = 420, MARK_LIFE = 16;
export function createFx(scene, timeU) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = {}; for (const [k, s] of [['aO', 4], ['aV', 4], ['aC', 4]]) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * s), s); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); } g.instanceCount = N; for (let i = 0; i < N; i++) A.aO.array[i * 4 + 3] = -99;
  // aO: başlangıç + doğum; aV: hız + ömür; aC: renk + tür (0 para, 1 konfeti, 2 kıvılcım, 3 duman/toz: büyür, söner)
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: timeU }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: /* glsl */`attribute vec4 aO, aV, aC; uniform float uTime; varying vec4 vC; varying vec2 vQ; varying float vK;
      void main(){ float t = uTime - aO.w, l = t / aV.w; if (l < 0. || l > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float k = aC.w; bool puff = k > 2.5; float drag = k > .5 && k < 1.5 ? 1.9 : k > 1.5 ? 1.2 : 2.4; vec3 p = aO.xyz + aV.xyz * (1. - exp(-drag * t)) / drag; float gr = puff ? -.5 : k > 1.5 ? 5.5 : k > .5 ? .85 : -.35; p.y -= .5 * gr * t * t; if (k > .5) p.y = max(p.y, .03);
        float h = fract(aO.x * 13.7 + aO.z * 7.3 + aO.w * 3.1); vec2 q = position.xy; vK = k; vQ = q; vC = vec4(aC.rgb, 1. - smoothstep(.7, 1., l));
        if (k > .5 && k < 1.5) { float a = t * (4. + 7. * h) + h * 40.; p.x += .12 * sin(t * 3. + h * 20.); vec3 rx = vec3(cos(a), 0., sin(a)), ry = vec3(sin(a) * .5, cos(a * 1.3), -cos(a) * .5); p += (rx * q.x * .085 + ry * q.y * .055); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); vC.rgb *= .75 + .4 * abs(sin(a)); }
        else if (puff) { vec4 mv = viewMatrix * vec4(p, 1.); float s = mix(.45, 2.3 + h, sqrt(l)); mv.xy += q * s; mv.z += .3; gl_Position = projectionMatrix * mv; vC.a = .34 * smoothstep(0., .08, l) * (1. - l) * (1. - l) * smoothstep(.6, 2.2, -mv.z); }
        else { vec4 mv = viewMatrix * vec4(p, 1.); float s = k > 1.5 ? .05 * (1. - l * l) : .15 * (.6 + .4 * sin(t * 9. + h * 30.)); vec2 e = vec2(1.); if (k > 1.5) { vec2 d = normalize((viewMatrix * vec4(aV.xyz, 0.)).xy + 1e-4); q = d * q.x * 2.6 + vec2(-d.y, d.x) * q.y * .42; } mv.xy += q * s * e; gl_Position = projectionMatrix * mv; } }`,
    fragmentShader: /* glsl */`varying vec4 vC; varying vec2 vQ; varying float vK; void main(){ float a = vC.a; vec3 c = vC.rgb; if (vK > 2.5) { float r = length(vQ) * 2.; a *= 1. - smoothstep(.15, 1., r); } else if (vK < .5) { vec2 q = abs(vQ) * 2.; float s = max(0., 1. - (q.x + q.y + q.x * q.y * 9.)); float d = 1. - smoothstep(.0, .55, length(q)); a *= clamp(s * 1.6 + d * .9, 0., 1.); c += s * .8; } else if (vK > 1.5) { a *= 1. - smoothstep(.2, .5, abs(vQ.y)); c *= 1.6; } if (a < .02) discard; gl_FragColor = vec4(c, a);
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 15; mesh.visible = false; scene.add(mesh); let head = 0, until = 0, prev = 0; const col = new THREE.Color(); const R = Math.random;
  function emit(x, y, z, vx, vy, vz, life, c, kind) { const i = head; head = (head + 1) % N; const k = i * 4; let a = A.aO.array; a[k] = x; a[k + 1] = y; a[k + 2] = z; a[k + 3] = timeU.value; a = A.aV.array; a[k] = vx; a[k + 1] = vy; a[k + 2] = vz; a[k + 3] = life; col.set(c); a = A.aC.array; a[k] = col.r; a[k + 1] = col.g; a[k + 2] = col.b; a[k + 3] = kind; until = Math.max(until, timeU.value + life); }
  const done = () => { for (const k in A) A[k].needsUpdate = true; mesh.visible = true; };
  const CONF = ['#ff5a4a', '#ffc23d', '#3fc9b0', '#5a8dff', '#ff7ac0', '#fff3d0', '#8ddb5a'];

  // Lastik izi: parça başına bir yatay dörtgen (a -> b, en), yaşlandıkça silinir
  const mg = new THREE.InstancedBufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0, 0.5]), 3)); mg.setIndex([0, 1, 2, 0, 2, 3]); const sa = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4), sb = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 4), 4); mg.setAttribute('sa', sa); mg.setAttribute('sb', sb); mg.instanceCount = MARKS; for (let i = 0; i < MARKS; i++) sb.array[i * 4 + 3] = -99;
  const mm = new THREE.ShaderMaterial({ uniforms: { uTime: timeU }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: /* glsl */`attribute vec4 sa, sb; uniform float uTime; varying float vA; varying float vQ;
      void main(){ float t = uTime - sb.w; if (t < 0. || t > ${MARK_LIFE}.) { gl_Position = vec4(2., 2., 2., 1.); return; } vec2 d = sb.xy - sa.xy, n = normalize(vec2(-d.y, d.x) + 1e-6), p = sa.xy + d * position.x + n * position.z * .2; vQ = position.z * 2.; vA = sb.z * (1. - smoothstep(${MARK_LIFE - 9}., ${MARK_LIFE}., t)); gl_Position = projectionMatrix * viewMatrix * vec4(p.x, sa.z, p.y, 1.); gl_Position.z -= .0004 * gl_Position.w; }`,
    fragmentShader: 'varying float vA, vQ; void main(){ float a = vA * (1. - smoothstep(.5, 1., abs(vQ))); if (a < .01) discard; gl_FragColor = vec4(.05, .045, .04, a); }' });
  const marks = new THREE.Mesh(mg, mm); marks.frustumCulled = false; marks.renderOrder = 2; marks.visible = false; scene.add(marks); let mHead = 0, mUntil = 0;
  return {
    coins(x, y, z, n = 26) { for (let i = 0; i < n; i++) { const a = R() * 6.28, s = 0.5 + R() * 1.1; emit(x + (R() - 0.5) * 0.3, y + R() * 0.3, z + (R() - 0.5) * 0.3, Math.cos(a) * s, 1.1 + R() * 1.6, Math.sin(a) * s, 0.8 + R() * 0.7, i % 3 ? '#ffd24a' : '#fff0b0', 0); } done(); },
    confetti(x, y, z, n = 170) { for (let i = 0; i < n; i++) { const a = R() * 6.28, s = 1 + R() * 4.5; emit(x + (R() - 0.5) * 1.5, y, z + (R() - 0.5) * 1.5, Math.cos(a) * s, 4 + R() * 6, Math.sin(a) * s, 3 + R() * 2.2, CONF[i % 7], 1); } done(); },
    sparks(x, y, z, n = 18) { for (let i = 0; i < n; i++) { const a = R() * 6.28, s = 0.8 + R() * 2; emit(x, y, z, Math.cos(a) * s, 0.8 + R() * 2.2, Math.sin(a) * s, 0.35 + R() * 0.45, i % 2 ? '#ffb040' : '#fff0b8', 2); } done(); },
    // Tekerlek dumanı ya da tozu; (vx, vz) aracın hızından kalan savrulma
    puff(x, y, z, vx, vz, color, life = 1.1) { emit(x + (R() - 0.5) * 0.3, y, z + (R() - 0.5) * 0.3, vx + (R() - 0.5) * 0.9, 0.35 + R() * 0.7, vz + (R() - 0.5) * 0.9, life * (0.8 + R() * 0.5), color, 3); done(); },
    mark(x0, z0, x1, z1, y, a) { const i = mHead; mHead = (mHead + 1) % MARKS; sa.array.set([x0, z0, y, 0], i * 4); sb.array.set([x1, z1, a, timeU.value], i * 4); for (const q of [sa, sb]) { q.addUpdateRange(i * 4, 4); q.needsUpdate = true; } mUntil = timeU.value + MARK_LIFE; marks.visible = true; },
    update() { const t = timeU.value; if (t < prev) { A.aO.array.fill(-1e6); A.aO.needsUpdate = true; until = 0; for (let i = 0; i < MARKS; i++) sb.array[i * 4 + 3] = -99; sb.clearUpdateRanges(); sb.needsUpdate = true; mUntil = 0; } prev = t; if (mesh.visible && t > until) mesh.visible = false; if (marks.visible && t > mUntil) marks.visible = false; },
    dispose() { g.dispose(); m.dispose(); mg.dispose(); mm.dispose(); },
  };
}
