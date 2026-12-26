# OSWO Mariner · Güverte ve kış denizi

`tests/pages/Guverte-Testi.html` denemesini aç. Başlangıç yükü 54/60, demir atılmış ve kamera ambarın yanındadır. Ekrandaki F tuşunu bir saniye basılı tutarak yakındaki yükü al. Erken bırakırsan kapaklar kapanır. Ambarı açarak bir eşya seçip denize atabilir, doluluk oranının güvertedeki karşılığını görebilirsin. Test, sefer kayıtlarını değiştirmez.

## Kapaklar ve bağlı yükler

01–02, 03–04 ve 05–06 numaralı kapaklar çiftler hâlinde çalışır. Yalnızca boş çiftler sıraya girer. Tam açılma yaklaşık 2,4 saniye, kapanma 2,8 saniye sürer. Kısa bir yüklemede de kapaklar tam açılıp bir süre bekler. Güverte denemesi 54/60 başladığı için önce 05–06 açılır. İlk iki çifti denemek için ambardan yük çıkararak doluluğu %16’nın altına indir.

Blender’da hazırlanan 11 malzeme modeli güvertede, ambarın içinde ve denize atılırken kullanılır. Yükler ince ahşap takozların (`Bearers`) üzerinde durur. `HawserX` üç koldan bükülmüş iki halattan oluşur. Uçlar çelik pimlere (`Padeyes`) geçer. Aşınmayı önleyen üst çıtalar (`Chafe`) yükün yüksekliğine uyar. `src/deck/lashing.js` geminin yatışına, dönüşüne ve ivmesine göre üst bağları esnetir.

`src/deck/interior.js` ambarın açık bölümüne stoktaki malzemelerden en fazla 12 örnek yerleştirir. Doluluk ve malzeme türleri görsel olarak temsil edilir. Kesin adetleri Yük menüsü gösterir. Başarılı yüklemede vinçteki `Traveller` makarasına bağlı iki askı halatı yükü bordadan alıp boş bir yere indirir. Kapaklar yaklaşık 2,9 saniye açık bekler. İptalde yük eklenmez.

`src/deck/hatches.js` pistonları ve kilitleri, `src/deck/deck-weather.js` hareketli yüzeylerde kar ve suyu yönetir. `src/deck/pressure.js` buhar ve sıçrama için Blender’daki türbülans verisini örnekler. `src/audio/soundscape.js` açılış ve kapanış tıslamalarını, oturma ve suya düşme seslerini güverte kanalına yönlendirir. `src/deck/stowage.js` denize atılan her malzeme türü için en fazla dört örnek gösterir. Suya temas ettiğinde `Splash` yüzeyi dalganın eğimine uyar. Köpük ve damlacıklar oyunda hesaplanır.

## Kullanılan repolar

| Kaynak | Bu projedeki görevi |
|---|---|
| [Blender](https://github.com/blender/blender) | `studio/Deck/build.py` 21 ayrı parçayı modeller. `studio/Ocean/winter.py` dalga sıkışmasını, türbülansı, kar kristallerini, Ay yüzeyini ve Güneş’in kenara doğru kararan diskini hesaplar. |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | `studio/Deck/pack.cjs` içindeki `weld`, `dedup` ve `prune` ile yinelenen geometri ve kullanılmayan veriler temizlenir. Menteşe eksenleri ve boya renkleri korunur. Node.js gzip ile sıkıştırıldığında model yaklaşık 804 KB tutar. |
| [Three.js](https://github.com/mrdoob/three.js) | `GLTFLoader` gömülü parçaları yükler. `src/deck/fittings.js` bağlantıları ve yükleri yerleştirir. Hareketli köpük ve atmosfer için aynı Blender verileri GPU üzerinde örneklenir. |
| [fft.js](https://github.com/indutny/fft.js) | `src/sea/ocean.js` içindeki mevcut dalga hesabı üç kısa dalga katmanını günceller. |
| [Playwright](https://github.com/microsoft/playwright) | `tests/deck-test.cjs` altı kapağı, yük sınırlarını ve halat uçlarının hareketini sınar. `tests/haul-test.cjs` derlenmiş oyunu açıp F ile yükleme, iptal ve denize atmayı dener. |

## Üretim

`Deniz-Testi` içinden PowerShell ile çalıştır. Kaynak betikler aynı adlı Blender ve veri dosyalarını yeniden yazar. Elde yapılan düzenlemeleri başka adla kaydet. Oynamak için üretim araçları gerekmez.

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$tools = Join-Path $env:TEMP 'OSWO-Deck-Tools'
npm.cmd install --prefix $tools --ignore-scripts --no-fund --no-audit '@gltf-transform/core@4.5.1' '@gltf-transform/functions@4.5.1'
$env:NODE_PATH = Join-Path $tools 'node_modules'
$env:OSWO_RAW = Join-Path $tools 'deck.glb'
& $blender -b --factory-startup --python-exit-code 1 -P studio/Deck/build.py
node studio/Deck/pack.cjs
& $blender -b --factory-startup --python-exit-code 1 studio/Ocean/Atlantic.blend -P studio/Ocean/winter.py
npm.cmd run build
npm.cmd run test:deck
npm.cmd run test:sea
```

Oyun `Stowage.blend` içindeki parçaları ayrı ayrı yerleştirir. `studio/Ocean/Winter.blend` içindeki yüzeyler ve kristaller üretimde kullanılan örneklerdir. Hareket, ışık, serpinti ve bulutların rüzgârla taşınması oyun çalışırken hesaplanır. Güvertedeki bağlı yük sayısı doluluk oranına göre değişir. Kapasite yükseldiğinde aynı yük daha az yer kaplar.
