# Echo Guard / Range 08 · Glacier

Open index.html with WebGL 2 enabled. The game works offline. [Play in your browser](https://arcosium.github.io/echo-guard/) · [PyCharm and AI workflow](AI_SHOWCASE.md)

For a booth, run `./run.sh` and open http://127.0.0.1:8934/ in the same browser profile. The score screen resets after eight seconds. Clearing site data clears the scoreboard.

- RIFT (DPS) has 20 seconds to gather gold, dodge red bolts and shoot down drones. Each drone needs three rifle hits. Hold the trigger for ten shots per second.
- After a two-second rewind, ATLAS (tank) follows RIFT's recorded route for 20 seconds. Its cannon fires twice per second. One hit destroys a drone or intercepts an incoming bolt. Each of three shields lasts one second and can stop several bolts.
- A delivered crate or destroyed drone scores one point. The final count includes the cargo on the protected route and drone kills from both runs. The best ten totals are stored locally under echoGuard.strike.v1. Exiting or losing the graphics context cancels an unfinished run.

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Strafe as RIFT | A/D or arrows | Hold a direction button |
| Aim and shoot | Point and hold left click | Press and drag on the scene |
| Shield as ATLAS | Space or right click | Shield button |
| Switch camera | V or view button | View button |
| Quit | Esc or Exit | Exit |

## Rebuild

`template.html` is a build input. Use the bundled index.html to play. The build expects Node.js, Python 3 and the following packages.

```sh
npm install --no-save three@0.184.0 esbuild@0.25.12
NODE_PATH="$PWD/node_modules" python3 pack.py
python3 -m pip install playwright pytest
python3 -m playwright install chromium
python3 -m pytest -q test_game.py
python3 check_range.py
python3 touch.py
```

The meshes, textures and sounds are generated locally. The game runs a fixed-tick simulation and intersects aim rays with drone spheres and bolt boxes. Character motion follows a five-lane course. Switching to first person keeps the route and uses the new camera projection for aim. Three.js is distributed under its MIT license, reproduced at the end of the bundle.
