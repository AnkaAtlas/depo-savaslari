// Dünya: sahne kurulumu, kare döngüsü, olay bağlantıları. Yerleşim shared/layout.js'ten gelir.
import * as THREE from 'three';
import { onGecis, townMaterial, worldUniforms } from './materials.js';
import { createColliders } from './collide.js';
import { createSky, createLightPool } from './sky.js';
import { createSignAtlas } from './text.js';
import { createTown } from './town.js';
import { createStorage } from './storage.js';
import { createShops } from './shops.js';
import { createItems } from './items.js';
import { createLabels } from './labels.js';
import { createActors } from './actors.js';
import { createHedef } from './hedef.js';
import { createPlayer } from './player.js';
import { createInteract } from './interact.js';
import { createFx } from './fx.js';
import { createHalos } from './halos.js';
import { createMap } from './map/index.js';
import { uzak } from './map/kit.js';
import { createVehicles } from './vehicles.js';
import { missingModels } from './models.js';
import { createGuc, gucOnce } from './guc.js';
import { sade } from '../models/sade.js';
import { SHOPS, SHOP_SLOTS, SHOP_FIXTURES, shopAt, shopToWorld, unitToWorld, travelPoint } from '../../../shared/layout.js';
import { ANIM, EMOTES } from '../../../shared/constants.js';
import { fmtMoney } from '../../../shared/economy.js';

const QUALITY = {
  dusuk: { scale: 0.7, maxDpr: 1, shadowEvery: 0, lights: 2, far: 26, people: 45, crowdShadow: 0 },
  orta: { scale: 1, maxDpr: 1, shadowEvery: 2, lights: 3, far: 38, people: 58, crowdShadow: 36 },
  yuksek: { scale: 1, maxDpr: 2, shadowEvery: 1, lights: 5, far: 60, people: 80, crowdShadow: 90 },
};

// travelPoint yönleri hedefe sırtı dönük; hızlı yolculukta oyuncu hedefe baksın
const ARRIVALS = ['depo', 'hurda', 'banka', ...SHOPS.map((_, i) => 'shop:' + i)].map(travelPoint);
const arrivalYaw = (p, r) => ARRIVALS.some((t) => t && Math.abs(t.pos[0] - p[0]) < 0.01 && Math.abs(t.pos[2] - p[2]) < 0.01 && Math.abs(t.r - r) < 0.01) ? r + Math.PI : r;

// Kart istenen ayarla bağlam açamazsa (eski sürücü, dolu bellek) en yalın istekle bir daha denenir
function baglam(canvas) {
  const o = { canvas, antialias: !gucOnce(), powerPreference: 'high-performance', stencil: false }; try { return new THREE.WebGLRenderer(o); } catch { return new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false }); }
}
const nefes = () => new Promise((r) => setTimeout(r)); // kurulum adımları arasında tarayıcıya söz ver: giriş ekranı yazılabilir kalır

export async function createWorld({ canvas, store, net, bus, ayar }) {
  const renderer = baglam(canvas); renderer.debug.checkShaderErrors = false; /* denetim her programı beklemeye alıyor */ renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = true; const camera = new THREE.PerspectiveCamera(65, 1, 0.08, 1050);
  const colliders = createColliders(), signs = createSignAtlas(renderer.capabilities.getMaxAnisotropy()), sky = createSky(scene, renderer), lights = createLightPool(scene, sky);
  await nefes(); const town = createTown({ colliders, signs, lights }); await nefes(); const storage = createStorage({ town, colliders, signs, lights, scene }); await nefes(); const shops = createShops({ scene, colliders, signs, lights, town }); await nefes();
  const mat = townMaterial(), statics = [];
  const addStatic = (g, m, cast, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; scene.add(o); statics.push(o); return o; };
  addStatic(town.ground.build(), mat, false, 'zemin'); const inceler = [], yapilar = []; for (const [k, b] of town.chunks) { yapilar.push(addStatic(b.build(), mat, true, k)); await nefes(); if (b.ince.nv) { const o = addStatic(b.ince.build(), mat, true, k + ':ince'); o.geometry.computeBoundingBox(); inceler.push(o); } } addStatic(town.signB.build(), shops.signMat, false, 'levha');
  await nefes(); const map = createMap({ scene, town, colliders, signs, lights, store });
  await nefes(); const halos = createHalos(scene, town.halos, town.pools), labels = createLabels(renderer, scene), items = createItems({ scene, colliders, labels }), fx = createFx(scene, worldUniforms.uTime);
  await nefes(); const actors = createActors({ scene, store, net, labels, colliders }); const player = createPlayer({ canvas, camera, colliders, bus, net, onInteract: () => interact.fire(), onRecover: () => vehicles.recover() });
  const vehicles = createVehicles({ scene, camera, store, net, bus, player, actors, colliders, labels, fx, sky, ready: () => map.ready }); const interact = createInteract({ scene, store, bus, items, actors, player, camera, vehicles });

  const hedef = createHedef(scene, fx);
  // ---- Durum bağlantıları ----
  const off = []; const sub = (src, ev, fn) => off.push(src.on(ev, fn)); let joined = false, soldLabel = [], hiKind = null;
  const myShop = () => store.me ? store.shops[store.me.shopId] : null;
  const markers = () => items.syncMarkers(store.me?.shopId ?? -1, myShop(), hiKind);
  function syncShop(sh) { items.syncShop(sh); actors.syncClerk(sh); actors.syncWorker(sh); actors.syncKoruma(sh); if (sh.id === store.me?.shopId) markers(); }
  function syncAuction(a, { old, tier }) {
    storage.setAuction(a, tier); items.syncAuction(a, tier); actors.syncAuction(a, tier);
    if (a?.result) { const w = unitToWorld(a.unit, [0, 0, 0.35]); if (!soldLabel[tier]) soldLabel[tier] = labels.over('sold', '', null, 0.0085); soldLabel[tier]?.setText(`SATILDI: ${a.result.name} ${fmtMoney(a.result.amount)}`.slice(0, 40)); soldLabel[tier]?.set(w[0], 3.15, w[2]); if (!old?.result && old && a.result.kind === 'player') { const c = unitToWorld(a.unit, [0, 0, 2]); fx.confetti(c[0], 1.6, c[2], a.result.id === store.me?.id ? 260 : 120); } } else if (soldLabel[tier]) { soldLabel[tier].remove(); soldLabel[tier] = null; }
  }
  const hazir = () => {
    shops.sync(store.shops); for (const sh of store.shops) syncShop(sh); actors.syncPlayers(); actors.reset(); for (const c of store.customers.values()) actors.syncCustomer(c); store.auctions.forEach((a, tier) => syncAuction(a, { tier })); actors.syncSellers(); schedule();
    // Konumda sunucu esastır (hızlı atlamayı sessizce reddeder). Yeniden bağlanmada yakınsak yerimizde kalırız.
    const sv = store.players.get(store.me.id), near = joined && sv?.p && Math.hypot(sv.p[0] - player.s.x, sv.p[2] - player.s.z) < 2.5;
    if (!near) { const t = sv?.p ? { pos: sv.p, r: sv.r ?? 0 } : travelPoint('shop:' + store.me.shopId) ?? { pos: [0, 0, 0], r: 0 }; player.place(t.pos, arrivalYaw(t.pos, t.r)); } else player.resend(); joined = true; map.sync(); vehicles.sync(); player.setActive(true); shadowDirty = 3;
  }; sub(store, 'ready', hazir);
  sub(store, 'shop', (sh) => { if (shops.sync(store.shops)) shadowDirty = 3; syncShop(sh); });
  sub(store, 'me', (p) => { if (p.look) actors.syncPlayers(); if (p.shopId !== undefined) markers(); });
  sub(store, 'lot', (l) => { map.syncLot(l); shadowDirty = 3; }); sub(store, 'players', actors.syncPlayers); sub(store, 'snap', actors.onSnap); sub(store, 'auction', syncAuction);
  sub(store, 'customer', actors.syncCustomer); sub(store, 'customerDel', actors.dropCustomer); sub(store, 'poligon', (m) => hedef.sync(m.tur)); sub(store, 'kutla', actors.onKutla); sub(store, 'atis', (m) => actors.emoteOf(m.by, ANIM.bid)); sub(store, 'isinla', (m) => bus.emit('teleport', m));
  // Nişan: ekran ortasındaki oyuncu ya da poligon hedefi. Arayüz sorar, yanıt aynı nesneye yazılır
  const nO = new THREE.Vector3(), nD = new THREE.Vector3();
  sub(bus, 'nisan', (q) => {
    camera.getWorldPosition(nO); camera.getWorldDirection(nD); if (q.tur === 'poligon') { q.id = hedef.nisan(nO, nD); return; } let en = 1e9;
    for (const [id, a] of actors.players) { if (!store.players.get(id)?.hasar) continue; const dx = a.x - nO.x, dy = a.y + 1.05 - nO.y, dz = a.z - nO.z, t = dx * nD.x + dy * nD.y + dz * nD.z; if (t < 0.4) continue; const miss = Math.hypot(dx - nD.x * t, (dy - nD.y * t) * 0.55, dz - nD.z * t); if (miss > 0.5 + t * 0.012 || Math.hypot(a.x - player.s.x, a.z - player.s.z) > q.menzil + 1 || t > en) continue; en = t; q.id = id; }
  });
  sub(bus, 'otur', (k) => player.sit(k));
  sub(store, 'vurus', (m) => { const a = actors.kimlik(m.id); if (!a) return; fx.sparks(a.x, 1.3, a.z, m.kacti ? 16 : 8); actors.emoteOf(m.id, ANIM.sad); actors.emoteOf(m.by, ANIM.bid); }); sub(store, 'worker', actors.onWorker); sub(store, 'sellers', actors.syncSellers); sub(store, 'say', actors.onSay); sub(store, 'chat', actors.onChat); sub(store, 'custSay', actors.onCustSay); sub(store, 'emote', actors.onEmote);
  sub(store, 'sale', (m) => { const sl = SHOP_SLOTS[m.slot]; if (!sl) return; const w = shopToWorld(m.shop, [sl.pos[0], sl.pos[1] + 0.6, sl.pos[2]]); if (Math.hypot(w[0] - camera.position.x, w[2] - camera.position.z) < 45) fx.coins(w[0], w[1] + 0.2, w[2], m.shop === store.me?.shopId ? 34 : 18); });
  let schedSig = ''; const schedule = () => { const n = store.clock?.next, sig = n ? String(n.at) : ''; if (sig === schedSig) return; schedSig = sig; storage.drawSched(n); }; sub(store, 'clock', schedule);
  sub(bus, 'uiFocus', (m) => player.setFocus(m?.active)); sub(bus, 'teleport', (m) => { if (m?.pos) { player.place(m.pos, arrivalYaw(m.pos, m.r ?? 0)); shadowDirty = 3; } }); sub(bus, 'requestLock', () => { if (!player.s.focus) player.requestLock(); });
  sub(bus, 'login', () => { joined = false; player.setActive(false); }); // oturum düşünce sinematik kameraya dön
  sub(bus, 'emote', (m) => { if (!EMOTES[m?.e]) return; actors.emoteMe(EMOTES[m.e]); net.send('emote', { e: m.e }); }); sub(bus, 'highlightSlots', (m) => { hiKind = m?.kind ?? null; markers(); }); sub(bus, 'settings', applySettings);

  // ---- Ayarlar ve boyut ----
  const kart = (() => { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); })();
  let q = QUALITY.orta, qName = '', shadowsOn = true, golgeAra = 2, cozunurluk = 0, gecici = true, // gecici: açılışta tam gölgelendiriciler derlenene kadar hafif yol
    W = 0, H = 0, ratio = 0, shadowDirty = 3;
  function applySettings(s = {}) {
    if (s.quality && QUALITY[s.quality] && s.quality !== qName) { qName = s.quality; q = QUALITY[qName]; lights.setCount(q.lights); actors.setLimits(q.people, q.crowdShadow); guc.kaliteDegisti(qName); }
    if (typeof s.cozunurluk === 'number') cozunurluk = s.cozunurluk;
    if (typeof s.shadows === 'boolean') shadowsOn = s.shadows; gucUygula(guc.simdi);
    if (s.sensitivity) player.setSens(s.sensitivity); if (s.view) player.setView(s.view); if (s.fov) { player.setFov(Math.max(40, Math.min(100, s.fov))); } resize();
  }
  // Güç kademesi: çözünürlük, gölge sıklığı ve hafif gölgelendirme. Ayarlardaki kalite üst sınır olarak kalır
  function gucUygula(d) {
    golgeAra = q.shadowEvery * d.golge; const cast = shadowsOn && golgeAra > 0, sd = !!d.sade || gecici; golgele(cast && !gecici); shadowDirty = 3; uzak.k = d.ince ?? (qName === 'dusuk' ? 0.7 : 1); uzak.m = d.kutle ?? 1; map.scatter.setScale(uzak.k, uzak.m); onGecis(!sd);
    sade.zayif = !!d.sade; sadeYap(sd); resize();
  }
  const golgele = (on) => { if (sky.sun.castShadow !== on) sky.sun.castShadow = on; };
  function sadeYap(sd) {
    if (sade.acik !== sd) { sade.acik = sd; const m = new Set(); scene.traverse((o) => { if (o.material) for (const x of [o.material].flat()) m.add(x); }); if (sd) sky.dome.material.defines.SADE = 1; else delete sky.dome.material.defines.SADE; for (const x of m) x.needsUpdate = true; }
  }
  function resize() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, r = cozunurluk ? Math.max(0.05, Math.min(8, (cozunurluk + 0.01) / Math.max(1, h))) : Math.min(devicePixelRatio || 1, q.maxDpr) * Math.max(0.4, q.scale * guc.simdi.olcek); /* elle seçilen çözünürlük her şeyin önündedir */ if (w === W && h === H && r === ratio) return; W = w; H = h; ratio = r; renderer.setPixelRatio(r); renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  const guc = createGuc({ kart, uygula: gucUygula });
  const onResize = () => resize(); addEventListener('resize', onResize); applySettings({ quality: 'orta', ...ayar });

  // ---- Giriş öncesi sinematik kamera ----
  const path = new THREE.CatmullRomCurve3([[-44, 6, 7], [-20, 4.2, 2.5], [2, 5.2, -3], [26, 4.4, 2], [48, 7, 3], [66, 6, -4], [84, 9, 2], [60, 13, 14], [20, 17, 30], [-20, 14, 26], [-52, 11, 16]].map((p) => new THREE.Vector3(...p)), true, 'centripetal'), look = new THREE.Vector3(), look2 = new THREE.Vector3();
  function cinematic(t) { const u = (t / 110 + 0.13) % 1; path.getPointAt(u, camera.position); path.getPointAt((u + 0.055) % 1, look); look.y = look.y * 0.35 + 1.2; look2.lerp(look, look2.lengthSq() ? 0.03 : 1); camera.up.set(0, 1, 0); camera.lookAt(look2); }

  // ---- Kare döngüsü ----
  let raf = 0, last = 0, frame = 0, fpsT = 0, fpsN = 0, visT = 9, sparkT = 0, running = false, cpu = 0, camOverride = null, lastCalls = 0, lastTris = 0; const focus = new THREE.Vector3(), fwd = new THREE.Vector3(); const FAKE = { m: 9 * 60 };
  function tick(ts) { if (!running) return; raf = requestAnimationFrame(tick); if (map.ready && !gecici && guc.olc(ts, ts - last)) guc.sonuc(yokla(ts), ts); else step(ts); }
  // Bir kareyi çizer ve kartın bitirmesini bekler: gerçek çizim süresi (ms)
  const piksel = new Uint8Array(4); function yokla(ts) { const gl = renderer.getContext(), t = performance.now(); step(ts); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, piksel); return performance.now() - t; }
  function step(ts) {
    const t0 = performance.now(), dt = Math.min(0.1, Math.max(0, (ts - last) / 1000)); last = ts; frame++; worldUniforms.uTime.value = (ts / 1000) % 3600; const now = net.serverNow(); if ((frame & 15) === 0) resize();
    const inShop = shopAt(player.s.x, player.s.z); for (const st of shops.state) st.camDoor.on = st.i === inShop && player.s.view === 'third';
    player.update(dt, ts, actors.myEmote); const sv = store.me && store.players.get(store.me.id); if (sv?.p) player.reconcile(ts, sv.p); if (!joined) cinematic(ts / 1000); if (camOverride) { camera.position.fromArray(camOverride.pos); camera.up.set(0, 1, 0); camera.lookAt(look.fromArray(camOverride.look)); } camera.updateMatrixWorld();
    actors.update(dt, now, worldUniforms.uTime.value, camera, player.s); if (joined) vehicles.update(dt, now); map.update(dt, camera, joined); hedef.update(dt); const shutters = storage.update(dt);
    camera.getWorldDirection(fwd); const useP = joined && !camOverride; focus.set(useP ? player.s.x + fwd.x * 9 : camera.position.x + fwd.x * 14, 0, useP ? player.s.z + fwd.z * 9 : camera.position.z + fwd.z * 14);
    const cast = sky.sun.castShadow, due = cast && (shadowDirty > 0 || shutters || frame % golgeAra === 0); sky.update(store.clock ? store.gameMinute() : FAKE.m, ts, focus, due); renderer.shadowMap.needsUpdate = due; if (shadowDirty > 0) shadowDirty--;
    const fx0 = useP ? player.s.x : camera.position.x, fz0 = useP ? player.s.z : camera.position.z; lights.update(dt, fx0, fz0); visT += dt; if (visT > 0.25) { visT = 0; items.updateVisibility(camera.position.x, camera.position.z, q.far); for (const o of yapilar) o.visible = uzak.m === 1 || o.geometry.boundingBox.distanceToPoint(camera.position) < 300 * uzak.m; for (const o of inceler) o.visible = o.geometry.boundingBox.distanceToPoint(camera.position) < 90 * uzak.k; } items.updateMarkers(fx0, fz0, dt); halos.update(sky.cur, shops.glows, camera);
    if (joined) interact.update(dt); sparkT += dt; if (sparkT > 0.28) { sparkT = 0; repairSparks(now); } fx.update(); labels.flush(1 - 0.22 * sky.cur.night);
    renderer.info.reset(); renderer.render(scene, camera); lastCalls = renderer.info.render.calls; lastTris = renderer.info.render.triangles; cpu += (performance.now() - t0 - cpu) * 0.05;
    fpsN++; if (ts - fpsT >= 1000) { bus.emit('fps', { fps: Math.round(fpsN * 1000 / (ts - fpsT)), calls: lastCalls, tris: lastTris }); fpsT = ts; fpsN = 0; }
  }
  function repairSparks(now) { const me = store.me; if (!me?.inv) return; let on = false; for (const it of me.inv) if (it.repairEnd && it.repairEnd > now) { on = true; break; } if (!on) return; const p = SHOP_FIXTURES.workbench.pos, w = shopToWorld(me.shopId, [p[0] + (Math.random() - 0.5) * 0.7, 1.08, p[2] + 0.1]); if (Math.hypot(w[0] - camera.position.x, w[2] - camera.position.z) < 24 && Math.random() < 0.7) fx.sparks(w[0], w[1], w[2]); }

  const debug = {
    THREE, guc, scene, camera, renderer, player: player.s, key: player.key, colliders, actors, items, hedef, labels, sky, shops, storage, statics, fx, lights, interact, map, vehicles, teleport: (x, z, r = 0, pitch) => { player.place([x, 0, z], r); if (pitch !== undefined) player.s.pitch = pitch; }, setView: player.setView, cam: (pos, lookAt) => { camOverride = pos ? { pos, look: lookAt } : null; shadowDirty = 3; }, settings: applySettings, step,
    stats: () => ({ calls: lastCalls, tris: lastTris, cpuMs: +cpu.toFixed(2), geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length, actors: actors.count(), items: items.stats(), labels: labels.stats(), vehicles: vehicles.stats(), missing: missingModels(), quality: qName, ratio, guc: guc.k, gecici }),
  };
  // Tam gölgelendiricilerin derlenmesi soğuk açılışta saniyeler sürer. Oyun, hemen derlenen hafif yolla başlar; tam olanlar arkada paralel derlenir,
  // hazır olunca bir karede geçilir. Zayıf makinede hafif yol zaten kalıcıdır, ağır olanlar hiç derlenmez
  const derlendi = () => renderer.info.programs.every((p) => p.isReady());
  let tamam; const bitti = new Promise((r) => { tamam = r; });
  function tamGoruntu(kac = 0) {
    if (!running) return; if (!map.ready && kac < 40) return void setTimeout(tamGoruntu, 100, kac + 1); // harita kurulurken ölçülmez
    if (!guc.bilinen && !guc.simdi.sade && !document.hidden) { const o = []; for (let i = 0; i < 4; i++) o.push(yokla(last + 1)); guc.hafifYeter(Math.min(...o)); }
    if (guc.simdi.sade) { gecici = false; guc.basla(); tamam(); return; } const t0 = performance.now(); sadeYap(false); golgele(shadowsOn && golgeAra > 0); renderer.compile(scene, camera); sadeYap(true); golgele(false);
    const bekle = () => { if (!running) return; if (!derlendi() && performance.now() - t0 < 30000) return void setTimeout(bekle, 60); gecici = false; gucUygula(guc.simdi); guc.basla(); tamam(); }; setTimeout(bekle, 60);
  }
  function warmUp() {
    if (!running) return;
    worldUniforms.uTime.value = 0; cinematic(performance.now() / 1000); camera.updateMatrixWorld(); sky.update(store.clock ? store.gameMinute() : FAKE.m, performance.now(), focus.set(0, 0, 0), false); renderer.compile(scene, camera); const t0 = performance.now();
    const wait = () => { if (!running) return; if (performance.now() - t0 > 25000 || derlendi()) { last = fpsT = performance.now(); raf = requestAnimationFrame((ts) => { last = ts; tick(ts); ilkKare(); setTimeout(tamGoruntu, 900); /* önce karakter önizlemesi: kart meşgulken onun bağlamı bekler */ }); } else { map.update(0, camera, false); setTimeout(wait, 20); } }; wait();
  }
  let ilkKare; const cizildi = new Promise((r) => { ilkKare = r; }); if (store.ready) hazir(); // dünya kurulurken giriş yapılmış olabilir
  return {
    cizildi, bitti, start() { if (running) return; running = true; setTimeout(warmUp); }, debug,
    dispose() { running = false; cancelAnimationFrame(raf); removeEventListener('resize', onResize); for (const f of off) f?.(); vehicles.dispose(); map.dispose(); player.dispose(); for (const o of statics) o.geometry.dispose(); for (const x of [items, labels, actors, fx, halos, shops, storage, sky, signs, interact]) x.dispose?.(); renderer.dispose(); },
  };
}
