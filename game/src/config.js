// Every tuning number, colour and world definition in one place. The playfield is a
// fixed 1280x720 logical view; the sector itself is 4800x3200 world units and the
// camera follows the ship, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 4800, height: 3200 };
export const STEP = 1 / 60;

/** The mission clock, in seconds: 8 minutes to survey the reach. */
export const MISSION_SECONDS = 480;

export const SHIP = {
  radius: 16,
  accel: 340,
  boostMult: 1.8,
  maxSpeed: 470,
  drag: 0.22,
  fuelMax: 100,
  thrustDrain: 4.5,
  boostDrain: 10,
  scanCost: 2,
  hullMax: 100,
  surveyRange: 270,
  surveySeconds: 2.5,
  surveyMaxSpeed: 130,
};

export const SCAN = { range: 650, cooldown: 2, ringSeconds: 1.4 };
export const DOCK = { range: 170, maxSpeed: 90, refuelCost: 60, repairCost: 40 };
export const RESCUE_COST = 100;
export const RESCUE_FUEL = 40;

/** Planets orbit the star Virellia at the sector centre. Angle is the starting angle. */
export const STAR = { x: 2400, y: 1600, radius: 120 };

export const PLANETS = [
  { name: 'Cinder', kind: 'Scorched Rock', orbit: 520, size: 34, speed: 0.021, angle: 0.6, resource: 'Ferrite Ore', value: 90, science: 25, base: '#b5542c', light: '#e08a4c', dark: '#5e2413' },
  { name: 'Thalassa', kind: 'Ocean World', orbit: 790, size: 47, speed: 0.016, angle: 2.4, resource: 'Tidal Kelp', value: 130, science: 25, base: '#1f6fb2', light: '#5db8e8', dark: '#0d3a63' },
  { name: 'Vesper', kind: 'Desert World', orbit: 1050, size: 40, speed: 0.013, angle: 4.1, resource: 'Solar Glass', value: 110, science: 25, base: '#c99a4b', light: '#ecd096', dark: '#7a5a22' },
  { name: 'Brumal', kind: 'Ice World', orbit: 1310, size: 38, speed: 0.011, angle: 1.2, resource: 'Cryo Crystals', value: 150, science: 25, base: '#9fd4e8', light: '#e4f6ff', dark: '#4d8296' },
  { name: 'Halcyon', kind: 'Garden World', orbit: 1570, size: 53, speed: 0.009, angle: 5.5, resource: 'Xenospores', value: 180, science: 25, base: '#3f9e58', light: '#8ed6a0', dark: '#1d5c30' },
  { name: 'Marrow', kind: 'Gas Giant', orbit: 1910, size: 80, speed: 0.007, angle: 3.0, resource: 'Helium-3', value: 220, science: 30, base: '#c98a5a', light: '#eec39a', dark: '#7c4a26', rings: true, bands: true },
  { name: 'Nyx', kind: 'Dark World', orbit: 2210, size: 36, speed: 0.006, angle: 0.2, resource: 'Void Ore', value: 200, science: 30, base: '#5a5470', light: '#9a92b8', dark: '#2c2840' },
  { name: 'Pell', kind: 'Ringed Ice Giant', orbit: 2510, size: 64, speed: 0.005, angle: 4.8, resource: 'Methane Ice', value: 170, science: 30, base: '#7fb8c9', light: '#c4e8f2', dark: '#3e7484', rings: true },
];

export const STATIONS = [
  { name: 'Port Meridian', x: 2400, y: 880, kind: 'Trade Port' },
  { name: 'Outpost Kestrel', x: 3900, y: 2500, kind: 'Frontier Outpost' },
];

export const ANOMALIES = [
  { name: 'Derelict SS Wayfarer', kind: 'Derelict Freighter', x: 1150, y: 2650, science: 40, value: 200, blurb: 'Her logs name a ninth world nobody charted.' },
  { name: 'Choir Nebula', kind: 'Singing Nebula', x: 4100, y: 700, science: 40, value: 200, blurb: 'The gas hums in a perfect fifth. Nobody knows why.' },
  { name: 'Signal 7G', kind: 'Monolith Signal', x: 700, y: 900, science: 45, value: 260, blurb: 'A black slab counting down from a number with no units.' },
];

/** Asteroid belts: rings of drifting rock around the star. */
export const BELTS = [
  { orbit: 1180, count: 46, sizeMin: 10, sizeMax: 26 },
  { orbit: 2060, count: 58, sizeMin: 12, sizeMax: 30 },
];

export const FUEL_PODS = [
  { x: 1500, y: 2100 },
  { x: 3300, y: 1200 },
  { x: 900, y: 1700 },
];

export const PALETTE = {
  spaceTop: '#070d1f',
  spaceBottom: '#02030a',
  star: '#ffd9a0',
  panel: 'rgba(8, 16, 34, 0.82)',
  panelEdge: 'rgba(120, 180, 255, 0.35)',
  text: '#e8f1ff',
  muted: '#93a7c9',
  accent: '#57c8ff',
  gold: '#ffc857',
  green: '#6fe3a5',
  red: '#ff6b5e',
  orange: '#ff9a3d',
  ship: '#dfe9f5',
  shipTrim: '#57c8ff',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const MONO = '"Cascadia Mono", "SF Mono", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'stellar-drift.best';
