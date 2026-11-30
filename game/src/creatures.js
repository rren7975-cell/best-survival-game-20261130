// Emberfall creatures: wolves that hunt at night and deer that graze by day. Wolves stalk the
// player from the dark, circle outside a campfire's glow, and lunge when they smell weakness;
// a torch or a lit fire keeps them back. Deer flee when approached and drop meat when hunted.
import { CONFIG } from './config.js';
import { angleTo, clamp, dist, range } from './random.js';

export function createWolf(x, y) {
  return { kind: 'wolf', x, y, hp: CONFIG.wolfHealth, state: 'stalk', stateT: 0, biteCd: 0, angle: 0, flash: 0 };
}

export function createDeer(x, y) {
  return { kind: 'deer', x, y, hp: CONFIG.deerHealth, state: 'graze', stateT: range(Math.random, 2, 5), angle: range(Math.random, 0, Math.PI * 2), flash: 0 };
}

export function spawnNightWolves(G) {
  const p = G.player;
  for (let i = 0; i < CONFIG.wolvesPerNight; i++) {
    const a = (i / CONFIG.wolvesPerNight) * Math.PI * 2 + G.rng() * 0.8;
    const r = 520 + G.rng() * 160;
    G.wolves.push(createWolf(
      clamp(p.x + Math.cos(a) * r, 30, CONFIG.worldW - 30),
      clamp(p.y + Math.sin(a) * r, 30, CONFIG.worldH - 30),
    ));
  }
  G.banner = { text: 'Night falls — wolves approach', t: 3.5 };
}

// Wolves: stalk to ~260px, circle the player outside firelight, lunge inside 120px, bite on
// contact, then back off. Firelight and a raised torch push them away.
export function updateWolves(G, dt) {
  const p = G.player;
  for (const w of G.wolves) {
    w.stateT -= dt;
    if (w.biteCd > 0) w.biteCd -= dt;
    if (w.flash > 0) w.flash -= dt;
    const d = dist(w.x, w.y, p.x, p.y);
    const fireNear = nearestFireDist(G, w.x, w.y);
    const torchOut = p.tool === 'torch' && p.hasTorch && d < CONFIG.torchRadius + 40;
    let speed = CONFIG.wolfSpeed;
    let dir = angleTo(w.x, w.y, p.x, p.y);
    if (w.state === 'stalk') {
      // Close the distance until the wolf is near enough to circle.
      w.x += Math.cos(dir) * speed * 0.75 * dt;
      w.y += Math.sin(dir) * speed * 0.75 * dt;
      if (d < 300) { w.state = 'circle'; w.stateT = 2 + G.rng() * 2; }
    } else if (w.state === 'circle') {
      // Circle the player at the edge of the firelight.
      const hold = Math.max(150, fireNear < CONFIG.wolfFearRadius ? CONFIG.wolfFearRadius + 30 : 190);
      const radial = d > hold + 30 ? 1 : d < hold - 30 ? -1 : 0;
      const tangent = 1; // always circle clockwise
      const mx = Math.cos(dir) * radial + Math.cos(dir + Math.PI / 2) * tangent * 0.9;
      const my = Math.sin(dir) * radial + Math.sin(dir + Math.PI / 2) * tangent * 0.9;
      const m = Math.hypot(mx, my) || 1;
      w.x += (mx / m) * speed * 0.8 * dt;
      w.y += (my / m) * speed * 0.8 * dt;
      if (w.stateT <= 0) {
        // Lunge only when the player is out of the firelight and not waving a torch.
        if (fireNear > CONFIG.wolfFearRadius && !torchOut && (p.warmth < 45 || d < 240)) {
          w.state = 'lunge'; w.stateT = 0.55;
        } else {
          w.stateT = 1.5 + G.rng() * 2;
        }
      }
    } else if (w.state === 'lunge') {
      w.x += Math.cos(dir) * speed * 2.1 * dt;
      w.y += Math.sin(dir) * speed * 2.1 * dt;
      if (w.stateT <= 0) { w.state = 'circle'; w.stateT = 2 + G.rng() * 2; }
    }
    // A wolf that touches the player bites.
    if (d < 34 && w.biteCd <= 0) {
      p.health = clamp(p.health - CONFIG.wolfBite, 0, CONFIG.playerMaxHealth);
      w.biteCd = CONFIG.wolfBiteCooldown;
      w.state = 'circle'; w.stateT = 1.2;
      G.floaters.push({ x: p.x, y: p.y - 26, text: `-${CONFIG.wolfBite}`, color: '#ff6b5e', t: 1 });
      G.audio.hurt();
    }
    w.angle = dir;
    w.x = clamp(w.x, 20, CONFIG.worldW - 20);
    w.y = clamp(w.y, 20, CONFIG.worldH - 20);
  }
  // The dead are counted, then removed.
  const before = G.wolves.length;
  G.wolves = G.wolves.filter((w) => w.hp > 0);
  const slain = before - G.wolves.length;
  if (slain > 0) {
    G.stats.wolves += slain;
    G.score += slain * CONFIG.scorePerWolf;
  }
}

export function nearestFireDist(G, x, y) {
  let best = Infinity;
  for (const f of G.fires) best = Math.min(best, dist(x, y, f.x, f.y));
  return best;
}

// Deer: graze, wander, and bolt when the player or a wolf comes close.
export function updateDeer(G, dt) {
  const p = G.player;
  for (const d of G.deer) {
    d.stateT -= dt;
    if (d.flash > 0) d.flash -= dt;
    const pd = dist(d.x, d.y, p.x, p.y);
    let nearWolf = false;
    for (const w of G.wolves) if (dist(d.x, d.y, w.x, w.y) < 200) { nearWolf = true; break; }
    if (pd < 130 || nearWolf) {
      d.state = 'flee';
      d.stateT = 1.6;
      d.angle = angleTo(p.x, p.y, d.x, d.y);
    }
    if (d.state === 'flee') {
      d.x += Math.cos(d.angle) * CONFIG.deerSpeed * dt;
      d.y += Math.sin(d.angle) * CONFIG.deerSpeed * dt;
      if (d.stateT <= 0) d.state = 'graze';
    } else if (d.state === 'graze') {
      if (d.stateT <= 0) {
        d.state = 'wander'; d.stateT = 2 + G.rng() * 2;
        d.angle = G.rng() * Math.PI * 2;
      }
    } else if (d.state === 'wander') {
      d.x += Math.cos(d.angle) * 42 * dt;
      d.y += Math.sin(d.angle) * 42 * dt;
      if (d.stateT <= 0) { d.state = 'graze'; d.stateT = 2 + G.rng() * 3; }
    }
    d.x = clamp(d.x, 30, CONFIG.worldW - 30);
    d.y = clamp(d.y, 30, CONFIG.worldH - 30);
  }
  const before = G.deer.length;
  G.deer = G.deer.filter((d) => d.hp > 0);
  const slain = before - G.deer.length;
  if (slain > 0) {
    G.inv.meat += slain;
    G.stats.meat += slain;
    G.floaters.push({ x: p.x, y: p.y - 30, text: `+${slain} raw meat`, color: '#ffb454', t: 1.4 });
  }
}

// The player's swing: hits wolves and deer in an arc in front of the player.
export function swingHit(G) {
  const p = G.player;
  const dmg = p.tool === 'spear' ? CONFIG.spearDamage : p.tool === 'torch' ? CONFIG.torchDamage : CONFIG.axeDamage;
  const reach = p.tool === 'spear' ? 96 : 74;
  const aim = Math.atan2(G.mouse.wy - p.y, G.mouse.wx - p.x);
  let hitAny = false;
  const strike = (c) => {
    const d = dist(p.x, p.y, c.x, c.y);
    if (d > reach + 18) return;
    let da = Math.abs(Math.atan2(c.y - p.y, c.x - p.x) - aim);
    if (da > Math.PI) da = Math.PI * 2 - da;
    if (da > 1.1) return;
    c.hp -= dmg;
    c.flash = 0.18;
    hitAny = true;
    G.floaters.push({ x: c.x, y: c.y - 24, text: `-${dmg}`, color: '#ffe08a', t: 0.8 });
    if (c.kind === 'wolf' && p.tool === 'torch') {
      // A torch swipe sends a wolf running.
      c.state = 'stalk'; c.stateT = 2.5;
      const away = angleTo(p.x, p.y, c.x, c.y);
      c.x += Math.cos(away) * 120;
      c.y += Math.sin(away) * 120;
    }
  };
  for (const w of G.wolves) strike(w);
  for (const d of G.deer) strike(d);
  return hitAny;
}
