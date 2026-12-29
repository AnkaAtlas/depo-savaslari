// Bütün sesler WebAudio ile üretilir; dosya ve AudioWorklet yok. İlk kullanıcı hareketinde başlar.
export function createAudio(settings) {
  let ac = null, master, fx, amb, mus, noise, ambience = null, musicTimer = 0, night = false, lastPlay = {};
  const s = settings.data;
  function unlock() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(ac.destination);
    master = ac.createGain(); master.connect(comp); fx = ac.createGain(); amb = ac.createGain(); mus = ac.createGain();
    for (const g of [fx, amb, mus]) g.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    levels(); startAmbience(); syncMusic();
  }
  function levels() { if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(s.mute ? 0 : s.master, t, 0.03); fx.gain.setTargetAtTime(s.fx, t, 0.03); amb.gain.setTargetAtTime(s.amb * 0.6, t, 0.1); mus.gain.setTargetAtTime(s.mus * 0.5, t, 0.1); }
  // Tek nota: dalga, frekans, süre, ses, gecikme, kayma
  function tone(f, dur, { type = 'sine', vol = 0.2, at = 0, to = 0, attack = 0.004, out = fx } = {}) {
    const t = ac.currentTime + at; const o = ac.createOscillator(); const g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
  }
  function hiss(dur, { vol = 0.2, at = 0, freq = 1500, q = 1, type = 'bandpass', out = fx } = {}) {
    const t = ac.currentTime + at; const b = ac.createBufferSource(); b.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); b.connect(f).connect(g).connect(out); b.start(t, Math.random()); b.stop(t + dur + 0.02);
  }
  const knock = (at, v = 1) => { tone(190, 0.12, { type: 'triangle', vol: 0.55 * v, at, to: 70 }); hiss(0.05, { vol: 0.5 * v, at, freq: 1100, q: 0.8 }); tone(820, 0.05, { type: 'square', vol: 0.06 * v, at, to: 500 }); };
  const S = {
    click: () => hiss(0.025, { vol: 0.12, freq: 3200, q: 2 }),
    open: () => { for (let i = 0; i < 5; i++) hiss(0.035, { vol: 0.13, at: i * 0.03, freq: 900 + i * 260, q: 3 }); },
    gavel: () => { knock(0); knock(0.24); knock(0.62, 1.25); },
    tap: () => knock(0, 0.7),
    bid: () => { tone(660, 0.09, { type: 'triangle', vol: 0.22 }); tone(880, 0.14, { type: 'triangle', vol: 0.22, at: 0.07 }); },
    outbid: () => { tone(520, 0.12, { type: 'triangle', vol: 0.22 }); tone(390, 0.2, { type: 'triangle', vol: 0.22, at: 0.1 }); },
    cash: () => { hiss(0.05, { vol: 0.25, freq: 5200, q: 1.5 }); for (const [f, at] of [[1568, 0.05], [2093, 0.1], [3136, 0.1]]) tone(f, 0.55, { vol: 0.1, at }); hiss(0.12, { vol: 0.12, at: 0.18, freq: 2600, q: 0.7 }); },
    coin: () => { tone(1976, 0.1, { vol: 0.1 }); tone(2637, 0.3, { vol: 0.1, at: 0.06 }); },
    door: () => { for (const [f, at] of [[1318, 0], [1046, 0.16]]) { tone(f, 0.7, { vol: 0.12, at }); tone(f * 2.76, 0.28, { vol: 0.04, at }); } },
    notify: () => { tone(784, 0.12, { vol: 0.14 }); tone(1175, 0.26, { vol: 0.14, at: 0.1 }); },
    haggle: () => { tone(587, 0.12, { type: 'triangle', vol: 0.2 }); tone(740, 0.12, { type: 'triangle', vol: 0.2, at: 0.12 }); tone(587, 0.2, { type: 'triangle', vol: 0.2, at: 0.24 }); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => { tone(f, 0.35, { type: 'triangle', vol: 0.2, at: i * 0.1 }); tone(f / 2, 0.35, { vol: 0.12, at: i * 0.1 }); }); hiss(0.5, { vol: 0.06, at: 0.4, freq: 6000, q: 0.5 }); },
    reveal: () => { tone(420, 0.1, { type: 'triangle', vol: 0.14, to: 720 }); hiss(0.06, { vol: 0.12, freq: 2000 }); },
    rare: () => { [988, 1319, 1661, 1976].forEach((f, i) => tone(f, 0.5, { vol: 0.09, at: i * 0.07 })); },
    error: () => { tone(196, 0.14, { type: 'square', vol: 0.09 }); tone(155, 0.22, { type: 'square', vol: 0.09, at: 0.12 }); },
    tick: () => { tone(1250, 0.03, { type: 'square', vol: 0.06 }); hiss(0.02, { vol: 0.12, freq: 4200, q: 3 }); },
    tablet: () => { tone(880, 0.05, { vol: 0.09, to: 1320 }); hiss(0.03, { vol: 0.07, freq: 5200, q: 1.2 }); tone(1760, 0.1, { vol: 0.045, at: 0.05 }); },
    onay: () => { tone(698, 0.09, { type: 'triangle', vol: 0.17 }); tone(1047, 0.2, { type: 'triangle', vol: 0.17, at: 0.08 }); },
    uyari: () => { for (const at of [0, 0.16]) tone(494, 0.1, { type: 'triangle', vol: 0.2, at, to: 440 }); },
    odul: () => { [784, 988, 1175, 1568, 1976].forEach((f, i) => { tone(f, 0.42, { type: 'triangle', vol: 0.15, at: i * 0.075 }); tone(f * 2, 0.3, { vol: 0.045, at: i * 0.075 + 0.02 }); }); hiss(0.7, { vol: 0.045, at: 0.32, freq: 7200, q: 0.6 }); },
    kapi: () => { tone(120, 0.1, { type: 'triangle', vol: 0.4, to: 60 }); hiss(0.05, { vol: 0.22, freq: 700, q: 0.8 }); hiss(0.03, { vol: 0.12, at: 0.05, freq: 2400, q: 2 }); },
  };
  // --- Araba sesleri ---- iki kanal: 0 benim arabam, 1 yakından geçen. Üç osilatör + süzgeç; lastik, yol ve rüzgâr aynı gürültüden süzülür.
  // sınıf: [en düşük ve en yüksek ateşleme frekansı, dalgalar, süzgeç alt ve üst sınırı, ses, tekleme derinliği]
  const MOTOR = { Külüstür: [24, 112, 'sawtooth', 'square', 260, 1100, 0.2, 0.55], Günlük: [28, 150, 'sawtooth', 'triangle', 240, 1300, 0.17, 0.2], Klasik: [22, 118, 'sawtooth', 'sawtooth', 220, 1200, 0.22, 0.4], Lüks: [24, 136, 'triangle', 'sawtooth', 170, 900, 0.2, 0.12], Spor: [30, 205, 'sawtooth', 'sawtooth', 300, 2300, 0.18, 0.28], Süper: [38, 330, 'sawtooth', 'square', 420, 3600, 0.15, 0.12] };
  const motors = [null, null], loopNoise = (freq, q, type, to) => { const b = ac.createBufferSource(); b.buffer = noise; b.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; b.connect(f).connect(g).connect(to); b.start(0, Math.random()); return { b, f, g }; };
  function motor(k, cls) {
    const M = MOTOR[cls] ?? MOTOR.Günlük, out = ac.createGain(), lp = ac.createBiquadFilter(), body = ac.createGain(), osc = [M[2], M[3], 'triangle'].map((type, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; g.gain.value = [0.5, 0.32, 0.4][i]; o.connect(g).connect(lp); o.start(); return o; });
    out.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 1.4; const lfo = ac.createOscillator(), dep = ac.createGain(); lfo.type = 'triangle'; dep.gain.value = M[7] * 0.5; lfo.connect(dep).connect(body.gain); lfo.start(); lp.connect(body).connect(out).connect(fx); const o = { cls, M, out, lp, body, osc, lfo, skid: k ? null : loopNoise(1250, 3.2, 'bandpass', fx), road: k ? null : loopNoise(150, 0.7, 'lowpass', fx), wind: k ? null : loopNoise(620, 0.5, 'bandpass', fx) }; return o;
  }
  function silence(k) { const m = motors[k]; if (!m) return; motors[k] = null; const t = ac.currentTime, end = t + 0.5; m.out.gain.setTargetAtTime(0, t, 0.1); for (const o of [...m.osc, m.lfo]) o.stop(end); for (const n of [m.skid, m.road, m.wind]) if (n) { n.g.gain.setTargetAtTime(0, t, 0.08); n.b.stop(end); } setTimeout(() => m.out.disconnect(), 700); }
  // a: {cls, rpm 0-1, gas 0-1, speed m/sn, skid 0-1, ground 0-1, d: uzaklık (yalnız kanal 1)} ya da null (sus)
  function engine(a, k = 0) {
    if (!ac || ac.state !== 'running' || !a || s.mute) { if (ac && motors[k]) silence(k); return; } if (motors[k] && motors[k].cls !== a.cls) silence(k); const m = motors[k] ??= motor(k, a.cls), M = m.M, t = ac.currentTime, T = 0.06, r = Math.max(0, Math.min(1, a.rpm)), f = M[0] * (M[1] / M[0]) ** r;
    m.osc[0].frequency.setTargetAtTime(f, t, T); m.osc[1].frequency.setTargetAtTime(f * 1.498, t, T); m.osc[2].frequency.setTargetAtTime(f / 2, t, T); m.lfo.frequency.setTargetAtTime(Math.max(5, f / 4), t, T); m.lp.frequency.setTargetAtTime(M[4] + (M[5] - M[4]) * (r * 0.55 + a.gas * 0.45), t, T);
    m.out.gain.setTargetAtTime(M[6] * (0.42 + 0.3 * r + 0.38 * a.gas) * (k ? 1 / (1 + (a.d / 7) ** 2) : 0.8), t, 0.07); if (k) return; const v = Math.abs(a.speed), hard = a.ground >= 0.9;
    m.skid.g.gain.setTargetAtTime(hard ? Math.min(0.2, a.skid * 0.26) : 0, t, 0.05); m.skid.f.frequency.setTargetAtTime(980 + 330 * a.skid + v * 5, t, 0.08); m.road.g.gain.setTargetAtTime(Math.min(1, v / 20) * (hard ? 0.12 : 0.5), t, 0.1); m.road.f.frequency.setTargetAtTime(hard ? 170 : 330, t, 0.1); m.wind.g.gain.setTargetAtTime(Math.min(0.16, (v / 60) ** 2 * 0.16), t, 0.15);
  }
  function crash(v) { if (!ac || ac.state !== 'running' || s.mute) return; const k = Math.min(1, v / 18); tone(150 - 60 * k, 0.16 + 0.16 * k, { type: 'triangle', vol: 0.3 + 0.45 * k, to: 38 }); hiss(0.08 + 0.22 * k, { vol: 0.25 + 0.4 * k, freq: 900, q: 0.6 }); if (k > 0.25) for (const [f, at] of [[1830, 0.02], [2470, 0.06], [3120, 0.11]]) tone(f, 0.2, { type: 'square', vol: 0.03 * k, at, to: f * 0.7 }); }
  function play(name, gapMs = 40) {
    if (!ac || ac.state !== 'running' || s.mute || !S[name]) return; const n = performance.now(); if (n - (lastPlay[name] || 0) < gapMs) return; lastPlay[name] = n;
    try { S[name](); } catch { /* ses üretilemedi */ }
  }
  // --- Ortam: gündüz çarşı uğultusu ve kuş, gece cırcır ---
  function startAmbience() {
    const mk = (freq, q, vol, rate) => { const b = ac.createBufferSource(); b.buffer = noise; b.loop = true; b.playbackRate.value = rate; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = vol; b.connect(f).connect(g).connect(amb); b.start(); return g; };
    ambience = { murmur: mk(420, 0.9, 0, 0.5), wind: mk(180, 0.5, 0, 0.35) };
    const loop = () => {
      const wait = night ? 700 + Math.random() * 900 : 1800 + Math.random() * 5200;
      setTimeout(loop, wait); if (ac.state !== 'running' || s.mute || s.amb < 0.02 || document.hidden) return;
      if (night) { const f = 4100 + Math.random() * 500; for (let i = 0; i < 4; i++) tone(f, 0.045, { vol: 0.03, at: i * 0.07, out: amb }); }
      else { const n = 2 + Math.floor(Math.random() * 4); let at = 0; for (let i = 0; i < n; i++) { const f = 2300 + Math.random() * 1500; tone(f, 0.09, { vol: 0.035, at, to: f * (0.8 + Math.random() * 0.5), attack: 0.02, out: amb }); at += 0.1 + Math.random() * 0.12; } }
    };
    loop(); applyNight();
  }
  function applyNight() { if (!ambience) return; const t = ac.currentTime; ambience.murmur.gain.setTargetAtTime(night ? 0.015 : 0.075, t, 2); ambience.wind.gain.setTargetAtTime(night ? 0.09 : 0.05, t, 2); }
  // --- Müzik: nihavent üstüne kurulu, telli çalgı gibi tınlayan sakin döngü ---
  const SCALE = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15]; const ROOTS = [0, 5, 7, 0, 3, 8, 7, 0]; let bar = 0, nextBar = 0;
  function pluck(semi, at, vol) { const f = 220 * 2 ** (semi / 12); tone(f, 1.1, { type: 'triangle', vol, at, out: mus }); tone(f * 2.004, 0.5, { vol: vol * 0.35, at, out: mus }); }
  function musicStep() {
    if (!ac || ac.state !== 'running') return; if (nextBar < ac.currentTime) nextBar = ac.currentTime + 0.1;
    while (nextBar < ac.currentTime + 1.5) {
      const beat = 0.42, at = nextBar - ac.currentTime, root = ROOTS[bar % ROOTS.length]; pluck(root - 24, at, 0.22); pluck(root - 12, at + beat * 4, 0.12);
      let i = Math.floor(Math.random() * 5) + 2; for (let b = 0; b < 8; b++) { if (b % 2 === 0 || Math.random() < 0.4) { i = Math.max(0, Math.min(SCALE.length - 1, i + Math.floor(Math.random() * 5) - 2)); if (Math.random() < 0.78) pluck(SCALE[i], at + b * beat + Math.random() * 0.012, 0.1); } }
      nextBar += beat * 8; bar++;
    }
  }
  function syncMusic() { clearInterval(musicTimer); musicTimer = 0; if (ac && s.music) { nextBar = 0; musicTimer = setInterval(musicStep, 500); musicStep(); } }
  settings.on('change', (k) => { if (['mute', 'master', 'fx', 'amb', 'mus'].includes(k)) levels(); if (k === 'music') syncMusic(); });
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else ac.resume().catch(() => {}); });
  return { play, engine, crash, unlock, setNight(v) { if (night !== v) { night = v; if (ac) applyNight(); } }, get state() { return ac ? ac.state : 'yok'; }, names: Object.keys(S) };
}
