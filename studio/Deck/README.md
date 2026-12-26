# OSWO Mariner · Güverte ve kış denizi

`tests/pages/Guverte-Testi.html` denemesini aç. Başlangıç yükü 54/60, demir atılmış ve kamera ambarın yanındadır. Ekrandaki F tuşunu bir saniye basılı tutarak yakındaki yükü al. Erken bırakırsan kapaklar kapanır. Ambarı açarak bir eşya seçip denize atabilir, doluluk oranının güvertedeki karşılığını görebilirsin. Test, sefer kayıtlarını değiştirmez.

## Kapaklar ve güverte kasaları

Ambar üç bölmeye ayrılır. İlk bölme dolana kadar 01–02 açılır. Dolu bölüm kapanınca sıradaki kapak çifti kendiliğinden açılır. 60 birim kapasitede 20. birimde 03–04, 40. birimde 05–06 devreye girer. Büyük bir enkaz yükü üç bölmeyi de doldurursa kapaklar sırayla çalışır. Yük boşalınca sonraki toplama ilk boş yeri olan bölmeden sürer. Tam açılma yaklaşık 2,4 saniye, kapanma 2,8 saniye sürer. Kısa bir yüklemede de kapaklar tam açılıp bir süre bekler. Güverte denemesinde 54/60 dolulukla 05–06 açılır. 03–04 için yükü 20–39 birime, 01–02 için 20 birimin altına indir.

Güvertede en çok altı çelik kasa bulunur. İlk iki kasa 01–02 dolup kapandıktan sonra yerleşir. Sonraki ikisi %41 ve %54 dolulukta, beşincisi 03–04 dolup kapandıktan sonra, sonuncusu %78 dolulukta yerleşir. Blender’da hazırlanan `Locker` gövdesi dört bağlantı noktasına oturur. `Lid` kendi menteşesinde döner. Yükleme sırasında bir kasanın kapağı açılır. Vinç pistonlarına yakın olan iki kapak daha az açılır. Malzemeler kasa tabanına oturur ve kapak kapandığında gizlenir.

`src/deck/fittings.js` mevcut yükü sıraya dizer. `src/deck/interior.js` açık bölümde her birimi malzeme türüne göre ahşap sandık, ipli paket, metal kasa veya branda balyası olarak gösterir. İstif 60, 72 ve 84 birimde iki kat, 100 birimde üç kattır. Bölme kapasiteleri sırasıyla 20/20/20, 24/24/24, 28/28/28 ve 34/33/33 olur. Aynı ambalajların geometrisi paylaşılır. Temas gölgeleri komşu paketlerin yüksekliğini izler. Başarılı toplamada ambar içeriği aynı anda güncellenir. Tek vinç gerçek kurtarma hedefine bağlanır. Kapaklar tam açıldıktan ve yük alındıktan sonra yaklaşık bir saniye bekler. İptalde yük eklenmez. Kesin adetleri Yük menüsü gösterir.

`src/deck/hatches.js` pistonları ve kilitleri, `src/deck/deck-weather.js` hareketli yüzeylerde kar ve suyu yönetir. `src/deck/pressure.js` buhar ve sıçrama için Blender’daki türbülans verisini örnekler. `src/audio/soundscape.js` açılış ve kapanış tıslamalarını, oturma ve suya düşme seslerini güverte kanalına yönlendirir. `src/deck/stowage.js` denize atılan her malzeme türü için en fazla dört örnek gösterir. Suya temas ettiğinde `Splash` yüzeyi dalganın eğimine uyar. Köpük ve damlacıklar oyunda hesaplanır.

## Kullanılan repolar

| Kaynak | Bu projedeki görevi |
|---|---|
| [Blender](https://github.com/blender/blender) | `studio/Deck/build.py` 22 ayrı parçayı modeller. `studio/Ocean/winter.py` dalga sıkışmasını, türbülansı, kar kristallerini, Ay yüzeyini ve Güneş’in kenara doğru kararan diskini hesaplar. |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) | `studio/Deck/pack.cjs` içindeki `weld`, `dedup` ve `prune` ile yinelenen geometri ve kullanılmayan veriler temizlenir. Menteşe eksenleri ve boya renkleri korunur. Node.js gzip ile sıkıştırıldığında model yaklaşık 678 KB tutar. |
| [Three.js](https://github.com/mrdoob/three.js) | `GLTFLoader` gömülü parçaları yükler. `src/deck/fittings.js` bağlantıları ve yükleri yerleştirir. Hareketli köpük ve atmosfer için aynı Blender verileri GPU üzerinde örneklenir. |
| [fft.js](https://github.com/indutny/fft.js) | `src/sea/ocean.js` içindeki mevcut dalga hesabı üç kısa dalga katmanını günceller. |
| [Playwright](https://github.com/microsoft/playwright) | `tests/deck-test.cjs` altı kapağı, kasa menteşelerini, yüke göre doluluğu ve bölme geçişlerini, katların birbirine oturmasını ve kapak altındaki boşluğu sınar. `tests/deck-haul-test.cjs` derlenmiş oyunu açıp F ile yükleme, iptal ve denize atmayı dener. |

## Üretim

Ana oyun klasöründen PowerShell ile çalıştır. Kaynak betikler aynı adlı Blender ve veri dosyalarını yeniden yazar. Elde yapılan düzenlemeleri başka adla kaydet. Oynamak için üretim araçları gerekmez.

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

Oyun `Stowage.blend` içindeki parçaları ayrı ayrı yerleştirir. `studio/Ocean/Winter.blend` içindeki yüzeyler ve kristaller üretimde kullanılan örneklerdir. Hareket, ışık, serpinti ve bulutların rüzgârla taşınması oyun çalışırken hesaplanır. Güvertedeki kasa sayısı doluluk oranına göre değişir. Kapasite yükseldiğinde aynı yük daha az yer kaplar.
