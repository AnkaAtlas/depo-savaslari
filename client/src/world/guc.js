// Güç ayarı: seçilen kalitenin altında kalan makinede çözünürlüğü ve gölgelendirmeyi kademe kademe hafifletir, rahatlayınca geri yükseltir.
// Kare aralığı yalnız şüphe uyandırır (pil tasarrufu tarayıcıyı 30 kareye kilitleyebilir); karar birkaç karenin gerçek çizim süresiyle verilir.
// Kademe tarayıcıda saklanır, sonraki açılış doğru yerden başlar. Ayarlardaki kalite üst sınırdır; değiştirilince ölçüm baştan başlar.
import { storage } from '../ui/settings.js';

// olcek: çözünürlük çarpanı, golge: gölge kaç karede bir (0 yok), sade: hafif gölgelendirme (models/sade.js), ince: süslerin, kutle: bina ve ağaçların görünme uzaklığı çarpanı
const KADEME = [{ olcek: 1, golge: 1 }, { olcek: 0.85, golge: 1 }, { olcek: 0.75, golge: 2 }, { olcek: 0.9, golge: 0, sade: true, ince: 0.5 }, { olcek: 0.72, golge: 0, sade: true, ince: 0.45, kutle: 0.8 }, { olcek: 0.58, golge: 0, sade: true, ince: 0.35, kutle: 0.6 }, { olcek: 0.46, golge: 0, sade: true, ince: 0.28, kutle: 0.45 }], SADE = 3, SON = KADEME.length - 1;
const SUPHE = 24, AGIR = 19, RAHAT = 8, PENCERE = 1300; // ms: kare aralığı şüphesi, çizim süresi üst ve alt sınırı, ölçüm penceresi
// Hiç ölçülmemiş makinede ilk tahmin ekran kartının adından
const tahmin = (kart) => /swiftshader|basic render|llvmpipe|softpipe/i.test(kart) ? 5 : /intel.*(gma|\bhd graphics)|radeon.*(hd [2-6]\d{3}|r[2-5] )|geforce.*(\b[89]\d{3}|\bg?t? ?[1-6][0-3]\d ?m?\b)|mali|adreno|powervr|videocore/i.test(kart) ? SADE : 0;
const orta = (a) => a.sort((x, y) => x - y)[a.length >> 1];

// yokla(): bir kareyi çizip kartın bitirmesini bekler, süreyi ms verir
export function createGuc({ kart, uygula }) {
  const kayit = storage.get('guc'), bilinen = kayit?.kart === kart && !!KADEME[kayit.k]; let k = bilinen ? kayit.k : tahmin(kart), kalite = bilinen ? kayit.kalite : null, umut = false;
  if (bilinen && kayit.umut && k === SADE) k = SADE - 1; // geçen sefer hafif yolda hiç zorlanmadı: bir üstü denenir
  let orn = [], t0 = 0, atla = 20, sus = 0, iyi = 0, tavan = 0, sinama = null; // sinama: süren yoklamanın örnekleri
  const yaz = () => storage.set('guc', { kart, k, kalite, umut });
  function git(yeni) { yeni = Math.max(0, Math.min(SON, yeni)); if (yeni !== k) umut = false; k = yeni; orn = []; atla = 8; iyi = 0; uygula(KADEME[k]); yaz(); }
  // Çizim süresine göre kademe değiştirir
  function karar(ms, ts) {
    if (ms > AGIR) { if (k > 0 && tavan === -1) tavan = k + 1; if (k < SON) git(k + (ms > 75 ? 3 : ms > 38 ? 2 : 1)); else sus = ts + 20000; return; }
    if (tavan === -1) tavan = 0; if (k > 0 && k !== SADE && k - 1 >= tavan && ms < RAHAT) { tavan = -1; return git(k - 1); } // -1: yükseltme sınanıyor; ağır gelirse bir daha denenmez
    if (k === SADE && ms < RAHAT * 0.7 && !umut) { umut = true; yaz(); } sus = ts + 9000;
  }
  return {
    // Kareden önce: gerekiyorsa bu kare ölçülerek çizilir
    olc(ts, dt) {
      if (dt <= 0 || dt > 1500) return false; if (sinama) return true; if (atla > 0) { atla--; t0 = ts; orn = []; return false; } if (ts < sus) return false;
      orn.push(dt); if (ts - t0 < PENCERE || orn.length < 6) return false; const m = orta(orn); orn = []; t0 = ts; if (m > SUPHE || (k > 0 && ++iyi > 6)) { iyi = 0; sinama = []; return true; } return false;
    },
    sonuc(ms, ts) { if (!sinama) return; sinama.push(ms); if (sinama.length < 4) return; const m = orta(sinama); sinama = null; karar(m, ts); },
    get simdi() { return KADEME[k]; }, get k() { return k; }, get bilinen() { return bilinen; }, basla() { orn = []; atla = 20; sinama = null; }, git,
    // Açılıştaki hafif çizim bile ağırsa tam gölgelendiriciler hiç derlenmez
    hafifYeter(ms) { if (ms > 15 && k < SADE) git(SADE); },
    kaliteDegisti(ad) { if (kalite === ad) return; const ilk = kalite === null; kalite = ad; tavan = sus = 0; if (!ilk) git(tahmin(kart)); },
  };
}
export const gucOnce = () => { const v = storage.get('guc'); return !!KADEME[v?.k]?.sade; }; // bağlam açılmadan önce: kenar yumuşatma istenecek mi
