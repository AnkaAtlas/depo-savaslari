# Depo Savaşları: Tasarım

Tarayıcıda çalışan, yerel ağdan 1-16 kişinin oynadığı 3D oyun. Oyuncular açık arttırmayla
kilitli depolar alır, çıkan eşyaları kendi dükkanlarında satar, dükkanlarını büyütür.

## Döngü
1. Ucuz, orta ve pahalı bloklarda birer depo aynı anda açılır (`g.lanes`, `AUCTION.turMs`): üçü de bitince 20 sn sonra yeni tur. VIP çift günlerin 21.00'inde, kendi alanında.
2. Önizleme (8 sn, VIP 20 sn): kapı açılır, kapıdan bakılır. Öndeki eşyalar görünür, arkadakiler koli, sandık
   veya branda altındadır. Kiracı ipucu ("Emekli müzisyen") içerik hakkında fikir verir.
3. Açık arttırma: yalnız oyuncular yarışır, yapay alıcı yoktur. Her teklif sayacı 8 sn'ye çeker; teklif
   sayısı arttıkça 6 ve 4,5 sn'ye iner, toplam en çok 90 sn sürer.
4. Kazanan her şeyi alır; eşyalar stok odasına gider.
5. Eşya ekspertize sokulur (gerçek değer, sahte veya özel parça çıkabilir), atölyede onarılır.
6. Dükkanda yuvaya fiyatla konur. Müşteri gelir, bakar, alır, pazarlık eder ya da gider.
7. Para, geliştirme ve saygınlığa döner.

## Kesin kurallar (kullanıcının isteği)
- Herkesin kendi dükkanı ve kendi parası var.
- Depolar oyun içi saate göre belirli saatlerde açılır, açık arttırmayla satılır.
- Alınan eşyalar dükkanda satılır.
- Müşteri GELME ORANI YALNIZCA dükkan geliştirmeleri + saygınlıktan hesaplanır
  (`shared/economy.js: customersPerMinute`). Günün saati, stok, fiyat, oyuncu sayısı oranı ETKİLEMEZ.
- 3D. Yerel ağ üzerinden çevrim içi. Admin paneli (para, eşya, saygınlık, zaman...).

## Zaman
1 oyun saati = 50 sn gerçek. 00:00-07:00 arası 4 kat hızlı akar. Tam gün yaklaşık 15,6 dk.
Teklif yalnız deponun önünde dururken verilir (`layout.js: depoOnunde`), uzaktan verilemez. Yürüyerek birden çok depoya
teklif verilebilir; ayrılan para toplanır.

## Ekonomi
Başlangıç: 2.500 TL, saygınlık 100/1000. Eşya değeri = taban x durum x gizli çarpan x günün modası.
Gizli çarpan: normal 0,85-1,15; özel parça 1,6-2,5 (%6, efsanede en çok 1,4); sahte 0,2-0,35 (nadir+ ürünlerde %12).
Hurdacı her şeyi değerinin %40'ına anında alır. Kimse kilitlenmez: toplam varlığı 400 TL altına düşen
oyuncuya "esnaf kefalet" desteği 500 TL verir (günde 1).
Çevrim dışı oyuncunun dükkanı kapalıdır (müşteri gelmez, saygınlık düşmez).

## Raf işçisi ve kuytu satıcılar
`server/worker.js`: yevmiye 200 TL/oyun günü, sahibi oyundayken çalışır. Elle indirilen eşya (`item.keep`) ve atölyedekiler dizilmez.
Fiyat, oyuncunun gördüğü tahminden yazılır; gizli çarpanı ele vermez.
`server/sellers.js`: 4 satıcı, 3'er eşya, tahminin %58-78'i, 5-8 dakikada bir yer değiştirir. Kayda girmez.

## Saygınlık
Yalnız NPC müşteri işlemlerinden değişir; oyuncudan oyuncuya satış ve sahibi mezattayken cevapsız kalan
pazarlık saygınlığı etkilemez.
Artar: adil fiyatla satış, iyi durumda ürün, makul pazarlık. Azalır: piyasanın çok üstünde fiyat,
pazarlığı cevapsız bırakma, kötü durumda ürünü pahalıya satma, sahte ürünü gerçek fiyatına satma.

## Teknik
Node + ws sunucu (otorite sunucuda), three.js r188 istemci, esbuild paket. İnternet gerekmez: her şey
yerelden servis edilir. Kayıt: data/save.json (atomik yazım). LAN adresi HTTP olduğundan güvenli bağlam
isteyen API'ler (crypto.randomUUID, clipboard, AudioWorklet, WebGPU) KULLANILMAZ.
Bütçe: 1080p orta kalitede tümleşik GPU'da 60 FPS, <=250 çizim çağrısı.
