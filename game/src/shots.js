// Screenshot staging for Emberfall Isle II.
// One job: given ?shot=<name>, put the live game into a rich, readable
// moment using only the game's own systems — real renders, never composites.

import { TILE } from './state.js';
import { spawnEnemy, spawnCritter } from './enemies.js';

function give(state, items) {
  for (const [k, n] of Object.entries(items)) state.player.inv[k] = (state.player.inv[k] || 0) + n;
}

function buildCamp(state, cx, cy) {
  // A lived-in base: campfire, workbench, shelter, walls, torch posts, farms.
  const put = (type, dx, dy) => {
    const tx = cx + dx, ty = cy + dy;
    state.buildings.push({ type, tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, hp: 50, lit: type === 'campfire' || type === 'torchpost', t: 0 });
    if (type === 'farm') state.farms.push({ tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, crop: null, stage: 0, watered: false, growT: 0 });
  };
  put('campfire', 0, 0);
  put('workbench', 2, 0);
  put('shelter', -2, 1);
  put('wall', -3, -1); put('wall', -3, 0); put('wall', -3, 1);
  put('torchpost', 1, -2); put('torchpost', -1, -2);
  put('farm', 2, 2); put('farm', 3, 2); put('farm', 2, 3);
  // Crops at three stages of growth.
  state.farms[0].crop = 'pumpkin'; state.farms[0].stage = 1; state.farms[0].watered = true;
  state.farms[1].crop = 'wheat'; state.farms[1].stage = 2; state.farms[1].watered = true;
  state.farms[2].crop = 'berry'; state.farms[2].stage = 3; state.farms[2].watered = false;
  return { x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE };
}

export function stageShot(state, name) {
  const p = state.player;
  state.phase = 'play';
  state.ui.craftOpen = false;
  state.ui.traderOpen = false;
  state.ui.helpOpen = false;

  if (name === 'base') {
    // Shot 1: base camp, crafting menu open, inventory full, crops growing.
    state.day = 2; state.dayT = 0.22; state.weather = 'clear'; state.weatherT = 90;
    // Clear nodes around the camp so structures never overlap a tree.
    state.nodes = state.nodes.filter((n) => Math.hypot(n.tx - 36, n.ty - 52) > 6);
    const c = buildCamp(state, 36, 52);
    p.x = c.x + 60; p.y = c.y + 90;
    p.tool = 'can'; p.tools.can = true; p.tools.axe = true; p.tools.hoe = true;
    give(state, { wood: 24, stone: 18, fibre: 14, berry: 9, fish: 4, meat: 2, cooked: 2, herb: 5, seed: 6, coin: 8, ore: 3, shell: 4, hide: 2 });
    state.ui.craftOpen = true; state.ui.craftTab = 'build';
    state.questIdx = 2;
    spawnCritter(state, 'rabbit', c.x - 120, c.y + 60);
    state.messages.push({ text: 'Quest complete: Tools of the Trade! (+50)', t: 0, color: '#ffd94d' });
  } else if (name === 'forest') {
    // Shot 2: dusk rain in the pinewood, mid-fight with wolves.
    state.day = 3; state.dayT = 0.55; state.weather = 'rain'; state.weatherT = 80;
    p.x = 18 * TILE; p.y = 30 * TILE;
    p.tool = 'spear'; p.tools.spear = true; p.tools.axe = true;
    give(state, { wood: 12, stone: 9, fibre: 8, berry: 5, mushroom: 4, herb: 3, meat: 1, coin: 4 });
    p.hunger = 58; p.thirst = 64; p.hp = 82;
    const w1 = spawnEnemy(state, 'wolf', p.x + 90, p.y - 40);
    const w2 = spawnEnemy(state, 'wolf', p.x - 140, p.y + 70);
    w1.aggro = true; w2.aggro = true; w1.hp = 18;
    p.swingT = 0.3; p.swingTarget = w1;
    state.questIdx = 3;
    state.messages.push({ text: 'Rain moves in — crops drink, hunger drains faster', t: 0, color: '#8fd0ff' });
  } else if (name === 'night') {
    // Shot 3: night in the ember wastes, lantern light, imps and lava.
    state.day = 4; state.dayT = 0.8; state.weather = 'clear'; state.weatherT = 90;
    p.x = 47 * TILE; p.y = 20 * TILE;
    p.tool = 'lantern'; p.tools.lantern = true; p.tools.pick = true; p.tools.spear = true;
    give(state, { wood: 16, stone: 12, fibre: 6, berry: 3, ore: 5, coin: 9, hide: 3, cooked: 1 });
    p.hunger = 62; p.thirst = 48; p.hp = 74;
    const i1 = spawnEnemy(state, 'imp', p.x + 130, p.y - 60);
    const i2 = spawnEnemy(state, 'imp', p.x - 110, p.y + 90);
    i1.aggro = true; i2.aggro = true;
    state.projectiles.push({ x: i1.x, y: i1.y, vx: -200, vy: 120, t: 0, life: 1.2, dmg: 6, from: 'imp', color: '#ff7a3c', size: 6 });
    state.nodes = state.nodes.filter((n) => Math.hypot(n.tx - 47, n.ty - 20) > 4);
    state.buildings.push({ type: 'torchpost', tx: 48, ty: 19, x: 48.5 * TILE, y: 19.5 * TILE, hp: 50, lit: true, t: 0 });
    state.buildings.push({ type: 'torchpost', tx: 45, ty: 22, x: 45.5 * TILE, y: 22.5 * TILE, hp: 50, lit: true, t: 0 });
    state.questIdx = 5;
    state.mapRevealed = true;
    spawnCritter(state, 'firefly', p.x - 60, p.y - 80);
    spawnCritter(state, 'firefly', p.x + 90, p.y + 40);
    spawnCritter(state, 'firefly', p.x - 30, p.y + 110);
  } else if (name === 'feast') {
    // Shot 4: HUD-heavy survival moment — low hunger, storm, crafting open, trader near.
    state.day = 5; state.dayT = 0.5; state.weather = 'storm'; state.weatherT = 70;
    p.x = 36 * TILE; p.y = 58 * TILE;
    p.tool = 'rod'; p.tools.rod = true; p.tools.axe = true; p.tools.spear = true;
    give(state, { wood: 20, stone: 14, fibre: 10, berry: 2, fish: 6, meat: 3, pumpkin: 2, wheat: 4, herb: 4, seed: 2, coin: 12, shell: 6, hide: 2, ore: 4 });
    p.hunger = 18; p.thirst = 30; p.hp = 66; p.stamina = 42;
    state.ui.craftOpen = true; state.ui.craftTab = 'tools';
    state.questIdx = 5;
    const c = spawnEnemy(state, 'crab', p.x + 120, p.y + 60);
    c.aggro = true;
    state.messages.push({ text: 'A storm rolls in — shades hunt in the dark', t: 0, color: '#c9a8ff' });
    state.messages.push({ text: '⚠ STARVING — eat!', t: 0, color: '#ff8c6a' });
  }
  state.shot = name;
}
