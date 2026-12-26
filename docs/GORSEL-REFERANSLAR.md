# Silenmare için görsel araştırma

15 Aralık 2026 · Açık deniz, uzun balıkçı gemisi, serbest kamera ve ayarlanabilir saat korunacak. Aşağıdaki değişiklikler öneridir.

## Önizlemelerde görülenler

- [Thunder Passage](https://3ditions.com/notify/thunder-passage/) · [Önizleme filmi](https://3ditions.com/notify-media/thunder-passage/preview.mp4). Yaklaşık 9. saniyede dalga sırtlarındaki yansıma, 18. saniyede koyu gemi silueti, 34. saniyede su seviyesine yakın çekim dikkat çekiyor. Ürün açıklamasında FFT denizi, sıçrayan su, yıldırım ve sinematik kamera belirtiliyor. Videodaki kayalıklar ve yoğun sis Silenmare için hedef değil.
- [The Night Coach](https://3ditions.com/notify/night-coach/) · [Önizleme filmi](https://3ditions.com/notify-media/night-coach/preview.mp4). Yaklaşık 18. saniyede sıcak fenerler, 26. saniyede soğuk arka ışık, 32. saniyede yıldırım ve ıslak yüzey birlikte görülüyor. Gece sahnesinde aracın şeklini birkaç parlak kenar ve yerel yansımalar anlatıyor.
- [Arctic Waters](https://3ditions.com/editions/arctic-waters/) su, yansıma, bulut ve tekne için ayrı düzenleme seçenekleri sunuyor. [Infinite Water](https://3ditions.com/editions/infinite-water/) dokulu tekne modeli ve Blender dosyaları içeriyor. Bu iki ürünün ayrıntıları Thunder Passage'ın iç uygulamasını kanıtlamaz.
- [Chetan Ankola’nın Ironwood paylaşımı](https://x.com/chetanankola/status/2130198060353589755) hareket hatalarını 3–20 kat yavaşlatılmış oynatmayla ayırt etme yöntemini anlatıyor.

## Silenmare’de öncelik sırası

1. **Güverte ışığı ve metal** — src/sea/water.js içinde dört lamba konumu sabit. src/main.js içindeki tekne yalpası ve gerçek lamba konumları suya aktarılmalı. Gövde lambanın önüne girdiğinde yansıma kesilmeli. Saat 00.00'da bordadan kıça dönerken ışığın gövdenin içinden geçmediği kontrol edilmeli.
2. **Baş dalgası ve köpük** — src/sea/water.js içinde baş dalgası simetrik bir açıyla açılıyor. src/main.js içindeki sıçrama iki yanda aynı darbe değerini kullanıyor. İskele ve sancakta yerel dalga yüksekliği ile yüzeyin tekneye göre yükselme hızını ayrı ölç. Durgun halde köpük sönmeli. Dönüşte iz önceki rotada kalmalı.
3. **Kamera ve ufuk** — src/main.js içinde en düşük kamera yüksekliği yaklaşık 3,4 m. İsteğe bağlı alçak çekimde kamera suyun 1–1,5 m üzerinde, yumuşak gecikmeyle ilerleyebilir. Ufuk yatay kalmalı. Kıyı, buz veya kamera merkezli sis halkası eklenmemeli.
4. **Gövde ayrıntısı** — Model kodla oluşturuluyor. Yakın çekimlerde kenar pahı, boya aşınması, kaynak dikişi, ıslaklık ve kuru yüzey farkını ayrı ele al. Önce aynı ışık altında küçük bir borda bölümünde dene.

## Karşılaştırma

Her denemede tek değişkeni değiştir. Aynı kamera, saat ve hızla önceki kareyi sakla. Gündüz 3 knot, akşam tam gaz dönüş, gece yarısı duruş ve yıldırım anını kontrol et. Hareketi önce normal hızda, sonra 5 kat ve 15 kat yavaşlatılmış kayıtta incele. Gemi suya gömülüyor mu, kar aynı yöne çizgiler halinde mi akıyor, yansımalar yüzeyden kopuyor mu? Kontrol görüntülerinin yanında kare süresini de kaydet.

Bu çalışma herkese açık filmlere, ürün açıklamalarına ve yerel proje koduna dayanıyor. Ücretli kaynak kodlar incelenmedi.

## Su ve gece güncellemesi

- [Ankola’nın geliştirme notları](https://x.com/chetanankola/status/2132185175371260248) önceki su projelerinden yararlanıldığını ve Three.js ile WebGPU kullanıldığını açıklıyor. [Gönderi altındaki tartışma](https://x.com/chetanankola/status/2132068458120847505) ışık taşmasının dikkat dağıtabildiğini gösteriyor.
- [GDC su simülasyonu sunumu](https://www.gdcvault.com/play/1028829/Advanced-Graphics-Summit-Open-World) ve [Three.js ShaderMaterial belgeleri](https://threejs.org/docs/pages/ShaderMaterial.html) teknik referans olarak incelendi. Silenmare'nin uygulaması bağımsızdır.
- Silenmare'de WebGL 2 üzerinde iki GPU tamponu sırayla yükseklik, dikey hız, köpük ve türbülansı güncelliyor. Yerel alan 144 metre genişliğinde. İki taraftaki su teması ayrı hesaplanıyor. Açık deniz FFT hesapları işlemcide kalıyor. Sabit sarı yansımalar kaldırıldı.
- Chrome kontrolleri için npm test, node tests/clock-test.cjs ve node tests/sea-test.cjs çalıştırılabilir.

## Gece göğü

[David Nash / Astronexus, HYG v4.1](https://github.com/astronexus/HYG-Database/tree/main/hyg) kataloğundan Güneş hariç görünür kadri 6,6 ve altında olan 9.981 yıldız seçildi. `assets/data/hyg-stars.json` dosyası sırasıyla radyan cinsinden sağ açıklık ve dik açıklık, görünür kadir ve B−V renk indisini içerir. Koordinatlar altı ondalığa yuvarlandı. Eksik renk indisleri için 0,5 kullanıldı. Bu veri derlemesi kaynak katalogla aynı [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) lisansı altındadır.

Oyundaki kış göğünde 58° silenmare enlemi ve her açılışta kış aralığından seçilen bir başlangıç açısı kullanılır. Gerçek tarihe veya cihazın konumuna erişilmez. Saat seçimi sırasında yıldızların yönü sabit kalır. Saat akarken gökküre de ilerler. Samanyolu kuşağı, gökada düzlemine göre hesaplanan bir görsel yaklaşımdır.

## Açık deniz ve alacakaranlık kaynakları

- [NASA S-MODE seferi](https://science.nasa.gov/blogs/earth-expeditions/2022/11/03/finding-nature-at-sea-during-nasas-s-mode-field-campaign/) ve [NASA Samanyolu açıklaması](https://science.nasa.gov/svs/the-not-so-milky-milky-way-2/) gece görüşü, ufuk ve sönük yıldızların toplu ışıltısı için incelendi.
- [NWS alacakaranlık evreleri](https://www.weather.gov/lmk/twilight-types) ile [deniz gözlem rehberi](https://www.weather.gov/media/marine/ObservingHandbook1_2010_508_compliant.pdf#page=74) aydınlatma ve bulutların biçimi için örnek alındı. Uzak bulutlarda projenin mevcut Poly Haven Kloofendal HDR göğünden çıkarılan bulut maskesi kullanılır.
- [American Meteor Society](https://www.amsmeteors.org/meteor-showers/meteor-faq/) meteorların düzensiz aralıklarını ve farklı görünen hızlarını tasarlamak için incelendi. Oyunda bu olaylar kısaltılmış zaman ölçeğinde gösterilir.
