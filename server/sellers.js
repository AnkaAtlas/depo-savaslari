// Kuytu satıcılar: haritanın birkaç yerinde birkaç dakika durur, malı bitince ya da süresi dolunca yer değiştirir.
// Kendi rastgeleliği vardır: mezat ve müşteri akışını etkilemez. Kayda girmez, açılışta yeniden kurulur.
import { ITEMS } from '../shared/catalog.js';
import { emptyUpgrades } from '../shared/constants.js';
import { fmtMoney, roundPrice } from '../shared/economy.js';
import { SELLER, SELLER_NAMES, SELLER_SPOTS } from '../shared/sellers.js';
import { fail, id, int } from './check.js';
import { createItem, itemName, itemView, note, requireMoney, setMoney, touch } from './core.js';
import { createRng } from './rng.js';
import { stockFull } from './shops.js';
import { rollMult } from './units.js';

const BARE = emptyUpgrades(), POOL = ITEMS.filter((d) => !d.vip && d.cat !== 'hurda' && d.base >= 60 && d.base < 5000), RARITY = [1, 1.1, 0.7, 0.2];
const SOLD_OUT_MS = 12000; // malı biten satıcı biraz oyalanıp gider

export function initSellers(g) { g.sellers = []; g.sellerRng = createRng(g.config.marketSeed); g.sellerSeq = 1; }
export const sellersView = (g) => g.sellers.map((s) => ({ id: s.id, spot: s.spot, name: s.name, seed: s.seed, until: s.until, items: s.items.map(({ item, price }) => ({ ...itemView(item, BARE), price })) }));
const send = (g) => g.net.broadcast({ t: 'sellers', rows: sellersView(g) });

function newSeller(g, last) {
  const rng = g.sellerRng, taken = new Set(g.sellers.map((s) => s.spot)), names = new Set(g.sellers.map((s) => s.name)), used = new Set(), items = [];
  const spot = rng.pick(SELLER_SPOTS.map((_, i) => i).filter((i) => !taken.has(i) && i !== last));
  while (items.length < SELLER.items) {
    const def = rng.weighted(POOL, (d) => used.has(d.id) ? 0 : RARITY[d.rarity]); used.add(def.id);
    const item = createItem({ rng, seq: g.seq }, def.id, Math.max(15, Math.min(98, rng.normal(62, 18))), Math.round(rollMult(rng, def) * 1000) / 1000);
    const [a, b] = itemView(item, BARE).est; items.push({ item, price: roundPrice((a + b) / 2 * rng.range(...SELLER.price)) }); // herkesin gördüğü tahminden: sahteyi ele vermez
  }
  return { id: 'k' + g.sellerSeq++, spot, name: rng.pick(SELLER_NAMES.filter((n) => !names.has(n))), seed: rng.int(1, 1e9), until: g.now() + Math.round(rng.range(...SELLER.stayMs)), items };
}
export function tickSellers(g) {
  const now = g.now(), gone = g.sellers.filter((s) => now >= s.until); if (!gone.length && g.sellers.length >= SELLER.count) return;
  g.sellers = g.sellers.filter((s) => now < s.until); for (let i = 0; g.sellers.length < SELLER.count; i++) g.sellers.push(newSeller(g, gone[i]?.spot)); send(g);
}
export const sellerHandlers = {
  'seller.buy'(g, p, m) {
    const s = g.sellers.find((x) => x.id === id(m.id, 'Satıcı')) || fail('Satıcı çoktan gitmiş'), [x, z] = SELLER_SPOTS[s.spot];
    if (Math.hypot(p.p[0] - x, p.p[2] - z) > SELLER.near + 3) fail('Satıcıya yaklaşmalısın');
    const uid = id(m.uid, 'Eşya'), i = s.items.findIndex((r) => r.item.uid === uid); if (i < 0) fail('Bu eşya az önce satıldı');
    const { item, price } = s.items[i]; if (int(m.price, 1, 1e9, 'Fiyat') !== price) fail(`Fiyat değişti: ${fmtMoney(price)}`);
    if (stockFull(p)) fail('Stok odan dolu, önce yer aç'); requireMoney(p, price);
    s.items.splice(i, 1); if (!s.items.length) s.until = Math.min(s.until, g.now() + SOLD_OUT_MS);
    setMoney(g, p, p.money - price); p.inv.push(item); touch(g, p, 'inv'); note(g, p, 'buy', `${s.name}: ${itemName(item)}`, -price); send(g);
  },
};
