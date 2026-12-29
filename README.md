# Depo Savaşları

Tarayıcıda çalışan, yerel ağdan ya da internetten 1-16 kişinin oynadığı 3D oyun. Kilitli depoları açık arttırmayla al,
çıkanları dükkanında sat, dükkanını büyüt.

## Kendi bilgisayarında çalıştırma

1. [Node.js](https://nodejs.org) kur (20 ya da üstü, LTS olanı seç).
2. Bu sayfada **Code > Download ZIP** ile oyunu indir, klasöre çıkar.
3. **Windows:** `BASLAT.bat` dosyasına çift tıkla. **Linux / Mac:** klasörde `bash baslat.sh` yaz.

İlk açılışta gerekenler kendiliğinden iner (yalnız o zaman internet gerekir), sonra oyun tarayıcıda açılır. Kayıtlar kendi
bilgisayarındaki `data/` klasöründe durur; indirilen oyun boş başlar, içinde kimsenin hesabı ya da ilerlemesi yoktur.

Elle başlatmak için: ilk seferde `npm install`, sonra her oynayışta `npm start`, adres `http://localhost:3000`.

Oyun bitene kadar açılan siyah pencereyi kapatma: kapanırsa kimse bağlanamaz.
Sunucu çökerse kendini yeniden açar; nedeni `data/sunucu.log` dosyasına yazılır.

3000 numaralı kapıyı başka bir program kullanıyorsa oyun kendine uygun adresi bulur ve onu açar. Oyun zaten açıksa ikinci
kez başlamaz, açık olana gider.

## Aynı ağdaki arkadaşların bağlanması

1. Oyunu açan bilgisayarda `AG_IZNI_VER.bat` dosyasını **bir kez** çalıştır, yönetici iznini onayla.
   Yalnız oyunun portunu, yalnız aynı yerel ağa açar. Portu değiştirirsen yeniden çalıştır.
2. `BASLAT.bat` ile oyunu aç. Pencerede `Arkadaşların : http://192.168...:3000` satırı çıkar.
3. Arkadaşların bu adresi tarayıcılarına yazar. Onların bir şey kurması gerekmez.

Adres modem ya da ağ değişince değişebilir, her açılışta pencereden bak. Yine bağlanamıyorlarsa ağ (okul, misafir Wi-Fi'ı)
cihazların birbirini görmesini engelliyor olabilir; aynı modeme ya da telefon paylaşımına geçmeyi dene.
İzni geri almak için `AG_IZNI_KALDIR.bat`. İnternet gerekmez.

## İnternetteki sunucuda (VDS)

Ubuntu/Debian'da tek komut, Docker ya da Windows VDS: [docs/VDS.md](docs/VDS.md). HTTPS, giriş şifresi, günlük yedek ve
evdeki ilerlemeyi taşıma orada anlatılıyor.

## Yönetim paneli

Oyunda **F2** ya da tarayıcıda `/admin`. Parola ilk açılışta üretilir, her açılışta konsola yazılır ve
`data/config.json` içinde durur; oradan değiştirebilirsin.

## Oynanış

- **J** seni depolara götürür. Tabletteki **Mezat Takvimi** dört bloğun şu anki durumunu gösterir.
- Mezatta yalnız oyuncular yarışır.
- Depolar üç sınıftır: 1-5 **ucuz**, 6-10 **orta**, 11-15 **pahalı**; her beşlinin kendi mezatçısı var. Teklif yalnız önünde durduğun depoya verilir; uzaktan verilemez. Yürüyerek öteki depolara da teklif verebilirsin. İki günde bir (2., 4., 6. gün...) saat 21.00'de **VIP depo** açılır. Üç blokta birer depo aynı anda açılır; üçü de bitince 20 saniye sonra yenileri gelir.
- Tabletteki **Raf İşçisi**, oyun günü başına 200 TL'ye stoktaki eşyayı raflara dizer ve fiyatını yazar.
- Pazarın güneyindeki **Eğlence Bölgesi**: içine girilen **Kumarhane** (masaya **E** ile oturulur, yalnız oyun parası), ışıklı **VIP Alanı**, **Çatışma Alanı** (yalnız hasarı açan iki oyuncu birbirini eler, **H**) ve **Poligon**. Ateş: sol tık ya da **F**.
- VIP depodan yalnız oradan çıkan eşyalar ve **Altın Sultan** arabası gelebilir; değerli parçaların yüzde kaçının sahte olduğu kapının üstünde yazar.
- **Boşluk** ile alçak eşyaların üstüne çıkılır, üstünden atlanır. Arkadaşına para göndermek için Sıralama'yı ya da oyuncu penceresini kullan.
- Arada bir dükkanına iki haraççı gelir: **O** ile ödersin, **R** ile vermezsin. Vermezsen birkaç dakika sonra hırsızlar gelir. **F** ile kovala; kimse yaralanmaz, korkan hırsız aldığını bırakıp kaçar. Daha iyi silahlar **Silahçı**'da (haritada). Silahlar oyunculara işlemez.
  Olayları istemiyorsan `data/config.json` içinde `olaylar` değerini `false` yap.
- Başında **?** olan adamlar eşyayı değerinin altında satar. Birkaç dakikada bir yer değiştirirler, haritada da soru işaretiyle görünürler.
- Kapıdan bak, ipucunu oku, teklif ver (**B**). Örtülü eşyanın ne olduğunu ancak kazanınca görürsün.
- Dükkanda boş yuvaya gidip **E** ile ürün koy, fiyat yaz.
- Müşteri gelme oranını yalnız geliştirmeler ve saygınlık belirler.
- Ekspertiz gerçek değeri, bazen de özel ya da sahte parçayı ortaya çıkarır.

## Banka ve yatırım

Tabletten (**M**) ya da çarşının doğusundaki banka şubesinden (gişede **E**) kullanılır.

- **Kredi:** 3, 7 ya da 14 gün. Sınırın varlığına ve saygınlığına göre büyür. Taksit her oyun günü kendiliğinden ödenir;
  paran yetmezse borca %5 ceza eklenir, saygınlığın 8 puan düşer. Erken kapatırsan faizin bir kısmı silinir.
- **Vadeli hesap:** 1, 3 ya da 7 gün, %0,5 ile %5 arası kazanç. Erken bozarsan yalnız yatırdığını alırsın.
- **Yatırım:** altı araç, fiyatlar her oyun saatinde değişir, haberler etkiler. Tabletten %0,5 komisyon var, şubede yok.
- Borç ve vade yalnız sen oyundayken işler.

## Arabalar ve harita

Çarşının dışında çevre yolu, galeri, araba pazarı, yarış pisti, liman, göl ve orman var. Tabletteki **Harita** seni istediğin yere götürür.

- **Galeri:** on iki sıfır araba. Almadan önce **Pistte dene** ile ücretsiz sürebilirsin.
- **Araba Pazarı:** ikinci el ilanlar. Kendi arabanı da ilana koyabilirsin; esnaf ya da öteki oyuncular alır.
- **Garajım:** en çok 8 araba. Çağırınca en yakın yola gelir. Onarım, boya ve galeriye hızlı satış da burada.
- **Pist:** start çizgisinden geçince süre başlar, on iki kapı sırayla geçilir. Bronz, gümüş ve altın madalyanın para ödülü var.
- Sert çarpma arabanın durumunu düşürür, değeri azalır.

Arabada tuşlar: **W S** gaz ve fren, **A D** direksiyon, **Boşluk** el freni, **R** yola dön, **V** kamera, **E** in.

## Arsa ve işletmeler

Çarşının güneyindeki **Yeni Mahalle**'de 26 arsa satılık. Kişi başına en çok 5 arsa alınır.

- **Arsa:** küçük, orta ve büyük boy var. Tabletteki **Arsa** ekranından ya da arsanın önünde **E** ile alınır. Satınca parasının %80'i döner.
- **İşletmeler:** simit fırınından fabrikaya 12 tür. Küçük işletme büyük arsaya da kurulur. Bina arsada yükselir, tabelasına adını sen yazarsın.
- **Kâr:** her oyun günü sonunda kasana geçer, beklenenin %15 altında ya da üstünde olabilir. Süre yalnız sen oyundayken işler.
- **Geliştirme:** iki kez geliştirilir, her seviyede kâr artar, bina süslenir. Kapatırsan harcadığının yarısı döner.
- İşçi tutma henüz yok; işletmeleri hazır bir ekip çalıştırır.

| Tuş | İş |
|---|---|
| W A S D, Shift | Yürü, koş |
| E | Etkileş |
| V | Bakışı değiştir |
| M | Tablet (stok, raflar, geliştirme, banka, yatırım, galeri, pazar, garaj, pist, arsa, işletmeler, mezat takvimi, harita, ayarlar) |
| J, U | Depolara git, dükkanına dön |
| B, G, H, T | Teklif: en az, +2 adım, +5 adım, tutar yaz |
| Y, K, N | Pazarlık: kabul, karşı teklif, ret |
| Enter, Tab | Sohbet, sıralama |
| F1, F2 | Yardım, yönetim |

## Zayıf bilgisayarlar

Oyun kendi hızını ölçer. Bilgisayar zorlanırsa çözünürlüğü, gölgeleri ve ışık hesabını kademe kademe hafifletir, rahatlayınca
geri açar; sonucu tarayıcıda hatırlar. Ayarlardaki **Çözünürlük** listeden seçilebilir ya da **Piksel** kutularına elle yazılabilir; seçilen değer kendiliğinden değişmez. **Kalite** üst sınırdır, zayıf makinede **Düşük** seçmek en çok bunu rahatlatır.

## Ayarlar

`data/config.json`: port, yönetici parolası, giriş şifresi, gün hızı, oyuncu sınırı, olaylar.
Kayıt `data/save.json` içindedir; 30 saniyede bir ve kapanışta yazılır.

## Geliştirme

`npm test` sunucu testleri, `node test/bots.mjs --n 8 --url http://localhost:3000 --secs 30` yük denemesi.
Tasarım notları `docs/` içinde.

