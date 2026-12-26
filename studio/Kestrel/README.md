# Vanta Maritime · Kestrel 09

Kestrel 09, Silenmare için Blender'da modellenmiş 85,3 metrelik kurgusal bir savaş gemisidir. Modelde harici görsel veya bağlantılı kütüphane kullanılmaz.

## Modeli düzenleme

`Kestrel.blend` dosyasında ölçü birimi metredir. Pruva +Y yönüne bakar. Su hattı Z = 0 düzlemindedir. Ön güvertedeki hareketli kapağın altındaki yuvanın merkezi oyun koordinatlarında (0.76, 5.488, -17.136) değerindedir. Oyun başlangıç konumunu ayrı duran `Flight` nesnesinden okur. Yuvayı taşırken bu nesneyi ve menteşe ekseninden dönen `CellHatch` nesnesini birlikte taşı. `Scanner` radarı oyunda kendi ekseni çevresinde döner. Gövdenin yakın temas gölgeleri `Contact` renk katmanında saklanır.

## Oyunda deneme

Kestrel yaklaşık 11 knot hızla, 340 m yarıçaplı bir yay üzerinde devriye gezer. Normal karşılaşmada rota başlangıç hattından açılır. 230 m sınırı her karede iki geminin güncel konumlarından hesaplanır. Oyun duraklatıldığında devriye de durur. Dönüş yarıçapını `src/main.js` içindeki `U.patrolRadius` belirler. Kıçtaki pervane izi de aynı yarıçapı kullanır.

450 m içinde kaptan gemiyi fark eder, ardından komutan VHF 16 üzerinden seslenir. 230 m sınırına girince geri dönüş yoktur. Konuşma bittikten sonra komutan ateş emri verir. Füze 8,55 saniye sonra fırlatılır. 14,65 saniyede Mariner'e çarpar ve 23,95 saniyede sefer kaybedilir. Yaklaşma konuşması tamamlanmadan sınır geçilirse kalan konuşma süresi bu süreye eklenir. Otomatik test, kayıtlı oyunu etkilememek için ayrı bir tarayıcı profili kullanır.

Kamera önce pruva boyunca ilerler, sonra kıçtan köprüüstüne yaklaşır. 3,17 saniyede komutanın emri duyulur. 5,5 saniyede kapak kilidi açılır ve `kestrel-hatch.ogg` devreye girer. Kapağın açılmasını havalandırma, füzenin yükselmesi ve ateşleme izler. `kestrel-score.ogg` müzik kanalında çalar ve konuşma sırasında kısılır. Fırlatma, uçuş, çarpma ve batış sesleri sırasıyla `assets/audio/kestrel-{launch,pass,impact,sink}.ogg` dosyalarındadır. İlk üçü ElevenLabs efektlerinin düzenlenmiş mikslerini içerir. Uçuşun ilk 0,55 saniyesinden sonra `kestrel-climb.ogg` devreye girer. Ses, son yaklaşma kaydıyla örtüşür. Oyun duraklatılırsa müzik ve efektler sahnenin kaldığı yerden devam eder. Replikleri `src/encounters/kestrel-radio.js` yönetir. Metal, dalga ve batış katmanlarında Silenmare ses arşivi kullanıldı. Fragmandan ses veya model alınmadı.

Kamera geçişindeki `kestrel-orbit.ogg` efekt kanalında çalar. Kıç planına kesme 2,94 saniyededir. Ses, komutanın emrinden önce azalır. Darbe anında `kestrel-pressure.ogg` başlar. Basınç cephesi ve ışık kırılması için `src/encounters/kestrel-pressure.js` dosyasına bak. Aynı dosyadaki `ignitionDelay` ana patlamayı, darbe sesini, gövde ışığını ve deniz yansımasını temasın 145 ms sonrasına ayarlar. Kısa süreli yoğuşma bulutu, sıcak gaz ve güverte yangını `src/encounters/kestrel-fire.js` içinde çizilir.

## Yeniden üretme

Proje kökünde aşağıdaki komutları çalıştır. İlk komut sahneyi betikten yeniden üretir ve Kestrel.blend dosyasında elle yapılan düzenlemelerin üzerine yazar.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python studio/Kestrel/build.py
npm.cmd run build
node tests/warship-test.cjs
node tests/warship-test.cjs --en
node tests/warship-test.cjs --profile
```

Blender betiği hem düzenlenebilir sahneyi hem de GLB dosyasını kaydeder. Oyuna gömülen kopya `assets/models/kestrel.glb.gz` dosyasıdır. Test ayrı bir tarayıcı oturumunda güvenli geçişi, yaklaşmayı, uçuşta duraklatma ve motor sesinin devamını, batışı, sefer kaybını ve yeniden başlamayı kontrol eder.

`--profile` seçeneği Chrome'da 1280 × 720 çözünürlükte her adımı çizer ve GPU'nun işi bitirmesini bekler. Bu ölçümde amaç tek karedeki uzun duraklamaları ve sahne sırasında derlenen yeni programları bulmaktır. Ekrana sunulan FPS ayrıca ölçülmelidir.
