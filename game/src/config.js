// Sunset Ridge Grand Prix — tuning, track layout and the starting grid.
// One job: every number the rest of the game reads, in one place.

export const WORLD = { width: 2600, height: 1800 };

// Closed-loop control points of the Sunset Ridge circuit (world px).
// A long start straight, a hairpin, an S-curve and a fast final sweeper.
export const TRACK_POINTS = [
  { x: 500, y: 1400 },
  { x: 1050, y: 1460 },
  { x: 1650, y: 1380 },
  { x: 2100, y: 1140 },
  { x: 2290, y: 780 },
  { x: 2100, y: 430 },
  { x: 1580, y: 300 },
  { x: 1080, y: 390 },
  { x: 700, y: 300 },
  { x: 360, y: 560 },
  { x: 300, y: 960 },
];

export const TRACK_WIDTH = 116;
export const TRACK_HALF = TRACK_WIDTH / 2;
export const LAPS = 5;
export const GATES = 8;
export const SAMPLES_PER_SEGMENT = 64;

// Gold chevron boost pads: fractions of lap distance along the track.
export const BOOST_FRACTIONS = [0.16, 0.5, 0.84];

// The four cars. The player is first; the rest are AI rivals.
export const CARS = [
  { name: 'YOU', color: '#e5322d', dark: '#8f1d1a', accent: '#ffd23e', isPlayer: true, skill: 1.0 },
  { name: 'MARA', color: '#19b8a6', dark: '#0d6e63', accent: '#ffffff', isPlayer: false, skill: 0.985 },
  { name: 'JUNO', color: '#f2a007', dark: '#9c6400', accent: '#222222', isPlayer: false, skill: 0.97 },
  { name: 'VEX', color: '#8a5cf6', dark: '#4c2f9e', accent: '#ffffff', isPlayer: false, skill: 0.955 },
];

// Physics tuning (world px, seconds).
export const PHYSICS = {
  accel: 430, // px/s^2 at full throttle
  brake: 900, // px/s^2
  reverseAccel: 260,
  maxSpeed: 625, // px/s on tarmac
  maxReverse: 170,
  offTrackMax: 250, // px/s on grass/sand
  drag: 0.32, // 1/s proportional drag
  rolling: 26, // px/s^2 rolling resistance
  steerRate: 2.3, // rad/s at low speed
  steerAtSpeed: 1.15, // rad/s at top speed
  grip: 8.0, // how fast heading follows steering
  boostAccel: 520,
  boostMax: 790,
  boostTime: 1.25, // seconds of boost per pad
  carRadius: 17,
  // Display: 1 world px = 0.42 km/h on the speedometer.
  kmhPerPx: 0.42,
};

export const COUNTDOWN_SECONDS = 3;
export const DEFAULT_SEED = 1;
