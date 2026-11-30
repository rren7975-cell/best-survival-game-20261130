// Emberfall player: movement, vitals, tools and the inventory. Vitals drain with time and the
// cold of night; food, drink and fire put them back. The player dies when health reaches zero.
import { CONFIG } from './config.js';
import { clamp, dist } from './random.js';
import { inStream, isNight } from './world.js';

export function createPlayer(world) {
  return {
    x: world.clearing.x,
    y: world.clearing.y + 60,
    vx: 0, vy: 0,
    face: 1, // 1 right, -1 left
    moving: false,
    swing: 0, // swing animation timer
    swingKind: null,
    tool: 'axe', // axe | torch | spear
    hasTorch: false,
    hasSpear: false,
    health: CONFIG.playerMaxHealth,
    hunger: 82,
    thirst: 78,
    warmth: 88,
    dodge: 0, // dodge-roll timer
  };
}

export function createInventory() {
  return { wood: 0, stone: 0, fiber: 0, berries: 0, mushrooms: 0, meat: 0, cooked: 0, torch: 0 };
}

export function movePlayer(G, dt, input) {
  const p = G.player;
  let mx = 0, my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my);
  if (len > 0) {
    mx /= len; my /= len;
    p.face = mx !== 0 ? Math.sign(mx) : p.face;
    p.moving = true;
  } else {
    p.moving = false;
  }
  let speed = CONFIG.playerSpeed;
  if (inStream(G.world, p.x, p.y)) speed *= 0.55; // wading is slow
  if (p.dodge > 0) speed *= 1.9;
  p.x = clamp(p.x + mx * speed * dt, 24, CONFIG.worldW - 24);
  p.y = clamp(p.y + my * speed * dt, 24, CONFIG.worldH - 24);
  // Trees and rocks block the way.
  for (const t of G.world.trees) {
    if (t.spent) continue;
    pushOut(p, t.x, t.y, 20 * t.s);
  }
  for (const r of G.world.rocks) {
    if (r.spent) continue;
    pushOut(p, r.x, r.y, 22 * r.s);
  }
  if (p.dodge > 0) p.dodge -= dt;
  if (p.swing > 0) p.swing -= dt;
}

function pushOut(p, x, y, r) {
  const d = dist(p.x, p.y, x, y);
  const min = r + CONFIG.playerRadius * 0.7;
  if (d > 0 && d < min) {
    const push = (min - d) / d;
    p.x += (p.x - x) * push;
    p.y += (p.y - y) * push;
  }
}

// One tick of hunger, thirst, warmth and the damage of going without.
export function drainVitals(G, dt) {
  const p = G.player;
  const night = isNight(G.timeOfDay);
  p.hunger = clamp(p.hunger - CONFIG.hungerDrain * dt, 0, 100);
  p.thirst = clamp(p.thirst - CONFIG.thirstDrain * dt, 0, 100);
  let warmthRate = night ? -CONFIG.warmthDrainNight : -CONFIG.warmthDrainDay;
  if (G.world.rain) warmthRate = -CONFIG.warmthDrainRain;
  if (nearFire(G)) warmthRate = CONFIG.warmthNearFire;
  if (p.tool === 'torch' && p.hasTorch) warmthRate += 1.2;
  p.warmth = clamp(p.warmth + warmthRate * dt, 0, 100);
  if (p.hunger <= 0 || p.thirst <= 0) p.health -= CONFIG.starveDamage * dt;
  if (p.warmth <= 0) p.health -= CONFIG.coldDamage * dt;
  p.health = clamp(p.health, 0, CONFIG.playerMaxHealth);
}

// Is the player close enough to a lit campfire to warm up?
export function nearFire(G) {
  for (const f of G.fires) {
    if (dist(G.player.x, G.player.y, f.x, f.y) < CONFIG.fireRadius * 0.75) return true;
  }
  return false;
}

export function eat(G, kind) {
  const p = G.player;
  if (kind === 'berries' && G.inv.berries > 0) {
    G.inv.berries -= 1;
    p.hunger = clamp(p.hunger + CONFIG.berryFood, 0, 100);
    return 'Ate berries (+hunger)';
  }
  if (kind === 'mushroom' && G.inv.mushrooms > 0) {
    G.inv.mushrooms -= 1;
    p.hunger = clamp(p.hunger + CONFIG.mushroomFood, 0, 100);
    return 'Ate a mushroom (+hunger)';
  }
  if (kind === 'cooked' && G.inv.cooked > 0) {
    G.inv.cooked -= 1;
    p.hunger = clamp(p.hunger + CONFIG.meatFood, 0, 100);
    p.health = clamp(p.health + 6, 0, CONFIG.playerMaxHealth);
    return 'Ate cooked meat (+hunger, +health)';
  }
  if (kind === 'meat' && G.inv.meat > 0) {
    G.inv.meat -= 1;
    p.hunger = clamp(p.hunger + CONFIG.rawMeatFood, 0, 100);
    return 'Ate raw meat (+hunger, risky)';
  }
  return null;
}

export function drink(G) {
  const p = G.player;
  if (!inStream(G.world, p.x, p.y)) return null;
  p.thirst = clamp(p.thirst + CONFIG.drinkThirst, 0, 100);
  return 'Drank from the stream (+thirst)';
}
