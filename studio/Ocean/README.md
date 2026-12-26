# Open ocean

The browser loads ocean and weather data from `dist/game.js`. The ship, floating cargo and visible waves sample the same surface. The Blender scripts sample each surface twice at a short interval to recover direction and phase.

| Span | Contribution |
| --- | --- |
| 384 m | Long swell carrying the vessel |
| 96 m | Crossing seas |
| 30 m | Short, steep wind waves |
| 6 m | Fine ripples that break up reflections |

`Atlantic.blend` supplies the base ocean. `winter.py` generates local compression, two 3D wind noise fields, four snow crystals, the moon and the solar disc. The runtime reads `assets/data/ocean/Winter.bin` through `src/sea/fields.js`. See the [deck notes](../Deck/README.md) for related work. JavaScript changes only require a new bundle.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
& $blender -b --factory-startup --python-exit-code 1 -P studio/Ocean/build.py
& $blender -b --factory-startup --python-exit-code 1 studio/Ocean/Atlantic.blend -P studio/Ocean/winter.py
npm.cmd run build
npm.cmd test
npm.cmd run test:sea
```
