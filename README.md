# DUYULAN SES

Tarayıcıda çalışan, birinci şahıs 3D korku kaçış oyunu. Karakterler, harita ve sesler bu projeye özgüdür.

Dört katlı bir evin bodrumundaki hücrede uyanırsın. Bekçi (pompalı tüfek), Bekçinin Kızı (makas, yalnız 2. kat), köpek Karabaş ve Mezarcı (kürek, bahçe) devriye gezer; bahçedeki mezarlardan ara sıra ruhlar çıkar. Çıkardığın her ses yakındaki karakterleri oraya çağırır, her 5 dakikada bir de son konumun tüm eve duyurulur.

**Kaçış:** hücreden çık → sigortayı tak → bahçedeki jeneratöre benzin koy → asansörle 2. kata çık → ana kapı şalterini çek → araba anahtarı, akü, lastik ve benzinle arabayı tamir et → arabayı sürüp ana kapıdan çık.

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
- `models.js`: karakter, araba ve eşya modelleri
- `faces.js`: prosedürel yüz dokuları
- `sound.js`: Web Audio ile üretilen tüm ses efektleri
- `shop.js`: mağaza ve kayıt (şu an TEST_MODE: her şey ücretsiz; ödeme `odemeBaslat` içine bağlanacak)
- `lib/three.module.min.js`: Three.js
