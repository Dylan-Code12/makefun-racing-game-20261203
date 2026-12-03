// Sunset Ridge Grand Prix — boot, state machine and the game loop.
// Screens: title (with a live demo race behind it) -> countdown -> racing
// -> finished, plus pause. Exposes window.__game for play-testing and
// window.__shotReady for the screenshot scenes in shots.js.
import { CARS, LAPS, DEFAULT_SEED, COUNTDOWN_SECONDS, PHYSICS } from './config.js';
import { buildTrack } from './track.js';
import {
  createCar,
  resetCarToGrid,
  updateCar,
  updateProgress,
  resolveBumps,
  raceOrder,
} from './physics.js';
import { driveAI } from './rivals.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || DEFAULT_SEED) || DEFAULT_SEED;
const shotName = params.get('shot');
// ?auto=1 drives the player's car with the same AI as the rivals: a
// hands-free way to watch (or verify) a whole race.
const autoDrive = params.get('auto') === '1';

const canvas = document.getElementById('game');
const track = buildTrack();
const renderer = createRenderer(canvas, track, seed);
const audio = createAudio();
const input = createInput(canvas);

const G = {
  screen: 'title', // title | countdown | racing | paused | finished
  prevScreen: 'racing',
  countdownT: COUNTDOWN_SECONDS,
  countdownLit: 0,
  goFlash: 0,
  elapsed: 0,
  demoTime: 0,
  cars: [],
  player: null,
  camera: { x: 1300, y: 900, zoom: 0.78 },
  skidMarks: [],
  particles: [],
  order: [],
  frozen: false,
  framesDrawn: 0,
  muted: false,
};

function resetRace() {
  G.cars = CARS.map((def, i) => createCar(def, track, i));
  G.player = G.cars[0];
  G.elapsed = 0;
  G.goFlash = 0;
  G.skidMarks = [];
  G.particles = [];
  G.order = raceOrder(G.cars);
  for (const car of G.cars) {
    car.lapStart = 0;
  }
  snapCameraToPlayer();
}

function snapCameraToPlayer() {
  G.camera.x = G.player.x;
  G.camera.y = G.player.y;
}

function startCountdown() {
  resetRace();
  G.screen = 'countdown';
  G.countdownT = COUNTDOWN_SECONDS;
  G.countdownLit = 0;
  audio.resume();
}

function beginRace() {
  G.screen = 'racing';
  G.goFlash = 1;
  audio.goBeep();
}

function finishRace() {
  G.screen = 'finished';
  audio.finishFanfare();
  // Confetti over the start line.
  for (let i = 0; i < 160; i++) {
    G.particles.push({
      x: G.player.x + (Math.random() - 0.5) * 700,
      y: G.player.y + (Math.random() - 0.5) * 420,
      vx: (Math.random() - 0.5) * 60,
      vy: 30 + Math.random() * 60,
      life: 1.6 + Math.random(),
      maxLife: 2.6,
      color: ['#ffd23e', '#e5322d', '#19b8a6', '#ffffff', '#8a5cf6'][i % 5],
      size: 3 + Math.random() * 4,
    });
  }
}

function spawnExhaust(car, dt) {
  if (car.boost > 0) {
    for (let i = 0; i < 2; i++) {
      G.particles.push({
        x: car.x - Math.cos(car.angle) * 22 + (Math.random() - 0.5) * 8,
        y: car.y - Math.sin(car.angle) * 22 + (Math.random() - 0.5) * 8,
        vx: -Math.cos(car.angle) * 120,
        vy: -Math.sin(car.angle) * 120,
        life: 0.35,
        maxLife: 0.35,
        color: Math.random() < 0.5 ? '#ffd23e' : '#ff9a3d',
        size: 3 + Math.random() * 3,
      });
    }
    if (car.isPlayer) audio.boostWhoosh();
  } else if (car.offTrack && Math.abs(car.speed) > 120 && Math.random() < 0.5) {
    G.particles.push({
      x: car.x - Math.cos(car.angle) * 18,
      y: car.y - Math.sin(car.angle) * 18,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40 - 20,
      life: 0.5,
      maxLife: 0.5,
      color: '#c9a06a',
      size: 4 + Math.random() * 4,
    });
  }
}

/** One fixed world step: input, physics, progress, effects, camera. */
function stepWorld(dt, playerInput) {
  const raceTime = G.elapsed;
  for (const car of G.cars) {
    const prevX = car.x;
    const prevY = car.y;
    const wasBoosting = car.boost > 0;
    if (car.isPlayer) {
      updateCar(car, playerInput, dt, track);
    } else {
      updateCar(car, driveAI(car, track, G.cars, dt), dt, track);
    }
    if (!wasBoosting && car.boost > 0 && car.isPlayer) audio.boostWhoosh();
    updateProgress(car, track, raceTime);
    spawnExhaust(car, dt);
    // Skid marks from the rear wheels while drifting.
    if (car.drifting) {
      G.skidMarks.push({
        x1: prevX - Math.cos(car.angle) * 16,
        y1: prevY - Math.sin(car.angle) * 16,
        x2: car.x - Math.cos(car.angle) * 16,
        y2: car.y - Math.sin(car.angle) * 16,
        alpha: 0.55,
      });
    }
  }
  resolveBumps(G.cars);
  if (G.skidMarks.length > 500) G.skidMarks.splice(0, G.skidMarks.length - 500);
  for (const m of G.skidMarks) m.alpha *= 1 - dt * 0.05;
  for (const p of G.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  G.order = raceOrder(G.cars);

  // Camera chases the player, eased.
  const k = 1 - Math.exp(-4.5 * dt);
  G.camera.x += (G.player.x - G.camera.x) * k;
  G.camera.y += (G.player.y - G.camera.y) * k;

  // Engine note follows the player's speed.
  if (G.screen === 'racing' || G.screen === 'finished') {
    audio.setEngine(
      Math.min(1, Math.abs(G.player.speed) / PHYSICS.maxSpeed),
      G.player.drifting,
      G.player.boost > 0,
    );
  }
  if (G.player.finished && G.screen === 'racing') finishRace();
}

function currentView() {
  const p = G.player;
  return {
    screen: G.screen,
    cars: G.cars,
    player: p,
    order: G.order,
    camera: G.camera,
    skidMarks: G.skidMarks,
    particles: G.particles,
    elapsed: p.finished ? p.finishTime : G.elapsed,
    countdownLit: G.countdownLit,
    goFlash: G.goFlash,
    wrongWay: p.wrongWay > 1.2,
    demoTime: G.demoTime,
  };
}

// ---- boot ----
resetRace();
G.screen = 'title';

let lastT = performance.now();
let shotReady = false;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  G.demoTime += dt;
  if (G.goFlash > 0) G.goFlash = Math.max(0, G.goFlash - dt * 1.4);

  if (input.consumeMute()) {
    G.muted = audio.toggleMute();
  }

  if (!G.frozen) {
    if (G.screen === 'title') {
      // Demo race behind the title: everyone auto-drives.
      for (const car of G.cars) {
        updateCar(car, driveAI(car, track, G.cars, dt), dt, track);
        updateProgress(car, track, G.elapsed);
      }
      resolveBumps(G.cars);
      G.order = raceOrder(G.cars);
      const k = 1 - Math.exp(-2.2 * dt);
      G.camera.x += (G.player.x - G.camera.x) * k;
      G.camera.y += (G.player.y - G.camera.y) * k;
      if (input.consumeStart()) {
        audio.resume();
        startCountdown();
      }
    } else if (G.screen === 'countdown') {
      G.countdownT -= dt;
      const lit = Math.max(0, Math.min(3, Math.ceil(COUNTDOWN_SECONDS - G.countdownT)));
      if (lit > G.countdownLit) {
        G.countdownLit = lit;
        audio.countdownBeep();
      }
      if (G.countdownT <= 0) beginRace();
      if (input.consumePause()) {
        G.prevScreen = 'countdown';
        G.screen = 'paused';
      }
    } else if (G.screen === 'racing') {
      G.elapsed += dt;
      stepWorld(dt, autoDrive ? driveAI(G.player, track, G.cars, dt) : input.read());
      if (input.consumePause()) {
        G.prevScreen = 'racing';
        G.screen = 'paused';
        audio.engineOff();
      }
    } else if (G.screen === 'paused') {
      audio.engineOff();
      if (input.consumePause()) {
        G.screen = G.prevScreen;
        audio.resume();
      }
    } else if (G.screen === 'finished') {
      G.elapsed += dt;
      stepWorld(dt, { throttle: 0, brake: 0, steer: 0 });
    }

    if (input.consumeRestart() && G.screen !== 'title') {
      audio.resume();
      startCountdown();
    }
  }

  renderer.draw(currentView());
  G.framesDrawn += 1;

  // Debug hooks for the play-test driver and the screenshot scenes.
  window.__game = {
    screen: G.screen,
    state: {
      elapsed: G.elapsed,
      player: {
        lap: G.player.lap,
        speed: G.player.speed,
        totalProgress: G.player.totalProgress,
      },
      position: G.order.indexOf(G.player) + 1,
      lapTimes: [...G.player.lapTimes],
    },
  };
  if (shotName && !shotReady && G.framesDrawn >= 3) {
    shotReady = true;
    window.__shotReady = true;
  }
}

requestAnimationFrame(frame);

// Screenshot scenes (?shot=start|race|duel|finish) set up their state, then
// freeze the world so the frame the camera takes is the staged one.
if (shotName) {
  setupShot(shotName, {
    G,
    track,
    resetRace,
    startCountdown,
    beginRace,
    stepWorld,
    snapCameraToPlayer,
  });
}
