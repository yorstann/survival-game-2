// All canvas drawing for Emberfall Isle II.
// One job: turn the state into a picture — tiles, creatures, light, weather
// and the whole HUD. Nothing here changes the game, only what it looks like.

import { TILE, WORLD, clamp, lerp, ITEMS } from './state.js';
import { T, tileAt } from './world.js';
import { phaseOf, skyLight } from './weather.js';
import { QUESTS, TRADE_SELL, TRADE_BUY } from './quests.js';
import { RECIPES, BUILDINGS } from './crafting.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(12, 20, 14, ${alpha})`;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 233, 168, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(h, w * clamp(frac, 0, 1)), h, h / 2);
    ctx.fill();
  }
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ---- Tile palettes per biome ----
const TILE_FILL = {
  [T.DEEP]: '#16324a', [T.WATER]: '#2a6d8f', [T.SAND]: '#e0c98f',
  [T.GRASS]: '#69a84f', [T.FOREST]: '#4e8a42', [T.ASH]: '#6b625c',
  [T.LAVA]: '#c33d12', [T.ROCK]: '#8a8f96', [T.DOCK]: '#8a6a44', [T.POND]: '#3f8fb5',
};
const TILE_SPECK = {
  [T.GRASS]: '#7cbf60', [T.FOREST]: '#5d9c4e', [T.ASH]: '#7d746c', [T.SAND]: '#ecd9a4', [T.ROCK]: '#9aa0a8',
};

export function drawWorld(ctx, state, view) {
  const { camX, camY, w, h } = view;
  const x0 = Math.max(0, Math.floor(camX / TILE)), x1 = Math.min(WORLD - 1, Math.ceil((camX + w) / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE)), y1 = Math.min(WORLD - 1, Math.ceil((camY + h) / TILE));
  const t = state.time;

  // Deep water backdrop with slow moving waves.
  ctx.fillStyle = '#16324a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(140, 200, 235, 0.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 173 + t * 12) % (w + 160)) - 80;
    const wy = (i * 97) % (h + 60);
    ctx.beginPath();
    ctx.moveTo(wx - camX * 0.2 % 40, wy);
    ctx.quadraticCurveTo(wx + 14, wy - 5 + Math.sin(t * 1.4 + i) * 3, wx + 30, wy);
    ctx.stroke();
  }

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const code = state.tiles[ty * WORLD + tx];
      const deco = state.deco[ty * WORLD + tx];
      const sx = tx * TILE - camX, sy = ty * TILE - camY;
      if (code === T.DEEP) continue;
      ctx.fillStyle = TILE_FILL[code];
      ctx.fillRect(sx, sy, TILE, TILE);
      // Speckles and tufts give each biome texture.
      const speck = TILE_SPECK[code];
      if (speck) {
        ctx.fillStyle = speck;
        for (let i = 0; i < 3; i++) {
          const ox = (tx * 13 + ty * 7 + i * 17) % 40 + 4;
          const oy = (tx * 5 + ty * 11 + i * 23) % 40 + 4;
          ctx.fillRect(sx + ox, sy + oy, 3, 3);
        }
      }
      if (code === T.GRASS && deco === 0) { // flowers
        circle(ctx, sx + 12, sy + 14, 2.5, '#f2d16b');
        circle(ctx, sx + 30, sy + 30, 2.5, '#e88bb0');
      }
      if (code === T.FOREST && deco === 1) { // ferns
        ctx.strokeStyle = '#3c7034';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx + 24, sy + 40);
        ctx.quadraticCurveTo(sx + 18, sy + 26, sx + 12, sy + 22);
        ctx.moveTo(sx + 24, sy + 40);
        ctx.quadraticCurveTo(sx + 30, sy + 26, sx + 36, sy + 22);
        ctx.stroke();
      }
      if (code === T.ASH && deco === 2) { // ash cracks
        ctx.strokeStyle = '#4e463f';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + 10); ctx.lineTo(sx + 20, sy + 22); ctx.lineTo(sx + 14, sy + 38);
        ctx.stroke();
      }
      if (code === T.LAVA) { // pulsing glow
        const pulse = 0.5 + Math.sin(t * 3 + tx + ty) * 0.5;
        ctx.fillStyle = `rgba(255, ${140 + Math.floor(pulse * 80)}, 40, ${0.25 + pulse * 0.3})`;
        ctx.fillRect(sx + 4, sy + 4, TILE - 8, TILE - 8);
      }
      if (code === T.SAND && deco === 3) { // tiny shells
        ctx.fillStyle = '#f6e3d3';
        ctx.beginPath(); ctx.arc(sx + 30, sy + 12, 3, 0, TAU); ctx.fill();
      }
      if (code === T.POND || code === T.WATER) { // animated sparkle
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        const sxp = sx + 10 + ((t * 20 + tx * 31) % 28);
        ctx.fillRect(sxp, sy + 14 + Math.sin(t * 2 + tx) * 3, 8, 2);
      }
    }
  }
}

function drawShadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.7, r, r * 0.4, 0, 0, TAU);
  ctx.fill();
}

export function drawNode(ctx, state, n, camX, camY) {
  const sx = n.x - camX, sy = n.y - camY;
  const sway = Math.sin(state.time * 1.2 + n.sway) * 0.06;
  if (n.hp <= 0) { // stump / regrowing
    ctx.fillStyle = '#7a5c38';
    ctx.beginPath(); ctx.arc(sx, sy + 8, 8, 0, TAU); ctx.fill();
    return;
  }
  drawShadow(ctx, sx, sy, 16);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(sway);
  if (n.kind === 'tree' || n.kind === 'palm') {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(-3, -6, 6, 18);
    circle(ctx, 0, -16, 15, n.kind === 'palm' ? '#3f9e4d' : '#2f7d32');
    circle(ctx, -10, -8, 10, n.kind === 'palm' ? '#55b45e' : '#3a9240');
    circle(ctx, 10, -8, 10, n.kind === 'palm' ? '#55b45e' : '#3a9240');
    if (n.kind === 'palm') { circle(ctx, -12, -2, 4, '#8a5a2e'); circle(ctx, 12, -4, 4, '#8a5a2e'); }
  } else if (n.kind === 'pine') {
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(-3, 2, 6, 12);
    ctx.fillStyle = '#1f5c2e';
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-14, -8); ctx.lineTo(14, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2a7038';
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-11, -2); ctx.lineTo(11, -2); ctx.closePath(); ctx.fill();
    circle(ctx, -4, -14, 2.5, '#e8f2ff'); // snow? no — pine cones
    circle(ctx, 5, -8, 2.5, '#c9a86a');
  } else if (n.kind === 'rock') {
    ctx.fillStyle = '#8f979e';
    ctx.beginPath(); ctx.moveTo(-14, 10); ctx.lineTo(-10, -10); ctx.lineTo(4, -14); ctx.lineTo(14, 2); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aab2ba';
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(4, -14); ctx.lineTo(8, -4); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'berry') {
    ctx.fillStyle = '#2f6b2a';
    circle(ctx, 0, -4, 13, '#3a7d33');
    circle(ctx, -8, 2, 8, '#2f6b2a');
    circle(ctx, 8, 2, 8, '#2f6b2a');
    for (const [bx, by] of [[-6, -8], [4, -10], [8, 2], [-2, 4]]) circle(ctx, bx, by, 3, '#d94f6e');
  } else if (n.kind === 'mushroom') {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(-2, -2, 4, 8);
    ctx.fillStyle = '#d94f4f';
    ctx.beginPath(); ctx.arc(0, -2, 9, Math.PI, 0); ctx.fill();
    circle(ctx, -4, -6, 1.6, '#fff'); circle(ctx, 3, -7, 1.6, '#fff');
  } else if (n.kind === 'herb') {
    ctx.strokeStyle = '#5fbf6a';
    ctx.lineWidth = 2.5;
    for (const a of [-0.5, 0, 0.5]) {
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(Math.sin(a) * 8, -2, Math.sin(a) * 12, -10); ctx.stroke();
    }
  } else if (n.kind === 'fibre') {
    ctx.strokeStyle = '#8fd07a';
    ctx.lineWidth = 2;
    for (const a of [-0.6, -0.2, 0.2, 0.6]) {
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.quadraticCurveTo(Math.sin(a) * 6, 0, Math.sin(a) * 10, -8); ctx.stroke();
    }
  } else if (n.kind === 'ore') {
    ctx.fillStyle = '#5a4a3c';
    ctx.beginPath(); ctx.moveTo(-12, 10); ctx.lineTo(-8, -8); ctx.lineTo(6, -12); ctx.lineTo(12, 4); ctx.lineTo(8, 12); ctx.closePath(); ctx.fill();
    const glow = 0.6 + Math.sin(state.time * 3 + n.tx) * 0.4;
    ctx.fillStyle = `rgba(255, 140, 66, ${glow})`;
    ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(2, -10); ctx.lineTo(6, -2); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
  } else if (n.kind === 'shell') {
    ctx.fillStyle = '#f2d7c9';
    ctx.beginPath(); ctx.arc(0, 2, 8, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d9a98f'; ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 4, -4); ctx.lineTo(i * 5, 2); ctx.stroke(); }
  }
  ctx.restore();
  // Damage pips while being worked.
  if (n.hp < n.maxHp) {
    bar(ctx, sx - 14, sy - 34, 28, 5, n.hp / n.maxHp, '#ffd94d');
  }
}

export function drawBuilding(ctx, state, b, camX, camY) {
  const sx = b.x - camX, sy = b.y - camY;
  drawShadow(ctx, sx, sy, 20);
  const t = state.time;
  if (b.type === 'campfire') {
    ctx.fillStyle = '#6b5a4a';
    ctx.beginPath(); ctx.arc(sx, sy + 6, 14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4a3f36';
    ctx.beginPath(); ctx.arc(sx, sy + 4, 9, 0, TAU); ctx.fill();
    const fl = 1 + Math.sin(t * 9 + b.tx) * 0.15;
    ctx.fillStyle = '#ff8c2a';
    ctx.beginPath(); ctx.moveTo(sx, sy - 22 * fl); ctx.quadraticCurveTo(sx + 9, sy - 6, sx + 4, sy + 4); ctx.quadraticCurveTo(sx - 6, sy + 2, sx - 5, sy - 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(sx, sy - 13 * fl); ctx.quadraticCurveTo(sx + 5, sy - 2, sx, sy + 3); ctx.quadraticCurveTo(sx - 5, sy - 2, sx, sy - 13 * fl); ctx.closePath(); ctx.fill();
  } else if (b.type === 'workbench') {
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(sx - 18, sy - 6, 36, 8);
    ctx.fillStyle = '#6b4f30';
    ctx.fillRect(sx - 15, sy + 2, 4, 12); ctx.fillRect(sx + 11, sy + 2, 4, 12);
    ctx.fillStyle = '#c9a86a';
    ctx.fillRect(sx - 10, sy - 12, 20, 4);
    circle(ctx, sx + 12, sy - 10, 3, '#9aa3ad');
  } else if (b.type === 'shelter') {
    ctx.fillStyle = '#a9713f';
    ctx.beginPath(); ctx.moveTo(sx - 22, sy + 10); ctx.lineTo(sx, sy - 20); ctx.lineTo(sx + 22, sy + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.moveTo(sx - 12, sy + 10); ctx.lineTo(sx, sy - 8); ctx.lineTo(sx + 12, sy + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.moveTo(sx, sy + 10); ctx.lineTo(sx - 5, sy - 2); ctx.lineTo(sx + 5, sy - 2); ctx.closePath(); ctx.fill();
  } else if (b.type === 'wall') {
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(sx - 20, sy - 14, 40, 26);
    ctx.strokeStyle = '#6b4f30'; ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(sx + i * 13, sy - 14); ctx.lineTo(sx + i * 13, sy + 12); ctx.stroke(); }
  } else if (b.type === 'torchpost') {
    ctx.fillStyle = '#6b4f30';
    ctx.fillRect(sx - 2, sy - 10, 4, 22);
    circle(ctx, sx, sy - 14, 5, '#ff8c2a');
    circle(ctx, sx, sy - 14, 2.5, '#ffd94d');
  } else if (b.type === 'farm') {
    // Farm plots are drawn with the farm renderer below.
  } else if (b.type === 'beacon') {
    ctx.fillStyle = '#8f979e';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 18, sy + Math.sin(a) * 12, 6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#5a4a3c';
    ctx.fillRect(sx - 3, sy - 26, 6, 28);
    if (state.beacon.lit) {
      const fl = 1 + Math.sin(t * 8) * 0.2;
      ctx.fillStyle = '#ff8c2a';
      ctx.beginPath(); ctx.moveTo(sx, sy - 44 * fl); ctx.quadraticCurveTo(sx + 10, sy - 28, sx, sy - 24); ctx.quadraticCurveTo(sx - 10, sy - 28, sx, sy - 44 * fl); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      circle(ctx, sx, sy - 30, 5, '#ffd94d');
    } else {
      ctx.fillStyle = '#3a3230';
      ctx.fillRect(sx - 6, sy - 30, 12, 6);
    }
  }
}

export function drawFarm(ctx, state, f, camX, camY) {
  const sx = f.x - camX, sy = f.y - camY;
  ctx.fillStyle = '#5a3a22';
  rr(ctx, sx - 20, sy - 12, 40, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#3f2a18';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(sx - 16, sy - 6 + i * 8); ctx.lineTo(sx + 16, sy - 6 + i * 8); ctx.stroke(); }
  if (!f.crop) return;
  const stage = f.stage;
  const col = f.crop === 'pumpkin' ? '#e07b39' : f.crop === 'wheat' ? '#e3c878' : '#c94f7c';
  if (stage >= 1) {
    ctx.strokeStyle = '#4e9e3f'; ctx.lineWidth = 2;
    for (const ox of [-10, 0, 10]) { ctx.beginPath(); ctx.moveTo(sx + ox, sy + 6); ctx.lineTo(sx + ox, sy - 2 - stage * 3); ctx.stroke(); }
  }
  if (stage >= 2) {
    for (const ox of [-10, 0, 10]) { circle(ctx, sx + ox, sy - 4 - stage * 2, 3, '#6cbf52'); }
  }
  if (stage >= 3) {
    for (const ox of [-10, 0, 10]) { circle(ctx, sx + ox, sy - 2, 6, col); }
    ctx.fillStyle = '#fff';
    text(ctx, '!', sx, sy - 22, 13, '#ffd94d', 'center');
  }
  if (f.watered) {
    ctx.fillStyle = 'rgba(120, 180, 255, 0.35)';
    rr(ctx, sx - 20, sy - 12, 40, 26, 5);
    ctx.fill();
  }
}

// ---- Entities ----

export function drawPlayer(ctx, state, camX, camY) {
  const p = state.player;
  const sx = p.x - camX, sy = p.y - camY;
  const bob = p.moving ? Math.sin(p.walkT) * 2 : 0;
  drawShadow(ctx, sx, sy, 13);
  // Body: hooded cloak.
  ctx.fillStyle = '#2e6b34';
  ctx.beginPath(); ctx.arc(sx, sy + bob * 0.3, 13, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a8a42';
  ctx.beginPath(); ctx.arc(sx, sy - 4 + bob * 0.3, 9, 0, TAU); ctx.fill();
  // Face.
  circle(ctx, sx - 3, sy - 5 + bob * 0.3, 1.6, '#1c2a1c');
  circle(ctx, sx + 3, sy - 5 + bob * 0.3, 1.6, '#1c2a1c');
  // Hood point.
  ctx.fillStyle = '#2e6b34';
  ctx.beginPath(); ctx.moveTo(sx - 7, sy - 12 + bob * 0.3); ctx.lineTo(sx, sy - 20 + bob * 0.3); ctx.lineTo(sx + 7, sy - 12 + bob * 0.3); ctx.closePath(); ctx.fill();
  // Held tool, pointing at the cursor / swing target.
  const a = p.dir;
  const hx = sx + Math.cos(a) * 18, hy = sy + Math.sin(a) * 14 + bob * 0.3;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a + (p.swingT > 0 ? (0.42 - p.swingT) * -2.4 : 0));
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(10, 0); ctx.stroke();
  if (p.tool === 'axe' || p.tool === 'pick') {
    ctx.fillStyle = p.tool === 'axe' ? '#c9a86a' : '#9aa3ad';
    ctx.beginPath(); ctx.arc(11, 0, 5, 0, TAU); ctx.fill();
  } else if (p.tool === 'spear') {
    ctx.fillStyle = '#c9d4de';
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(10, -4); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill();
  } else if (p.tool === 'rod') {
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(10, 0); ctx.quadraticCurveTo(18, 8, 16, 16); ctx.stroke();
  } else if (p.tool === 'can') {
    ctx.fillStyle = '#6db7e8';
    rr(ctx, 6, -5, 10, 10, 2); ctx.fill();
  } else if (p.tool === 'lantern' || p.tool === 'torch') {
    circle(ctx, 12, 0, 4, '#ffd94d');
  }
  ctx.restore();
  // Swing arc flash.
  if (p.swingT > 0.25) {
    ctx.strokeStyle = 'rgba(255, 240, 180, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy, 30, a - 0.9, a + 0.9); ctx.stroke();
  }
  // Hurt flash ring.
  if (p.hurtT > 0.3) {
    ctx.strokeStyle = 'rgba(255, 60, 40, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(sx, sy, 18, 0, TAU); ctx.stroke();
  }
}

export function drawEnemy(ctx, state, e, camX, camY) {
  const sx = e.x - camX, sy = e.y - camY;
  const bob = Math.sin(e.walkT * 8) * 2;
  drawShadow(ctx, sx, sy, e.r * 0.9);
  ctx.save();
  ctx.translate(sx, sy + bob * 0.4);
  if (e.kind === 'wolf') {
    ctx.fillStyle = e.flash > 0 ? '#e8e8e8' : '#6b7280';
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(16, -14); ctx.lineTo(18, -4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(6, -16); ctx.lineTo(10, -8); ctx.closePath(); ctx.fill();
    circle(ctx, 14, -4, 1.8, '#ff5a3c');
    ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-22, -4, -20, -10); ctx.stroke();
  } else if (e.kind === 'imp') {
    ctx.fillStyle = e.flash > 0 ? '#ffb3a0' : '#c94f3d';
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7a2a1e';
    ctx.beginPath(); ctx.moveTo(-8, -10); ctx.lineTo(-11, -18); ctx.lineTo(-4, -11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(11, -18); ctx.lineTo(4, -11); ctx.closePath(); ctx.fill();
    circle(ctx, -4, -2, 2, '#ffd94d'); circle(ctx, 4, -2, 2, '#ffd94d');
    const glow = 0.5 + Math.sin(state.time * 5) * 0.3;
    ctx.fillStyle = `rgba(255, 140, 50, ${glow})`;
    circle(ctx, 0, 6, 4, `rgba(255, 140, 50, ${glow})`);
  } else if (e.kind === 'crab') {
    ctx.fillStyle = e.flash > 0 ? '#ffb08a' : '#d96a3c';
    ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, TAU); ctx.fill();
    circle(ctx, -16, -4, 6, '#d96a3c'); circle(ctx, 16, -4, 6, '#d96a3c');
    circle(ctx, -5, -8, 2, '#1c2a1c'); circle(ctx, 5, -8, 2, '#1c2a1c');
    ctx.strokeStyle = '#d96a3c'; ctx.lineWidth = 2;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 10, 8); ctx.lineTo(s * 16, 14); ctx.stroke(); }
  } else if (e.kind === 'shade') {
    ctx.fillStyle = e.flash > 0 ? '#8a7fd9' : 'rgba(40, 34, 74, 0.92)';
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.quadraticCurveTo(12, -6, 10, 8); ctx.quadraticCurveTo(4, 14, 0, 8); ctx.quadraticCurveTo(-4, 14, -10, 8); ctx.quadraticCurveTo(-12, -6, 0, -16); ctx.fill();
    circle(ctx, -4, -4, 2.5, '#b8a8ff'); circle(ctx, 4, -4, 2.5, '#b8a8ff');
  } else if (e.kind === 'drake') {
    const flap = Math.sin(e.walkT * 3) * 0.5;
    ctx.fillStyle = '#5a2a1e';
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.quadraticCurveTo(-46, -34 - flap * 20, -52, -6); ctx.quadraticCurveTo(-30, -14, -10, -2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -10); ctx.quadraticCurveTo(46, -34 - flap * 20, 52, -6); ctx.quadraticCurveTo(30, -14, 10, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = e.flash > 0 ? '#e8a88a' : '#7a3a26';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 20, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.ellipse(4, 8, 18, 10, 0, 0, TAU); ctx.fill();
    circle(ctx, 22, -8, 2.5, '#ffd94d'); circle(ctx, 28, -6, 2.5, '#ffd94d');
    ctx.fillStyle = '#3a1e14';
    ctx.beginPath(); ctx.moveTo(26, -14); ctx.lineTo(30, -24); ctx.lineTo(34, -14); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // HP bar for hurt enemies.
  if (e.hp < e.maxHp) {
    bar(ctx, sx - 18, sy - e.r - 16, 36, 5, e.hp / e.maxHp, e.kind === 'drake' ? '#ff5a4e' : '#ff8c42');
  }
}

export function drawCritter(ctx, state, c, camX, camY) {
  const sx = c.x - camX, sy = c.y - camY;
  if (c.kind === 'rabbit') {
    drawShadow(ctx, sx, sy, 7);
    ctx.fillStyle = '#d9c9a8';
    ctx.beginPath(); ctx.ellipse(sx, sy, 9, 6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx - 2, sy - 8, 2, 6, -0.2, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx + 3, sy - 8, 2, 6, 0.2, 0, TAU); ctx.fill();
    circle(ctx, sx + 6, sy - 2, 1.4, '#1c2a1c');
  } else {
    const glow = 0.4 + Math.sin(state.time * 4 + c.x) * 0.35;
    ctx.fillStyle = `rgba(255, 240, 140, ${glow})`;
    circle(ctx, sx, sy, 2.5, `rgba(255, 240, 140, ${glow})`);
  }
}

export function drawTrader(ctx, state, camX, camY) {
  const tr = state.trader;
  if (!tr) return;
  const hx = tr.hutTx * TILE - camX, hy = tr.hutTy * TILE - camY;
  // Hut.
  drawShadow(ctx, hx, hy + 10, 30);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(hx - 28, hy - 14, 56, 30);
  ctx.fillStyle = '#a33d2e';
  ctx.beginPath(); ctx.moveTo(hx - 32, hy - 14); ctx.lineTo(hx, hy - 34); ctx.lineTo(hx + 32, hy - 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(hx - 7, hy - 2, 14, 18);
  circle(ctx, hx + 18, hy - 4, 4, '#ffd94d'); // lantern by the door
  text(ctx, 'MAREN’S TRADE HUT', hx, hy - 44, 11, '#ffe9a8', 'center');
  // Maren herself, by the hut.
  const sx = tr.x - camX, sy = tr.y - camY;
  drawShadow(ctx, sx, sy, 12);
  ctx.fillStyle = '#7a5a8a';
  ctx.beginPath(); ctx.arc(sx, sy, 12, 0, TAU); ctx.fill();
  circle(ctx, sx, sy - 16, 7, '#e8c9a8');
  ctx.fillStyle = '#e8e8e8';
  ctx.beginPath(); ctx.arc(sx, sy - 18, 7, Math.PI, 0); ctx.fill(); // grey hair
  text(ctx, '💬', sx + 12, sy - 24, 14, '#fff', 'center');
}

// ---- Particles, floats, projectiles ----

export function drawParticles(ctx, state, camX, camY) {
  for (const pt of state.particles) {
    const a = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = a;
    if (pt.kind === 'rain') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pt.x - camX, pt.y - camY); ctx.lineTo(pt.x - camX - 3, pt.y - camY + 12); ctx.stroke();
    } else if (pt.kind === 'leaf') {
      ctx.fillRect(pt.x - camX - 2, pt.y - camY - 2, 4, 4);
    } else {
      circle(ctx, pt.x - camX, pt.y - camY, pt.size * a + 1, pt.color);
    }
  }
  ctx.globalAlpha = 1;
  for (const pr of state.projectiles) {
    ctx.fillStyle = pr.color;
    circle(ctx, pr.x - camX, pr.y - camY, pr.size, pr.color);
    ctx.fillStyle = 'rgba(255, 240, 180, 0.8)';
    circle(ctx, pr.x - camX, pr.y - camY, pr.size * 0.45, 'rgba(255, 240, 180, 0.8)');
  }
  for (const fl of state.floats) {
    ctx.globalAlpha = 1 - fl.t / 1.1;
    text(ctx, fl.text, fl.x - camX, fl.y - camY - fl.t * 30, 13, fl.color, 'center');
  }
  ctx.globalAlpha = 1;
}

// ---- Lighting + weather overlays ----

export function drawLighting(ctx, state, view) {
  const { light, tint } = skyLight(state);
  const { w, h, camX, camY } = view;
  // Day tint wash.
  ctx.fillStyle = tint;
  ctx.globalAlpha = (1 - light) * 0.16;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1;
  if (light > 0.72) return;
  // Night darkness with holes of light around flames, the player and lava.
  const dark = document.createElement('canvas');
  dark.width = w; dark.height = h;
  const dctx = dark.getContext('2d');
  dctx.fillStyle = `rgba(8, 12, 34, ${clamp(0.78 - light, 0, 0.72)})`;
  dctx.fillRect(0, 0, w, h);
  dctx.globalCompositeOperation = 'destination-out';
  const lights = [];
  const p = state.player;
  const pr = p.tools.lantern ? 260 : p.tools.torch ? 170 : 120;
  lights.push([p.x - camX, p.y - camY, pr]);
  for (const b of state.buildings) {
    if (b.type === 'campfire' || b.type === 'torchpost') lights.push([b.x - camX, b.y - camY, 170]);
    if (b.type === 'beacon' && state.beacon.lit) lights.push([b.x - camX, b.y - camY, 320]);
  }
  for (const n of state.nodes) {
    if (n.kind === 'ore' && n.hp > 0) lights.push([n.x - camX, n.y - camY, 46]);
  }
  for (const [lx, ly, lr] of lights) {
    const g = dctx.createRadialGradient(lx, ly, 10, lx, ly, lr);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath(); dctx.arc(lx, ly, lr, 0, TAU); dctx.fill();
  }
  ctx.drawImage(dark, 0, 0);
  // Fog: soft grey blobs drifting.
  if (state.weather === 'fog') {
    ctx.fillStyle = 'rgba(200, 205, 215, 0.10)';
    for (let i = 0; i < 8; i++) {
      const fx = ((i * 211 + state.time * 9) % (w + 320)) - 160;
      const fy = (i * 137) % h;
      ctx.beginPath(); ctx.ellipse(fx, fy, 180, 60, 0, 0, TAU); ctx.fill();
    }
  }
}

export function drawWeatherFx(ctx, state, view) {
  const { w, h } = view;
  if (state.weather === 'rain' || state.weather === 'storm') {
    ctx.strokeStyle = 'rgba(160, 200, 240, 0.4)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 46; i++) {
      const rx = (i * 97 + state.time * 420) % (w + 40) - 20;
      const ry = (i * 61 + state.time * 640) % (h + 40) - 20;
      ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 16); ctx.stroke();
    }
  }
  if (state.weather === 'storm' && Math.sin(state.time * 0.7) > 0.985) {
    ctx.fillStyle = 'rgba(255, 255, 240, 0.14)';
    ctx.fillRect(0, 0, w, h);
  }
}

// ---- HUD ----

function drawStatBar(ctx, x, y, w, label, frac, color, value, flash) {
  text(ctx, label, x, y - 1, 11, '#e8e8e8');
  bar(ctx, x + 62, y - 8, w - 62, 13, frac, flash ? '#ff5a4e' : color);
  text(ctx, String(Math.round(value)), x + w - 4, y - 1, 11, '#fff', 'right');
}

export function drawHUD(ctx, state, w, h) {
  const p = state.player;
  const phase = phaseOf(state.dayT);
  // Top-left vitals.
  panel(ctx, 12, 10, 250, 96);
  text(ctx, '♥ HEALTH', 22, 26, 11, '#ff9a8a');
  bar(ctx, 84, 18, 160, 13, p.hp / p.maxHp, '#e84a3a');
  text(ctx, String(Math.round(p.hp)), 240, 26, 11, '#fff', 'right');
  text(ctx, '🍖 HUNGER', 22, 50, 11, '#ffb37a');
  bar(ctx, 84, 42, 160, 13, p.hunger / 100, '#e8912a', 'rgba(0,0,0,0.55)');
  text(ctx, String(Math.round(p.hunger)), 240, 50, 11, '#fff', 'right');
  text(ctx, '💧 THIRST', 22, 74, 11, '#8fd0ff');
  bar(ctx, 84, 66, 160, 13, p.thirst / 100, '#4a9ad9');
  text(ctx, String(Math.round(p.thirst)), 240, 74, 11, '#fff', 'right');
  // Stamina thin bar under vitals.
  bar(ctx, 22, 92, 230, 6, p.stamina / 100, '#8fd07a');
  if (p.hunger < 25) { text(ctx, '⚠ STARVING — eat!', 22, 116, 13, '#ff8c6a'); }
  if (p.thirst < 25) { text(ctx, '⚠ PARCHED — drink!', 22, 134, 13, '#8fd0ff'); }

  // Top-center: day, phase, clock, weather.
  panel(ctx, w / 2 - 130, 10, 260, 52);
  const phaseName = phase[0].toUpperCase() + phase.slice(1);
  text(ctx, `DAY ${state.day} · ${phaseName}`, w / 2, 26, 16, '#ffe9a8', 'center');
  const wIcon = { clear: '☀️', rain: '🌧️', storm: '⛈️', fog: '🌫️' }[state.weather];
  text(ctx, `${wIcon} ${state.weather} · Rescue in ${Math.max(0, 7 - state.day)} dawns`, w / 2, 46, 11, '#d8d8d8', 'center');
  // Clock dial.
  ctx.strokeStyle = 'rgba(255,233,168,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(w / 2 - 90, 52); ctx.lineTo(w / 2 + 90, 52); ctx.stroke();
  const cx = w / 2 - 90 + state.dayT * 180;
  circle(ctx, cx, 52, 5, '#ffd94d');

  // Top-right: score, coins, quest tracker.
  panel(ctx, w - 288, 10, 276, 108);
  text(ctx, `SCORE ${state.score}`, w - 24, 26, 15, '#ffd94d', 'right');
  text(ctx, `🪙 ${p.inv.coin} coins`, w - 24, 46, 12, '#e8e8e8', 'right');
  const q = QUESTS[state.questIdx];
  if (q) {
    text(ctx, `QUEST ${state.questIdx + 1}/7 · ${q.title}`, w - 276, 70, 12, '#ffe9a8');
    text(ctx, q.text, w - 276, 90, 11, '#d8d8d8');
  } else {
    text(ctx, 'ALL QUESTS DONE — light the beacon!', w - 276, 70, 12, '#ffd94d');
    text(ctx, 'The rescue boat waits on your fire.', w - 276, 90, 11, '#d8d8d8');
  }

  // Bottom-left: inventory counts.
  panel(ctx, 12, h - 58, 300, 46);
  const show = ['wood', 'stone', 'fibre', 'berry', 'fish', 'ore'];
  show.forEach((id, i) => {
    const x = 24 + i * 48;
    text(ctx, ITEMS[id].icon, x, h - 40, 15, '#fff', 'center');
    text(ctx, String(p.inv[id] || 0), x, h - 20, 11, '#e8e8e8', 'center');
  });
  // Bottom-center: equipped tool + quick craft.
  panel(ctx, w / 2 - 190, h - 58, 380, 46);
  const toolName = { hands: 'Hands', axe: 'Stone Axe', pick: 'Pickaxe', rod: 'Fishing Rod', spear: 'Spear', bow: 'Bow', lantern: 'Lantern', can: 'Watering Can', hoe: 'Hoe', torch: 'Torch' }[p.tool] || p.tool;
  text(ctx, `🛠 ${toolName}`, w / 2 - 178, h - 35, 13, '#ffe9a8');
  text(ctx, 'WASD move · Click gather / fight · E eat · F drink · C craft · H help', w / 2 - 178, h - 18, 10, '#c9c9c9');

  // Toasts under the day panel.
  state.messages.forEach((m, i) => {
    ctx.globalAlpha = clamp(1.2 - m.t / 6, 0, 1);
    panel(ctx, w / 2 - 210, 72 + i * 30, 420, 26, 0.7);
    text(ctx, m.text, w / 2, 86 + i * 30, 12, m.color, 'center');
    ctx.globalAlpha = 1;
  });
}

export function drawMinimap(ctx, state, w, h) {
  const size = 132, mx = w - size - 12, my = h - size - 12;
  panel(ctx, mx - 6, my - 6, size + 12, size + 12);
  const s = size / WORLD;
  for (let ty = 0; ty < WORLD; ty += 1) {
    for (let tx = 0; tx < WORLD; tx += 1) {
      const code = state.tiles[ty * WORLD + tx];
      if (code === T.DEEP) continue;
      ctx.fillStyle = { [T.WATER]: '#2a6d8f', [T.SAND]: '#e0c98f', [T.GRASS]: '#69a84f', [T.FOREST]: '#3f7a36', [T.ASH]: '#6b625c', [T.LAVA]: '#c33d12', [T.ROCK]: '#8a8f96', [T.DOCK]: '#8a6a44', [T.POND]: '#3f8fb5' }[code] || '#69a84f';
      ctx.fillRect(mx + tx * s, my + ty * s, s + 0.5, s + 0.5);
    }
  }
  // Landmarks and threats.
  const px = state.player.x / TILE * s, py = state.player.y / TILE * s;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(mx + px, my + py, 4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  if (state.mapRevealed || state.questIdx >= 5) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(mx + state.drakeLair.tx * s, my + state.drakeLair.ty * s, 4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#ff8c2a';
  ctx.beginPath(); ctx.arc(mx + state.beacon.tx * s, my + state.beacon.ty * s, 3.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b8a8ff';
  ctx.beginPath(); ctx.arc(mx + state.trader.hutTx * s, my + state.trader.hutTy * s, 3.5, 0, TAU); ctx.fill();
  for (const e of state.enemies) {
    if (e.kind === 'drake') continue;
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(mx + e.x / TILE * s - 1.5, my + e.y / TILE * s - 1.5, 3, 3);
  }
  text(ctx, 'ISLE MAP', mx + size / 2, my - 16, 10, '#d8d8d8', 'center');
}

// ---- Panels and screens ----

export function drawCraftPanel(ctx, state, w, h) {
  const p = state.player;
  const x = w - 420, y = 130, pw = 400;
  const rows = state.ui.craftTab === 'tools' ? RECIPES : BUILDINGS;
  const ph = 64 + rows.length * 34 + 30;
  panel(ctx, x, y, pw, ph, 0.92);
  text(ctx, '🛠 CRAFTING — press C to close', x + 16, y + 22, 14, '#ffe9a8');
  text(ctx, state.ui.craftTab === 'tools' ? '[Tools & Food]' : '[Build]', x + 16, y + 44, 11, '#8fd0ff');
  text(ctx, 'Click a row to craft · Tab switches', x + pw - 16, y + 44, 11, '#c9c9c9', 'right');
  rows.forEach((r, i) => {
    const ry = y + 62 + i * 34;
    const afford = Object.entries(r.cost).every(([it, n]) => (p.inv[it] || 0) >= n);
    ctx.fillStyle = afford ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.25)';
    rr(ctx, x + 8, ry - 13, pw - 16, 28, 6);
    ctx.fill();
    text(ctx, r.name, x + 16, ry, 12, afford ? '#fff' : '#9a9a9a');
    text(ctx, Object.entries(r.cost).map(([it, n]) => `${n} ${ITEMS[it].icon}`).join(' '), x + pw - 16, ry, 12, afford ? '#ffd94d' : '#8a8a8a', 'right');
    text(ctx, r.desc, x + 16, ry + 12, 9, '#a8a8a8');
  });
  const hintY = y + 62 + rows.length * 34;
  text(ctx, state.ui.craftTab === 'tools' ? 'Tools need a workbench · Food needs a campfire' : 'Buildings appear in front of you', x + 16, hintY + 8, 10, '#c9c9c9');
}

export function drawTraderPanel(ctx, state, w, h) {
  const p = state.player;
  const x = w / 2 - 260, y = 120, pw = 520;
  panel(ctx, x, y, pw, 470, 0.94);
  text(ctx, '🏠 OLD MAREN’S TRADE HUT', x + 20, y + 26, 16, '#ffe9a8');
  text(ctx, '“Fish, ore and hide for coin — and I sell what a castaway needs.”', x + 20, y + 48, 12, '#d8d8d8');
  text(ctx, `Your coins: 🪙 ${p.inv.coin}`, x + 20, y + 72, 13, '#ffd94d');
  text(ctx, 'SELL — click to sell', x + 20, y + 100, 12, '#8fd0ff');
  TRADE_SELL.forEach((tr, i) => {
    const ry = y + 122 + i * 30;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, x + 12, ry - 12, pw - 24, 26, 6); ctx.fill();
    text(ctx, tr.label, x + 22, ry, 12, '#fff');
  });
  const by = y + 122 + TRADE_SELL.length * 30 + 16;
  text(ctx, 'BUY — click to buy', x + 20, by, 12, '#8fd0ff');
  TRADE_BUY.forEach((tr, i) => {
    const ry = by + 24 + i * 30;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    rr(ctx, x + 12, ry - 12, pw - 24, 26, 6); ctx.fill();
    text(ctx, tr.label, x + 22, ry, 12, '#fff');
  });
  text(ctx, 'Click a row to trade · E or Esc to close', x + 20, y + 452, 11, '#c9c9c9');
}

export function drawHelp(ctx, w, h) {
  ctx.fillStyle = 'rgba(6, 12, 8, 0.82)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, w / 2 - 300, 90, 600, 560, 0.96);
  text(ctx, 'HOW TO SURVIVE', w / 2, 130, 24, '#ffe9a8', 'center');
  const lines = [
    ['Move', 'WASD or arrow keys (Shift to sprint)'],
    ['Gather / Fight', 'Click a tree, rock, bush — or a wolf'],
    ['Fish', 'Equip the rod, click the pond or the sea'],
    ['Eat', 'E — eats the best food you carry'],
    ['Drink', 'F — waterskin · E at the pond or sea'],
    ['Craft', 'C — tools & food (bench / fire nearby)'],
    ['Build', 'C → Build tab — campfire, shelter, farms'],
    ['Trade', 'E at Maren’s hut on the south dock'],
    ['Farm', 'Hoe grass → plant seeds → water → harvest'],
    ['Quests', 'Follow the tracker, top right'],
    ['Win', 'Beat the Ashen Drake, light the beacon —'],
    ['', 'or stay alive until dawn of day 7'],
    ['Pause / Mute', 'P pauses · M mutes · R restarts'],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, w / 2 - 270, 170 + i * 32, 13, '#ffd94d');
    text(ctx, v, w / 2 - 130, 170 + i * 32, 13, '#e8e8e8');
  });
  text(ctx, 'Press H to close', w / 2, 620, 12, '#c9c9c9', 'center');
}

export function drawTitle(ctx, state, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0d2a1a');
  g.addColorStop(0.6, '#123524');
  g.addColorStop(1, '#0a1f16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Decorative island silhouette.
  ctx.fillStyle = '#1d4a2c';
  ctx.beginPath(); ctx.ellipse(w / 2, h + 60, 420, 170, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#2f7d32';
  ctx.beginPath(); ctx.arc(w / 2 - 180, h - 60, 46, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(w / 2 + 200, h - 40, 56, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8c2a';
  circle(ctx, w / 2 + 260, h - 120, 12, '#ff8c2a');
  text(ctx, 'EMBERFALL ISLE II', w / 2, h / 2 - 120, 54, '#ffe9a8', 'center');
  text(ctx, '— Wildshore —', w / 2, h / 2 - 74, 22, '#c9e8b8', 'center');
  text(ctx, 'Shipwrecked with nothing but your hands, Wren has six days', w / 2, h / 2 - 20, 16, '#e8e8e8', 'center');
  text(ctx, 'to live off a wild island: gather, craft, farm, trade — and', w / 2, h / 2 + 6, 16, '#e8e8e8', 'center');
  text(ctx, 'light the beacon before the Ashen Drake ends the story.', w / 2, h / 2 + 32, 16, '#e8e8e8', 'center');
  const pulse = 0.7 + Math.sin(state.time * 3) * 0.3;
  ctx.globalAlpha = pulse;
  panel(ctx, w / 2 - 170, h / 2 + 70, 340, 52, 0.9);
  text(ctx, '▶  CLICK OR PRESS ENTER TO PLAY', w / 2, h / 2 + 97, 16, '#ffd94d', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'WASD move · Click gather & fight · E eat · C craft · H help', w / 2, h / 2 + 150, 13, '#c9c9c9', 'center');
  text(ctx, '3 biomes · 5 enemy kinds · quests · trader · farming · weather', w / 2, h / 2 + 176, 12, '#8fd0ff', 'center');
}

export function drawEnd(ctx, state, w, h) {
  ctx.fillStyle = state.phase === 'win' ? 'rgba(10, 30, 16, 0.72)' : 'rgba(30, 8, 8, 0.72)';
  ctx.fillRect(0, 0, w, h);
  const o = state.over || {};
  if (state.phase === 'win') {
    text(ctx, o.how === 'beacon' ? 'THE BEACON BURNS!' : 'RESCUED!', w / 2, h / 2 - 110, 52, '#ffd94d', 'center');
    text(ctx, o.how === 'beacon'
      ? 'The beacon’s fire cuts the dawn — the rescue boat turns for shore.'
      : 'The boat found Wren at dawn — alive, fed, and a little bit legendary.', w / 2, h / 2 - 60, 16, '#e8e8e8', 'center');
  } else {
    text(ctx, 'THE ISLE KEEPS ANOTHER SOUL', w / 2, h / 2 - 110, 40, '#ff8c6a', 'center');
    text(ctx, `Wren fell to ${o.how || 'the wilds'} on day ${o.days}.`, w / 2, h / 2 - 60, 16, '#e8e8e8', 'center');
  }
  panel(ctx, w / 2 - 260, h / 2 - 20, 520, 120, 0.9);
  text(ctx, `SCORE  ${o.score ?? 0}`, w / 2, h / 2 + 12, 20, '#ffd94d', 'center');
  text(ctx, `Days survived: ${o.days ?? 0} · Gathered: ${o.gathered ?? 0} · Foes driven off: ${o.kills ?? 0}`, w / 2, h / 2 + 44, 13, '#e8e8e8', 'center');
  text(ctx, `Built: ${o.built ?? 0} · Meals eaten: ${o.eaten ?? 0}`, w / 2, h / 2 + 68, 13, '#e8e8e8', 'center');
  text(ctx, 'PRESS R TO PLAY AGAIN', w / 2, h / 2 + 130, 16, '#ffe9a8', 'center');
}

// ---- Main composer ----

export function render(ctx, state, w, h) {
  const p = state.player;
  const camX = clamp(p.x - w / 2, 0, WORLD * TILE - w);
  const camY = clamp(p.y - h / 2, 0, WORLD * TILE - h);
  state.cam.x = camX; state.cam.y = camY;
  const view = { camX, camY, w, h };

  if (state.phase === 'title') { drawTitle(ctx, state, w, h); return; }

  drawWorld(ctx, state, view);

  // Draw everything depth-sorted by y: farms, buildings, nodes, creatures.
  const drawables = [];
  for (const f of state.farms) drawables.push({ y: f.y, fn: () => drawFarm(ctx, state, f, camX, camY) });
  for (const b of state.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, state, b, camX, camY) });
  for (const n of state.nodes) {
    if (n.x < camX - 60 || n.x > camX + w + 60 || n.y < camY - 60 || n.y > camY + h + 60) continue;
    drawables.push({ y: n.y, fn: () => drawNode(ctx, state, n, camX, camY) });
  }
  for (const c of state.critters) drawables.push({ y: c.y, fn: () => drawCritter(ctx, state, c, camX, camY) });
  for (const e of state.enemies) drawables.push({ y: e.y, fn: () => drawEnemy(ctx, state, e, camX, camY) });
  drawables.push({ y: p.y, fn: () => drawPlayer(ctx, state, camX, camY) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  drawTrader(ctx, state, camX, camY);
  drawParticles(ctx, state, camX, camY);
  drawLighting(ctx, state, view);
  drawWeatherFx(ctx, state, view);

  // Cursor hint: highlight what the mouse is over.
  if (state.phase === 'play') {
    const node = state.mouse.wx && state.nodes.find((n) => n.hp > 0 && Math.hypot(n.x - state.mouse.wx, n.y - state.mouse.wy) < 26);
    if (node) {
      ctx.strokeStyle = 'rgba(255, 233, 168, 0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(node.x - camX, node.y - camY, 24, 0, TAU); ctx.stroke();
    }
  }

  drawHUD(ctx, state, w, h);
  drawMinimap(ctx, state, w, h);
  if (state.ui.craftOpen) drawCraftPanel(ctx, state, w, h);
  if (state.ui.traderOpen) drawTraderPanel(ctx, state, w, h);
  if (state.ui.helpOpen) drawHelp(ctx, w, h);
  if (state.paused && state.phase === 'play') {
    ctx.fillStyle = 'rgba(6, 12, 8, 0.6)';
    ctx.fillRect(0, 0, w, h);
    text(ctx, 'PAUSED — press P to continue', w / 2, h / 2, 24, '#ffe9a8', 'center');
  }
  if (state.phase === 'win' || state.phase === 'lose') drawEnd(ctx, state, w, h);
}
