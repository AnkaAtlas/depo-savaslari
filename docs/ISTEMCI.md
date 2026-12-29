# İstemci mimarisi (modül sınırları)

`client/src/main.js` parçaları birleştirir. Modüller birbirini doğrudan import ETMEZ; yalnız burada yazılan
arayüzleri kullanır.

- `net.js` (hazır): `net.request(t, data) -> Promise`, `net.send(t, data)`, `net.on(t, fn)`, `net.serverNow()`.
- `store.js` (hazır): sunucu durumunun aynası. `store.me, players(Map), shops[8], auction, clock, customers(Map),
  haggles(Map), board, chat[]`; `store.on(olay, fn)` -> iptal işlevi. Olaylar: `ready, me, players, shop(shop), auction(a, eski),
  clock, customer(c), customerDel(id), haggles, board, chat(m), say, loot, sale, toast, emote, custSay, snap(p), net(durum)`.
  `store.gameMinute()` anlık oyun dakikası.
- `bus.js` (hazır): `bus.on(ad, fn)`, `bus.emit(ad, veri)`. Dünya <-> arayüz olayları:
  - dünya -> arayüz: `prompt` {key:'E', label} | null (nişandaki etkileşim); `interact` {kind, ...}:
    `slot`{shop,slot,own}, `counter`, `workbench`, `stock`, `upgrade` (tabela/tezgah), `scrap`, `unit`{unit}, `player`{id};
    `zone` {zone:'depo'|'hurda'|'shop:N'|'sokak'}; `lock` {locked} imleç kilidi durumu; `fps` {fps, calls, tris} (1/sn).
  - arayüz -> dünya: `uiFocus` {active} (pencere açık: hareket durur, imleç serbest), `teleport` {pos, r},
    `settings` {quality:'dusuk'|'orta'|'yuksek', sensitivity, view:'third'|'first', fov, shadows}, `emote` {e}, `requestLock`,
    `preview` {look} (giriş ekranındaki karakter önizlemesi), `highlightSlots` {kind|null}.
- `models/geo.js` (hazır): `GeoBuilder` + tek ortak malzeme. TÜM katı modeller bu malzemeyi kullanır; doku yok, köşe rengi var.
- `models/index.js` (Model ajanı): `getItemGeometry(defId) -> BufferGeometry` (önbellekli, taban merkezi orijin, +z'ye bakar, `dims` içine sığar),
  `getCoverGeometry('box'|'crate'|'tarp') -> BufferGeometry` (1x1x1 birim, taban merkezli; dims ile ölçeklenir),
  `getPropGeometry(ad)`, `createCrowd(max) -> Crowd`, `renderIcons`/`iconFor(defId) -> Promise<url>`.
- `world/index.js` (Dünya ajanı): `createWorld({canvas, store, net, bus}) -> {start(), dispose(), debug}`.
- `ui/index.js` (Arayüz ajanı): `createUI({root, store, net, bus, iconFor}) -> {}`; `ui/admin.js`: `mountAdmin(root, {net, iconFor})`.
