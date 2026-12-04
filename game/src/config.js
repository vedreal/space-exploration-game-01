// Every tuning number, colour and place in the Ember Reach in one place. The world is a fixed
// 3600 by 2400 star map; the renderer shows a 1280 by 720 window of it and follows the ship, so
// no rule below depends on the screen size. All names, colours and places are original.
export const WORLD = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The viewport the renderer paints, in logical pixels. */
export const VIEW = { width: 1280, height: 720 };

export const SHIP = {
  radius: 14,
  accel: 430,
  maxSpeed: 360,
  drag: 0.45,
  /** Fuel burned per second at full thrust. */
  fuelBurn: 6,
  /** Hull lost on an asteroid hit. */
  hitDamage: 9,
  /** Seconds of protection after a hit. */
  invulnerable: 1.2,
};

export const MISSION = {
  /** Seconds on the mission clock. */
  timeLimit: 300,
  fuelMax: 100,
  hullMax: 100,
  /** Fuel per second while docked at Lantern Anchorage. */
  dockRefuel: 30,
  /** Hull repaired per second while docked. */
  dockRepair: 12,
  /** Distance from the station's centre that counts as docked. */
  dockRange: 96,
  /** Time bonus per second left when the survey completes. */
  timeBonusPerSecond: 2,
  /** Hull bonus per point of hull left when the survey completes. */
  hullBonusPerPoint: 1,
};

/** How close the ship must be to scan a site, and how long a scan takes. */
export const SCAN = { range: 175, seconds: 1.6, fuelCost: 2 };

/** The star Ember, and the flare zones that ring it: inside one, the hull drains. */
export const SUN = { x: 300, y: 300, radius: 92 };
export const FLARES = [
  { x: 560, y: 560, radius: 150, hullPerSecond: 7 },
  { x: 340, y: 760, radius: 120, hullPerSecond: 7 },
];

/** The asteroid belt: count, the ring it drifts in, and how fast the rocks move. */
export const ASTEROIDS = { count: 26, centreX: 1500, centreY: 2050, ring: 420, minSpeed: 12, maxSpeed: 34, minRadius: 10, maxRadius: 26 };

/** Home base. Dock here to refuel and repair. */
export const STATION = { name: 'Lantern Anchorage', x: 1800, y: 1200, radius: 40 };

/**
 * The nine survey sites. `hidden` sites do not show on the map until `revealedBy` is surveyed.
 * `fuelBonus` is fuel gained on survey, `timeBonus` seconds added to the mission clock.
 */
export const SITES = [
  { id: 'virelle', name: 'Virelle', kind: 'verdant', x: 900, y: 520, radius: 46, data: 40, colour: '#5ec98a', detail: 'terraced green valleys under thin cloud', hint: 'Lush and calm. A gentle first survey.' },
  { id: 'pyre', name: 'Pyre Minor', kind: 'scorched', x: 1150, y: 980, radius: 34, data: 45, colour: '#e07a4f', detail: 'cracked basalt glowing with old lava', hint: 'Close to Ember. Watch the flare zones.' },
  { id: 'sable', name: 'Sable Drift', kind: 'nebula', x: 700, y: 1750, radius: 62, data: 30, colour: '#b78ae0', detail: 'violet dust, faint radio whisper inside', hint: 'Thin pickings, but every datum counts.' },
  { id: 'marn', name: "Marn's Hollow", kind: 'asteroid', x: 1500, y: 2050, radius: 42, data: 35, colour: '#c9a06a', detail: 'a hollowed rock full of old mining cuts', hint: 'The belt is thick here. Fly slow.' },
  { id: 'iole', name: 'Iole', kind: 'gas giant', x: 2450, y: 1550, radius: 80, data: 50, colour: '#e8c96a', detail: 'banded gold, a thin bright ring', hint: 'Biggest prize on the chart. Worth the fuel.' },
  { id: 'thessa', name: 'Thessa', kind: 'ice', x: 3150, y: 1750, radius: 44, data: 35, colour: '#9fd8ef', detail: 'blue ice plains, meltwater under the crust', hint: 'Survey it and crack ice for fuel.' , fuelBonus: 35 },
  { id: 'kargath', name: 'Kargath', kind: 'volcanic', x: 2950, y: 650, radius: 52, data: 45, colour: '#d94f3d', detail: 'ash plumes over a restless caldera', hint: 'Hot and rich. Keep the hull cool.' },
  { id: 'halcyon', name: 'Wreck of the Halcyon', kind: 'wreck', x: 3300, y: 1150, radius: 36, data: 60, colour: '#8b93a3', detail: 'a dead survey ship, its log buoy blinking', hint: 'Her log points somewhere uncharted.' },
  { id: 'shroud', name: 'The Shroud', kind: 'anomaly', x: 1800, y: 320, radius: 30, data: 80, colour: '#7ef0d4', detail: 'a fold in the dark that hums back', hint: 'It only answers after the Halcyon log.', hidden: true, revealedBy: 'halcyon', timeBonus: 45 },
];

/** Seconds the ship keeps drifting after fuel hits zero before the mission is called. */
export const OUT_OF_FUEL_GRACE = 20;

export const PALETTE = {
  space: '#070a16',
  spaceEdge: '#0d1226',
  star: '#eef1f5',
  panel: '#101827',
  panelEdge: '#2a3648',
  text: '#eef1f5',
  muted: '#93a0b5',
  accent: '#7ef0d4',
  gold: '#e8c96a',
  fuel: '#5ec98a',
  hull: '#e07a4f',
  danger: '#e5534b',
  ship: '#dfe8f2',
  shipTrim: '#e5534b',
  trail: '#7ef0d4',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-reach.best';
