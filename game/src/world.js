// Island generation for Emberfall Isle II.
// One job: grow the island from a seed — biomes, tiles, resource nodes,
// and the fixed landmarks (trader hut, beacon site, drake lair, pond, dock).

import { TILE, WORLD, clamp, emptyInv } from './state.js';

// Tile codes
export const T = {
  DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, ASH: 5, LAVA: 6,
  ROCK: 7, DOCK: 8, POND: 9,
};

const CX = WORLD / 2, CY = WORLD / 2;

export function tileAt(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD || ty >= WORLD) return T.DEEP;
  return state.tiles[ty * WORLD + tx];
}

export function isWaterTile(t) { return t === T.DEEP || t === T.WATER || t === T.POND; }
export function isWalkableTile(t) { return t !== T.DEEP && t !== T.WATER && t !== T.LAVA && t !== T.POND; }

// A tile blocks walking when it holds a solid node or is a building.
export function solidAt(state, tx, ty) {
  const t = tileAt(state, tx, ty);
  if (!isWalkableTile(t)) return true;
  for (const b of state.buildings) {
    if (b.tx === tx && b.ty === ty && b.type !== 'farm') return true;
  }
  for (const n of state.nodes) {
    if (n.tx === tx && n.ty === ty && n.solid) return true;
  }
  return false;
}

export function generateWorld(state) {
  const rng = state.rng;
  const tiles = new Array(WORLD * WORLD).fill(T.DEEP);
  const deco = new Array(WORLD * WORLD).fill(0);

  // Elliptical island with a wobbly coast, a pond, and three biomes.
  for (let ty = 0; ty < WORLD; ty++) {
    for (let tx = 0; tx < WORLD; tx++) {
      const dx = (tx - CX) / 30, dy = (ty - CY) / 28;
      const wob = Math.sin(tx * 0.35) * 0.06 + Math.cos(ty * 0.3) * 0.06;
      const d = Math.sqrt(dx * dx + dy * dy) + wob;
      let t = T.DEEP;
      if (d < 1.0) t = T.WATER;
      if (d < 0.94) t = T.SAND;
      if (d < 0.86) t = T.GRASS;
      // Pinewood in the west, ember wastes in the north-east.
      if (t === T.GRASS && tx < 24 && rng() < 0.85) t = T.FOREST;
      if (t === T.GRASS && tx > 44 && ty < 28 && rng() < 0.9) t = T.ASH;
      if (t === T.GRASS && tx > 40 && ty < 24 && rng() < 0.25) t = T.ROCK;
      tiles[ty * WORLD + tx] = t;
      deco[ty * WORLD + tx] = Math.floor(rng() * 4);
    }
  }
  // Meadow pond (fish + drink here) and the south dock.
  const pond = { x: 40, y: 46, rx: 5, ry: 4 };
  for (let ty = 0; ty < WORLD; ty++) for (let tx = 0; tx < WORLD; tx++) {
    const dx = (tx - pond.x) / pond.rx, dy = (ty - pond.y) / pond.ry;
    if (dx * dx + dy * dy < 1) tiles[ty * WORLD + tx] = T.POND;
  }
  for (let ty = 60; ty < 66; ty++) {
    tiles[ty * WORLD + 36] = T.DOCK;
    tiles[ty * WORLD + 37] = T.DOCK;
  }
  // Lava pools inside the wastes.
  for (let i = 0; i < 7; i++) {
    const lx = 48 + Math.floor(rng() * 14), ly = 8 + Math.floor(rng() * 12);
    for (let ty = ly; ty < ly + 3; ty++) for (let tx = lx; tx < lx + 3; tx++) {
      if (tileAt({ tiles }, tx, ty) === T.ASH && rng() < 0.7) tiles[ty * WORLD + tx] = T.LAVA;
    }
  }
  state.tiles = tiles;
  state.deco = deco;

  // Landmarks: beacon stone circle (north meadow), drake lair (wastes), trader hut (dock).
  state.beacon = { built: false, lit: false, tx: 34, ty: 12 };
  state.trader = { x: (36.5) * TILE, y: 60.5 * TILE, name: 'Old Maren', hutTx: 38, hutTy: 60 };
  state.drakeLair = { tx: 56, ty: 14 };

  // Resource nodes, scattered by biome.
  const nodes = [];
  const addNode = (kind, tx, ty, hp) => {
    if (tileAt(state, tx, ty) === T.DEEP || tileAt(state, tx, ty) === T.WATER) return;
    nodes.push({ kind, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp, maxHp: hp, solid: kind !== 'fibre' && kind !== 'herb' && kind !== 'shell', regrow: 0, sway: rng() * 6.28 });
  };
  const scatter = (kind, count, pred, hp) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const tx = 4 + Math.floor(rng() * (WORLD - 8));
      const ty = 4 + Math.floor(rng() * (WORLD - 8));
      const t = tileAt(state, tx, ty);
      if (!pred(t)) continue;
      if (nodes.some((n) => n.tx === tx && n.ty === ty)) continue;
      if (Math.abs(tx - 36) < 3 && Math.abs(ty - 58) < 3) continue; // keep spawn clear
      addNode(kind, tx, ty, hp);
      placed++;
    }
  };
  const grassy = (t) => t === T.GRASS || t === T.FOREST;
  scatter('tree', 90, grassy, 3);
  scatter('pine', 46, (t) => t === T.FOREST, 4);
  scatter('rock', 34, (t) => t === T.GRASS || t === T.ASH || t === T.ROCK, 4);
  scatter('berry', 26, grassy, 2);
  scatter('mushroom', 18, (t) => t === T.FOREST, 1);
  scatter('herb', 20, grassy, 1);
  scatter('fibre', 40, (t) => t === T.GRASS, 1);
  scatter('ore', 16, (t) => t === T.ASH, 5);
  scatter('shell', 14, (t) => t === T.SAND, 1);
  scatter('palm', 10, (t) => t === T.SAND, 3);
  state.nodes = nodes;

  // Player spawns on the south meadow, near the beach and the trader.
  state.player = {
    x: 36.5 * TILE, y: 56 * TILE, vx: 0, vy: 0, r: 14,
    dir: -Math.PI / 2, moving: false, walkT: 0,
    hp: 100, maxHp: 100, hunger: 85, thirst: 80, stamina: 100,
    tool: 'hands', swingT: 0, swingTarget: null, hurtT: 0, eatT: 0,
    inv: emptyInv(), tools: {},
    name: 'Wren',
  };
  return state;
}

// Nearest node of any kind within radius of a point (for gathering).
export function nodeNear(state, x, y, radius) {
  let best = null, bd = radius;
  for (const n of state.nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// Regrow harvested nodes over time so the island never runs dry.
export function regrowNodes(state, dt) {
  for (const n of state.nodes) {
    if (n.hp <= 0) {
      n.regrow += dt;
      const wait = n.kind === 'ore' ? 240 : 150;
      if (n.regrow > wait) { n.hp = n.maxHp; n.regrow = 0; }
    }
  }
}

export function tileName(t) {
  return ['deep water', 'water', 'sand', 'meadow grass', 'pinewood floor', 'ash', 'lava', 'rock', 'dock', 'pond'][t] || 'land';
}
