// Screenshot scenes (?shot=...): stage the game into a fixed, readable
// moment — the start lights, a mid-race fight, a corner duel, the finish —
// by running the real physics headlessly, then freezing the world so the
// frame the camera takes is exactly that moment. Nothing here edits the
// game: it only drives it.
import { GATES } from './config.js';
import { sampleAt } from './track.js';
import { driveAI } from './rivals.js';

/** Put a car at a lap fraction with a speed, as if it had raced there. */
function placeCarAt(car, track, lap, frac, lateral, speed) {
  const s = frac * track.length;
  const idx = sampleAt(track, s);
  const sample = track.samples[idx];
  car.x = sample.x - Math.sin(sample.angle) * lateral;
  car.y = sample.y + Math.cos(sample.angle) * lateral;
  car.angle = sample.angle;
  car.s = s;
  car.prevS = s;
  car.sampleIndex = idx;
  car.lateral = lateral;
  car.lap = lap;
  car.speed = speed;
  // Progress on the same accumulator the live race uses: grid -> line is
  // `back`, then (lap-1) full laps, then this lap's fraction.
  car.totalProgress = car.back + (lap - 1) * track.length + frac * track.length;
  car.gate = Math.min(GATES, Math.floor(frac * GATES) + 1);
  car.boost = 0;
  car.boostCooldown = 0;
}

/** Run the world forward `seconds` with everyone auto-driving. */
function simulate(helpers, seconds) {
  const { G, stepWorld } = helpers;
  const dt = 1 / 60;
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    G.elapsed += dt;
    const input = driveAI(G.player, helpers.track, G.cars, dt);
    stepWorld(dt, input);
    if (G.screen === 'finished') break;
  }
}

export function setupShot(name, helpers) {
  const { G, track, resetRace, beginRace, snapCameraToPlayer } = helpers;
  const DT = 1 / 60;

  if (name === 'start') {
    resetRace();
    G.screen = 'countdown';
    G.countdownT = 1.5; // two of the three lights lit
    G.countdownLit = 2;
    snapCameraToPlayer();
    G.frozen = true;
    return;
  }

  if (name === 'race') {
    resetRace();
    beginRace();
    simulate(helpers, 26);
    G.goFlash = 0;
    snapCameraToPlayer();
    G.frozen = true;
    return;
  }

  if (name === 'duel') {
    resetRace();
    beginRace();
    // Lap 2, side by side into the sweeper: you inside, Mara outside.
    G.elapsed = 24;
    const [you, mara, juno, vex] = G.cars;
    for (const car of G.cars) {
      car.lapStart = 14.4;
      car.lapTimes = [14.4];
      car.lastLap = 14.4;
      car.bestLap = 14.4;
    }
    placeCarAt(you, track, 2, 0.62, -26, 540);
    placeCarAt(mara, track, 2, 0.622, 26, 545);
    placeCarAt(juno, track, 2, 0.6, -10, 520);
    placeCarAt(vex, track, 2, 0.585, 14, 505);
    simulate(helpers, 1.2);
    G.goFlash = 0;
    snapCameraToPlayer();
    G.frozen = true;
    return;
  }

  if (name === 'finish') {
    resetRace();
    beginRace();
    // Final lap, you leading onto the start straight.
    G.elapsed = 75.5;
    const [you, mara, juno, vex] = G.cars;
    for (const car of G.cars) {
      car.lapStart = 60.5;
      car.lapTimes = [15.2, 15.0, 15.4, 14.9];
      car.lastLap = 14.9;
      car.bestLap = 14.9;
    }
    placeCarAt(you, track, 5, 0.985, -12, 560);
    placeCarAt(mara, track, 5, 0.972, 18, 545);
    placeCarAt(juno, track, 5, 0.95, -20, 530);
    placeCarAt(vex, track, 5, 0.93, 8, 520);
    // Race to the line, then let the results table settle.
    for (let i = 0; i < Math.round(4 / DT); i++) {
      G.elapsed += DT;
      const input = driveAI(G.player, track, G.cars, DT);
      helpers.stepWorld(DT, input);
      if (G.screen === 'finished') break;
    }
    for (let i = 0; i < 30; i++) {
      G.elapsed += DT;
      helpers.stepWorld(DT, { throttle: 0, brake: 0, steer: 0 });
    }
    G.goFlash = 0;
    snapCameraToPlayer();
    G.frozen = true;
    return;
  }
}
