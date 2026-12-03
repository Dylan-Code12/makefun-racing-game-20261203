[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Dylan-Code12/makefun-racing-game-20261203/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Dylan-Code12/makefun-racing-game-20261203/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Sunset Ridge Grand Prix

A 5-lap top-down circuit racer, built for make.fun's "Make the best racing
game" bounty ($100 in USDC).

Race your red car around the Sunset Ridge circuit against three rivals — Mara,
Juno and Vex — over five laps. Gold chevron pads boost your speed, the kerbs
are red and white, and the chequered line on the start straight is the finish
that counts. Brake early for the hairpin, cut the apex of the sweeper, and
watch the minimap: the field stays close for the whole race.

## How to play

- **Steer:** Arrow keys or WASD. **Brake / reverse:** Space or S.
- **Mouse:** move the pointer to steer, hold the button for throttle.
- **Start / restart:** Space or click. **Pause:** P or Esc. **Mute:** M.
- Cross the finish line after all eight gates of a lap to count the lap.
  Lap times, best lap, race time and your position (P1–P4) are on the HUD,
  with a progress bar showing every car around the lap.

## Files

- `game/` — the game itself: plain static files, no network requests, no
  external assets. Open `game/index.html` in a desktop browser and play.
- `game/src/` — the source, one job per file: `config.js` (tuning and the
  circuit layout), `track.js` (the circuit spline, gates, boost pads),
  `physics.js` (car physics, bumps, laps), `rivals.js` (the AI drivers),
  `input.js` (keyboard and mouse), `audio.js` (WebAudio engine and beeps),
  `render.js` (all drawing and the HUD), `random.js` (seeded RNG),
  `shots.js` (screenshot scenes), `main.js` (boot and the game loop).
- `screenshots/` — real renders of the game in a browser (cover first).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with the kit's `vendor/makefun-game.ts`.

Serve it locally with `node serve.ts`, then open http://localhost:8080.
