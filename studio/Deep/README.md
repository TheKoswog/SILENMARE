# OSWO · Leviathan

Animasyon için [Undertow.blend](Undertow.blend), tek başına modeli incelemek için [Leviathan-Abyss.blend](Leviathan-Abyss.blend) açılır. [Tüm gövde](../../media/screenshots/Development/leviathan-blender.jpg) ve [gözlerin yakın görünümü](../../media/screenshots/Development/leviathan-gozler.jpg) model ayrıntılarını gösterir.

## VHF 13 sahnesi

`Undertow.blend` kavrama pozunda açılır. Zaman çizgisinde **Shift + Sol Ok** ile başa dönüp **Boşluk** ile oynatabilirsin. Sahne 30 kare/sn hızında 13,6 saniyedir. Omurga altından geçiş 50. karede, girdap 109. karede, yükseliş 139. karede ve suyun yarılması 186. karede işaretlidir. 259. karede orta kolun sarılma hareketi başlar.

Girdap sekiz şekil anahtarı ve dönen bir yüzeyle kurulur. `breach.py` yüzeyde iki metrede bir derinlik ve kabarma ölçer. Baş, gemi ve kavrama hareketlerini saniyede on kez örnekleyip bu ölçümlerle birlikte `assets/data/deep/tides.json` dosyasına yazar. Oyunda `src/encounters/vortex.js` aynı kesitleri hem suyun hem geminin yüksekliği için kullanır. Akıntı yönü, köpük ve damlalar oyun sırasında hesaplanır.

Blender sahnesi orta kol için örnek bir sarılma gösterir. Oyunda 8,6 saniye sonra oyuncu dümeni alır. Üç kolun izleyeceği yol ve kavrama anı manevraya bağlıdır. [Su altı geçişi](../../media/screenshots/Development/vhf13-gecis.jpg), [girdap](../../media/screenshots/Development/vhf13-girdap.jpg), [yükseliş](../../media/screenshots/Development/vhf13-yukselis.jpg) ve [kavrama](../../media/screenshots/Development/vhf13-kavrama.jpg) oyun içi görünümlerdir.

## Blender ve oyun

`Leviathan-Abyss.blend` modelin sabit pozunu malzeme önizlemesinde açar. F12 stüdyo ışıklarıyla tüm gövdeyi gösterir. Dokuz kolun ayrı ayrı düzenlenebilen birer ağı ve ortak vantuz geometrisi vardır. Gözlerin dış çeperi başın yüzeyindeki açıklıklara bağlanır. İki geniş göğüs yüzgeci kolların altından başlar. Sırt yüzgeci ve kuyruk lopları gövdenin incelen bölümünü izler.

- `sculpt.py` ağı Blender içinde oluşturur. `assets/data/deep/leviathan.bin` sıralı kesitleri, üçgenleri, renkleri, doku koordinatlarını, omurga konumlarını ve yüzgeç bağlantılarını saklar. `src/encounters/rest.js` yüklerken kesit sayısını doğrular. Çene menteşeleri ve deri bağlantıları için tekrarlı kenar noktaları korunur.
- `dermis.py` Blender gürültü fonksiyonlarıyla kesintisiz bir doku üretir. 384 × 384 doğrusal verinin kırmızı kanalı pigmenti, yeşili yüzey yüksekliğini, mavisi pürüzlülüğü taşır. Harita Blender içine paketlenir ve `assets/data/deep/dermis.bin` olarak oyuna gömülür. Blender ve Three.js aynı maskeleri kendi ışıklandırmalarında kullanır.
- `src/encounters/leviathan.js` kolları geminin o anki konumuna göre büker. Kuyruk ve yüzgeçler aynı 57 eklemden hareket alır. Ana gözler ile daha küçük yan gözler kısa bir arayla kırpılır.

## RepoDeck araştırması

[RepoDeck](https://repodeck.harmoniousapex8.chatgpt.site/) listesindeki ilgili kaynakları görevlerine göre ayırdım. Depolardan betik çalıştırmadım. Bu modelin üretim kodu bu klasördedir.

| Kaynak | Model için karar |
| --- | --- |
| [EL4CTEO · Blender PBR Materials](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-pbr-materials/SKILL.md) | Renk, kabartı ve yüzey parlaklığı ayrı kontrol ediliyor. İnce gözeneklerle geniş ıslak bölgeler farklı ölçeklerde. Sayısal maskeler Non-Color olarak okunuyor. |
| [Arjun988 · Blender Skills](https://github.com/arjun988/blender-skills) | Yaratık anatomisi, malzeme ve oyun motoruna aktarım bölümlerini değerlendirdim. Kol kökleri, göğüs yüzgeçleri ve kuyruğun bükülme çizgisi aynı gövdeyi izliyor. |
| [Majid Manzarpour · Blender Game Skills](https://github.com/majidmanzarpour/blender-game-skills/tree/main/skills/blender-image-to-3d) | Tam siluet, göz çevresinin yakın planı ve oyun kamerasını ayrı kontrol ettim. Bağlantılar ayrıca sayısal olarak test ediliyor. |
| [Blender](https://github.com/blender/blender) ve [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) | RepoDeck’teki iki ahujasid bağlantısı aynı projeye yöneliyor. Açık sahneleri korumak için yerel Blender 5.3.1 ile ayrı bir süreç kullandım. |

Pigment dağılımı için [MBARI’nin açık deniz ahtapotu gözlemini](https://www.mbari.org/animal/midwater-octopus/), ıslak katmanın ışık tepkisi için [Blender Principled BSDF kılavuzunu](https://docs.blender.org/manual/en/5.4/render/shader_nodes/shader/principled.html) referans aldım. Dört göz, dokuz kol ve yılan biçimli kuyruk bu oyuna özgü tasarım kararlarıdır.

## Yeniden üretim

Proje kökünde ilk komut `Leviathan-Abyss.blend` ve iki veri dosyasını yeniden yazar. İkincisi bu modelle `assets/models/mariner.glb` dosyasını kullanarak `Undertow.blend` ile `assets/data/deep/tides.json` dosyalarını üretir. Blender’da elle yaptığın düzenlemeleri korumak için önce ayrı bir adla kaydet. Yalnızca animasyonu üretmek için ikinci komuttan başlayabilirsin.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Deep/sculpt.py
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 studio/Deep/Leviathan-Abyss.blend -P studio/Deep/breach.py
npm.cmd run build
node tests/vortex-test.cjs
node tests/bridge-test.cjs
node tests/chart-test.cjs
```
