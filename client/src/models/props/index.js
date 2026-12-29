import { shopProps } from './shop.js';
import { streetProps } from './street.js';
import { vehicleProps } from './vehicles.js';
import { depotProps } from './depot.js';
import { scrapProps } from './scrapyard.js';
import { bankProps } from './bank.js';
import { businessProps } from './business.js';
import { harborProps } from './harbor.js';
import { natureProps } from './nature.js';
import { trackProps } from './track.js';
// Çarşı dışının modelleri çizildikleri orijinde kalır (kutu ortasına çekilmez): nottaki noktalar birebir tutar
const fixed = (o) => Object.fromEntries(Object.entries(o).map(([k, p]) => [k, { center: false, ...(typeof p === 'function' ? { build: p } : p) }]));
export const PROP_BUILDERS = { ...shopProps, ...bankProps, ...streetProps, ...vehicleProps, ...depotProps, ...scrapProps, ...fixed({ ...harborProps, ...natureProps, ...trackProps, ...businessProps }) };
