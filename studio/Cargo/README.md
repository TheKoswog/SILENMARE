# B-650 · OSWO yükleri

[Blender sahnesi](OSWO-Cargo.blend) · [GLB](OSWO-Cargo.glb) · [Konteynerler](Containers.jpg) · [Variller ve kasalar](Cases.jpg) · [Oyunda dene](../../tests/pages/Vinc-Testi.html)

Blender sahnesinde her yük, metre cinsinden ve kendi merkezinde düzenlenebilen ayrı bir nesnedir. İlk üç koleksiyon yükleri, dördüncü koleksiyon ışıkları, zemini ve iki kamerayı içerir. GLB yalnızca on yükü ve ortak dokuyu taşır. Nesneler oyun için merkezleri çakışacak şekilde dışa aktarılır. Yan yana incelemek için Blender sahnesini açın.

| Tür | Blender adı | Ayırt edici özellik |
| --- | --- | --- |
| Konteyner | Dry20 | Kiremit kırmızısı oluklu sac ve dört kilit çubuğu |
| Konteyner | Tarp40 | Uzun gövde, gergiler ve kuşgözlü branda |
| Konteyner | Cold20 | Yalıtımlı beyaz gövde, çift fan ve panjurlar |
| Konteyner | Tank20 | Sarı kafes, basınçlı tank ve bakım platformu |
| Varil | Fuel | Kırmızı çelik gövde ve yağ etiketi |
| Varil | Water | Mavi polimer gövde ve gömme tutamak |
| Varil | Overpack | Zeytin yeşili gövde ve kelepçeli kapak |
| Kasa | Pine | Ahşap çıtalar, halat kulplar ve metal şeritler |
| Kasa | Spares | Takviyeli yedek parça sandığı |
| Kasa | Rescue | Turuncu koruyucu gövde ve beyaz ilk yardım işareti |

Model seçimi görseldir. Ganimeti, görev sayacını ve belgeleri mevcut oyun kuralları belirler. OSWO amblemi ve dile göre değişen baskılar ikinci UV katmanı üzerinden oyunda eklenir.

## Yeniden üretim

Proje kökünde PowerShell kullanın. Blender 5.3 ile çalışan betik, kaynaklardan modeli yeniden oluşturur ve aynı adlı çıktıları yeniler. Blender'da elle yapılan değişikliklerin sonraki üretimlerde korunması için ilgili kaynak betiğine de işlenmesi gerekir. Doku hazırdır. Yalnızca dokuyu değiştirecekseniz önce NumPy ve Pillow ile `python studio/Cargo/Source/atlas.py` çalıştırın.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Cargo/Source/build.py -- --render
npm.cmd run build
node tests/cargo-variants-test.cjs
node tests/cargo-test.cjs
node tests/haul-test.cjs
node tests/loot-test.cjs
```

`--render` iki katalog görselini de yeniler. Betik `OSWO-Cargo.glb` dosyasını sıkıştırıp proje köküne `assets/models/cargo.glb.gz` olarak yazar. Derleme bu veriyi `dist/game.js` paketine gömer. Normal sefer ve iki deneme sayfası sunucusuz açılır.
