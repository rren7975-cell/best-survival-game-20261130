// Emberfall resources: trees give wood, rocks give stone, bushes give fibre, berry bushes and
// mushrooms give food. Each node takes three hits and shows its damage; a spent node is gone
// for the day and regrows at dawn. Clicking near a node starts chopping it.
import { CONFIG } from './config.js';
import { clamp, dist } from './random.js';

// The nearest choppable node within reach of a point, or null.
export function nearestNode(G, x, y, reach = 74) {
  let best = null, bestD = reach;
  const consider = (list, kind) => {
    for (const n of list) {
      if (n.spent) continue;
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) { bestD = d; best = { node: n, kind }; }
    }
  };
  consider(G.world.trees, 'tree');
  consider(G.world.rocks, 'rock');
  consider(G.world.bushes, 'bush');
  return best;
}

// One hit on a node: returns what the hit yielded ('wood' | 'stone' | 'fiber' | 'fell' | null).
export function hitNode(G, target) {
  const { node, kind } = target;
  node.hits += 1;
  if (node.hits < CONFIG.chopHits) return null;
  node.spent = true;
  if (kind === 'tree') { G.inv.wood += CONFIG.chopWood; G.stats.wood += CONFIG.chopWood; return 'wood'; }
  if (kind === 'rock') { G.inv.stone += CONFIG.mineStone; G.stats.stone += CONFIG.mineStone; return 'stone'; }
  G.inv.fiber += CONFIG.bushFiber; G.stats.fiber += CONFIG.bushFiber; return 'fiber';
}

// Berry bushes and mushrooms are picked up with E when the player stands close.
export function nearestPickup(G, x, y, reach = 52) {
  let best = null, bestD = reach;
  for (const b of G.world.berries) {
    if (b.taken) continue;
    const d = dist(x, y, b.x, b.y);
    if (d < bestD) { bestD = d; best = { node: b, kind: 'berries' }; }
  }
  for (const m of G.world.mushrooms) {
    if (m.taken) continue;
    const d = dist(x, y, m.x, m.y);
    if (d < bestD) { bestD = d; best = { node: m, kind: 'mushroom' }; }
  }
  return best;
}

export function takePickup(G, pickup) {
  const { node, kind } = pickup;
  node.taken = true;
  if (kind === 'berries') {
    G.inv.berries += node.amount;
    G.stats.berries += node.amount;
    return `+${node.amount} berries`;
  }
  G.inv.mushrooms += 1;
  G.stats.mushrooms += 1;
  return '+1 mushroom';
}

// At dawn, spent nodes regrow and new berries appear, so every day can be gathered again.
export function regrow(G) {
  for (const list of [G.world.trees, G.world.rocks, G.world.bushes]) {
    for (const n of list) { n.spent = false; n.hits = 0; }
  }
  for (const b of G.world.berries) { b.taken = false; b.amount = 2 + Math.floor(G.rng() * 2); }
  for (const m of G.world.mushrooms) { m.taken = false; }
}

export function nodeLabel(kind) {
  return kind === 'tree' ? 'Pine' : kind === 'rock' ? 'Rock' : 'Bush';
}
