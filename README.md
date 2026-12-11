# KAFES: Bekçinin Evi

Tarayıcıda çalışan, birinci şahıs 3D korku/kaçış oyunu (Three.js).

## Çalıştırma
Dosyalar ES modülü kullandığı için bir web sunucusundan açılmalı:

```
python3 -m http.server 8000
# sonra http://localhost:8000 adresini aç
```

## Dosyalar
- `index.html`, `style.css`: arayüz (menü, çanta, mağaza, HUD, dokunmatik kontroller)
- `game.js`: harita, karakterler (Bekçi, köpek Karabaş, Soluk Kız), envanter, silah, kapılar
- `sound.js`: tüm ses efektleri (Web Audio ile üretilir)
- `shop.js`: mağaza + kayıt. **Gerçek parayla ödeme `odemeBaslat()` içinde, henüz bağlı değil.**
- `lib/three.module.min.js`: Three.js r170 (MIT)
