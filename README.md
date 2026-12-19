# DUYULAN SES

Tarayıcıda çalışan, birinci şahıs 3D korku kaçış oyunu. Karakterler, harita ve sesler bu projeye özgüdür.

Dört katlı bir evin bodrumundaki hücrede uyanırsın. Bekçi (pompalı tüfek), Bekçinin Kızı (makas, yalnız 2. kat), köpek Karabaş ve Mezarcı (kürek, bahçe) devriye gezer; bahçedeki mezarlardan ara sıra ruhlar çıkar. Çıkardığın her ses yakındaki karakterleri oraya çağırır, her 5 dakikada bir de son konumun tüm eve duyurulur.

Oyun, arabayla **Davutlu** köyüne girdiğin bir giriş sahnesiyle başlar ("Davutlu köyüne hoş geldiniz").

**1. kaçış:** hücreden çık → sigortayı tak → bahçedeki jeneratöre benzin koy → asansörle 2. kata çık → ana kapı şalterini çek → araba anahtarı, akü, lastik ve benzinle arabayı tamir et → ana kapıdan Davutlu köyüne sür. Köyün ortasında 28 Kara Gelin etrafını sarar, biri kafana vurur ve evde uyanırsın.

**2. kaçış:** yine hücreden çık → küreği bul → "DAVUT" mezarını kazıp muskayı al → arabayı yeniden tamir et, şalteri yeniden çek → muskayla köyü baştan sona geçip güneydeki bariyerden çık.

Yan görevler: tabanca, renkli kapılar, mermi, bayıltma, mezarlık, saklanma, Bekçinin günlüğü, 3 fotoğraf parçası, 3 mum, köy çeşmesi, muhtarlık radyosu, 5 köy hayaleti, drone.

Diğer: 1./3. şahıs kamera (V), araba konsolu (◀ ▶ GAZ FREN GERİ), mağazadan alınan drone (U), görev tamamlanınca ekrana bildirim çıkmaz.

## Çalıştırma
ES modülleri kullandığı için bir HTTP sunucusu gerekir:

```
python3 -m http.server 8000
```
ve `http://localhost:8000` adresini aç. Telefonda yatay oynanır.

## Dosyalar
- `index.html`, `style.css`: arayüz, menüler, mağaza, görev listesi, dokunmatik kontroller
- `game.js`: oyun motoru (dünya, yapay zekâ, görevler, envanter, asansör, araba)
- `maps.js`: 4 katlı ev ve bahçe haritası, eşya noktaları, mobilyalar
- `village.js`: Davutlu köyü (yaklaşık 300 × 630 m): yol, evler, lambalar, meydan, çeşme, muhtarlık, köy mezarlığı, çarpışma
- `models.js`: karakter (Kara Gelin, oyuncu dahil), araba, drone ve eşya modelleri
- `sprites.js` + `chars/`: iskeletli 3D karakterler (Bekçi, Kızı, Karabaş, Mezarcı, Mezar Ruhu, Soluk Kız, Kara Gelin: normal, bataklık, yanmış; oyuncu: Erkek / Kadın). Her karakter `chars/<isim>.json` içinde bir insan iskeleti (kalça, omurga, göğüs, boyun, kafa, omuz-dirsek-bilek, kalça-diz-ayak bileği; köpekte dört bacak, kuyruk) ve ona deri ağırlıklarıyla bağlı 3D gövdedir; yüzey 4 yönün çizimiyle kemik kemik boyanır. Hareket: dizleri büken yürüyüş/koşu döngüsü, kol karşı salınımı, yay-sönümlü kafa/gövde/kol takibi, ivmede öne-arkaya yaylanma, yerçekimiyle sırtüstü devrilme ve kalkma, oyuncuda çömelme. Silah, makas, bebek ve kürek bilek kemiğinde taşınır.
- Gerçekçilik: yüzlerde burun, kaş kemeri, göz çukuru, elmacık ve çene kabartması; çizim tonlarından yüzey kabartması (kırışık, kumaş kıvrımı) ve hafif parlaklık; Mezarcı mezar başında küreğiyle kazar (bas, kaldır, at), yürürken küreği önde taşır.
- Ana menüde karakter seçimi: Erkek / Kadın (seçim kaydedilir, 3. şahıs görünümde ve drone'dan bu model görünür).
- `faces.js`: prosedürel yüz dokuları
- `sound.js`: Web Audio ile üretilen tüm ses efektleri
- `shop.js`: mağaza ve kayıt (şu an TEST_MODE: her şey ücretsiz; ödeme `odemeBaslat` içine bağlanacak)
- `lib/three.module.min.js`: Three.js
