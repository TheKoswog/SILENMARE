# SILENMARE

A maritime survival horror game for the browser. Captain the OSWO Mariner, recover containers from the company's lost ships and watch the radar for storms. The radio may be your first warning of trouble below the hull.

[Play the public alpha](https://silenmare.harmoniousapex8.chatgpt.site/) · [Game source](src/) · [Blender projects](studio/) · [Audio credits](docs/SES-LISANSI.md)

![OSWO Mariner at sunset](media/screenshots/Cinematic/01-Golden-Hour.jpg)

## Play offline

Download the [main branch ZIP](https://github.com/TheKoswog/SILENMARE/archive/refs/heads/main.zip), extract it and open **index.html** in desktop Chrome with WebGL 2 enabled. Keep the directory structure intact. Choose your name and flag, then hold the start button. The bundled game works without an API key. The global leaderboard is online only.

**Türkçe** · ZIP dosyasını bir klasöre çıkarıp **index.html** dosyasını Chrome ile aç. Sağ üstten TR seç. Kaptan adını ve bayrağını seçtikten sonra başlat düğmesini basılı tut. Çevrimdışı oynarken küresel sıralama kullanılamaz.

## Build from source

Use Node.js 24 and npm. The browser tests also need Google Chrome.

```sh
git clone https://github.com/TheKoswog/SILENMARE.git
cd SILENMARE
npm ci
npm run build
npm test
```

Edit the modules in [src](src/) and rebuild to update the bundled [dist/game.js](dist/game.js). Reload the local HTML file after rebuilding.

| Area | Source |
| --- | --- |
| Boot and game loop | [Menu](src/launch.js), [simulation](src/main.js), [styles](src/styles/) |
| At sea | [Ocean](src/sea/), [weather](src/weather/), [ship](src/ship/), [deck](src/deck/) |
| Systems | [Cargo](src/cargo/), [encounters](src/encounters/), [gameplay](src/gameplay/), [audio](src/audio/), [UI](src/ui/) |
| Game assets | [Models](assets/models/), [sounds](assets/audio/), [sky maps](assets/sky/), [simulation data](assets/data/) |
| Art pipeline | [Mariner](studio/Mariner-34/), [bridge](studio/Bridge/), [cargo](studio/Cargo/), [deck](studio/Deck/), [Sagroot](studio/Deep/), [Kestrel](studio/Kestrel/) |
| Experiments | [Ocean trial](Deniz-Testi/), [preview tools](tools/preview/), [test suite](tests/) |

The art tools include Blender scenes and Python scripts. Some render scripts use Windows fonts. The optional voice studio uses a locally configured ElevenLabs account. Keep keys in a private environment file. Normal builds use the audio already included in the project.

## Web build and leaderboard

`npm run build:web` generates a web client and Worker in `sites/silenmare/dist/`. Run `npm run test:web` after building it. The web build targets the original public hostname. For a local preview, run `node tools/build-web.cjs --preview` and serve `artifacts/web-preview/client` on `127.0.0.1`.

For independent hosting, configure your own hostname in [build-web.cjs](tools/build-web.cjs) and supply your own deployment settings. The [leaderboard Worker](tools/leaderboard.mjs) expects an ASSETS binding and a D1 database named DB. Initialize a new database with the [SQL migration](sites/silenmare/drizzle/0000_glorious_killer_shrike.sql). No live records or deployment credentials are included.

![The ship in a storm](media/screenshots/Cinematic/02-Lightning.jpg)

## Licensing

The original game code is distributed under the [ISC license](LICENSE). The code license does not grant separate rights to the SILENMARE branding, artwork, audio, voice performances or other media. See the [third-party notices](THIRD_PARTY_NOTICES.txt), [recording credits and terms](docs/SES-LISANSI.md), [flag license](assets/flags/LICENSE), [hand model license](assets/models/hands/LICENSE.txt) and [Cinzel license](assets/fonts/Cinzel-OFL.txt). The sky maps and studio lighting include Poly Haven HDRIs. Check the terms for each asset before reusing it separately.
