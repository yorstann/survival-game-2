// Shared state and helpers for Emberfall Isle II.
// One job: the shape of the whole game state, the seeded RNG, and small
// pure helpers every other module uses. No drawing, no input, no rules here.

export const TILE = 48; // pixels per world tile
export const WORLD = 72; // tiles per side (island is an ellipse inside)
export const DAY_LEN = 240; // seconds per full day
export const RESCUE_DAY = 7; // rescue boat arrives at dawn of this day

// Deterministic RNG so a seed always grows the same island.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
export function angleTo(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); }

// Item catalogue: id -> { name, icon (drawn glyph), color, food?, water? }
export const ITEMS = {
  wood:    { name: 'Wood',      icon: '🪵', color: '#a9713f' },
  stone:   { name: 'Stone',     icon: '🪨', color: '#9aa3ad' },
  fibre:   { name: 'Fibre',     icon: '🌿', color: '#7dc383' },
  berry:   { name: 'Berries',   icon: '🫐', color: '#c94f7c', food: 18 },
  mushroom:{ name: 'Mushroom',  icon: '🍄', color: '#d8c49a', food: 12 },
  herb:    { name: 'Herb',      icon: '🌱', color: '#5fbf6a' },
  fish:    { name: 'Raw Fish',  icon: '🐟', color: '#7fb7d9' },
  meat:    { name: 'Raw Meat',  icon: '🍖', color: '#c96a5a' },
  cooked:  { name: 'Cooked Meal', icon: '🍲', color: '#e0a458', food: 55 },
  hide:    { name: 'Hide',      icon: '🦴', color: '#cbb28a' },
  ore:     { name: 'Ember Ore', icon: '🔶', color: '#ff8c42' },
  shell:   { name: 'Shell',     icon: '🐚', color: '#f2d7c9' },
  coin:    { name: 'Coins',     icon: '🪙', color: '#f2c94c' },
  seed:    { name: 'Seeds',     icon: '🌰', color: '#b08954' },
  pumpkin: { name: 'Pumpkin',   icon: '🎃', color: '#e07b39', food: 30 },
  wheat:   { name: 'Wheat',     icon: '🌾', color: '#e3c878', food: 14 },
  water:   { name: 'Waterskin', icon: '💧', color: '#6db7e8' },
  arrows:  { name: 'Arrows',    icon: '🏹', color: '#c9a86a' },
  heart:   { name: 'Drake Heart', icon: '❤️‍🔥', color: '#ff5a4e' },
};

export function emptyInv() {
  const inv = {};
  for (const k of Object.keys(ITEMS)) inv[k] = 0;
  return inv;
}

export function createState(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    time: 0,            // seconds since play began
    day: 1,
    dayT: 0.18,         // 0..1 through the day; 0 = dawn
    phase: 'title',     // title | play | win | lose
    paused: false,
    muted: false,
    over: null,         // win/lose summary once phase ends
    tiles: [],          // WORLD x WORLD tile codes
    deco: [],           // per-tile decoration variant
    nodes: [],          // harvestable resource nodes
    buildings: [],      // placed structures
    farms: [],          // tilled farm plots
    enemies: [],
    critters: [],
    particles: [],
    projectiles: [],
    floats: [],         // floating combat/pickup text
    player: null,
    trader: null,
    drake: null,
    beacon: { built: false, lit: false, tx: 0, ty: 0 },
    weather: 'clear',   // clear | rain | storm | fog
    weatherT: 0,
    questIdx: 0,
    questsDone: [],
    score: 0,
    kills: 0, gathered: 0, eaten: 0, built: 0, traded: 0, crafted: 0,
    gatheredWood: 0, oreMined: 0, eatenCooked: 0, harvestedCrops: 0,
    mapRevealed: false, rescueArrived: false,
    messages: [],       // toast lines {text, t, color}
    cam: { x: 0, y: 0 },
    keys: {},
    mouse: { x: 0, y: 0, down: false, clicked: false, wx: 0, wy: 0 },
    ui: { craftOpen: false, craftTab: 'tools', traderOpen: false, helpOpen: false, buildSel: -1, hover: null },
    shot: null,
    stats: { playSeconds: 0, swings: 0 },
  };
}

export function toast(state, text, color = '#ffe9a8') {
  state.messages.push({ text, t: 0, color });
  if (state.messages.length > 4) state.messages.shift();
}

export function addScore(state, n, why) {
  state.score += n;
  if (why) state.floats.push({ x: state.player.x, y: state.player.y - 34, text: `+${n} ${why}`, t: 0, color: '#ffd94d' });
}
