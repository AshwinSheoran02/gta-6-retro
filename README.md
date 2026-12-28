# Top-down free roam

A single-player browser sandbox made for the video **I Made GTA 6 in GTA 2**. This is an independent experiment with an original island, an unnamed player and a fixed, straight-down camera.

## Play

Download the repository ZIP and extract it. Open **Play.html** in a current desktop browser with WebGL 2 enabled. The standalone file includes the game and assets. Use Enter or click Play. If you prefer a server, run `python3 -m http.server 8000 --directory game` and visit http://localhost:8000.

| Input | Action |
|---|---|
| WASD | Move, steer, accelerate and reverse |
| Shift | Sprint |
| F or E | Enter or leave a nearby vehicle or boat |
| Space / H | Handbrake / horn |
| Mouse / left click / right click | Look / attack / aim |
| Hold Tab, point and release | Select a weapon in slow motion |
| 1–8 / R | Equip directly / reload |
| M / Esc | Island map / pause |
| T | Advance the clock four hours |

The red car is parked next to the starting sidewalk. The long pier is on the north shore. Look for turquoise dots at the southern marinas to find boats. Break the line of sight to lose a pursuit. Health and wanted level reset after arrest or hospital recovery.

## Source

The browser loads `game/index.html`. Run `python3 tools/package.py` from the repository root after changes to rebuild the standalone file and ZIP. Python is only needed for rebuilding or serving the project.

The supplied street layout and its original generator are in `island-map-code`. To rebake the game terrain from the supplied JSON, install Pillow, NumPy and Shapely 2, then run `python3 tools/map.py`. This writes the collision and navigation data, island preview and terrain textures.

Three.js r170 is bundled under its MIT license in `game/LICENSE-three`. Music was generated for this project with Sound. The game has no login, online multiplayer, missions or save system.
