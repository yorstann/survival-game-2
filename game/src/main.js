// Boot and game loop for Emberfall Isle II.
// One job: start the game, run the update/render loop, and translate keys
// and clicks into actions. The rules live in the other modules.

import { createState, clamp } from './state.js';
import { generateWorld, regrowNodes } from './world.js';
import { updatePlayer, eatBest, drinkSkin, winGame } from './player.js';
import { updateEnemies, updateSpawns } from './enemies.js';
import { craft, build, tryFish, useBandage, RECIPES, BUILDINGS } from './crafting.js';
import { updateQuests } from './quests.js';
import { updateWeather, updateClock } from './weather.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';
import { sfx, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 11);
const state = createState(seed);
generateWorld(state);
bindInput(state, canvas);

let last = performance.now();
let acc = 0;

function update(dt) {
  if (state.phase === 'title') {
    state.time += dt;
    if (state.keyPressed === 'Enter' || state.mouse.clicked) {
      state.mouse.clicked = false;
      state.keyPressed = null;
      state.phase = 'play';
      unlockAudio();
    }
    return;
  }
  if (state.paused) return;
  if (state.phase !== 'play') {
    state.time += dt;
    if (state.keyPressed === 'KeyR' || state.mouse.clicked) restart();
    return;
  }
  state.time += dt;
  state.stats.playSeconds += dt;

  // Keyboard shortcuts (consume the pressed key once).
  const kp = state.keyPressed;
  state.keyPressed = null;
  if (kp === 'KeyE') {
    if (state.ui.traderOpen) state.ui.traderOpen = false;
    else if (state.trader && Math.hypot(state.trader.x - state.player.x, state.trader.y - state.player.y) < 130) state.ui.traderOpen = true;
    else eatBest(state);
  }
  if (kp === 'KeyF') drinkSkin(state);
  if (kp === 'KeyB') useBandage(state);
  if (kp === 'KeyC') { state.ui.craftOpen = !state.ui.craftOpen; state.ui.traderOpen = false; }
  if (kp === 'KeyQ') state.ui.craftTab = state.ui.craftTab === 'tools' ? 'build' : 'tools';
  if (kp === 'KeyH') state.ui.helpOpen = !state.ui.helpOpen;
  if (kp === 'KeyM') state.muted = !state.muted;
  if (kp === 'KeyP' || kp === 'Escape') state.paused = !state.paused;
  if (kp === 'KeyR') restart();
  if (kp === 'Digit1') build(state, 'campfire');
  if (kp === 'Digit2') build(state, 'shelter');
  if (kp === 'Digit3') craft(state, 'spear');
  if (kp === 'Digit4') craft(state, 'torch');
  // Tool select.
  const toolKeys = { Digit5: 'axe', Digit6: 'pick', Digit7: 'rod', Digit8: 'bow', Digit9: 'can' };
  if (toolKeys[kp] && state.player.tools[toolKeys[kp]]) state.player.tool = toolKeys[kp];

  // Panel clicks: craft rows and tabs.
  if (state.mouse.clicked) handlePanelClick(state);

  updateClock(state, dt);
  updateWeather(state, dt);
  updatePlayer(state, dt);
  updateSpawns(state, dt);
  updateEnemies(state, dt);
  regrowNodes(state, dt);
  updateQuests(state);
  updateParticles(state, dt);
  if (state.rescueArrived) { state.rescueArrived = false; winGame(state, 'rescue'); }

  // Campfire heals, shelter skips the night.
  const p = state.player;
  const nearFire = state.buildings.some((b) => b.type === 'campfire' && Math.hypot(b.x - p.x, b.y - p.y) < 130);
  if (nearFire) p.hp = clamp(p.hp + 1.5 * dt, 0, p.maxHp);
  const nearShelter = state.buildings.some((b) => b.type === 'shelter' && Math.hypot(b.x - p.x, b.y - p.y) < 110);
  if (nearShelter && state.dayT > 0.62) {
    // Sleeping skips to dawn, healed.
    state.dayT = 0.02;
    p.hp = p.maxHp;
    p.hunger = Math.max(10, p.hunger - 15);
    state.messages.push({ text: 'You sleep through the night, safe in your shelter', t: 0, color: '#b8f09a' });
  }
}

function updateParticles(state, dt) {
  for (const pt of state.particles) {
    pt.t += dt;
    pt.x += (pt.vx || 0) * dt;
    pt.y += (pt.vy || 0) * dt;
    if (pt.kind === 'leaf') pt.vy = (pt.vy || 0) + 30 * dt;
    if (pt.kind === 'ember') { pt.vy = (pt.vy || 0) - 20 * dt; pt.vx = (pt.vx || 0) + Math.sin(state.time * 3 + pt.x) * 8 * dt; }
  }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);
  // Ambient particles: leaves in the forest, embers in the wastes, fireflies at night.
  const p = state.player;
  if (Math.random() < dt * 6) {
    const px = p.x / 48;
    if (px < 26) state.particles.push({ x: p.x + (Math.random() - 0.5) * 700, y: p.y + (Math.random() - 0.5) * 500, vx: -14, vy: 22, t: 0, life: 3, color: '#7dc383', size: 3, kind: 'leaf' });
    else if (px > 42) state.particles.push({ x: p.x + (Math.random() - 0.5) * 700, y: p.y + (Math.random() - 0.5) * 500, vx: 8, vy: -26, t: 0, life: 2.5, color: '#ff8c42', size: 3, kind: 'ember' });
  }
  // Campfire smoke.
  for (const b of state.buildings) {
    if ((b.type === 'campfire' || b.type === 'torchpost') && Math.random() < dt * 4) {
      state.particles.push({ x: b.x + (Math.random() - 0.5) * 8, y: b.y - 14, vx: 4, vy: -34, t: 0, life: 1.6, color: 'rgba(200,200,200,0.5)', size: 4, kind: 'smoke' });
    }
  }
}

function handlePanelClick(state) {
  const mx = state.mouse.x, my = state.mouse.y;
  const w = canvas.width, h = canvas.height;
  // Craft panel rows.
  if (state.ui.craftOpen) {
    const x = w - 420, y = 130;
    const rows = state.ui.craftTab === 'tools' ? RECIPES : BUILDINGS;
    for (let i = 0; i < rows.length; i++) {
      const ry = y + 62 + i * 34;
      if (mx > x + 8 && mx < x + 392 && my > ry - 13 && my < ry + 15) {
        if (state.ui.craftTab === 'tools') craft(state, rows[i].id);
        else build(state, rows[i].id);
        return;
      }
    }
    // Tab toggle zone (the [Tools & Food]/[Build] line).
    if (mx > x && mx < x + 400 && my > y + 30 && my < y + 56) {
      state.ui.craftTab = state.ui.craftTab === 'tools' ? 'build' : 'tools';
      return;
    }
  }
}

function restart() {
  // Rebuild the world but keep the live input objects (the input module
  // captured them by reference at bind time).
  const keepSeed = state.seed;
  const keys = state.keys, mouse = state.mouse, cam = state.cam;
  const fresh = createState(keepSeed);
  generateWorld(fresh);
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, fresh);
  state.keys = keys; state.mouse = mouse; state.cam = cam;
  state.phase = 'play';
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render(ctx, state, canvas.width, canvas.height);
  requestAnimationFrame(loop);
}

// Trader clicks are handled here (needs the quests module's trade lists).
import('./quests.js').then(({ TRADE_SELL, TRADE_BUY, doTrade }) => {
  state.__trader = { TRADE_SELL, TRADE_BUY, doTrade };
  canvas.addEventListener('mousedown', () => {
    if (!state.ui.traderOpen) return;
    const mx = state.mouse.x, my = state.mouse.y;
    const w = canvas.width;
    const x = w / 2 - 260, y = 120;
    TRADE_SELL.forEach((tr, i) => {
      const ry = y + 122 + i * 30;
      if (mx > x + 12 && mx < x + 508 && my > ry - 12 && my < ry + 14) doTrade(state, tr, 'sell');
    });
    const by = y + 122 + TRADE_SELL.length * 30 + 16;
    TRADE_BUY.forEach((tr, i) => {
      const ry = by + 24 + i * 30;
      if (mx > x + 12 && mx < x + 508 && my > ry - 12 && my < ry + 14) doTrade(state, tr, 'buy');
    });
  });
});

// Fishing hook: a click on water with the rod equipped. When the rod
// actually fishes, swallow the click so the gather action does not fire too.
canvas.addEventListener('mousedown', () => {
  if (state.phase === 'play' && state.player.tool === 'rod' && tryFish(state)) state.mouse.clicked = false;
});

// Stage a screenshot scene, or autostart for tests.
const shot = params.get('shot');
if (shot) {
  state.phase = 'play';
  stageShot(state, shot);
} else if (params.get('autostart') === '1') {
  state.phase = 'play';
}

// Debug hooks for automated playtests (and nothing else).
window.EMBER = {
  state,
  version: 'emberfall-2.0',
  give(item, n) { state.player.inv[item] = (state.player.inv[item] || 0) + n; },
  teleport(x, y) { state.player.x = x; state.player.y = y; },
  setDay(d, t) { state.day = d; state.dayT = t; },
  setWeather(w) { state.weather = w; state.weatherT = 999; },
  win() { winGame(state, 'beacon'); },
  kill() { state.player.hp = 0; },
  craft: (id) => craft(state, id),
  build: (id) => build(state, id),
  eatBest: () => eatBest(state),
  drinkSkin: () => drinkSkin(state),
};

document.getElementById('status').textContent = 'Emberfall Isle II loaded. Press Enter or click to play.';
requestAnimationFrame(loop);
