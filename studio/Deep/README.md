# Sagroot · Leviathan and the VHF 13 encounter

Open [Undertow](Undertow.blend) for animation or [Leviathan Abyss](Leviathan-Abyss.blend) for the static sculpt. See the encounter sequence in the [voyage gallery](../../media/README.md).

The animation opens in the gripping pose. Press Shift + Left to rewind and Space to play 13.6 seconds at 30 FPS.

| Frame | Action |
| --- | --- |
| 50 | Pass beneath the keel |
| 109 | Whirlpool forms |
| 139 | Ascent |
| 186 | Breach |
| 259 | Central arm begins wrapping |

The Blender animation demonstrates one grip. In the game the player takes the helm after 8.6 seconds and steering changes the paths and timing of three arms.

Press F12 in the static scene to inspect the whole body under studio lights. The nine arms have independent meshes and common sucker geometry. The eyes meet openings in the head. The pectoral fins begin below the arms and the dorsal fin and tail follow the tapered body.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Deep/sculpt.py
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 studio/Deep/Leviathan-Abyss.blend -P studio/Deep/breach.py
npm.cmd run build
node tests/vortex-test.cjs
node tests/bridge-test.cjs
node tests/chart-test.cjs
```

## References

- [RepoDeck](https://repodeck.harmoniousapex8.chatgpt.site/)
- [EL4CTEO/blender-skills · blender-pbr-materials](https://github.com/EL4CTEO/blender-skills/blob/main/skills/blender-pbr-materials/SKILL.md)
- [github.com · blender-skills](https://github.com/arjun988/blender-skills)
- [majidmanzarpour/blender-game-skills · blender-image-to-3d](https://github.com/majidmanzarpour/blender-game-skills/tree/main/skills/blender-image-to-3d)
- [github.com · blender](https://github.com/blender/blender)
- [github.com · mcp-for-blender](https://github.com/ahujasid/mcp-for-blender)
- [www.mbari.org · midwater-octopus](https://www.mbari.org/animal/midwater-octopus/)
- [docs.blender.org · principled.html](https://docs.blender.org/manual/en/5.4/render/shader_nodes/shader/principled.html)
