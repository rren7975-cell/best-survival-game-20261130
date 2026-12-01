// Emberfall boot and loop: builds the game state, owns the day/night clock, the win and lose
// conditions, and the click-to-act combat. A ?shot= URL stages one fixed scene and draws a
// single frame for screenshots instead of running the loop.
import { CONFIG } from './config.js';
import { mulberry32, clamp } from './random.js';
import { generateWorld, isNight } from './world.js';
import { createPlayer, createInventory, movePlayer, drainVitals, eat, drink } from './player.js';
import { createDeer, updateWolves, updateDeer, spawnNightWolves, swingHit } from './creatures.js';
import { nearestNode, hitNode, nearestPickup, takePickup, regrow } from './resources.js';
import { craft, canAfford, sleep } from './crafting.js';
import { draw } from './render.js';
import { drawHud } from './hud.js';
import { createInput, bindInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

function readBest() {
  try { return Number(localStorage.getItem('emberfall-best') || 0); }
  catch { return 0; }
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const G = {
  ctx,
  rng: mulberry32(seed),
  world: generateWorld(seed),
  player: null,
  inv: createInventory(),
  fires: [],
  shelter: null,
  signalLit: false,
  wolves: [],
  deer: [],
  floaters: [],
  banner: null,
  screen: 'title',
  day: 1,
  timeOfDay: 0.25,
  time: 0,
  score: 0,
  best: readBest(),
  blink: true,
  mouse: { wx: 0, wy: 0 },
  hint: 'Click a tree to chop  •  E to pick up  •  C to craft',
  objective: 'Survive to Day 5 — day 1/5',
  stats: { wood: 0, stone: 0, fiber: 0, berries: 0, mushrooms: 0, meat: 0, wolves: 0, crafts: 0 },
  audio: createAudio(),
  nightSpawned: false,
  groundRng: null,
};
G.player = createPlayer(G.world);

// Grass patch scatter, fixed for the session so the ground never shimmers.
{
  const grng = mulberry32(seed + 99);
  const xs = [], ys = [], rs = [];
  for (let i = 0; i < 90; i++) {
    xs.push(grng() * CONFIG.worldW);
    ys.push(grng() * CONFIG.worldH);
    rs.push(14 + grng() * 26);
  }
  G.groundRng = { x: xs, y: ys, r: rs };
}
for (const s of G.world.deerSpawns) G.deer.push(createDeer(s.x, s.y));

const input = createInput();

function startGame() {
  G.screen = 'playing';
  G.audio.unlock();
}

function restart() {
  const keepBest = G.best;
  const fresh = {
    world: generateWorld(seed),
    player: createPlayer(G.world),
    inv: createInventory(),
    fires: [],
    shelter: null,
    signalLit: false,
    wolves: [],
    deer: [],
    floaters: [],
    banner: null,
    screen: 'playing',
    day: 1,
    timeOfDay: 0.25,
    score: 0,
    stats: { wood: 0, stone: 0, fiber: 0, berries: 0, mushrooms: 0, meat: 0, wolves: 0, crafts: 0 },
    nightSpawned: false,
    objective: 'Survive to Day 5 — day 1/5',
    hint: 'Click a tree to chop  •  E to pick up  •  C to craft',
  };
  Object.assign(G, fresh);
  G.best = keepBest;
  for (const s of G.world.deerSpawns) G.deer.push(createDeer(s.x, s.y));
}

bindInput(input, canvas, {
  key(code) {
    if (G.screen === 'title' && (code === 'Enter' || code === 'Space')) { startGame(); return; }
    if ((G.screen === 'over' || G.screen === 'win') && code === 'KeyR') { restart(); return; }
    if (G.screen !== 'playing' && G.screen !== 'craft') return;
    if (code === 'KeyC') {
      G.screen = G.screen === 'craft' ? 'playing' : 'craft';
      return;
    }
    if (code === 'KeyP') {
      G.screen = G.screen === 'paused' ? 'playing' : 'paused';
      return;
    }
    if (G.screen === 'craft') {
      const keys = ['campfire', 'torch', 'spear', 'shelter', 'bandage', 'cook', 'signal'];
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].indexOf(code);
      if (idx >= 0) {
        const key = keys[idx];
        if (craft(G, key)) G.banner = G.banner ?? { text: `${key} crafted`, t: 1.6 };
        else G.banner = { text: 'Cannot craft that yet', t: 1.6 };
      }
      return;
    }
    if (code === 'Digit1') G.player.tool = 'axe';
    if (code === 'Digit2' && G.player.hasTorch) G.player.tool = 'torch';
    if (code === 'Digit3' && G.player.hasSpear) G.player.tool = 'spear';
    if (code === 'KeyE') {
      const pickup = nearestPickup(G, G.player.x, G.player.y);
      if (pickup) {
        const msg = takePickup(G, pickup);
        G.floaters.push({ x: G.player.x, y: G.player.y - 30, text: msg, color: '#b9f6ca', t: 1.2 });
        G.audio.pickup();
      } else {
        const msg = drink(G);
        if (msg) {
          G.floaters.push({ x: G.player.x, y: G.player.y - 30, text: msg, color: '#90caf9', t: 1.2 });
          G.audio.eat();
        }
      }
    }
    if (code === 'KeyQ') {
      const msg = eat(G, 'berries');
      if (msg) { G.floaters.push({ x: G.player.x, y: G.player.y - 30, text: msg, color: '#ffe08a', t: 1.2 }); G.audio.eat(); }
    }
    if (code === 'KeyF') {
      const msg = eat(G, 'cooked') || eat(G, 'meat');
      if (msg) { G.floaters.push({ x: G.player.x, y: G.player.y - 30, text: msg, color: '#ffe08a', t: 1.2 }); G.audio.eat(); }
    }
    if (code === 'KeyZ') {
      if (sleep(G)) G.audio.craft();
    }
    if (code === 'Space') {
      if (G.player.dodge <= 0) { G.player.dodge = 0.28; }
    }
  },
});

canvas.addEventListener('click', () => {
  if (G.screen === 'title') startGame();
});

function screenToWorld() {
  const camX = clamp(G.player.x - CONFIG.viewW / 2, 0, CONFIG.worldW - CONFIG.viewW);
  const camY = clamp(G.player.y - CONFIG.viewH / 2, 0, CONFIG.worldH - CONFIG.viewH);
  G.mouse.wx = input.mouseX + camX;
  G.mouse.wy = input.mouseY + camY;
}

function handleClick() {
  if (!input.clicked) return;
  input.clicked = false;
  if (G.screen !== 'playing') return;
  screenToWorld();
  const p = G.player;
  p.swing = 0.28;
  p.swingKind = 'chop';
  G.audio.chop();
  // Creatures first: a swing in their direction hurts them.
  const hitCreature = swingHit(G);
  // Then the nearest node in reach of the player.
  const target = nearestNode(G, p.x, p.y, 84);
  if (target) {
    const yieldKind = hitNode(G, target);
    if (yieldKind) {
      const gained = yieldKind === 'wood' ? CONFIG.chopWood : yieldKind === 'stone' ? CONFIG.mineStone : CONFIG.bushFiber;
      G.score += gained * CONFIG.scorePerResource;
      G.floaters.push({ x: target.node.x, y: target.node.y - 30, text: `+${gained} ${yieldKind}`, color: '#ffe08a', t: 1.2 });
      G.audio.pickup();
    }
  } else if (!hitCreature) {
    // A whiff still costs nothing but the swing.
  }
}

function advanceDay() {
  G.day += 1;
  G.timeOfDay -= 1;
  G.nightSpawned = false;
  G.score += CONFIG.scorePerDay;
  regrow(G);
  // Deer wander back in at dawn.
  while (G.deer.length < 4) {
    const s = G.world.deerSpawns[Math.floor(G.rng() * G.world.deerSpawns.length)];
    G.deer.push(createDeer(s.x + 40, s.y + 40));
  }
  if (G.signalLit) {
    winGame();
    return;
  }
  G.banner = { text: `Day ${G.day} — the forest wakes`, t: 3 };
  if (G.day === CONFIG.winDay) {
    G.objective = 'Light the signal fire (C to craft)';
    G.banner = { text: `Day ${G.day} — light the signal fire!`, t: 4 };
  } else {
    G.objective = `Survive to Day 5 — day ${G.day}/5`;
  }
}

function winGame() {
  G.screen = 'win';
  G.score += 250;
  if (G.score > G.best) {
    G.best = G.score;
    try { localStorage.setItem('emberfall-best', String(G.best)); } catch { /* private mode */ }
  }
  G.audio.fanfare();
}

function loseGame() {
  G.screen = 'over';
  if (G.score > G.best) {
    G.best = G.score;
    try { localStorage.setItem('emberfall-best', String(G.best)); } catch { /* private mode */ }
  }
  G.audio.gameover();
}

function update(dt) {
  G.time += dt;
  G.blink = Math.floor(G.time * 1.6) % 2 === 0;
  if (G.banner) {
    G.banner.t -= dt;
    if (G.banner.t <= 0) G.banner = null;
  }
  for (const f of G.floaters) f.t -= dt;
  G.floaters = G.floaters.filter((f) => f.t > 0);
  if (G.screen !== 'playing') return;

  const prevT = G.timeOfDay;
  G.timeOfDay += dt / CONFIG.dayLength;
  if (G.timeOfDay >= 1) advanceDay();
  // Wolves arrive as dusk turns to night, once per night.
  if (!G.nightSpawned && prevT < 0.65 && G.timeOfDay >= 0.65) {
    G.nightSpawned = true;
    spawnNightWolves(G);
    G.audio.growl();
  }
  // Rain only on the third night, to make it the hardest one.
  G.world.rain = G.day === 3 && isNight(G.timeOfDay);

  movePlayer(G, dt, input);
  drainVitals(G, dt);
  updateWolves(G, dt);
  updateDeer(G, dt);
  handleClick();
  screenToWorld();

  // Context hint under the inventory bar.
  const p = G.player;
  if (nearestNode(G, p.x, p.y, 84)) G.hint = 'Click to chop / mine / gather';
  else if (nearestPickup(G, p.x, p.y, 52)) G.hint = 'Press E to pick it up';
  else if (G.shelter && Math.hypot(p.x - G.shelter.x, p.y - G.shelter.y) < 90) G.hint = 'Press Z to sleep in the shelter';
  else G.hint = 'Click a tree to chop  •  E to pick up  •  C to craft';

  if (G.player.health <= 0) loseGame();
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw(G);
  drawHud(G);
  requestAnimationFrame(loop);
}

if (shot) {
  // One fixed frame for a screenshot: no loop, no clock, no localStorage best.
  G.best = 0;
  stageShot(G, shot);
  draw(G);
  drawHud(G);
  document.title = `Emberfall — shot ${shot}`;
} else {
  requestAnimationFrame(loop);
}
