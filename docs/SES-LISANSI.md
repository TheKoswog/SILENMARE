# Silenmare — Gök gürültüsü

[Thunder Claps.ogg](https://commons.wikimedia.org/wiki/File:Thunder_Claps.ogg) — Jonathan Hunt, 2016, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

assets/audio/thunder.ogg özgün kayıttır. Oyunda kaydın farklı bölümleri mesafeye göre hız, frekans filtresi, seviye ve stereo yön ayarıyla çalınır. İşlenmiş gök gürültüsü sesleri de CC BY-SA 4.0 lisansına tabidir.

## Deniz, sağanak ve tekne motoru

- [Waves](https://commons.wikimedia.org/wiki/File:Waves.ogg) — Dsw4, kamu malı. Ontario Gölü kıyısından su sesleri.
- [Rain](https://commons.wikimedia.org/wiki/File:Rain.ogg) — ジダネ, kamu malı.
- [WWS Seffleboatengine](https://commons.wikimedia.org/wiki/File:WWS_Seffleboatengine.ogg) — Work With Sounds / Torsten Nilsson, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Seffle tekne motoru.

Kayıtlardan bölümler seçildi, düşük frekanslar filtrelendi, seviyeleri ayarlandı ve döngü noktaları harmanlandı. Oyunda hıza ve hava koşullarına göre işleniyor.

## Fırtına çeşitleri

- [RHumphries — rbh-thunder-storm](https://commons.wikimedia.org/wiki/File:Rhumphries_-_rbh-thunder-storm.ogg) — [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Yedi ayrı çakma kesilip assets/audio/storm-claps.ogg dosyasında birleştirildi.
- [Bidgee — Thunder](https://commons.wikimedia.org/wiki/File:Thunder.ogg) — [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Darwin, Avustralya kaydı assets/audio/darwin.ogg olarak eklendi.

Bu kayıtlardan seçilen seslerin yönü, seviyesi, çalma hızı ve frekansları oyundaki uzaklığa göre değişir.

## Karayel telsiz yayını

Kurgusal İngilizce yardım çağrısı için ElevenLabs ile üç ayrı ses üretildi.

- `studio/sesler/1797369093595-konusma-aa0701d9.mp3` — mürettebatın çağrısı (Eleven v3)
- `studio/sesler/1797369095956-efekt-43ee2691.mp3` — VHF paraziti (Sound Effects v2)
- `studio/sesler/1797369097519-efekt-d1f7fe18.mp3` — kapı darbeleri ve tırmalama (Sound Effects v2)

Oyundaki `assets/audio/karayel.ogg` bu kayıtların frekansları ve sinyal kesintileri yerel olarak düzenlenmiş karışımıdır. Bu üç kayıt ve önceki Türkçe deneme, kullanılan ElevenLabs hesabının lisans koşullarına tabidir. Yukarıdaki saha kayıtlarının açık lisansları bu sesleri kapsamaz.

İkinci sinyaldeki `assets/audio/beacon.ogg` aynı VHF paraziti üzerine yerel olarak oluşturulan iki Mors SOS çağrısı içerir.

Gece yarısı yayını `assets/audio/abyss.ogg` için ElevenLabs Eleven v3 ile İngilizce motor uyarısı üretildi. Kaynak `studio/sesler/1797372569730-konusma-afae3eb4.mp3` aynı hesap lisansına tabidir. Parazit, kısa yankı ve sualtı uğultusu (`assets/audio/underpass.ogg`) yerel olarak işlendi.

Derinlik karşılaşmasında `assets/audio/underpass.ogg` için ElevenLabs Sound Effects v2 ile üretilen `studio/sesler/1797373119639-efekt-73c9a22c.mp3` kullanıldı. Gözcü ve güverte sesleri (`assets/audio/crew-watch.ogg`, `assets/audio/crew-deck.ogg`) Eleven v3 ile üretildi. Kaynaklar `studio/sesler/1797373121235-konusma-036a4969.mp3` ve `studio/sesler/1797373122786-konusma-9994d38f.mp3` aynı hesap lisansına tabidir. Sualtı rezonansı ve güverte yankıları `studio/render-radio.cjs` içinde işlendi.

Geçiş sonrası konuşmaları (`assets/audio/crew-breath.ogg`, `assets/audio/crew-huge.ogg`) Eleven v3 kayıtlarından (`studio/sesler/1797373725737-konusma-03816a84.mp3`, `studio/sesler/1797373727706-konusma-1d9c30e2.mp3`) işlendi. Marş, başarısız deneme ve duruş efektleri (`diesel-*.ogg`) ElevenLabs Sound Effects v2 kaydı `studio/sesler/1797373723757-efekt-8f7fa7c5.mp3` kullanılarak yerel olarak üretildi. Bu kaynaklar da aynı hesap lisansına tabidir.

FFmpeg kuruluysa `node studio/render-radio.cjs` komutu yerel kayıtları yeniden işler. `npm run build` sesleri oyuna dahil eder. Bu işlemler API çağrısı yapmaz.

### Derinlik sinyali ve teknenin altındaki geçiş

`assets/audio/abyss-call.ogg` ve `assets/audio/abyss-voice.ogg` için ElevenLabs Sound Effects v2 ile üç yeni kaynak üretildi. Kayıtlar kullanılan ElevenLabs hesabının lisans koşullarına tabidir.

- `studio/sesler/1797376304183-efekt-86448f10.mp3` — uzaktaki sualtı çağrısı
- `studio/sesler/1797376306457-efekt-afbacbd9.mp3` — hidrofon sinyali ve telsizin açılması
- `studio/sesler/1797376348761-efekt-b82e6de9.mp3` — yakındaki canlının sesi

Karışım ilk sinyalde mevcut VHF parazitini de kullanır. NOAA'nın [deniz memelisi kayıtları](https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-mammals) ses tasarımında dinleme referansı olarak kullanıldı. Oyundaki ses dosyalarına bu kayıtlardan örnek eklenmedi.

Python, NumPy ve FFmpeg kuruluysa `python studio/render-depth.py` ile bu iki efekti tekrar oluşturabilirsiniz. FFmpeg'in tam yolunu ilk argüman olarak verebilirsiniz. Bu işlem ücretli istek göndermez.

## Değişken telsiz paraziti

`studio/sesler/vhf-squelch.mp3` ElevenLabs Sound Effects v2 ile üretildi ve aynı hesabın lisans koşullarına tabidir. İlk 6,55 saniyesinden hazırlanan `assets/audio/vhf-static.ogg` içindeki farklı kesitler her anonsun boşluklarında yerel olarak çalınır.

## Kanca ve zincir

`studio/sesler/windlass.mp3` ve `studio/sesler/seabed.mp3` ElevenLabs Sound Effects v2 ile üretildi. Oyundaki `assets/audio/windlass.ogg` ve `assets/audio/seabed.ogg` sürümleri de aynı hesabın lisans koşullarına tabidir.

## Marş sonrası devir ve yükün batışı

ElevenLabs Sound Effects v2 ile oluşturulan `studio/sesler/diesel-rev.mp3`, `studio/sesler/diesel-catch.mp3` ve `studio/sesler/sinking.mp3` kayıtlarından sırasıyla `assets/audio/diesel-rev.ogg`, `assets/audio/diesel-idle.ogg` ve `assets/audio/sinking.ogg` hazırlandı. Bu kayıtlar da aynı hesabın lisans koşullarına tabidir.

Yüklerin batış sesleri, yukarıda belirtilen kamu malı Waves kaydından gelen su sesi ile `src/ui/immersion.js` ve `src/audio/soundscape.js` içinde yerel olarak üretilen hava cepleri, su basıncı ve gövde titreşimlerinden oluşuyor.

VHF 13 için ElevenLabs Sound Effects v2 ile `studio/sesler/vhf13-maelstrom.mp3`, `studio/sesler/vhf13-breach.mp3`, `studio/sesler/vhf13-coil.mp3`, `studio/sesler/vhf13-strain.mp3` ve `studio/sesler/vhf13-swallow.mp3` üretildi. Kullanılan hesabın lisans koşullarına tabi olan bu efektler yerel olarak işlenip OGG Vorbis biçimine dönüştürüldü. `assets/audio/vhf13-radio.ogg` yaratık ve metal gerilme seslerinin mevcut `assets/audio/vhf-static.ogg` ile filtrelenmiş karışımıdır.

VHF 13 karşılaşmasındaki İngilizce replikler ElevenLabs Eleven v4 ile üretildi ve kullanılan hesabın lisans koşullarına tabidir. Köprüüstü komutu için Eldrin (`studio/sesler/vhf13-snare.mp3`), güvertedeki uyarı ve kurtuluş repliği için Scottish Paisley (`studio/sesler/vhf13-sink.mp3`, `studio/sesler/vhf13-free.mp3`) kullanıldı. `studio/render-vhf13.py` bu kayıtlara gemi anons sistemi, güverte yansımaları ve yakın mikrofon işlemlerini uygular. Oyundaki çıkışlar `assets/audio/vhf13-crew-snare.ogg`, `assets/audio/vhf13-crew-sink.ogg` ve `assets/audio/vhf13-crew-free.ogg` dosyalarıdır.

VHF 13 için sözsüz gerilim müziği ElevenLabs Music v2 ile üretildi. Kaynak kayıt `studio/sesler/vhf13-score.mp3` kullanılan hesabın lisans koşullarına tabidir. `studio/render-vhf13.py` yaylıları yerel olarak sentezler, kayda ekler, frekansları dengeler ve 8,36 ile 16,36 saniye arasındaki bölümü döngüye hazırlar. Oyundaki `assets/audio/vhf13-score.ogg` dosyasının son bölümü kaçış ve yutulmada farklı hızlarda çalar. Referans videodan ses alınmadı.

`assets/audio/bow-breakers.ogg` için ElevenLabs Sound Effects v2 ile üretilen gemi pruvasına çarpan dalgalar kullanıldı. `assets/audio/vhf13-maelstrom.ogg` bu su seslerini, su altı basıncını ve yukarıdaki Waves kaydını içerir. `assets/audio/vhf13-breach.ogg`, `assets/audio/vhf13-coil.ogg` ve `assets/audio/vhf13-swallow.ogg` için aynı modelden gelen su, basınç ve gövde sesleri mevcut kayıtlarla karıştırıldı. ElevenLabs kaynakları kullanılan hesabın lisans koşullarına tabidir.

Kolun sarılma (`assets/audio/vhf13-wrap.ogg`), yük altında gerilme (`assets/audio/vhf13-tension.ogg`) ve ayrılma (`assets/audio/vhf13-peel.ogg`) sesleri yerel olarak hazırlandı. Vantuz ve gövde titreşimleri için sentezlenen basınç darbeleri ve metal rezonansları, mevcut dalga, sualtı, gövde darbesi ve gerilme kayıtlarıyla birleştirildi. Bu kayıtlarda kullanılan kaynakların yukarıdaki lisans koşulları geçerlidir.

## Yük vinci ve kaçak yolcular

`studio/sesler/deck-winch.mp3` ElevenLabs Sound Effects v2 ile üretildi. `studio/sesler/watch-find.mp3` ve `studio/sesler/deck-find.mp3` İngilizce mürettebat kayıtları Eleven v3 ile oluşturuldu. Oyundaki aynı adlı OGG dosyaları yerel olarak işlendi. Bu üç kayıt da kullanılan hesabın lisans koşullarına tabidir.

`assets/audio/hold-voice.ogg` sağlıkçı repliği ElevenLabs Eleven v4 ile Sarah sesi kullanılarak, `assets/audio/hold-dread.ogg` gerilim efekti ElevenLabs Sound Effects v2 ile üretildi. Her iki kayıt da yerel olarak Vorbis biçimine dönüştürüldü ve kullanılan hesabın lisans koşullarına tabidir.

`assets/audio/skill-wind.ogg` ve `assets/audio/skill-unlock.ogg` ElevenLabs Sound Effects v2 ile bu oyun için üretildi. Kurma mekanizması döngüye uyarlandı, mandal ve kısa çınlama birleştirildi. OGG Vorbis sürümleri kullanılan hesabın lisans koşullarına tabidir.

## Yük çarpışmaları

`studio/sesler/impact-crate.mp3`, `studio/sesler/impact-drum.mp3` ve `studio/sesler/impact-container.mp3` ElevenLabs Sound Effects v2 ile bu oyun için üretildi. Ses düzeyleri ayarlanıp aynı adlarla mono OGG Vorbis biçimine dönüştürüldü. Bu efektler kullanılan hesabın lisans koşullarına tabidir.

## Mürettebat menüsü

Parşömen sesi `studio/sesler/crew-parchment.mp3` ElevenLabs Sound Effects v2 ile üretildi. Oyun için `assets/audio/crew-parchment.ogg` biçimine dönüştürüldü. Kayıt, kullanılan hesabın lisans koşullarına tabidir.

## OSWO telsizi ve yük bildirimi

`assets/audio/oswo-briefing.ogg` için Voss’un İngilizce konuşması ElevenLabs ile, telsizin açılış ve kapanış efektleri ElevenLabs Sound Effects v2 ile üretildi. `studio/render-briefing.py`, `studio/sesler/voss-warning.wav` kaydını `studio/sesler/oswo-vhf-open.mp3` ve `studio/sesler/oswo-vhf-close.mp3` efektleriyle birleştirir. Eşya toplama sesi için `src/audio/soundscape.js` mevcut `assets/audio/impact-crate.ogg` ve `assets/audio/deck-winch.ogg` kayıtlarından kısa parçaları Web Audio ile üretilen seslerle birleştirir. Kaçış halkasında `assets/audio/impact-drum.ogg` ve `assets/audio/impact-container.ogg` kayıtlarından kısa parçalar kullanılır.

## Kaptanın görev yanıtı

`assets/audio/oswo-assignment.ogg` için `assets/audio/crew-parchment.ogg` ile ElevenLabs kaydı `studio/sesler/captain-threats.mp3` birleştirildi. Replik 0,91 saniye sonra başlar. ElevenLabs üzerindeki ses ve üretim, kullanılan hesabın lisans koşullarına tabidir.

| Karakter | Ses | Ses kimliği | Model | Üretim kimliği |
|---|---|---|---|---|
| Kaptan | J Thomas · Warm, Raspy & Real | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `ig7xA3K9dRMML9tI6ajC` |
| Kaptan · 10. konteyner | J Thomas · Warm, Raspy & Real | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `abO6OXtt3xnFYgvd3nSJ` |
| Başkan · 10. konteyner | Jacob L. · Villain, Horror, Cinematic | `1aPDmPEYltTp3yDMQLiT` | `eleven_v4` | `olUWkGktav6SbBeO1X5E` |

`studio/render-briefing.py <ffmpeg> --ten` ile `studio/sesler/voss-ten.mp3` ve `studio/sesler/captain-ten.mp3` kaynaklarından `assets/audio/oswo-ten.ogg` ve `assets/audio/captain-ten.ogg` üretilir. Başkan için aynı VHF açılış ve kapanış kayıtları kullanılır.

Ambar kapağı için `src/audio/soundscape.js` içinde Web Audio ile üretilen sesler ve `assets/audio/impact-drum.ogg`, `assets/audio/deck-winch.ogg`, `assets/audio/impact-crate.ogg` kayıtlarından kısa parçalar kullanılır.


## Köprüüstü iklimlendirmesi

Kaptanın İngilizce tepkileri mevcut J Thomas sesiyle ElevenLabs üzerinde üretildi. Kayıtlar kullanılan hesabın lisans koşullarına tabidir. Kaynaklar `studio/sesler`, oyuna gömülen 44,1 kHz mono Vorbis kayıtları `assets/audio` altındadır.

| Replik | Kayıt | Ses kimliği | Model | Üretim kimliği |
|---|---|---|---|---|
| It's getting hot in here. | `captain-hot.ogg` | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `CIXC7b2AlrVHnSWVDUZK` |
| Brr… It's freezing in here. | `captain-cold.ogg` | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `9gnkDuQLVCdFaGRFhf5z` |

`src/audio/bridge-sound.js` fanın hava akışını, fincanın altlıkla temasını ve sıcaklığa bağlı nefes efektini Web Audio ile üretir.

## Kaptanın dinlenmesi

Kaptanın iki repliği ve sözsüz uyku sesleri ElevenLabs ile üretildi. Kullanılan hesabın lisans koşulları geçerlidir. [Ses işleme betiği](../studio/render-rest.py) kaynakları [stüdyo klasöründen](../studio/sesler/) okur. `python studio/render-rest.py ffmpeg` komutu NumPy ve libvorbis destekli FFmpeg kullanarak 44,1 kHz mono oyun kayıtlarını üretir.

| Kaynak | Model | Üretim kimliği | Oyun kaydı |
|---|---|---|---|
| captain-rest.mp3 · I need to get some sleep. | J Thomas · eleven_v4 | `0tAhXHmMJM8fDnxhcIO8` | [captain-rest.ogg](../assets/audio/captain-rest.ogg) |
| captain-wake.mp3 · Alright. Back to the helm. | J Thomas · eleven_v4 | `Vcuk7WNdOyEL0Ir9ooXg` | [captain-wake.ogg](../assets/audio/captain-wake.ogg) |
| sleep-breath-a.mp3 | eleven_text_to_sound_v2 | `6UZAyJpbAGkVImCKpQyu` | [sleep-breath.ogg](../assets/audio/sleep-breath.ogg) ve [wake-breath.ogg](../assets/audio/wake-breath.ogg) |
| sleep-breath-b.mp3 | eleven_text_to_sound_v2 | `eStHwpUUdgAkdJLCQipJ` | [sleep-breath.ogg](../assets/audio/sleep-breath.ogg) |

İki konuşmada da kaptanın `f5gk6ENs9vgDBvfkTj7e` kimlikli sesi kullanılır. Uyku için iki ayrı kayıttan dört soluk seçilir. Kısa uyanma soluğu, acil uyarılarda kaptanın olağan repliğinin yerini alır.


## Köprüüstü kahvesi

`studio/sesler/coffee-sip.mp3` yudum efekti ElevenLabs Sound Effects v2 (`eleven_text_to_sound_v2`, üretim `bAZ9EKi7XQ6pUWI9Ct4c`) ile oluşturuldu. Oyun kopyası `assets/audio/coffee-sip.ogg` 44,1 kHz mono Vorbis biçimindedir. Kullanılan hesabın lisans koşulları geçerlidir.


Aynı model ve lisans koşullarıyla üretilen diğer üç kayıt da `studio/sesler` altında MP3, `assets/audio` altında OGG olarak saklanır.

| Kayıt | ElevenLabs üretim kimliği |
|---|---|
| `coffee-sip-2` | `jHHM8da7Pa2w3uBFEwXc` |
| `coffee-sip-3` | `q9uCwZM3GWxaUeiEtWBJ` |
| `coffee-sip-4` | `xGTXvsKJHvMRA5gaABGi` |

## Gazete arşivi

Açma ve kapatma sesinin kazanç katsayısı 0,70, kısa sayfa geçişinin en yüksek katsayısı 0,48. Yeni bir geçiş önceki sesi söndürür.

## Kestrel 09

ElevenLabs ile üretilen Türkçe kaptan kaydı için Burak, komutan için Seyfullah Kartal kullanıldı. İngilizce kayıtlarda kaptan için J Thomas, komutan için The Doc kullanıldı. `assets/audio/kestrel-{captain,hail,order}` kayıtlarında Türkçe sürümler `-tr.ogg`, İngilizce sürümler `.ogg` ile biter. Komutanın replikleri Eleven v4 ile üretildi, ardından frekans dengesi ve dinamik aralık düzenlendi. Telsiz açma ve kapama sesleri yerel olarak sentezlendi.

`kestrel-orbit.ogg` ile `kestrel-pressure.ogg` ElevenLabs Sound Effects v2 kaynakları, sentezlenmiş hava akışı ve metal rezonansı kullanılarak oluşturuldu. Türkçe ve İngilizce ön dinlemeler `artifacts/audio/kestrel-preview-{tr,en}.mp3` dosyalarındadır. Referans videodan ses alınmadı.

`kestrel-score.ogg` için ElevenLabs Music v2 ile 18 saniyelik enstrümantal müzik üretildi. Giriş bölümü kamera hareketleriyle uyumlu olacak şekilde uzatıldı. `kestrel-hatch.ogg` ve `kestrel-sink.ogg` kayıtlarında ElevenLabs Sound Effects v2 ile üretilen kapak ve dalga sesleri, oyundaki `hull-hit` ve `vhf13-strain` katmanlarıyla birleştirildi. `kestrel-climb.ogg` ve `kestrel-impact.ogg` için ElevenLabs Sound Effects v2 kayıtları kullanıldı. Çarpmada önceki metal darbesi de duyulur. `artifacts/audio/kestrel-preview-tr.mp3` konuşma, müzik ve efektleri ortam seslerinden ayrı dinlemek için hazırlanmış bir ön izlemedir.
