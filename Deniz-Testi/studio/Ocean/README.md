# OSWO Mariner · Deniz denemesi

`../Deniz-Testi/index.html` doğrudan Chrome’da çalışır. Ana seferin kayıtları korunur. `../Deniz-Testi/Karsilastirma.html` beş sabit açıdan ana oyunla denemeyi yan yana gösterir.

## Deniz nasıl oluşuyor?

`build.py` Blender’ın Ocean değiştiricisiyle farklı yönlerde dört JONSWAP yüzeyi oluşturur. `Atlantic.blend` dosyasını açıp zaman çizgisini oynatarak ayrı yüzeyleri inceleyebilirsin. Her satırdaki ölçü yüzeyin bir kenarının uzunluğudur.

| Yüzey | Oyundaki karşılığı |
|---|---|
| 384 m | Gemiyi ve yükleri kaldıran uzun dalgalar |
| 96 m | Ana dalgaları çapraz kesen dalgalar |
| 30 m | Rüzgârla oluşan kısa, dik dalgalar |
| 6 m | Yansımaları parçalayan ince kırışıklıklar |

Üretim betiği her yüzeyi birbirine yakın iki anda ölçerek ilerleyen dalgaların yönlerini ve fazlarını çıkarır. `assets/data/ocean/Atlantic.bin` dosyasına 32 uzun dalga bileşeni ve üç adet 128 × 128 karmaşık sayı ızgarası yazar. `src/sea/ocean.js` ve `src/sea/water.js` oyunda bunları geçen süreye göre hareket ettirir. Derleme bu veriyi `dist/game.js` içine alır. Oynamak için Blender gerekmez.

Gemi ve yüklerin su seviyesi hesabı ile ekranda oluşan dalgalar aynı veriyi kullanır. `src/sea/bow.js` pruva darbelerinde serpinti üretir. `src/sea/wake.js` pervane izini denizde tutar ve zamanla dağıtır.

## Kış denizi

`winter.py` dalga yüzeyindeki yerel sıkışmayı, rüzgâr için iki adet üç boyutlu gürültü alanını, dört kar kristalini, Ay yüzeyini ve Güneş diskini üretir. `Winter.blend` kaynak sahnedir. `assets/data/ocean/Winter.bin` içeriğini `src/sea/fields.js` üzerinden oyun kullanır. `Guverte.html` altı oyun içi görünümü açar. Güverte modeli ve detaylı üretim adımları [güverte notlarında](../Deck/README.md) yer alır.

## Yeniden üretim

PowerShell’de `Deniz-Testi` klasöründen çalıştır. Bağımlılıklar yoksa önce `npm.cmd ci` çalıştır. Dalga ayarlarını `studio/Ocean/build.py` içindeki `parameters` bölümünden değiştir. Betik `Atlantic.blend` ve `assets/data/ocean/Atlantic.bin` dosyalarını yeniden yazar. Blender’da elle yapılan düzenlemeleri korumak için ayrı adla kaydet.

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
& $blender -b --factory-startup --python-exit-code 1 -P studio/Ocean/build.py
& $blender -b --factory-startup --python-exit-code 1 studio/Ocean/Atlantic.blend -P studio/Ocean/winter.py
npm.cmd run build
npm.cmd test
npm.cmd run test:sea
```

Yalnızca JavaScript değiştiğinde Blender adımını atla. Karşılaştırma görsellerini yenilemek için ana oyunun kaynakları bir üst klasördeyken `node tools/compare.cjs` çalıştır. `node tests/compare-test.cjs` görselleri ve sürgüyü denetler.
