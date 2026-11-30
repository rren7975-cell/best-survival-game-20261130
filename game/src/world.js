// Emberfall world: a pine forest with a winding stream, a home clearing, and scattered rocks,
// bushes and berry patches. Generation is seeded, so the same seed always grows the same
// forest. The stream is a band of points the player can drink from; the clearing is where the
// survivor starts and where a campfire belongs.
import { CONFIG } from './config.js';
import { mulberry32, range, rangeInt } from './random.js';

export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    berries: [],
    mushrooms: [],
    deerSpawns: [],
    stream: [],
    clearing: { x: CONFIG.worldW / 2, y: CONFIG.worldH / 2, r: 170 },
    rain: false,
  };

  // The stream winds top to bottom in a sine curve, wide enough to see and drink from.
  for (let y = -40; y <= CONFIG.worldH + 40; y += 46) {
    world.stream.push({
      x: CONFIG.worldW * 0.2 + Math.sin(y * 0.004) * 130 + range(rng, -14, 14),
      y,
      w: range(rng, 52, 70),
    });
  }

  const farFromStream = (x, y) => {
    for (const s of world.stream) {
      if (Math.abs(s.y - y) < 60 && Math.abs(s.x - x) < s.w / 2 + 46) return false;
    }
    return true;
  };
  const farFromClearing = (x, y) => {
    const dx = x - world.clearing.x, dy = y - world.clearing.y;
    return Math.sqrt(dx * dx + dy * dy) > world.clearing.r + 50;
  };

  // Pines everywhere except the stream and the clearing.
  for (let i = 0; i < 150; i++) {
    const x = range(rng, 40, CONFIG.worldW - 40);
    const y = range(rng, 40, CONFIG.worldH - 40);
    if (!farFromStream(x, y) || !farFromClearing(x, y)) continue;
    world.trees.push({ x, y, s: range(rng, 0.85, 1.3), hits: 0, sway: range(rng, 0, Math.PI * 2) });
  }
  for (let i = 0; i < 42; i++) {
    const x = range(rng, 40, CONFIG.worldW - 40);
    const y = range(rng, 40, CONFIG.worldH - 40);
    if (!farFromStream(x, y)) continue;
    world.rocks.push({ x, y, s: range(rng, 0.8, 1.4), hits: 0 });
  }
  for (let i = 0; i < 46; i++) {
    const x = range(rng, 40, CONFIG.worldW - 40);
    const y = range(rng, 40, CONFIG.worldH - 40);
    if (!farFromStream(x, y)) continue;
    world.bushes.push({ x, y, s: range(rng, 0.8, 1.25), hits: 0 });
  }
  for (let i = 0; i < 26; i++) {
    const x = range(rng, 60, CONFIG.worldW - 60);
    const y = range(rng, 60, CONFIG.worldH - 60);
    if (!farFromStream(x, y)) continue;
    world.berries.push({ x, y, amount: rangeInt(rng, 2, 3), taken: false });
  }
  for (let i = 0; i < 18; i++) {
    const x = range(rng, 60, CONFIG.worldW - 60);
    const y = range(rng, 60, CONFIG.worldH - 60);
    if (!farFromStream(x, y)) continue;
    world.mushrooms.push({ x, y, taken: false });
  }
  for (let i = 0; i < 5; i++) {
    world.deerSpawns.push({
      x: range(rng, 200, CONFIG.worldW - 200),
      y: range(rng, 200, CONFIG.worldH - 200),
    });
  }
  return world;
}

// Is a point in the stream's water (for drinking, and to slow wading)?
export function inStream(world, x, y) {
  for (const s of world.stream) {
    if (Math.abs(s.y - y) < 30 && Math.abs(s.x - x) < s.w / 2) return true;
  }
  return false;
}

// Daylight factor 0..1 for a time-of-day fraction: 1 at noon, 0 at midnight.
export function daylight(t) {
  // t: 0 dawn, 0.1 morning, 0.55 dusk, 0.65 night, 1 dawn again
  if (t < 0.1) return 0.35 + (t / 0.1) * 0.65;
  if (t < 0.55) return 1;
  if (t < 0.65) return 1 - ((t - 0.55) / 0.1) * 0.9;
  if (t < 0.95) return 0.1;
  return 0.1 + ((t - 0.95) / 0.05) * 0.25;
}

export function isNight(t) {
  return t >= 0.65 && t < 0.95;
}
