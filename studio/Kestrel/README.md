# Vanta Maritime · Kestrel 09

[Kestrel.blend](Kestrel.blend) contains the fictional 85.3 m patrol ship. The model is self-contained. Metres are the working units, the bow faces +Y and Z = 0 is the waterline.

The animated forward cell is centered at (0.76, 5.488, −17.136) in game coordinates. Move `Flight` and `CellHatch` together to preserve the launch position and hinge alignment. `Scanner` rotates about its local axis. The `Contact` color layer stores hull contact shadows.

The [runtime asset](../../assets/models/kestrel.glb.gz) moves on patrol. Check the 230 m exclusion zone, the hatch, the rising missile, pausing in flight, audio continuity, sinking and restart. The [gallery](../../media/README.md) includes the sequence under encounter spoilers.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python studio/Kestrel/build.py
npm.cmd run build
node tests/warship-test.cjs
node tests/warship-test.cjs --en
node tests/warship-test.cjs --profile
```
