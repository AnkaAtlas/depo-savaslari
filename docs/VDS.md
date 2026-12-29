# VDS'te çalıştırma

Oyun küçük bir sunucuda rahat çalışır: 1 çekirdek, 1 GB bellek, 16 oyuncuya yeter. 3B çizim oyuncunun tarayıcısındadır.

Üç yoldan birini seç. Hepsinde önce projeyi sunucuya al:

```bash
git clone https://github.com/KULLANICI/depo-savaslari.git
cd depo-savaslari
```

## 1. Ubuntu / Debian: tek komut

Alan adın varsa A kaydını VDS'in adresine yönlendir, sonra:

```bash
sudo ALAN_ADI=oyun.ornek.com GIRIS_SIFRESI=arkadaslar bash deploy/kur.sh
```

Node.js'i, oyunu (systemd servisi), HTTPS'i (Caddy) ve günlük yedeği kurar. Alan adın yoksa `ALAN_ADI` yazma; oyun
`http://SUNUCU_ADRESI:3000` adresinden açılır ama bağlantı şifresiz olur, PIN'ler ağda okunabilir.

| İş | Komut |
|---|---|
| Parolaları gör | `sudo cat /etc/depo-savaslari.env` |
| Durum ve günlük | `systemctl status depo-savaslari`, `journalctl -u depo-savaslari -f` |
| Ayar değiştir | `sudo nano /etc/depo-savaslari.env`, sonra `sudo systemctl restart depo-savaslari` |
| Güncelle | `git pull && sudo bash deploy/kur.sh` |
| Kayıtlar / yedekler | `/var/lib/depo-savaslari`, `/var/backups/depo-savaslari` |

## 2. Docker

```bash
cp .env.example .env   # ALAN_ADI, ADMIN_PASSWORD ve GIRIS_SIFRESI değerlerini yaz
docker compose up -d --build
```

Güncelleme: `git pull && docker compose up -d --build`. Kayıtlar `veri` biriminde kalır; `docker compose down -v` onları siler.

## 3. Windows VDS

1. [Node.js](https://nodejs.org) 20 ya da üstünü kur, projeyi indir, `VDS_BASLAT.bat` dosyasını çalıştır.
2. Kapıyı internete aç (yönetici PowerShell):
   `New-NetFirewallRule -DisplayName "Depo Savaslari (internet)" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000`
   (`AG_IZNI_VER.bat` yalnız yerel ağa açar, VDS için yetmez.)
3. Parola ve giriş şifresi `data\config.json` içindedir (`adminPassword`, `girisSifresi`). Değiştirince yeniden başlat.

## Evdeki ilerlemeyi taşımak

Evde oyunu kapat, `data/save.json` dosyasını VDS'e kopyala (sunucu kapalıyken):

```bash
scp data/save.json root@SUNUCU:/tmp/
sudo systemctl stop depo-savaslari
sudo install -o depo -g depo -m 600 /tmp/save.json /var/lib/depo-savaslari/save.json
sudo systemctl start depo-savaslari && rm /tmp/save.json
```

Oyuncular aynı ad ve PIN ile kaldıkları yerden devam eder. Docker'da: `docker compose stop oyun`,
`docker compose cp save.json oyun:/veri/save.json`, `docker compose run --rm -u root --entrypoint chown oyun node:node /veri/save.json`, `docker compose start oyun`.

## Ayarlar (ortam değişkenleri)

| Ad | Anlamı |
|---|---|
| `VDS=1` | Sunucu kipi: kapıyı değiştirmez, tarayıcı açmaz, parolayı günlüğe yazmaz |
| `PORT`, `HOST` | Dinlenen kapı ve adres. Vekil arkasında `HOST=127.0.0.1` |
| `DATA_DIR` | Kayıt klasörü |
| `ADMIN_PASSWORD` | `/admin` parolası |
| `GIRIS_SIFRESI` | Yeni hesap açmak için gereken şifre. Boşsa herkes katılır (16 dükkan vardır) |
| `TRUST_PROXY=1` | Caddy ya da nginx arkasında gerçek oyuncu adresini kullanır. Vekil yoksa **açma** |
| `MAX_PER_IP` | Bir adresten en çok bağlantı (VDS'te 24). Kalabalık bir okuldan girilecekse yükselt |

Açılması gereken kapılar: alan adıyla 80 ve 443, alan adsız 3000. Alan adı kullanırken 3000'i dışarı açma.
