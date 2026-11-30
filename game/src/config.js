// Emberfall tuning: every number the game balances on lives here, so a balance pass touches
// one file. Times are seconds of real play; drains are points per second.
export const CONFIG = {
  viewW: 1280,
  viewH: 720,
  worldW: 2400,
  worldH: 1600,
  dayLength: 150, // one full day/night cycle, seconds
  dawnAt: 0.0, // fraction of the day cycle: dawn
  dayAt: 0.1,
  duskAt: 0.55,
  nightAt: 0.65,
  winDay: 5, // light the signal fire on day 5 to be rescued
  playerSpeed: 205,
  playerRadius: 16,
  playerMaxHealth: 100,
  hungerDrain: 0.32, // ~5 min from full to empty
  thirstDrain: 0.4,
  warmthDrainDay: 0.1,
  warmthDrainNight: 0.9,
  warmthDrainRain: 1.4,
  warmthNearFire: 6.0, // regained per second inside a campfire's glow
  starveDamage: 2.0, // health lost per second while hunger or thirst is 0
  coldDamage: 1.5, // health lost per second while warmth is 0
  chopHits: 3, // hits to fell a tree / break a rock / strip a bush
  chopWood: 3, // wood per felled tree
  mineStone: 3,
  bushFiber: 2,
  berryFood: 18, // hunger restored by eating berries
  mushroomFood: 12,
  meatFood: 45, // cooked meat
  rawMeatFood: 15,
  drinkThirst: 40, // thirst restored by drinking at the stream
  bandageHeal: 25,
  axeDamage: 12,
  spearDamage: 24,
  torchDamage: 8,
  wolfHealth: 30,
  wolfSpeed: 150,
  wolfBite: 9,
  wolfBiteCooldown: 1.1,
  deerHealth: 20,
  deerSpeed: 260,
  fireRadius: 190, // campfire light radius, px
  torchRadius: 130,
  wolfFearRadius: 170, // wolves will not enter a lit campfire's glow
  wolvesPerNight: 3,
  scorePerDay: 100,
  scorePerResource: 2,
  scorePerWolf: 25,
};

// Crafting recipes: what each item costs and what it does. The crafting panel reads this
// table, so a new recipe is one line here and one label there.
export const RECIPES = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light, warmth, cooks meat, keeps wolves back' },
  torch: { name: 'Torch', cost: { wood: 2, fiber: 1 }, desc: 'Light in hand; wolves hate it' },
  spear: { name: 'Spear', cost: { wood: 3, stone: 2 }, desc: 'Long reach, heavy damage' },
  shelter: { name: 'Shelter', cost: { wood: 10, fiber: 6 }, desc: 'Sleep to dawn, heal a little' },
  bandage: { name: 'Bandage', cost: { fiber: 2 }, desc: 'Restore 25 health' },
  cook: { name: 'Cook meat', cost: { meat: 1 }, needsFire: true, desc: 'Raw meat becomes a filling meal' },
  signal: { name: 'Signal fire', cost: { wood: 12, stone: 6, torch: 1 }, needsDay: 5, desc: 'Light it on day 5 — rescue comes at dawn' },
};

export const TOOL_NAMES = { axe: 'Axe', torch: 'Torch', spear: 'Spear' };
