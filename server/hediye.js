// Oyuncular arası para gönderme
import { fmtMoney } from '../shared/economy.js';
import { fail, id, int, MAX_MONEY } from './check.js';
import { note, requireMoney, setMoney, toast } from './core.js';

export const hediyeHandlers = {
  'para.gonder'(g, p, m) {
    const q = g.players.get(id(m.to, 'Oyuncu')) || fail('Oyuncu bulunamadı'); if (q === p) fail('Kendine para gönderemezsin'); const n = int(m.amount, 1, MAX_MONEY, 'Tutar'); requireMoney(p, n);
    if (g.now() < (p.gonderAt || 0)) fail('Biraz yavaş'); p.gonderAt = g.now() + 1000;
    setMoney(g, p, p.money - n); setMoney(g, q, q.money + n); note(g, p, 'biz', `${q.name} oyuncusuna gönderildi`, -n); note(g, q, 'biz', `${p.name} gönderdi`, n);
    if (q.online) toast(g, q, 'money', `${p.name} sana ${fmtMoney(n)} gönderdi`); return { to: q.name };
  },
};
