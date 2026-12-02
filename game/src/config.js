// Sunset Circuit — shared tuning and track layout.
// All numbers are in world pixels; the display speed converts them to km/h.
export const GAME_TITLE = 'SUNSET CIRCUIT';
export const TRACK_NAME = 'Ember Bay Circuit';
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;
export const TRACK_WIDTH = 104;
export const LAP_COUNT_DEFAULT = 3;
export const LAP_COUNT_OPTIONS = [1, 3, 5];
export const TOTAL_LAPS_FALLBACK = 3;

// One world pixel reads as 0.55 km/h at the top of the speedometer.
export const KMH_PER_PX_PER_S = 0.55;

// Player car tuning: quick off the line, rewarding early braking into corners.
export const PLAYER_TOP_SPEED = 430;
export const PLAYER_ACCEL = 300;
export const PLAYER_BRAKE = 620;
export const PLAYER_REVERSE_SPEED = 120;
export const PLAYER_GRIP = 3.4;
export const OFF_TRACK_TOP_SPEED = 150;
export const OFF_TRACK_ACCEL = 130;

// Control points of the closed loop, clockwise. The start/finish straight is
// the run from point 0 to point 1, so the grid sits on the bottom straight.
export const TRACK_CONTROL_POINTS = [
  { x: 350, y: 760 },
  { x: 800, y: 770 },
  { x: 1240, y: 730 },
  { x: 1520, y: 540 },
  { x: 1490, y: 300 },
  { x: 1180, y: 170 },
  { x: 760, y: 150 },
  { x: 430, y: 210 },
  { x: 260, y: 420 },
  { x: 200, y: 640 },
];

// Rival cars: name, colour, and how hard they push (1.0 = same pace as the player).
export const RIVAL_DEFS = [
  { name: 'Mara', color: '#e74c3c', pace: 0.98 },
  { name: 'Juno', color: '#3498db', pace: 0.95 },
  { name: 'Kip', color: '#f1c40f', pace: 0.92 },
];
export const PLAYER_COLOR = '#2ecc71';
export const PLAYER_NAME = 'You';

export const COLORS = {
  grassLight: '#7ec850',
  grassDark: '#74bd47',
  asphalt: '#3d3d46',
  asphaltInner: '#454550',
  edgeLine: '#f5f5f0',
  curbRed: '#e74c3c',
  curbWhite: '#f8f8f8',
  startLine: '#111111',
  sand: '#e8d28a',
  tree: '#2e7d32',
  treeDark: '#256b2a',
  grandstand: '#8e44ad',
  water: '#4aa3df',
};
