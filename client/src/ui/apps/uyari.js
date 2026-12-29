// Bekleyen işler: ana ekrandaki "Sırada" listesi ve uygulama rozetleri buradan çıkar.
// Dönüş: [{app, text, n? (rozet sayısı), acil?, opts?}] önem sırasıyla.
import { fmtMoney, oyunSure, slotFits } from '../format.js';
import { mySlots, isRepairing } from '../parts.js';
import { CAR_BY_ID } from '../../../../shared/cars.js';
import { LOTS } from '../../../../shared/map.js';
import { invCap } from '../../../../shared/economy.js';

export function uyarilar(ctx) {
  const { store } = ctx, m = store.me, out = []; if (!m) return out; const now = ctx.mins();
  const a = store.auctions[3]; if (a && (a.phase === 'preview' || a.phase === 'bidding')) out.push({ app: 'mezat', text: a.phase === 'preview' ? 'VIP depo açıldı, teklifler başlamak üzere' : 'VIP depo mezadı sürüyor', acil: true });
  for (const l of m.bank?.loans || []) {
    const kalan = l.nextAt - now; if (kalan > 360) continue; const due = Math.min(l.daily, l.left), az = ctx.free() < due; out.push({ app: 'banka', text: `Kredi taksiti ${oyunSure(kalan)} sonra: ${fmtMoney(due)}${az ? ', paran yetmiyor' : ''}`, n: 1, acil: az });
  }
  const shop = store.myShop(), slots = shop ? mySlots(ctx) : [], boş = slots.filter((s) => !shop.slots[s.id]);
  if (m.inv.length >= invCap(m.upgrades)) out.push({ app: 'stok', text: `Stok odan doldu (${m.inv.length} eşya)`, n: m.inv.length, acil: true });
  else if (m.inv.length && boş.length && !m.worker?.on) { const n = Math.min(boş.length, m.inv.filter((it) => !isRepairing(ctx, it) && boş.some((s) => slotFits(s, it))).length); if (n) out.push({ app: 'stok', text: `${n} eşya fiyat etiketi bekliyor`, n }); }
  for (const c of m.cars || []) if (c.cond < 35) out.push({ app: 'garaj', text: `${CAR_BY_ID[c.model]?.name || 'Araban'} bakım istiyor (durum %${Math.round(c.cond)})`, n: 1, opts: { sel: c.id } });
  for (const l of m.lots || []) if (!l.biz) out.push({ app: 'isletme', text: `${LOTS[l.lot].street} ${LOTS[l.lot].no} numaralı arsan boş duruyor`, n: 1, opts: { lot: l.lot } });
  return out.sort((x, y) => !!y.acil - !!x.acil);
}
