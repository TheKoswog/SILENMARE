<div align="center">

# SILENMARE

**A maritime survival horror game for the browser**

### [▶ PLAY THE FREE ALPHA](https://silenmare.harmoniousapex8.chatgpt.site/)  ·  [TRAILER](#night-watch)  ·  [32 IMAGES](media/README.md)

[![Night Watch · A night crossing, the bridge, cargo recovery and a missile launch](media/video/Night-Watch.gif)](https://raw.githubusercontent.com/TheKoswog/SILENMARE/main/media/video/Night-Watch.mp4)

[**https://silenmare.harmoniousapex8.chatgpt.site/**](https://silenmare.harmoniousapex8.chatgpt.site/)

</div>

Six OSWO ships have gone silent in sector B-650. You command the **Mariner**. Find the missing ships, recover their classified cargo and listen carefully when the radio comes alive.

## Night Watch

[**▶ Night Watch · Official trailer · 1:04**](https://raw.githubusercontent.com/TheKoswog/SILENMARE/main/media/video/Night-Watch.mp4) &nbsp; · &nbsp; [**▶ Gameplay · 1:00**](https://raw.githubusercontent.com/TheKoswog/SILENMARE/main/media/video/Gameplay.mp4) &nbsp; · &nbsp; [English captions](media/video/Gameplay.srt)

[![Gameplay preview with salvage, the upgrade tree and a close encounter](media/video/Gameplay.gif)](https://raw.githubusercontent.com/TheKoswog/SILENMARE/main/media/video/Gameplay.mp4)

Both videos include sound. If your browser downloads the MP4, open it in your video player. The gameplay recording shows an earlier version of the interface.

## Your first assignment

**Answer the call.** Select Severin Voss on the left to hear the briefing. Your orders are to recover **50 containers**. Once the briefing ends, you have **10 real minutes** to find the next one. Each recovered container resets the clock to 10:00.

| Listen to President Voss describe the missing fleet | Start the 50-container assignment |
| --- | --- |
| [![Listen to President Voss describe the missing fleet](media/screenshots/Voyage/Briefing.jpg)](media/screenshots/Voyage/Briefing.jpg) | [![Start the 50-container assignment](media/screenshots/Voyage/Mission.jpg)](media/screenshots/Voyage/Mission.jpg) |

**Bring the cargo aboard.** Approach the marked container, enter its recovery circle and follow the winch prompt. Check the hold before you take on more cargo. Press **G** to inspect the upgrades you can afford with recovered supplies.

| Bring the hook over the load | Choose an upgrade for the next run |
| --- | --- |
| [![Bring the hook over the load](media/screenshots/Voyage/Hoist.jpg)](media/screenshots/Voyage/Hoist.jpg) | [![Choose an upgrade for the next run](media/screenshots/Voyage/Upgrades.jpg)](media/screenshots/Voyage/Upgrades.jpg) |

**Read the weather.** Compare the chart with the bridge radar. Heavy rain can hide the next container. A transmission on VHF 13 can put the whole voyage at risk.

| Track the storm front on radar | Compare the rain layer with the seabed contours |
| --- | --- |
| [![Track the storm front on radar](media/screenshots/Voyage/Radar.jpg)](media/screenshots/Voyage/Radar.jpg) | [![Compare the rain layer with the seabed contours](media/screenshots/Voyage/Weather.png)](media/screenshots/Voyage/Weather.png) |

**Keep your distance.** Vanta Maritime patrols these waters. Stay beyond **230 metres** from Kestrel 09 and keep an eye on the water below your keel.

| Kestrel 09 on patrol | A shadow crosses the keel |
| --- | --- |
| [![Kestrel 09 on patrol](media/screenshots/Voyage/Kestrel.jpg)](media/screenshots/Voyage/Kestrel.jpg) | [![A shadow crosses the keel](media/screenshots/Voyage/Shadow.jpg)](media/screenshots/Voyage/Shadow.jpg) |

[**Explore all 32 images**](media/README.md) · [Game source](src/) · [Blender projects](studio/) · [Audio credits](docs/AUDIO-CREDITS.md)

## Play offline

Download the [main branch ZIP](https://github.com/TheKoswog/SILENMARE/archive/refs/heads/main.zip), extract it and open **index.html** in desktop Chrome with WebGL 2 enabled. Keep the directory structure intact. Choose your name and flag, then hold the start button. The bundled game works without an API key. English is the default language. Turkish is available from the menu. The global leaderboard is online only.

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
| Experiments | [Ocean trial](Ocean-Trial/), [preview tools](tools/preview/), [test suite](tests/) |

The art tools include Blender scenes and Python scripts. Some render scripts use Windows fonts. The optional voice studio uses a locally configured ElevenLabs account. Keep keys in a private environment file. Normal builds use the audio already included in the project.

## Web build and leaderboard

`npm run build:web` generates a web client and Worker in `sites/silenmare/dist/`. Run `npm run test:web` after building it. The web build targets the original public hostname. For a local preview, run `node tools/build-web.cjs --preview` and serve `artifacts/web-preview/client` on `127.0.0.1`.

For independent hosting, configure your own hostname in [build-web.cjs](tools/build-web.cjs) and supply your own deployment settings. The [leaderboard Worker](tools/leaderboard.mjs) expects an ASSETS binding and a D1 database named DB. Initialize a new database with the [SQL migration](sites/silenmare/drizzle/0000_glorious_killer_shrike.sql). No live records or deployment credentials are included.

## Licensing

The original game code is distributed under the [ISC license](LICENSE). The code license does not grant separate rights to the SILENMARE branding, artwork, audio, voice performances or other media. See the [third-party notices](THIRD_PARTY_NOTICES.txt), [recording credits and terms](docs/AUDIO-CREDITS.md), [flag license](assets/flags/LICENSE), [hand model license](assets/models/hands/LICENSE.txt) and [Cinzel license](assets/fonts/Cinzel-OFL.txt). The sky maps and studio lighting include Poly Haven HDRIs. Check the terms for each asset before reusing it separately.
