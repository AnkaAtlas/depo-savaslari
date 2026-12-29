#!/usr/bin/env bash
# Ubuntu 22.04+ / Debian 12+ kurulumu ve güncellemesi. Depo klasöründe çalıştır:
#   sudo ALAN_ADI=oyun.ornek.com GIRIS_SIFRESI=arkadaslar bash deploy/kur.sh
# ALAN_ADI verilmezse HTTPS kurulmaz, oyun http://SUNUCU_ADRESI:3000 üzerinden açılır.
# Yeniden çalıştırmak günceller; kayıtlara ve parolaya dokunmaz.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "sudo ile çalıştır."; exit 1; }
KAYNAK=$(cd "$(dirname "$0")/.." && pwd); HEDEF=/opt/depo-savaslari; ORTAM=/etc/depo-savaslari.env
ALAN_ADI=${ALAN_ADI:-}; export DEBIAN_FRONTEND=noninteractive

echo "== Paketler"
apt-get update -qq; apt-get install -y -qq curl ca-certificates rsync cron openssl >/dev/null
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource.sh; bash /tmp/nodesource.sh >/dev/null; apt-get install -y -qq nodejs >/dev/null
fi

echo "== Oyun ($HEDEF)"
id depo >/dev/null 2>&1 || useradd --system --home-dir /var/lib/depo-savaslari --shell /usr/sbin/nologin depo
mkdir -p "$HEDEF"
rsync -a --delete --exclude .git --exclude node_modules --exclude data --exclude client/dist --exclude .env --exclude _surum2_kalintilari "$KAYNAK/" "$HEDEF/"
(cd "$HEDEF" && npm ci --omit=dev --no-audit --no-fund --silent && node scripts/build.mjs)

# İlk kurulumda parola üretilir; sonrakilerde dosya olduğu gibi kalır
if [ ! -f "$ORTAM" ]; then
  umask 077
  { echo "ADMIN_PASSWORD=\"${ADMIN_PASSWORD:-$(openssl rand -hex 10)}\""; echo "GIRIS_SIFRESI=\"${GIRIS_SIFRESI:-}\""
    if [ -n "$ALAN_ADI" ]; then echo "HOST=127.0.0.1"; echo "TRUST_PROXY=1"; fi; } > "$ORTAM"
  umask 022
elif [ -n "$ALAN_ADI" ] && ! grep -q '^TRUST_PROXY=' "$ORTAM"; then
  printf 'HOST=127.0.0.1\nTRUST_PROXY=1\n' >> "$ORTAM"
fi
install -m 644 "$HEDEF/deploy/depo-savaslari.service" /etc/systemd/system/depo-savaslari.service
install -m 755 "$HEDEF/deploy/yedekle.sh" /etc/cron.daily/depo-savaslari
systemctl daemon-reload; systemctl enable -q depo-savaslari; systemctl restart depo-savaslari

if [ -n "$ALAN_ADI" ]; then
  echo "== HTTPS ($ALAN_ADI)"
  if ! command -v caddy >/dev/null && ! apt-get install -y -qq caddy >/dev/null 2>&1; then # Ubuntu 22.04 deposunda yok: Caddy'nin kendi deposu
    apt-get install -y -qq gnupg debian-keyring debian-archive-keyring apt-transport-https >/dev/null
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
    curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
    apt-get update -qq; apt-get install -y -qq caddy >/dev/null
  fi
  # Başka siteler için yazılmış ayara dokunma: yalnız paketin hazır dosyası değiştirilir, ötekilerde sona eklenir
  CF=/etc/caddy/Caddyfile; SITE=$(printf '%s {\n\treverse_proxy 127.0.0.1:3000\n}' "$ALAN_ADI")
  if ! grep -qE "^(https?://)?${ALAN_ADI//./\\.}([ ,{:]|$)" "$CF" 2>/dev/null; then
    [ ! -f "$CF" ] || [ -f "$CF.yedek" ] || cp "$CF" "$CF.yedek"
    if [ ! -s "$CF" ] || grep -qE '^[[:space:]]*root \* /usr/share/caddy' "$CF"; then echo "$SITE" > "$CF"; else printf '\n%s\n' "$SITE" >> "$CF"; fi
  fi
  systemctl enable -q caddy; systemctl restart caddy
  # Çalışır görünmesi yetmez: 443 gerçekten dinleniyor mu
  DINLIYOR=; for _ in $(seq 15); do if (exec 3<>/dev/tcp/127.0.0.1/443) 2>/dev/null; then DINLIYOR=1; break; fi; sleep 1; done
  if [ -z "$DINLIYOR" ]; then
    echo "HTTPS açılmadı: Caddy 443 numaralı kapıyı dinlemiyor. Ayrıntı: journalctl -u caddy -n 50"
    TUTAN=$(ss -Htanp '( sport = :80 or sport = :443 )' 2>/dev/null || true)
    if [ -n "$TUTAN" ]; then printf '80 ya da 443 numaralı kapıyı başka bir program kullanıyor (çoğunlukla apache2 ya da nginx):\n%s\nOnu durdurup yeniden çalıştır ya da nginx kullanacaksan deploy/nginx.conf dosyasına bak.\n' "$TUTAN"; fi
    exit 1
  fi
fi

for _ in $(seq 20); do curl -fs http://127.0.0.1:3000/api/info >/dev/null && break; sleep 1; done
if curl -fs http://127.0.0.1:3000/api/info >/dev/null; then
  if [ -n "$ALAN_ADI" ]; then ADRES="https://$ALAN_ADI"; KAPI="80 ve 443"; else ADRES="http://SUNUCU_ADRESI:3000"; KAPI="3000"; fi
  printf '\nOyun açık: %s\nYönetici parolası ve giriş şifresi: sudo cat %s\nGüvenlik duvarında açık olması gereken kapı: %s\n' "$ADRES" "$ORTAM" "$KAPI"
else echo "Oyun açılmadı. Neden: journalctl -u depo-savaslari -n 50"; exit 1; fi
