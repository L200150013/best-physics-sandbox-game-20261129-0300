# Tumbleworks — a physics sandbox

[![Physics sandbox game](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/L200150013/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/L200150013/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

Tumbleworks is a physics sandbox that runs entirely offline in a desktop browser. Build structures from wood and steel beams, ropes, balls, crates, wheels and balloons — then test them: run a cart over your bridge, shake the ground, or knock a tower down with the cannon.

## What it does

- **Build** — drag beams, steel and ropes between points (they snap onto nearby joints), click to drop balls, crates, wheels and balloons. Grab any joint and pull it. Erase pieces you regret.
- **Physics** — a Verlet engine written for this game: particles and sticks, breakable beams, rope that only pulls when taut, buoyant balloons, ground friction, and a pit your bridge must span.
- **Three challenges** — *Bridge the Gap* (span the pit and run the cart across), *Tower High* (reach the red line and survive the quake), and *Demolition* (flatten the tower with 3 cannonballs). Each pays up to 3 stars.
- **Feel** — dust where beams snap, sparks where steel breaks, screen shake on the quake, synthesized thuds and booms (WebAudio, no files), and a world that is already alive on load.

## How it runs

The game is plain static files under `game/` — no build step, no libraries, no network requests. Serve it with any static server with `game/` at its root:

```
cd game && python3 -m http.server 8080
```

then open http://localhost:8080. `main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's `buildDossier`.

## Screenshots

The four screenshots are real renders of the game's own code, staged with `?shot=` (cover, build, flight, tower) so each one frames a different part of the game: the cart crossing the bridge, a tower going up, the cannonball in flight, and the tallest tower the ledge can hold.

## Files

- `game/index.html` — the page: toolbar, canvas, challenge panel
- `game/src/main.js` — bootstrap, game loop, HUD wiring, screenshot mode
- `game/src/engine.js` — the Verlet physics: particles, sticks, collisions
- `game/src/world.js` — the scene, spawners, and the three challenges
- `game/src/tools.js` — what the mouse does: build, grab, erase, cannon
- `game/src/render.js` — canvas drawing: sky, ground, materials, dust, sparks
- `game/src/materials.js` — what each material is and how it behaves
- `game/src/config.js` — the numbers everything agrees on
- `game/src/random.js` — seeded random, so staged scenes repeat
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/audio.js` — synthesized sounds, no audio files
- `screenshots/` — four real renders of the game running in a browser
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Licence

MIT
