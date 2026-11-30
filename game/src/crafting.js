// Emberfall crafting: recipes turn gathered stock into the tools of survival. A campfire is
// placed where the player stands; a torch and a spear go to the tool belt; a shelter lets the
// survivor sleep to dawn; a signal fire, lit on day 5, ends the game in rescue.
import { CONFIG, RECIPES } from './config.js';
import { dist } from './random.js';
import { nearFire } from './player.js';

export function canAfford(G, key) {
  const r = RECIPES[key];
  for (const [item, n] of Object.entries(r.cost)) {
    const have = item === 'torch' ? (G.inv.torch + (G.player.hasTorch ? 1 : 0)) : G.inv[item];
    if ((have ?? 0) < n) return false;
  }
  if (r.needsFire && !nearFire(G)) return false;
  if (r.needsDay && G.day < r.needsDay) return false;
  if (key === 'signal' && G.signalLit) return false;
  if (key === 'shelter' && G.shelter) return false;
  return true;
}

export function missingFor(G, key) {
  const r = RECIPES[key];
  const missing = [];
  for (const [item, n] of Object.entries(r.cost)) {
    const have = item === 'torch' ? (G.inv.torch + (G.player.hasTorch ? 1 : 0)) : G.inv[item];
    if ((have ?? 0) < n) missing.push(`${n - have} ${item}`);
  }
  if (r.needsFire && !nearFire(G)) missing.push('stand by a campfire');
  if (r.needsDay && G.day < r.needsDay) missing.push(`day ${r.needsDay}`);
  return missing;
}

export function craft(G, key) {
  if (!canAfford(G, key)) return false;
  const r = RECIPES[key];
  for (const [item, n] of Object.entries(r.cost)) {
    if (item === 'torch') {
      if (G.player.hasTorch) G.player.hasTorch = false;
      else G.inv.torch -= n;
      continue;
    }
    G.inv[item] -= n;
  }
  const p = G.player;
  if (key === 'campfire') {
    G.fires.push({ x: p.x + 44 * p.face, y: p.y + 26, lit: true, t: 0 });
    G.banner = { text: 'Campfire lit — warmth and light', t: 2.5 };
  } else if (key === 'torch') {
    G.inv.torch += 1;
    if (!p.hasTorch) { p.hasTorch = true; p.tool = 'torch'; }
  } else if (key === 'spear') {
    p.hasSpear = true;
    p.tool = 'spear';
    G.banner = { text: 'Spear crafted — long reach, heavy damage', t: 2.5 };
  } else if (key === 'shelter') {
    G.shelter = { x: p.x + 70 * p.face, y: p.y - 10 };
    G.banner = { text: 'Shelter built — press Z near it to sleep', t: 3 };
  } else if (key === 'bandage') {
    p.health = Math.min(p.health + CONFIG.bandageHeal, CONFIG.playerMaxHealth);
  } else if (key === 'cook') {
    G.inv.cooked += 1;
    G.banner = { text: 'Cooked meat — a real meal', t: 2 };
  } else if (key === 'signal') {
    G.signalLit = true;
    G.fires.push({ x: p.x + 60 * p.face, y: p.y - 30, lit: true, t: 0, signal: true });
    G.banner = { text: 'SIGNAL LIT — rescue comes at dawn!', t: 4 };
    G.audio.fanfare();
  }
  G.stats.crafts += 1;
  G.audio.craft();
  return true;
}

// Sleep in the shelter: skip to dawn, heal a little, and clear the night's wolves.
export function sleep(G) {
  if (!G.shelter) return false;
  if (dist(G.player.x, G.player.y, G.shelter.x, G.shelter.y) > 90) return false;
  G.wolves = [];
  G.day += 1;
  G.timeOfDay = 0.02;
  G.player.health = Math.min(G.player.health + 15, CONFIG.playerMaxHealth);
  G.player.warmth = 90;
  G.player.hunger = Math.max(G.player.hunger - 12, 0);
  G.banner = { text: `Day ${G.day} — you wake at dawn`, t: 3 };
  return true;
}
