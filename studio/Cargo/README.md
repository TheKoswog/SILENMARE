# Sector B-650 · Cargo

[Blender scene](OSWO-Cargo.blend) · [GLB](OSWO-Cargo.glb) · [Containers](Containers.jpg) · [Drums and crates](Cases.jpg) · [Winch test](../../tests/pages/Winch-Test.html)

Each cargo item has a centered origin and uses metres. The first three collections group the props. The fourth contains the lights, floor and two cameras. Inspect the side-by-side layout in Blender. The exported GLB places the ten objects at a common origin and shares one texture.

| Type | Object | Distinguishing features |
| --- | --- | --- |
| Container | Dry20 | Rust-red corrugations, four locking bars |
| Container | Tarp40 | Long body, tensioners, laced tarp |
| Container | Cold20 | White insulated walls, twin fans and vents |
| Container | Tank20 | Yellow frame, pressure tank and service platform |
| Drum | Fuel | Red steel, oil label |
| Drum | Water | Blue polymer, recessed handle |
| Drum | Overpack | Olive shell, clamped lid |
| Crate | Pine | Wooden slats, rope handles and metal straps |
| Crate | Spares | Reinforced parts case |
| Crate | Rescue | Orange case, white first aid cross |

The variant determines appearance. The game handles loot, mission progress and documents. A second UV channel carries the OSWO emblem and localized markings.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
& "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 -P studio/Cargo/Source/build.py -- --render
npm.cmd run build
node tests/cargo-variants-test.cjs
node tests/cargo-test.cjs
node tests/haul-test.cjs
node tests/loot-test.cjs
```
