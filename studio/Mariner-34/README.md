# OSWO Mariner · B-650

A 34 m coastal salvage vessel. The hull and deck follow the measurements in `src/ship/hull-profile.js` and `src/deck/deck-layout.js`.

| File | Purpose |
| --- | --- |
| [OSWO-Mariner.blend](OSWO-Mariner.blend) | Editable vessel, studio cameras A–D |
| [B-650.blend](B-650.blend) | Open water, cameras E–H, single-frame sea and foam |
| [Web GLB](OSWO-Mariner-Web.glb) | 131,554 triangles, 15 meshes, 80 draw groups |
| [Detailed GLB](OSWO-Mariner.glb) | 249,346 triangles, 176 meshes, 279 draw groups |
| [In-game model](../../assets/models/mariner.glb) | 130,530 triangles with runtime animation |

[Full hull](Mariner-A.png) · [Propeller and rudder](Mariner-C.png) · [Wheelhouse](Mariner-D.png) · [At sea](Mariner-E.png) · [Stern](Mariner-F.png) · [Deck](Mariner-G.png) · [In game](In-Game.jpg)

Both Blender 5.3.1 scenes pack textures. The GLBs carry base color, metallic, roughness and emission data. Surface relief, sea, lights and cameras stay in Blender.

One unit equals one metre. Blender uses Z up and −X forward. The GLBs use +Y up and −Z forward with a bow near −24 m, stern near +10 m and waterline at Y = 0. Beam is 6 m or 6.80 m with fittings. Keep the root axis transform.

Preserve the crane, jib, hook, propeller, rudder, radar and eight hatch pivots. The game animates these parts through `mariner.js`, `shipyard.js` and `chain.js`. The `--game` export leaves the studio and separate sea scene intact.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Mariner-34/Source/build.py -- --game
npm.cmd run build
npm.cmd test
node tests/vessel-test.cjs
```

For the full studio export, copy the contents of `Source` into a separate working folder and run these commands there. Bahnschrift and Consolas Bold are used during generation. The exported text is geometry.

```powershell
$blender = "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe"
& $blender -b --factory-startup --python-exit-code 1 -P build.py
& $blender -b OSWO-Mariner.blend --python-exit-code 1 -P web.py
& $blender -b OSWO-Mariner.blend --python-exit-code 1 -P sea.py
& $blender -b B-650.blend --python-exit-code 1 -P render.py -- E 2400 32 Mariner
& $blender -b --factory-startup --python-exit-code 1 -P audit.py -- OSWO-Mariner-Web.glb
```

## References

- [RepoDeck](https://repodeck.harmoniousapex8.chatgpt.site/)
- [github.com · blender-skills](https://github.com/EL4CTEO/blender-skills)
- [github.com · blender-skills](https://github.com/arjun988/blender-skills)
- [github.com · blender-game-skills](https://github.com/majidmanzarpour/blender-game-skills)
- [github.com · mcp-for-blender](https://github.com/ahujasid/mcp-for-blender)
- [github.com · trimesh](https://github.com/mikedh/trimesh)
- [github.com · TripoSR](https://github.com/VAST-AI-Research/TripoSR)
- [www.tripo3d.ai · blender](https://www.tripo3d.ai/integrations/blender)
- [developers.tripo3d.ai · en](https://developers.tripo3d.ai/en)
- [polyhaven.com · kloppenheim_06_puresky](https://polyhaven.com/a/kloppenheim_06_puresky)
- [polyhaven.com · license](https://polyhaven.com/license)
