# Deck and winter ocean

The hold has three compartments. Hatches 01–02 serve the first compartment. Each pair closes before loading moves to the next. The deck carries up to six steel bins, added in pairs above filled compartments. Inspect the [deck test](../../tests/pages/Deck-Test.html) to check the installation.

Blender builds 22 separate pieces for `Stowage.blend`. The packing step uses glTF Transform. Three.js loads the pieces and `src/deck/fittings.js` places each one. The wave system uses fft.js. The Playwright deck tests cover hatches, hinges and cargo motion.

See the [ocean notes](../Ocean/README.md) for the winter surface data.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
$tools = Join-Path $env:TEMP 'OSWO-Deck-Tools'
npm.cmd install --prefix $tools --ignore-scripts --no-fund --no-audit '@gltf-transform/core@4.5.1' '@gltf-transform/functions@4.5.1'
$env:NODE_PATH = Join-Path $tools 'node_modules'
$env:OSWO_RAW = Join-Path $tools 'deck.glb'
& $blender -b --factory-startup --python-exit-code 1 -P studio/Deck/build.py
node studio/Deck/pack.cjs
& $blender -b --factory-startup --python-exit-code 1 studio/Ocean/Atlantic.blend -P studio/Ocean/winter.py
npm.cmd run build
npm.cmd run test:deck
npm.cmd run test:sea
```

## References

- [github.com · blender](https://github.com/blender/blender)
- [github.com · glTF-Transform](https://github.com/donmccurdy/glTF-Transform)
- [github.com · three.js](https://github.com/mrdoob/three.js)
- [github.com · fft.js](https://github.com/indutny/fft.js)
- [github.com · playwright](https://github.com/microsoft/playwright)
