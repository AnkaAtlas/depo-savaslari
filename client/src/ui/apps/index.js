// Uygulama listesi. kur(ctx, durum) -> {el, refresh(), tick?(), show?(seçenek), hide?(), escape?(), destroy?()}
import { stockTab } from '../tabs/stock.js';
import { shelvesTab } from '../tabs/shelves.js';
import { upgradesTab } from '../tabs/upgrades.js';
import { ledgerTab } from '../tabs/ledger.js';
import { settingsTab } from '../tabs/settings.js';
import { isciApp } from './isci.js';
import { bankaApp } from './banka.js';
import { yatirimApp } from './yatirim.js';
import { mezatApp } from './mezat.js';
import { arsaApp } from './arsa.js';
import { isletmeApp } from './isletme.js';
import { galeriApp } from './galeri.js';
import { pazarApp } from './pazar.js';
import { garajApp } from './garaj.js';
import { pistApp } from './pist.js';
import { haritaApp } from './harita.js';
import { siralamaApp } from './siralama.js';
import { yonetimApp } from './yonetim.js';

export const GRUPLAR = [['dukkan', 'Dükkan'], ['para', 'Para'], ['araba', 'Araba'], ['emlak', 'Emlak'], ['dunya', 'Çarşı'], ['sistem', 'Tablet']];
export const UYGULAMALAR = [
  { id: 'stok', ad: 'Stok', grup: 'dukkan', kur: stockTab },
  { id: 'raflar', ad: 'Raflar', grup: 'dukkan', kur: shelvesTab },
  { id: 'gelistirme', ad: 'Geliştirmeler', kisa: 'Geliştir', grup: 'dukkan', kur: upgradesTab },
  { id: 'isci', ad: 'İşçi ve Koruma', kisa: 'İşçi', grup: 'dukkan', kur: isciApp },
  { id: 'muhasebe', ad: 'Muhasebe', grup: 'dukkan', kur: ledgerTab },
  { id: 'banka', ad: 'Banka', grup: 'para', kur: bankaApp },
  { id: 'yatirim', ad: 'Yatırım', grup: 'para', kur: yatirimApp },
  { id: 'siralama', ad: 'Sıralama', grup: 'para', kur: siralamaApp },
  { id: 'galeri', ad: 'Galeri', grup: 'araba', kur: galeriApp },
  { id: 'pazar', ad: 'Araba Pazarı', kisa: 'Pazar', grup: 'araba', kur: pazarApp },
  { id: 'garaj', ad: 'Garajım', grup: 'araba', kur: garajApp },
  { id: 'pist', ad: 'Pist', grup: 'araba', kur: pistApp },
  { id: 'arsa', ad: 'Arsa', grup: 'emlak', kur: arsaApp },
  { id: 'isletme', ad: 'İşletmeler', kisa: 'İşletme', grup: 'emlak', kur: isletmeApp },
  { id: 'mezat', ad: 'Mezat Takvimi', kisa: 'Mezat', grup: 'dunya', kur: mezatApp },
  { id: 'harita', ad: 'Harita', grup: 'dunya', kur: haritaApp },
  { id: 'ayarlar', ad: 'Ayarlar', grup: 'sistem', kur: settingsTab },
  { id: 'yonetim', ad: 'Yönetim', grup: 'sistem', kur: yonetimApp, kosul: (ctx) => ctx.store.me?.admin },
];
export const UYG = Object.fromEntries(UYGULAMALAR.map((a) => [a.id, a]));
