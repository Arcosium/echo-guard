# Echo Guard

Fly a cargo drone for 20 seconds. Then spend three shields protecting the exact route you flew.

[Play Echo Guard](https://arcosium.github.io/echo-guard/) · [How we tested the replay](AI_SHOWCASE.md)

## Play

Open `index.html` in a modern browser. For a local booth with persistent scores, run `./run.sh` and visit **http://127.0.0.1:8934/**. All six runtime files ship together. No account, network, API key, package installation or headset is required to play. The manual server uses Python 3.

1. Move the pointer, drag across the lanes or use the left and right arrow keys. Fly through gold crates. Red chevrons descend toward the impact line. Each hit can cost one crate.
2. A two-second rewind hands the controls to the escort. The original pilot now flies automatically.
3. Click or tap the flight area, or press Space, to protect the drone for one second. A well-timed charge can cover two impacts. You get three charges. A route with no collisions needs no intervention.
4. Compare the unprotected delivery on the left with the escorted delivery on the right. Only the final count goes on the board. Press **Fly again** or wait eight seconds for a reset.

**Exit**, Escape or hiding the tab abandons the current flight. The booth stores only the best ten completed counts in this browser and shows the top three. File URLs and blocked storage may limit persistence. The sound switch stays with the device. Use the same browser profile and origin for an event. Clear site data between events. No player names, camera or microphone.

## Run the checks

With the local server running, use a second terminal in this directory.

```sh
python3 -m pip install pytest playwright
python3 -m playwright install chromium
python3 -m pytest -q
```

The tests cover the generated course, deterministic replays, shield limits, mouse, keyboard and touch, interrupted rounds, offline operation and 30 accelerated resets. Set GAME_URL to an absolute file URL to exercise a standalone build. Run `python3 pack.py` to write EchoGuard.html to the current directory.

## Design

The authored course in `course.py` places six risk clusters across five lanes. Run `python3 course.py` after editing it. The resulting `course.js` is checked in. The simulation records one horizontal position per tick at 60 Hz. The escort consumes that route without accepting steering input. Collision checks run again against the same event schedule. Only shield timing can change the outcome.

The drone illustration, sky, obstacles and sound effects are original. The game uses the browser canvas, SVG, Web Audio and local storage. No game telemetry, borrowed game assets or third-party libraries run in the game. See [AI_SHOWCASE.md](AI_SHOWCASE.md) for the development workflow.
