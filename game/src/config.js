// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LIVES = 3;
export const MAX_LIVES = 5;

export const PLAYER = {
  radius: 16,
  speed: 360,
  accel: 2600,
  drag: 3.2,
  fireInterval: 0.16,
  rapidInterval: 0.08,
  bulletSpeed: 760,
  bulletRadius: 5,
  invulnerable: 2.0,
  shieldInvulnerable: 1.0,
};

export const BULLET = { life: 0.9 };

export const ORB = { radius: 7, speed: 230, life: 5 };

/** Scrap drones: name, size, hull, speed, score, colour, behaviour. All original. */
export const FOES = {
  scuttler: { radius: 18, hp: 1, speed: 78, score: 100, color: '#ff7a3c', dark: '#a83c12' },
  darter: { radius: 14, hp: 1, speed: 205, score: 150, color: '#ff4fd8', dark: '#a3127d' },
  spitter: { radius: 20, hp: 2, speed: 58, score: 200, color: '#b06bff', dark: '#5e2ea8' },
  brood: { radius: 27, hp: 3, speed: 48, score: 250, color: '#c8e64a', dark: '#6d8a12' },
  mite: { radius: 10, hp: 1, speed: 235, score: 50, color: '#ffe14d', dark: '#a88400' },
};

export const WAVE = {
  base: 8,
  perWave: 4,
  spawnInterval: 0.55,
  spawnIntervalMin: 0.26,
  introSeconds: 2.2,
  clearSeconds: 2.4,
  clearBonus: 100,
};

export const COMBO = { window: 2.5, max: 8 };

export const CORE = { radius: 9, value: 25, life: 9, magnet: 150, collect: 30 };

export const POWER = {
  triSeconds: 12,
  rapidSeconds: 10,
  dropChance: 0.09,
  coreChance: 0.42,
  life: 10,
};

export const PALETTE = {
  backdrop: '#05070f',
  spaceTop: '#0a1030',
  spaceBottom: '#04050c',
  nebulaA: 'rgba(64, 40, 160, 0.20)',
  nebulaB: 'rgba(16, 120, 140, 0.16)',
  nebulaC: 'rgba(180, 60, 120, 0.12)',
  star: '#dfe8ff',
  player: '#3ee6c4',
  playerDark: '#0e7d6b',
  cockpit: '#ffb347',
  bullet: '#8ff7ff',
  core: '#ffd94d',
  text: '#eef3ff',
  muted: '#93a0c4',
  gold: '#ffd94d',
  panel: 'rgba(10, 16, 38, 0.92)',
  panelEdge: '#2e4a7a',
  danger: '#ff5a5a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starforge-salvage.best';
