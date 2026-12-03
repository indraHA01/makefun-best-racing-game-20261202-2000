// config.js — every tunable number and the harbour circuit for Monsoon Drift.
// The circuit is an original hook-shaped loop around a rain-soaked neon harbour:
// a long seafront straight, a hairpin at the lighthouse, S-curves through the
// container yard, and a chicane past the fish market. All names are invented.

export const WORLD = { width: 3600, height: 2600 };
export const TRACK_WIDTH = 132;
export const TOTAL_LAPS = 3;
export const COUNTDOWN_MS = 3000;

// Catmull-Rom control points for the centreline, clockwise around the harbour.
// (0,0) is the top-left of the world; y grows downwards.
export const TRACK_POINTS = [
  [500, 2200], [1200, 2200], [1900, 2200], [2500, 2150],
  [3000, 1950], [3200, 1500], [3050, 1050], [2600, 800],
  [2100, 750], [1750, 950], [1500, 650], [1150, 700],
  [900, 1000], [750, 1400], [140, 2200],
];

// Speed is stored in world units per second; this converts it to the km/h the HUD shows.
export const SPEED_TO_KMH = 0.55;

// One entry per driver. The player always drives the cyan wedge "Tide Runner".
export const DRIVERS = [
  { name: 'YOU', car: 'Tide Runner', color: '#19c3ff', dark: '#0a5d80', shape: 'wedge', topSpeed: 560, accel: 330, grip: 3.4, isPlayer: true },
  { name: 'KOI', car: 'Koi Hatch', color: '#ff5d8f', dark: '#7d1f45', shape: 'hatch', topSpeed: 545, accel: 315, grip: 3.3 },
  { name: 'EMBER', car: 'Ember Coupe', color: '#ff9f1c', dark: '#8a5200', shape: 'coupe', topSpeed: 552, accel: 320, grip: 3.2 },
  { name: 'MANTA', car: 'Manta Van', color: '#b388ff', dark: '#4d2a99', shape: 'van', topSpeed: 530, accel: 300, grip: 3.5 },
];

// Harbour decoration: neon signs, containers and cranes placed away from the track.
export const SIGNS = [
  { x: 2900, y: 1750, w: 220, h: 54, text: 'HARBOUR', color: '#ff5d8f' },
  { x: 600, y: 500, w: 260, h: 54, text: 'MONSOON', color: '#19c3ff' },
  { x: 2250, y: 1150, w: 200, h: 50, text: 'FISH MARKET', color: '#ffd166' },
  { x: 1350, y: 1750, w: 220, h: 50, text: 'DRIFT BAY', color: '#9be7c4' },
];

export const CONTAINERS = [
  { x: 1800, y: 1250, w: 150, h: 46, color: '#c94f4f' },
  { x: 1800, y: 1330, w: 150, h: 46, color: '#4f7ec9' },
  { x: 1980, y: 1290, w: 150, h: 46, color: '#e0a53c' },
  { x: 1050, y: 1600, w: 150, h: 46, color: '#4fc98a' },
  { x: 1050, y: 1680, w: 150, h: 46, color: '#c94f9a' },
  { x: 2400, y: 1500, w: 150, h: 46, color: '#7ec94f' },
];

export const CRANES = [
  { x: 3350, y: 700 }, { x: 3350, y: 1900 }, { x: 250, y: 900 },
];

// The lighthouse stands at the hairpin; its beam sweeps the corner.
export const LIGHTHOUSE = { x: 3380, y: 1250 };

export const RAIN_COUNT = 260;
export const SKID_FADE = 0.996;
