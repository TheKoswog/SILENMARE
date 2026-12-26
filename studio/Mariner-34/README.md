# OSWO Mariner · B-650

34 metre sınıfı bir kıyı yük ve kurtarma gemisi. Tekne formu ile ambar ve köşk yerleşiminde SEA projesinin `src/ship/hull-profile.js` ve `src/deck/deck-layout.js` dosyalarındaki ölçüler esas alındı. Tasarım oyun ve görselleştirme amaçlıdır.

| Dosya | Kullanım |
| --- | --- |
| [OSWO-Mariner.blend](OSWO-Mariner.blend) | Düzenlenebilir ana model. A ile D arasındaki kameralar stüdyo çekimi içindir. |
| [B-650.blend](B-650.blend) | Ayrı açık deniz sahnesi. E ile H arasındaki kameralar deniz çekimi içindir. Deniz ve köpük tek kare için üretildi. |
| [OSWO-Mariner-Web.glb](OSWO-Mariner-Web.glb) | Birleşik sabit parçalar ve ayrı hareket eksenleri. 131.554 üçgen, 15 ağ ve 80 çizim grubu. |
| [OSWO-Mariner.glb](OSWO-Mariner.glb) | Ayrıntılı aktarım. 249.346 üçgen, 176 ağ ve 279 çizim grubu. |

[Deniz](Mariner-E.png) · [Kıçtan](Mariner-F.png) · [Güverte](Mariner-G.png) · [Tam gövde](Mariner-A.png) · [Pervane ve dümen](Mariner-C.png) · [Köşk](Mariner-D.png)

## SEA oyun sürümü

[Oyunu aç](../../index.html) · [Oyun içi görünüm](In-Game.jpg) · [Oyun modeli](../../assets/models/mariner.glb)

Oyun için ayrı üretilen model 130.530 üçgen içerir. `src/ship/mariner.js` gövdeyi yerleştirir, pervane, dümen ve radarı hareket ettirir. `src/ship/shipyard.js` vinç hidroliğini ve gergileri, `src/ship/chain.js` kanca ile halatları yönetir. Silecekler, ışıklar, demir ve duman oyunda eklenir. Geminin ölçüleri ve baş kapağı yüksekliği `src/ship/hull-profile.js` ve `src/deck/deck-layout.js` ile uyumludur.

Oyun modelini yenilemek için SEA klasöründe şu komutları çalıştırın. Kaynak, `Source` klasöründeki Blender betikleridir. Stüdyo dosyasında elle yapılan değişiklikleri bu betiklere de uygulayın.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Mariner-34/Source/build.py -- --game
npm.cmd run build
npm.cmd test
node tests/vessel-test.cjs
```

Derleme modeli `dist/game.js` içine gömer. Oyun, `index.html` dosyasından sunucusuz açılır. `--game` ile üretim, stüdyo dosyalarını ve ayrı deniz sahnesini korur.

## Düzenleme

Blender 5.3.1 ile oluşturuldu. Her iki Blender dosyasında tüm dokular gömülüdür. Deniz, stüdyo, ışıklar ve kameralar GLB dosyalarının dışında tutuldu. Yüzey kabartması Blender malzemelerine özgüdür. GLB dosyaları taban rengi haritalarını, metalikliği, pürüzlülüğü ve ışık yayan malzemeleri taşır.

Bir birim bir metredir. Blender'da dikey Z ve gemi başı −X yönündedir. GLB dosyalarında dikey +Y ve baş −Z yönündedir. Baş yaklaşık −24, kıç +10 metrededir. Su düzlemi Y = 0 kabul edilir. Usturmaçalar ve donanım dahil genişlik 6,80 m, ana gövde genişliği 6 m'dir. Kök düğümün eksen dönüşünü koruyun.

`Crane slew`, `Luffing jib`, `Hook`, `Propeller`, `Rudder`, `Radar` ve sekiz `Hatch` grubu için mekanik dönme noktaları tanımlandı. Stüdyo aktarımlarında bu parçalar sabittir. Oyun sürümündeki hareketleri ve çarpışmaları SEA hesaplar.

## Üretim ve denetim

`Source` klasöründe üretim kodu bulunur. Ayrı bir çalışma klasörüne kopyalayıp komutları orada çalıştırın. Üretim betikleri aynı adlı çıktıları yeniler. Windows yazı tipleri Bahnschrift ve Consolas Bold kullanıldı. Metinler teslim edilen dosyalarda geometriye dönüştürüldü.

```powershell
$blender = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
& $blender -b --factory-startup --python-exit-code 1 -P build.py
& $blender -b OSWO-Mariner.blend --python-exit-code 1 -P web.py
& $blender -b OSWO-Mariner.blend --python-exit-code 1 -P sea.py
& $blender -b B-650.blend --python-exit-code 1 -P render.py -- E 2400 32 Mariner
& $blender -b --factory-startup --python-exit-code 1 -P audit.py -- OSWO-Mariner-Web.glb
```

`Source/check.py` Trimesh ve NumPy ile ölçeği ve eksenleri kontrol eder. İki GLB, Blender'a tekrar alınarak render edildi. Khronos glTF Validator iki dosyada da sıfır hata ve sıfır uyarı bildirdi.

## RepoDeck incelemesi

[RepoDeck](https://repodeck.harmoniousapex8.chatgpt.site/) kataloğundaki 84 kayıttan modelleme ve teslim için incelenen başlıca araçlar aşağıda. Gemi geometrisi bu proje için Blender Python ile üretildi.

- [EL4CTEO / blender-skills](https://github.com/EL4CTEO/blender-skills) ve [arjun988 / blender-skills](https://github.com/arjun988/blender-skills) modelleme, malzeme ve dışa aktarım aşamalarını planlamada referans oldu.
- [blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills) ölçek ve yeniden içe aktarma denetimleri için incelendi. Oyunun gerçek ölçüleriyle karşılaştırma yapıldı.
- [mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) incelendi. Canlı sahne, zaten bağlı olan Blender MCP ile açıldı.
- [Trimesh](https://github.com/mikedh/trimesh) GLB doğrulamasında kullanıldı. [TripoSR](https://github.com/VAST-AI-Research/TripoSR), [Tripo Bridge](https://www.tripo3d.ai/integrations/blender) ve [Tripo API](https://developers.tripo3d.ai/en) seçenekleri değerlendirildi. Tripo kredisi harcanmadı.

Deniz sahnesinin çevre ışığı [Poly Haven Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) kaynağından, stüdyo ışığı Blender ile gelen sunset.exr dosyasından alındı. Çevre ışıkları [CC0](https://polyhaven.com/license) lisanslıdır.
