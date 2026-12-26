# SILENMARE · Audio credits

## Field recordings

- [Thunder Claps.ogg](https://commons.wikimedia.org/wiki/File:Thunder_Claps.ogg) by Jonathan Hunt, 2016, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `assets/audio/thunder.ogg` is the original recording. The game selects excerpts and adjusts speed, filtering, gain and stereo position with distance. The processed thunder retains the same license.
- [Waves](https://commons.wikimedia.org/wiki/File:Waves.ogg) by Dsw4, public domain. Recorded on the shore of Lake Ontario.
- [Rain](https://commons.wikimedia.org/wiki/File:Rain.ogg) by ジダネ, public domain.
- [WWS Seffleboatengine](https://commons.wikimedia.org/wiki/File:WWS_Seffleboatengine.ogg) by Work With Sounds / Torsten Nilsson, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Seffle boat engine.
- [RHumphries · rbh-thunder-storm](https://commons.wikimedia.org/wiki/File:Rhumphries_-_rbh-thunder-storm.ogg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Seven claps were cut and joined for `storm-claps.ogg`.
- [Bidgee · Thunder](https://commons.wikimedia.org/wiki/File:Thunder.ogg), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The Darwin, Australia recording is included as `darwin.ogg`.

The sea, rain and engine loops use selected passages, low-frequency filtering, level adjustments and blended loop points. Playback varies with speed, weather and distance.

## Karayel and the radio archive

All ElevenLabs recordings below are subject to the terms of the account used to generate them, including alternate takes, earlier Turkish trials, voices, music and effects. The field recording licenses above apply only to their respective sources. Original takes are in [studio/recordings](../studio/recordings/) and the game mixes are in [assets/audio](../assets/audio/).

The fictional Karayel distress call combines Eleven v3 speech with Sound Effects v2 static and impacts. `studio/render-radio.cjs` filters the tracks and adds signal dropouts. The second beacon plays two locally synthesized Morse SOS calls over the same static.

| Source take | Use |
| --- | --- |
| `1797369093595-speech-aa0701d9.mp3` | Karayel crew |
| `1797369095956-effect-43ee2691.mp3` | VHF interference |
| `1797369097519-effect-d1f7fe18.mp3` | Scratching and blows against a door |
| `1797372569730-speech-afae3eb4.mp3` | Midnight engine warning in `abyss.ogg` |
| `1797373119639-effect-73c9a22c.mp3` | Underwater resonance in `underpass.ogg` |
| `1797373121235-speech-036a4969.mp3` and `1797373122786-speech-9994d38f.mp3` | Lookout and deck voices |
| `1797373725737-speech-03816a84.mp3` and `1797373727706-speech-1d9c30e2.mp3` | Breathing and dialogue after the encounter |
| `1797373723757-effect-8f7fa7c5.mp3` | Diesel start, failed attempt and stop |
| `1797376304183-effect-86448f10.mp3` | Distant underwater call |
| `1797376306457-effect-afbacbd9.mp3` | Hydrophone and receiver opening |
| `1797376348761-effect-b82e6de9.mp3` | Close creature vocalization |

Run `node studio/render-radio.cjs` with FFmpeg for radio processing. Run `python studio/render-depth.py ffmpeg` with NumPy to rebuild `abyss-call.ogg` and `abyss-voice.ogg`. These commands process local recordings. [NOAA marine mammal recordings](https://www.fisheries.noaa.gov/national/science-data/sounds-ocean-mammals) served as listening references only.

## Machinery and the hold

- Sound Effects v2 supplied the first 6.55 seconds of `vhf-squelch.mp3` used in `vhf-static.ogg`, the windlass and seabed effects, diesel revs, idle from `diesel-catch.mp3` and sinking sounds.
- The sinking cargo combines the public domain Waves recording with air pockets, water pressure and hull vibration synthesized in `immersion.js` and `soundscape.js`.
- The winch, crate, drum and container impacts, parchment, hold ambience and skill mechanisms use Sound Effects v2. The impact takes were normalized and converted to mono Vorbis. The skill effects combine a looped winding mechanism, a latch and a chime.
- Eleven v3 supplied `watch-find` and `deck-find`. The medic uses Sarah in Eleven v4. The hatch, collection cue and escape ring reuse short impact and winch excerpts with Web Audio.
- The newspaper opens and closes at gain 0.70. A page turn peaks at 0.48 and fades out the preceding turn.

## VHF 13

The maelstrom, breach, coil, strain, swallow and bow breakers use Sound Effects v2. These mixes include water pressure, Waves, filtered static and hull impacts. Synthetic pressure pulses and metal resonance provide suction and tension in the wrap, tension and peel cues.

Eldrin voices the bridge command. Scottish Paisley voices the deck warning and escape line. `studio/render-vhf13.py` processes the Eleven v4 takes for the PA, deck echoes and close microphone. The instrumental score uses Music v2 and locally synthesized strings. The loop runs from 8.36 to 16.36 seconds. The ending changes speed with the outcome.

## OSWO assignment

`studio/render-briefing.py` combines Voss’s warning with the opening and closing VHF effects. The captain’s reply starts 0.91 seconds after the parchment cue. Use `python studio/render-briefing.py ffmpeg --ten` to render the two tenth-container lines.

| Character | Voice | Voice ID | Model | Generation ID |
|---|---|---|---|---|
| Captain | J Thomas · Warm, Raspy & Real | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `ig7xA3K9dRMML9tI6ajC` |
| Captain · tenth container | J Thomas · Warm, Raspy & Real | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `abO6OXtt3xnFYgvd3nSJ` |
| President · tenth container | Jacob L. · Villain, Horror, Cinematic | `1aPDmPEYltTp3yDMQLiT` | `eleven_v4` | `olUWkGktav6SbBeO1X5E` |

## Bridge climate

J Thomas voices the captain. `src/audio/bridge-sound.js` synthesizes airflow, cup contact and temperature-dependent breathing.

| Line | Recording | Voice ID | Model | Generation ID |
|---|---|---|---|---|
| It's getting hot in here. | `captain-hot.ogg` | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `CIXC7b2AlrVHnSWVDUZK` |
| Brr… It's freezing in here. | `captain-cold.ogg` | `f5gk6ENs9vgDBvfkTj7e` | `eleven_v4` | `9gnkDuQLVCdFaGRFhf5z` |

## Rest and coffee

`python studio/render-rest.py ffmpeg` uses NumPy and FFmpeg with libvorbis to make 44.1 kHz mono tracks. Four breaths come from two takes. An urgent alarm replaces the normal line with a short waking breath.

| Source | Model | Generation ID | Game audio |
|---|---|---|---|
| captain-rest.mp3 · I need to get some sleep. | J Thomas · eleven_v4 | `0tAhXHmMJM8fDnxhcIO8` | [captain-rest.ogg](../assets/audio/captain-rest.ogg) |
| captain-wake.mp3 · Alright. Back to the helm. | J Thomas · eleven_v4 | `Vcuk7WNdOyEL0Ir9ooXg` | [captain-wake.ogg](../assets/audio/captain-wake.ogg) |
| sleep-breath-a.mp3 | eleven_text_to_sound_v2 | `6UZAyJpbAGkVImCKpQyu` | [sleep-breath.ogg](../assets/audio/sleep-breath.ogg) and [wake-breath.ogg](../assets/audio/wake-breath.ogg) |
| sleep-breath-b.mp3 | eleven_text_to_sound_v2 | `eStHwpUUdgAkdJLCQipJ` | [sleep-breath.ogg](../assets/audio/sleep-breath.ogg) |

The coffee takes use `eleven_text_to_sound_v2`. The first take has generation ID `bAZ9EKi7XQ6pUWI9Ct4c`.

| Recording | ElevenLabs generation ID |
|---|---|
| `coffee-sip-2` | `jHHM8da7Pa2w3uBFEwXc` |
| `coffee-sip-3` | `q9uCwZM3GWxaUeiEtWBJ` |
| `coffee-sip-4` | `xGTXvsKJHvMRA5gaABGi` |

## Kestrel 09

Burak and Seyfullah Kartal voice the Turkish captain and commander. J Thomas and The Doc voice their English counterparts. The commander’s Eleven v4 recordings use EQ and dynamic range processing. The radio clicks were synthesized locally.

Sound Effects v2 supplied the orbit, pressure, hatch, sinking, ascent and impact layers. The mixes include synthetic airflow, metal resonance, waves, `hull-hit` and `vhf13-strain`. Music v2 supplied an 18-second instrumental cue extended to match the camera movement. No audio was sampled from reference videos.
