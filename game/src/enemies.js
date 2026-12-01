// Enemies and critters for Emberfall Isle II.
// One job: spawn the island's threats, give each a distinct behaviour,
// and run their movement, attacks and projectiles.

import { TILE, WORLD, clamp, dist, angleTo } from './state.js';
import { tileAt, T } from './world.js';
import { hurtPlayer } from './player.js';

const KINDS = {
  wolf:  { name: 'Ember Wolf',  hp: 30, speed: 118, dmg: 8,  range: 300, score: 25, aggroR: 300 },
  imp:   { name: 'Ember Imp',   hp: 20, speed: 82,  dmg: 6,  range: 260, score: 30, aggroR: 340 },
  crab:  { name: 'Shore Crab',  hp: 42, speed: 52,  dmg: 10, range: 180, score: 30, aggroR: 220 },
  shade: { name: 'Night Shade', hp: 25, speed: 148, dmg: 10, range: 320, score: 35, aggroR: 380 },
  drake: { name: 'Ashen Drake', hp: 230, speed: 66, dmg: 16, range: 420, score: 300, aggroR: 520 },
};

export function spawnEnemy(state, kind, x, y) {
  const k = KINDS[kind];
  const e = {
    kind, name: k.name, x, y, r: kind === 'drake' ? 34 : kind === 'crab' ? 18 : 15,
    hp: k.hp, maxHp: k.hp, speed: k.speed, dmg: k.dmg, range: k.range, score: k.score,
    aggroR: k.aggroR, dir: 0, aggro: false, atkT: 0, flash: 0, walkT: Math.random() * 6,
    wanderA: Math.random() * Math.PI * 2, wanderT: 0, fireT: 2, breathT: 3,
  };
  state.enemies.push(e);
  if (kind === 'drake') state.drake = e;
  return e;
}

export function spawnCritter(state, kind, x, y) {
  state.critters.push({ kind, name: kind === 'rabbit' ? 'Rabbit' : 'Firefly', x, y, r: 8, hp: 5, maxHp: 5, dir: 0, flash: 0, aggro: false, wanderA: Math.random() * 6.28, wanderT: 0, walkT: 0, atkT: 0 });
}

// Keep the island threatening: spawn by biome, time of day and weather.
export function updateSpawns(state, dt) {
  const p = state.player;
  if (!p || state.phase !== 'play') return;
  const night = state.dayT > 0.72 || state.dayT < 0.06;
  const count = (kind) => state.enemies.filter((e) => e.kind === kind).length;
  const near = (x, y, r) => dist(p.x, p.y, x, y) < r;
  const spawnAt = (kind, px, py) => {
    // Spawn off-screen but near the player, on walkable ground.
    let x = px, y = py, tries = 0;
    while (tries++ < 12) {
      const a = Math.random() * Math.PI * 2, d = 420 + Math.random() * 220;
      x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
      const t = tileAt(state, Math.floor(x / TILE), Math.floor(y / TILE));
      if (t !== T.DEEP && t !== T.WATER && t !== T.LAVA && t !== T.POND) break;
    }
    spawnEnemy(state, kind, clamp(x, TILE, (WORLD - 1) * TILE), clamp(y, TILE, (WORLD - 1) * TILE));
  };

  // Wolves haunt the pinewood; imps the wastes; crabs the beach; shades the night.
  const px = p.x / TILE, py = p.y / TILE;
  if (px < 26 && count('wolf') < 3 && Math.random() < dt * 0.12) spawnAt('wolf');
  if (px > 42 && py < 30 && count('imp') < 3 && Math.random() < dt * 0.10) spawnAt('imp');
  if (py > 52 && count('crab') < 2 && Math.random() < dt * 0.08) spawnAt('crab');
  if (night && count('shade') < (state.weather === 'storm' ? 4 : 2) && Math.random() < dt * 0.16) spawnAt('shade');
  // Rabbits and fireflies keep the meadow alive.
  if (state.critters.filter((c) => c.kind === 'rabbit').length < 4 && Math.random() < dt * 0.1) {
    spawnCritter(state, 'rabbit', clamp(p.x + (Math.random() - 0.5) * 700, TILE, (WORLD - 1) * TILE), clamp(p.y + (Math.random() - 0.5) * 700, TILE, (WORLD - 1) * TILE));
  }
  if (night && state.critters.filter((c) => c.kind === 'firefly').length < 10 && Math.random() < dt * 0.5) {
    spawnCritter(state, 'firefly', clamp(p.x + (Math.random() - 0.5) * 600, TILE, (WORLD - 1) * TILE), clamp(p.y + (Math.random() - 0.5) * 600, TILE, (WORLD - 1) * TILE));
  }
  // The Drake waits in its lair until provoked.
  if (!state.drake && state.questIdx >= 5) {
    spawnEnemy(state, 'drake', (state.drakeLair.tx + 0.5) * TILE, (state.drakeLair.ty + 0.5) * TILE);
  }
}

export function updateEnemies(state, dt) {
  const p = state.player;
  if (!p) return;
  for (const e of [...state.enemies]) {
    if (e.flash > 0) e.flash -= dt;
    if (e.atkT > 0) e.atkT -= dt;
    e.walkT += dt;
    const d = dist(p.x, p.y, e.x, e.y);
    const inCampfire = state.buildings.some((b) => b.type === 'campfire' && dist(b.x, b.y, e.x, e.y) < 150);
    if (d < e.aggroR && state.phase === 'play') e.aggro = true;
    if (e.kind === 'drake' && d < 700) e.aggro = true;

    if (e.aggro && state.phase === 'play' && !(e.kind === 'wolf' && inCampfire)) {
      // Chase the player.
      const a = angleTo(e.x, e.y, p.x, p.y);
      e.dir = a;
      const sp = e.speed * (e.kind === 'shade' && state.weather === 'storm' ? 1.2 : 1);
      e.x += Math.cos(a) * sp * dt;
      e.y += Math.sin(a) * sp * dt;
      // Ranged attackers keep their distance and shoot.
      if (e.kind === 'imp' && d < 300) {
        e.x -= Math.cos(a) * sp * 0.5 * dt;
        e.y -= Math.sin(a) * sp * 0.5 * dt;
        e.fireT -= dt;
        if (e.fireT <= 0 && d < 320) {
          e.fireT = 2.2;
          state.projectiles.push({ x: e.x, y: e.y - 8, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, t: 0, life: 1.6, dmg: e.dmg, from: 'imp', color: '#ff7a3c', size: 6 });
        }
      }
      if (e.kind === 'drake') {
        e.breathT -= dt;
        if (e.breathT <= 0 && d < 420) {
          e.breathT = 3.2;
          for (let i = -1; i <= 1; i++) {
            const aa = a + i * 0.22;
            state.projectiles.push({ x: e.x, y: e.y - 10, vx: Math.cos(aa) * 300, vy: Math.sin(aa) * 300, t: 0, life: 1.4, dmg: 12, from: 'drake', color: '#ff5a2a', size: 9 });
          }
        }
      }
      // Melee hit.
      if (d < e.r + p.r + 4 && e.atkT <= 0) {
        e.atkT = 1.1;
        hurtPlayer(state, e.dmg, e.name);
      }
    } else {
      // Wander lazily.
      e.wanderT -= dt;
      if (e.wanderT <= 0) { e.wanderA = Math.random() * Math.PI * 2; e.wanderT = 2 + Math.random() * 3; }
      e.x += Math.cos(e.wanderA) * e.speed * 0.3 * dt;
      e.y += Math.sin(e.wanderA) * e.speed * 0.3 * dt;
      e.dir = e.wanderA;
      if (e.kind === 'drake') { e.x = (state.drakeLair.tx + 0.5) * TILE; e.y = (state.drakeLair.ty + 0.5) * TILE; }
    }
    // Stay on land.
    e.x = clamp(e.x, TILE, (WORLD - 1) * TILE);
    e.y = clamp(e.y, TILE, (WORLD - 1) * TILE);
  }

  // Critters: rabbits flee the player, fireflies drift.
  for (const c of [...state.critters]) {
    c.walkT += dt;
    const d = dist(p.x, p.y, c.x, c.y);
    if (c.kind === 'rabbit') {
      if (d < 130) {
        const a = angleTo(p.x, p.y, c.x, c.y);
        c.x += Math.cos(a) * 150 * dt; c.y += Math.sin(a) * 150 * dt; c.dir = a;
      } else {
        c.wanderT -= dt;
        if (c.wanderT <= 0) { c.wanderA = Math.random() * 6.28; c.wanderT = 2 + Math.random() * 3; }
        c.x += Math.cos(c.wanderA) * 30 * dt; c.y += Math.sin(c.wanderA) * 30 * dt;
      }
      c.x = clamp(c.x, TILE, (WORLD - 1) * TILE);
      c.y = clamp(c.y, TILE, (WORLD - 1) * TILE);
    } else {
      c.wanderT -= dt;
      if (c.wanderT <= 0) { c.wanderA = Math.random() * 6.28; c.wanderT = 1 + Math.random() * 2; }
      c.x += Math.cos(c.wanderA) * 22 * dt; c.y += Math.sin(c.wanderA) * 22 * dt;
    }
  }

  // Projectiles fly and hit.
  for (const pr of [...state.projectiles]) {
    pr.t += dt;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.t > pr.life) { state.projectiles = state.projectiles.filter((q) => q !== pr); continue; }
    if (dist(pr.x, pr.y, p.x, p.y) < p.r + pr.size) {
      hurtPlayer(state, pr.dmg, pr.from === 'drake' ? 'the Ashen Drake' : 'an ember imp');
      state.projectiles = state.projectiles.filter((q) => q !== pr);
    }
  }
}
