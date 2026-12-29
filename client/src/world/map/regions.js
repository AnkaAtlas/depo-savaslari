// Bölge listesi. floor: zemin karoları (hemen), build: geometri ve çarpışma (karelere yayılır). LATE: bütün bölgelerden sonra (lambalar, ağaçlar)
import { CEVRE, streets } from './cevre.js';
import { PIST } from './pist.js';
import { MAHALLE } from './mahalle.js';
import { GALERI } from './galeri.js';
import { DOGA, greenery } from './doga.js';
import { YENI_CARSI } from './carsi2.js';
import { KUMARHANE } from './kumarhane.js';
import { VIP_BOLGE } from './vip.js';
import { ARENALAR } from './arena.js';

export const REGION_LIST = [...YENI_CARSI, ...KUMARHANE, ...VIP_BOLGE, ...ARENALAR, ...CEVRE, ...MAHALLE, ...GALERI, ...PIST, ...DOGA];
export const LATE = [streets, greenery];
