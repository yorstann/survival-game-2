// Player movement, gathering, combat and eating for Emberfall Isle II.
// One job: everything Wren does — walk, swing a tool, eat, drink, sprint.

import { TILE, WORLD, clamp, dist, angleTo, ITEMS, toast, addScore } from './state.js';
import { tileAt, solidAt, nodeNear, T } from './world.js';

const SPEED = 165;
const SPRINT = 245;

// Tool power: how much damage a swing does to a node / enemy.
export const TOOL_POWER = { hands: 1, axe: 2, pick: 2, spear: 2, rod: 1, bow: 1, can: 0, hoe: 1 };
export const TOOL_RANGE = { hands: 74, axe: 84, pick: 84, spear: 108, rod: 96, bow: 320, can: 60, hoe: 70 };

export function updatePlayer(state, dt) {
  const p = state.player;
  if (!p || state.phase !== 'play') return;
  const k = state.keys;

  // Movement (WASD / arrows), sprint on Shift while stamina lasts.
  let mx = (k['KeyD'] || k['ArrowRight'] ? 1 : 0) - (k['KeyA'] || k['ArrowLeft'] ? 1 : 0);
  let my = (k['KeyS'] || k['ArrowDown'] ? 1 : 0) - (k['KeyW'] || k['ArrowUp'] ? 1 : 0);
  const sprinting = (k['ShiftLeft'] || k['ShiftRight']) && p.stamina > 1 && (mx || my);
  if (mx || my) {
    const len = Math.hypot(mx, my);
    const sp = sprinting ? SPRINT : SPEED;
    p.vx = (mx / len) * sp; p.vy = (my / len) * sp;
    p.dir = Math.atan2(p.vy, p.vx);
    p.moving = true;
    p.walkT += dt * (sprinting ? 11 : 8);
    if (sprinting) p.stamina = Math.max(0, p.stamina - 14 * dt);
  } else {
    p.vx = 0; p.vy = 0; p.moving = false;
  }
  if (!sprinting) p.stamina = Math.min(100, p.stamina + 9 * dt);

  // Axis-separated movement with tile + node collision.
  moveAxis(state, dt, 'x');
  moveAxis(state, dt, 'y');

  // Face the mouse when idle-ish, so the held tool points at the cursor.
  if (state.mouse.down || state.mouse.clicked) {
    p.dir = angleTo(p.x, p.y, state.mouse.wx, state.mouse.wy);
  }

  // Swing timer and action.
  if (p.swingT > 0) p.swingT -= dt;
  if (state.mouse.clicked) {
    state.mouse.clicked = false;
    tryAction(state);
  }
  if (p.hurtT > 0) p.hurtT -= dt;
  if (p.eatT > 0) p.eatT -= dt;

  // Hunger / thirst drain; faster at night and in storms.
  const night = state.dayT > 0.72 || state.dayT < 0.06;
  const drain = (night ? 1.5 : 1) * (state.weather === 'storm' ? 1.35 : 1);
  p.hunger = Math.max(0, p.hunger - 0.55 * drain * dt);
  p.thirst = Math.max(0, p.thirst - 0.7 * drain * dt);
  if (p.hunger <= 0) p.hp = Math.max(1, p.hp - 2.2 * dt);
  if (p.thirst <= 0) p.hp = Math.max(1, p.hp - 3.0 * dt);
  if (p.hp <= 0) die(state, 'hunger and thirst');
  if (p.hp > 0 && p.hunger > 60 && p.thirst > 60) p.hp = Math.min(p.maxHp, p.hp + 0.8 * dt);
}

function moveAxis(state, dt, axis) {
  const p = state.player;
  const v = axis === 'x' ? p.vx : p.vy;
  if (!v) return;
  const nx = p.x + (axis === 'x' ? v * dt : 0);
  const ny = p.y + (axis === 'y' ? v * dt : 0);
  const r = p.r - 3;
  // Check the four corners of the player's circle against solid tiles.
  for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
    const tx = Math.floor((nx + ox) / TILE), ty = Math.floor((ny + oy) / TILE);
    if (solidAt(state, tx, ty)) return;
  }
  // Enemies and the trader are soft obstacles: push out gently instead.
  p.x = nx; p.y = ny;
  p.x = clamp(p.x, TILE, (WORLD - 1) * TILE);
  p.y = clamp(p.y, TILE, (WORLD - 1) * TILE);
}

function tryAction(state) {
  const p = state.player;
  if (p.swingT > 0) return;
  const tx = state.mouse.wx, ty = state.mouse.wy;
  // 1. Enemy in range? Attack it.
  const range = TOOL_RANGE[p.tool] || 74;
  let foe = null, bd = range + 26;
  for (const e of state.enemies) {
    const d = dist(p.x, p.y, e.x, e.y);
    if (d < bd) { bd = d; foe = e; }
  }
  if (foe) { swingAt(state, foe); return; }
  // 2. Critter (rabbit) in range? Hunt it.
  for (const c of state.critters) {
    if (c.kind === 'rabbit' && dist(p.x, p.y, c.x, c.y) < range) { swingAt(state, c); return; }
  }
  // 3. Farm plot in range? Tend or harvest it (farms win over nearby nodes:
  // they are the player's own plots and the click means to work them).
  for (const f of state.farms) {
    if (dist(p.x, p.y, f.x, f.y) < range + 20) { tendFarm(state, f); return; }
  }
  // 4. Resource node in range? Gather it.
  const node = nodeNear(state, tx, ty, range + 30);
  if (node && dist(p.x, p.y, node.x, node.y) < range + 40) { gatherNode(state, node); return; }
  // 5. Beacon site? Light the beacon (needs Drake dead + built).
  const b = state.beacon;
  if (Math.abs(tx - (b.tx + 0.5) * TILE) < 60 && Math.abs(ty - (b.ty + 0.5) * TILE) < 60) {
    tryBeacon(state);
    return;
  }
  // 6. Trader nearby? Open the trade panel.
  if (state.trader && dist(p.x, p.y, state.trader.x, state.trader.y) < 130) {
    state.ui.traderOpen = !state.ui.traderOpen;
    return;
  }
  // 7. Water nearby? Drink (thirst).
  const t = tileAt(state, Math.floor(tx / TILE), Math.floor(ty / TILE));
  if ((t === T.POND || t === T.WATER) && dist(p.x, p.y, tx, ty) < 110) {
    p.thirst = Math.min(100, p.thirst + 45);
    toast(state, 'Cool water — thirst +45', '#8fd0ff');
    return;
  }
  // 8. Otherwise: walk-to handled by movement; show a soft "too far" hint.
  if (dist(p.x, p.y, tx, ty) > range + 40) {
    state.floats.push({ x: tx, y: ty - 10, text: 'too far', t: 0, color: '#c9c9c9' });
  }
}

function swingAt(state, foe) {
  const p = state.player;
  p.swingT = p.tool === 'spear' ? 0.5 : 0.38;
  p.swingTarget = foe;
  state.stats.swings++;
  p.stamina = Math.max(0, p.stamina - 3);
  const power = TOOL_POWER[p.tool] || 1;
  const base = p.tool === 'spear' ? 16 : p.tool === 'axe' ? 12 : p.tool === 'pick' ? 12 : 6;
  const dmg = base * power;
  foe.hp -= dmg;
  foe.flash = 0.15;
  foe.aggro = true;
  state.particles.push({ x: foe.x, y: foe.y - 10, vx: (Math.random() - 0.5) * 60, vy: -50, t: 0, life: 0.4, color: '#ffe08a', size: 4, kind: 'spark' });
  state.floats.push({ x: foe.x, y: foe.y - 26, text: `-${dmg}`, t: 0, color: '#ff9a7a' });
  if (foe.hp <= 0) killFoe(state, foe);
}

function killFoe(state, foe) {
  const p = state.player;
  state.kills++;
  addScore(state, foe.score || 25, 'driven off');
  const drops = { wolf: [['meat', 2], ['hide', 1]], imp: [['ore', 1], ['coin', 1]], crab: [['meat', 1], ['shell', 2]], shade: [['herb', 2], ['fibre', 1]], drake: [['heart', 1], ['ore', 3]], rabbit: [['meat', 1]] }[foe.kind] || [['meat', 1]];
  for (const [item, n] of drops) state.player.inv[item] = (state.player.inv[item] || 0) + n;
  toast(state, `${foe.name} driven off! +${drops.map(([i, n]) => `${n} ${ITEMS[i].name}`).join(', ')}`, '#ffd94d');
  if (foe.kind === 'drake') {
    state.drake = null;
    toast(state, 'The Ashen Drake is beaten — the beacon can be lit!', '#ff9a7a');
  }
  state.enemies = state.enemies.filter((e) => e !== foe);
  state.critters = state.critters.filter((c) => c !== foe);
}

export function gatherNode(state, node) {
  const p = state.player;
  p.swingT = 0.42;
  p.swingTarget = node;
  state.stats.swings++;
  const need = { tree: 'axe', pine: 'axe', palm: 'axe', rock: 'pick', ore: 'pick' }[node.kind];
  const hasTool = !need || state.player.tools[need];
  const dmg = hasTool ? (need ? 2 : 1) : 1;
  node.hp -= dmg;
  state.particles.push({ x: node.x, y: node.y - 14, vx: (Math.random() - 0.5) * 50, vy: -40, t: 0, life: 0.5, color: '#cfe8a8', size: 3, kind: 'leaf' });
  if (node.hp > 0) {
    state.floats.push({ x: node.x, y: node.y - 30, text: `${node.hp}/${node.maxHp}`, t: 0, color: '#e8e8e8' });
    return;
  }
  // Harvested: yield by node kind.
  const yields = {
    tree: [['wood', 3]], pine: [['wood', 4]], palm: [['wood', 3], ['fibre', 1]],
    rock: [['stone', 3]], ore: [['ore', 2]], berry: [['berry', 3], ['seed', 1]],
    mushroom: [['mushroom', 2]], herb: [['herb', 2]], fibre: [['fibre', 2]], shell: [['shell', 2]],
  }[node.kind] || [['wood', 1]];
  for (const [item, n] of yields) p.inv[item] = (p.inv[item] || 0) + n;
  if (node.kind === 'tree' || node.kind === 'pine' || node.kind === 'palm') state.gatheredWood += yields.find(([i]) => i === 'wood')?.[1] || 0;
  if (node.kind === 'ore') state.oreMined += yields.find(([i]) => i === 'ore')?.[1] || 0;
  state.gathered++;
  addScore(state, 4, 'gathered');
  state.floats.push({ x: node.x, y: node.y - 30, text: `+${yields.map(([i, n]) => `${n} ${ITEMS[i].name}`).join(' +')}`, t: 0, color: '#b8f09a' });
  node.hp = 0; node.regrow = 0;
  if (!hasTool && need) toast(state, `A ${need} would work this faster`, '#d8d8d8');
}

export function tendFarm(state, farm) {
  const p = state.player;
  if (farm.stage >= 3) {
    // Harvest.
    const yieldMap = { pumpkin: [['pumpkin', 2], ['seed', 1]], wheat: [['wheat', 3], ['seed', 1]], berry: [['berry', 4], ['seed', 1]] };
    for (const [item, n] of yieldMap[farm.crop] || [['pumpkin', 1]]) p.inv[item] = (p.inv[item] || 0) + n;
    state.gathered++;
    state.harvestedCrops++;
    addScore(state, 10, 'harvested');
    toast(state, `Harvested ${farm.crop}!`, '#b8f09a');
    farm.stage = 0; farm.crop = null; farm.watered = false; farm.growT = 0;
    return;
  }
  if (!farm.crop) {
    if (p.inv.seed > 0) {
      const crops = ['pumpkin', 'wheat', 'berry'];
      farm.crop = crops[Math.floor(Math.random() * crops.length)];
      p.inv.seed--;
      farm.stage = 1; farm.growT = 0;
      toast(state, `Planted ${farm.crop} seeds`, '#b8f09a');
    } else toast(state, 'Need seeds — gather berries or buy from Maren', '#ffd94d');
    return;
  }
  if (!farm.watered) {
    if (state.weather === 'rain' || state.weather === 'storm') { farm.watered = true; toast(state, 'Rain waters the plot', '#8fd0ff'); }
    else if (p.tools.can) { farm.watered = true; toast(state, 'Watered with the can', '#8fd0ff'); }
    else toast(state, 'Needs water — craft a watering can, or wait for rain', '#ffd94d');
  }
}

export function eatBest(state) {
  const p = state.player;
  const order = ['cooked', 'pumpkin', 'berry', 'wheat', 'mushroom', 'fish', 'meat'];
  for (const id of order) {
    if ((p.inv[id] || 0) > 0) {
      const item = ITEMS[id];
      if (id === 'fish' || id === 'meat') continue; // raw food is risky: cook it first
      p.inv[id]--;
      p.hunger = clamp(p.hunger + (item.food || 10), 0, 100);
      p.hp = clamp(p.hp + 3, 0, p.maxHp);
      state.eaten++;
      if (id === 'cooked') state.eatenCooked++;
      addScore(state, 3, 'ate');
      toast(state, `Ate ${item.name} (+${item.food || 10} hunger)`, '#b8f09a');
      return true;
    }
  }
  toast(state, 'Nothing edible — gather berries or cook a meal', '#ffd94d');
  return false;
}

export function drinkSkin(state) {
  const p = state.player;
  if ((p.inv.water || 0) > 0) {
    p.inv.water--;
    p.thirst = clamp(p.thirst + 50, 0, 100);
    toast(state, 'Drank from the waterskin (+50 thirst)', '#8fd0ff');
    return true;
  }
  toast(state, 'Waterskin empty — drink at the pond or sea', '#ffd94d');
  return false;
}

export function hurtPlayer(state, dmg, from) {
  const p = state.player;
  if (p.hurtT > 0 || state.phase !== 'play') return;
  p.hp -= dmg;
  p.hurtT = 0.6;
  state.floats.push({ x: p.x, y: p.y - 30, text: `-${dmg}`, t: 0, color: '#ff7a6a' });
  if (p.hp <= 0) die(state, from || 'the wilds');
}

export function tryBeacon(state) {
  const b = state.beacon;
  if (!b.built) { toast(state, 'A beacon must be built here first (craft menu → Build)', '#ffd94d'); return; }
  if (b.lit) return;
  if (state.drake) { toast(state, 'The Ashen Drake guards the beacon — defeat it first!', '#ff9a7a'); return; }
  b.lit = true;
  addScore(state, 200, 'beacon lit');
  winGame(state, 'beacon');
}

export function winGame(state, how) {
  if (state.phase !== 'play') return;
  state.phase = 'win';
  state.over = { how, days: state.day, score: state.score, kills: state.kills, gathered: state.gathered, built: state.built, eaten: state.eaten };
}

export function die(state, cause) {
  if (state.phase !== 'play') return;
  state.phase = 'lose';
  state.over = { how: cause, days: state.day, score: state.score, kills: state.kills, gathered: state.gathered, built: state.built, eaten: state.eaten };
}
