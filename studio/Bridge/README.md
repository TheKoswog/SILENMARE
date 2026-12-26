# OSWO Mariner · Bridge

[Blender project](Mariner-Bridge.blend) · [GLB](Mariner-Bridge.glb) · [Game model](../../assets/models/bridge.glb.gz) · [Screenshots](../../media/README.md)

Scroll in one step from the closest exterior camera. Drag empty space to look around. Press C or zoom out to return to the exterior. Hover over a control to see its function.

| Control | Operation |
| --- | --- |
| Throttle | Drag the handle. Ahead and astern buttons adjust the target by 1 kn or repeat while held. N sets a zero target. |
| Rudder | Drag the wheel or hold A or D. Releasing the control recenters the rudder. |
| Engine and anchor | E toggles the engine. V controls the anchor. |
| Autopilot | Use O, the AP key beside the console or the speed display. The green indicator shows the locked heading. |
| Navigation | Click the console to focus. Use +, − or the dial for 250 m, 500 m, 1 km or 2 km. N switches between north up and heading up. |
| Windows | Lower either side independently. The wiper parks first and the open window admits directional wind. |
| Wipers | Auto varies the delay with rain intensity. Run and Off override it. |
| Climate | Toggle AC on the display. Use the dial, wheel or buttons to set 12–32 °C. Cycle between Auto and three fan speeds. |
| Lighting | Cycle warm white, night red and off with the desk lamp or sun icon. L restores the last color. |
| Coffee | Select the mug on the left to take a sip. Leaving the bridge ends the action. |
| Rest | Select the starboard chair. Hold F for 1.2 seconds to wake up. |

## Radar and glass

Each ring represents one quarter of the selected range. The dashed yellow line indicates heading and the white trail marks the recent track. Wind bearings show the source direction while the arrow indicates flow. Lightning stays visible for nine seconds. Cargo markers depend on sonar range.

Radar samples the same twelve precipitation fields as the weather system. Regenerate them with `python studio/Bridge/weather-fields.py` and NumPy. The instruments update together at up to 30 Hz on the bridge and 4 Hz outside. Each of the five windshields stores its own sweep times. Drops begin to return 0.29–0.55 seconds after a pass.

## Radio and rest

Focus the handset above the mug. Use Q or the channel selector to cycle calls. RX indicates incoming transmissions and IC identifies internal speech. LOG steps through the last twelve lines. A language change or reload clears it.

The starboard chair uses the same cabin as the exterior view. The captain closes his eyes, ambient sound fades and a 20-second breathing loop begins. The autopilot holds heading and normal cruising speed when the engine is running. The anchor, engine and collision avoidance remain the captain’s responsibility.

## Rendering checks

Run `node tests/bridge-horizon-test.cjs` to inspect five roll angles and `node tests/wake-stability-test.cjs` to test the fixed 1/60-second wake solver at alternating 30 and 40 FPS.

## Rebuild

Run from the project root with Blender 5.3, Node.js and the project dependencies installed. Back up edited scenes before regenerating files.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender -b --factory-startup --python-exit-code 1 -P studio/Bridge/build.py
& $blender -b --factory-startup --python-exit-code 1 -P studio/Bridge/check.py
npm.cmd run build
npm.cmd run test:bridge
```

## References

- [immersive-web/webxr-input-profiles · generic-hand](https://github.com/immersive-web/webxr-input-profiles/tree/main/packages/assets/profiles/generic-hand)
- [www.fab.com · 5555d1ac-86ab-4ce6-a450-d64566b60bb7](https://www.fab.com/listings/5555d1ac-86ab-4ce6-a450-d64566b60bb7)
- [www.furuno.com · index.html](https://www.furuno.com/en/products/ecdis-ins/voyager/index.html?marketId=1)
- [www.kongsberg.com · k-bridge-data-sheet-09.10.24.pdf](https://www.kongsberg.com/contentassets/b689c0b6fbcf4759a47b3672c11ba753/k-bridge-data-sheet-09.10.24.pdf)
