// Tumbleyard: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 620 };

// The gap in the ground that the bridge challenge spans (x range, pit floor).
export const GAP = { x0: 780, x1: 980, floorY: 700 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Gravity presets the player cycles with G: Moon, Earth, Jupiter. */
export const GRAVITIES = [
  { name: 'Moon', g: 380 },
  { name: 'Earth', g: 980 },
  { name: 'Jupiter', g: 1900 },
];

/** Material properties per part kind. */
export const MATERIALS = {
  ball: { density: 1.0, rest: 0.72, fric: 0.45 },
  bowling: { density: 2.6, rest: 0.25, fric: 0.35 },
  crate: { density: 0.9, rest: 0.22, fric: 0.6 },
  plank: { density: 0.7, rest: 0.18, fric: 0.55 },
  wheel: { density: 1.1, rest: 0.45, fric: 0.9 },
  balloon: { density: 0.05, rest: 0.6, fric: 0.2 },
  tnt: { density: 1.0, rest: 0.2, fric: 0.5 },
  metal: { density: 2.2, rest: 0.3, fric: 0.35 },
};

/** Limits that keep the sandbox fair when it gets chaotic. */
export const LIMITS = { maxBodies: 140, maxSpeed: 1600, maxParticles: 320 };

export const PALETTE = {
  skyTop: '#7ec8f7',
  skyMid: '#bfe6fb',
  skyLow: '#ffe9b8',
  sun: '#ffd94d',
  hillFar: '#9ccb8e',
  hillNear: '#6faf62',
  grass: '#57a047',
  dirt: '#8a5a33',
  dirtDark: '#6e4525',
  wood: '#c98f4e',
  woodDark: '#a06a2e',
  woodLight: '#e0aa68',
  metal: '#9aa7b5',
  metalDark: '#6b7887',
  rubber: '#e0492f',
  rubberDark: '#a92f1d',
  bowling: '#2b2f38',
  balloon: '#ff5d8f',
  tnt: '#d9382b',
  rope: '#d8c49a',
  pin: '#ffd94d',
  panel: 'rgba(20, 28, 40, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
  text: '#ffffff',
  muted: '#c7d3e0',
  accent: '#ffd94d',
  target: '#37d67a',
  star: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleyard.best';
