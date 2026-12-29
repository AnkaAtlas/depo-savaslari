// İstemcinin gerçek adresi. Ters vekil (Caddy, nginx) arkasında herkes vekilin adresinden gelir; gerçeği X-Forwarded-For'un son halkasıdır.
// Başlığa yalnız TRUST_PROXY=1 ise ve bağlantı aynı makineden ya da özel ağdan geliyorsa güvenilir: dışarıdan gelen kendi yazdığını kabul ettiremez.
const sade = (a) => String(a || '').trim().replace(/^::ffff:/, '');
const ozel = (a) => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd])/i.test(a);
export function istemciIp(req, vekil = false) {
  const ham = sade(req.socket.remoteAddress); if (!vekil || !ozel(ham)) return ham;
  const son = sade(String(req.headers['x-forwarded-for'] || '').split(',').pop()); return /^[0-9a-f.:]{3,45}$/i.test(son) ? son : ham;
}
