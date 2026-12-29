// Giriş ekranı için karakter önizlemesi: kendi küçük renderer'ı olan döner sahne. Sürükleyerek çevrilir.
import * as THREE from 'three';
import { createCrowd } from './crowd.js';
import { studioEnv } from './icons.js';
import { sade } from './sade.js';
import { ANIM } from '../../../shared/constants.js';

export function createPreview(canvas, look) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); renderer.setPixelRatio(sade.zayif ? 0.7 : Math.min(2, devicePixelRatio || 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 20), env = studioEnv(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight('#ffe9cc', 2.4); key.position.set(-2, 3, 3); const rim = new THREE.DirectionalLight('#a9c8ff', 1.6); rim.position.set(2.5, 2, -3); scene.add(key, rim, new THREE.HemisphereLight('#fff2df', '#7a6a5a', 0.8));
  const crowd = createCrowd(1), h = crowd.add(look); scene.add(crowd.object); camera.position.set(0, 1.15, 4.6); camera.lookAt(0, 0.92, 0);
  let raf = 0, last = performance.now(), yaw = 0.35, drag = null, w = 0, hgt = 0, animUntil = 0, dead = false, ready = false, tek = 0; renderer.compile(scene, camera); // arka planda derlenir, bitene kadar çizilmez
  const down = (e) => { drag = e.clientX; canvas.setPointerCapture?.(e.pointerId); }, move = (e) => { if (drag === null) return; yaw += (e.clientX - drag) * 0.012; drag = e.clientX; }, up = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); if (sade.zayif && (tek ^= 1)) return; /* zayıf kartta iki karede bir */ const dt = Math.min(0.05, (now - last) / 1000); last = now; if (!ready && !(ready = renderer.info.programs.every((p) => p.isReady() && p.getUniforms()))) return;
    const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height; if (cw !== w || ch !== hgt) { w = cw; hgt = ch; renderer.setSize(w, hgt, false); camera.aspect = w / hgt; camera.position.z = camera.aspect < 0.55 ? 4.6 * (0.55 / camera.aspect) : 4.6; camera.updateProjectionMatrix(); }
    if (animUntil && now > animUntil) { animUntil = 0; h.anim(ANIM.idle); }
    h.set(0, 0, 0, yaw + (drag === null ? Math.sin(now / 2600) * 0.25 : 0)); crowd.update(dt, now / 1000); renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  return {
    setLook(l) { h.setLook(l); }, setAnim(id, ms = 0) { h.anim(id, id === ANIM.run ? 5 : 1.6); animUntil = ms ? performance.now() + ms : 0; },
    dispose() { dead = true; cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); crowd.dispose(); env.dispose(); renderer.dispose(); },
  };
}
