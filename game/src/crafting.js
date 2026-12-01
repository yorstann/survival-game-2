// Crafting, cooking and building for Emberfall Isle II.
// One job: every recipe, what it costs, and placing structures on the island.

import { TILE, clamp, ITEMS, toast, addScore } from './state.js';
import { tileAt, solidAt, T } from './world.js';

// { id, name, cost {item: n}, needs: 'hand' | 'bench' | 'fire', gives, desc }
export const RECIPES = [
  { id: 'axe',    name: 'Stone Axe',    cost: { stone: 3, wood: 2 },   needs: 'bench', gives: 'tool:axe',    desc: 'Fells trees twice as fast' },
  { id: 'pick',   name: 'Pickaxe',      cost: { stone: 3, wood: 3 },   needs: 'bench', gives: 'tool:pick',   desc: 'Cracks rocks and ember ore' },
  { id: 'rod',    name: 'Fishing Rod',  cost: { wood: 2, fibre: 2 },   needs: 'bench', gives: 'tool:rod',    desc: 'Fish at the pond or the sea' },
  { id: 'spear',  name: 'Spear',        cost: { wood: 3, fibre: 2 },   needs: 'bench', gives: 'tool:spear',  desc: 'Long reach, heavy hits' },
  { id: 'bow',    name: 'Bow',          cost: { wood: 4, fibre: 2 },   needs: 'bench', gives: 'tool:bow',    desc: 'Shoot from afar (uses arrows)' },
  { id: 'lantern',name: 'Lantern',      cost: { ore: 2, fibre: 1, wood: 1 }, needs: 'bench', gives: 'tool:lantern', desc: 'A wide ring of light at night' },
  { id: 'can',    name: 'Watering Can', cost: { ore: 2, wood: 1 },     needs: 'bench', gives: 'tool:can',    desc: 'Waters farm plots' },
  { id: 'hoe',    name: 'Hoe',          cost: { wood: 2, stone: 2 },   needs: 'bench', gives: 'tool:hoe',    desc: 'Tills grass into farm plots' },
  { id: 'torch',  name: 'Torch',        cost: { wood: 1, fibre: 1 },   needs: 'hand',  gives: 'tool:torch',  desc: 'Light in hand; wolves hate it' },
  { id: 'bandage',name: 'Bandage',      cost: { fibre: 2, herb: 1 },   needs: 'hand',  gives: 'item:bandage', desc: 'Heals 30 health (press B)' },
  { id: 'skin',   name: 'Waterskin',    cost: { hide: 1, fibre: 2 },   needs: 'hand',  gives: 'item:water',  desc: 'Carries 3 drinks (press F)' },
  { id: 'arrows', name: 'Arrows ×5',    cost: { wood: 1, fibre: 1 },   needs: 'hand',  gives: 'item:arrows', desc: 'Ammo for the bow' },
  { id: 'cooked', name: 'Cooked Meal',  cost: { fish: 1 },             needs: 'fire',  gives: 'item:cooked', desc: 'A hot meal: +55 hunger' },
  { id: 'cookedmeat', name: 'Roast Meat', cost: { meat: 1 },           needs: 'fire',  gives: 'item:cooked', desc: 'A hot meal: +55 hunger' },
];

// Buildings: { id, name, cost, desc }
export const BUILDINGS = [
  { id: 'campfire', name: 'Campfire',  cost: { wood: 5, stone: 3 }, desc: 'Cook here; its light keeps wolves away' },
  { id: 'workbench',name: 'Workbench', cost: { wood: 6, stone: 4 }, desc: 'Unlocks axes, rods, spears and more' },
  { id: 'shelter',  name: 'Shelter',   cost: { wood: 8, fibre: 4 }, desc: 'Sleep here: heals and skips the night' },
  { id: 'wall',     name: 'Palisade',  cost: { wood: 2 },           desc: 'A stout wooden wall' },
  { id: 'torchpost',name: 'Torch Post',cost: { wood: 1, fibre: 1 }, desc: 'A standing flame for dark nights' },
  { id: 'farm',     name: 'Farm Plot', cost: { wood: 3, fibre: 2 }, desc: 'Till, plant, water, harvest' },
  { id: 'beacon',   name: 'Beacon',    cost: { wood: 8, stone: 6, ore: 3 }, desc: 'Light it once the Drake is beaten' },
];

export function canAfford(inv, cost) {
  return Object.entries(cost).every(([item, n]) => (inv[item] || 0) >= n);
}

export function payCost(inv, cost) {
  for (const [item, n] of Object.entries(cost)) inv[item] -= n;
}

function nearBenchOrFire(state, need) {
  const p = state.player;
  for (const b of state.buildings) {
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (need === 'bench' && b.type === 'workbench' && d < 170) return true;
    if (need === 'fire' && b.type === 'campfire' && d < 170) return true;
  }
  return false;
}

export function craft(state, recipeId) {
  const p = state.player;
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return false;
  if (r.needs === 'bench' && !nearBenchOrFire(state, 'bench')) { toast(state, 'Need a workbench nearby', '#ffd94d'); return false; }
  if (r.needs === 'fire' && !nearBenchOrFire(state, 'fire')) { toast(state, 'Need a campfire nearby', '#ffd94d'); return false; }
  if (!canAfford(p.inv, r.cost)) { toast(state, `Need ${Object.entries(r.cost).map(([i, n]) => `${n} ${ITEMS[i].name}`).join(', ')}`, '#ffd94d'); return false; }
  payCost(p.inv, r.cost);
  state.crafted++;
  if (r.gives.startsWith('tool:')) {
    const tool = r.gives.slice(5);
    p.tools[tool] = true;
    p.tool = tool;
    toast(state, `Crafted ${r.name}! (equipped)`, '#b8f09a');
  } else if (r.gives.startsWith('item:')) {
    const item = r.gives.slice(5);
    if (item === 'bandage') { p.hp = clamp(p.hp + 30, 0, p.maxHp); toast(state, 'Bandage applied (+30 health)', '#b8f09a'); }
    else { p.inv[item] = (p.inv[item] || 0) + (item === 'arrows' ? 5 : 1); toast(state, `Crafted ${r.name}`, '#b8f09a'); }
  }
  addScore(state, 12, 'crafted');
  return true;
}

// Place a building at the tile in front of the player.
export function build(state, buildId) {
  const p = state.player;
  const b = BUILDINGS.find((x) => x.id === buildId);
  if (!b) return false;
  if (!canAfford(p.inv, b.cost)) { toast(state, `Need ${Object.entries(b.cost).map(([i, n]) => `${n} ${ITEMS[i].name}`).join(', ')}`, '#ffd94d'); return false; }
  // Beacon only at the stone circle.
  let tx = Math.floor((p.x + Math.cos(p.dir) * 60) / TILE);
  let ty = Math.floor((p.y + Math.sin(p.dir) * 60) / TILE);
  if (buildId === 'beacon') { tx = state.beacon.tx; ty = state.beacon.ty; }
  // If the spot in front is taken, try the tiles around the player instead.
  const ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
  const spots = buildId === 'beacon' ? [[tx, ty]] : [[tx, ty], [ptx + 1, pty], [ptx - 1, pty], [ptx, pty + 1], [ptx, pty - 1], [ptx + 1, pty + 1], [ptx - 1, pty - 1]];
  let spot = null;
  for (const [sx, sy] of spots) {
    if (buildId === 'farm') {
      const t = tileAt(state, sx, sy);
      if ((t === T.GRASS || t === T.FOREST) && !state.farms.some((f) => f.tx === sx && f.ty === sy)) { spot = [sx, sy]; break; }
    } else if (!solidAt(state, sx, sy)) { spot = [sx, sy]; break; }
  }
  if (!spot) { toast(state, 'No room there — pick a clear spot', '#ffd94d'); return false; }
  [tx, ty] = spot;
  if (buildId === 'beacon' && state.beacon.built) { toast(state, 'The beacon already stands', '#ffd94d'); return false; }
  payCost(p.inv, b.cost);
  const placed = { type: buildId, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp: 50, lit: buildId === 'campfire' || buildId === 'torchpost', t: 0 };
  state.buildings.push(placed);
  if (buildId === 'farm') state.farms.push({ tx, ty, x: placed.x, y: placed.y, crop: null, stage: 0, watered: false, growT: 0 });
  if (buildId === 'beacon') state.beacon.built = true;
  state.built++;
  addScore(state, 20, 'built');
  toast(state, `Built ${b.name}!`, '#b8f09a');
  return true;
}

// Fishing: click water with the rod equipped.
export function tryFish(state) {
  const p = state.player;
  if (!p.tools.rod) { toast(state, 'Need a fishing rod (craft at a workbench)', '#ffd94d'); return false; }
  const t = tileAt(state, Math.floor(state.mouse.wx / TILE), Math.floor(state.mouse.wy / TILE));
  if (t !== T.WATER && t !== T.POND) return false;
  if (Math.hypot(state.mouse.wx - p.x, state.mouse.wy - p.y) > 130) { toast(state, 'Too far to fish — stand at the water’s edge', '#ffd94d'); return false; }
  p.swingT = 0.9;
  const caught = Math.random() < 0.75;
  if (caught) {
    p.inv.fish++;
    state.gathered++;
    addScore(state, 8, 'fished');
    toast(state, 'Caught a fish!', '#8fd0ff');
  } else toast(state, 'The fish got away…', '#d8d8d8');
  return true;
}

export function useBandage(state) {
  const p = state.player;
  if (p.hp >= p.maxHp) { toast(state, 'Already at full health', '#d8d8d8'); return; }
  // Bandages are crafted, not carried: craft one on the spot if possible.
  if (canAfford(p.inv, { fibre: 2, herb: 1 })) {
    payCost(p.inv, { fibre: 2, herb: 1 });
    p.hp = clamp(p.hp + 30, 0, p.maxHp);
    toast(state, 'Bandage applied (+30 health)', '#b8f09a');
  } else toast(state, 'Need 2 fibre + 1 herb for a bandage', '#ffd94d');
}
