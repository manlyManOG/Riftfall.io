export const MAP_SIZE = 4000;
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export const PLAYER_RADIUS = 22;
export const PLAYER_SPEED = 220; // units/sec
export const MAX_HEALTH = 100;
export const MAX_ARMOR = 100;
export const SPAWN_PROTECTION_MS = 4000;

export const LOBBY_COUNTDOWN_SEC = 12;
export const MIN_HUMANS_TO_COUNT = 1;
export const TARGET_LOBBY_SIZE = 10;
export const BOT_FILL_DELAY_SEC = 6;
export const POST_MATCH_DELAY_SEC = 10;

export const WEAPONS = {
  pistol: { id: 'pistol', name: 'Sidearm', damage: 14, fireRateMs: 320, range: 520, spread: 0.05, pellets: 1, magSize: 12, reloadMs: 1200 },
  smg: { id: 'smg', name: 'Ripline SMG', damage: 9, fireRateMs: 100, range: 420, spread: 0.09, pellets: 1, magSize: 30, reloadMs: 1600 },
  shotgun: { id: 'shotgun', name: 'Breacher', damage: 9, fireRateMs: 800, range: 240, spread: 0.24, pellets: 8, magSize: 6, reloadMs: 2200 },
  rifle: { id: 'rifle', name: 'Vandal Rifle', damage: 22, fireRateMs: 240, range: 700, spread: 0.03, pellets: 1, magSize: 25, reloadMs: 1800 },
  sniper: { id: 'sniper', name: 'Longshot', damage: 68, fireRateMs: 1150, range: 1300, spread: 0.004, pellets: 1, magSize: 5, reloadMs: 2400 },
};

export const WEAPON_LOOT_WEIGHTS = [
  ['pistol', 30],
  ['smg', 25],
  ['shotgun', 18],
  ['rifle', 18],
  ['sniper', 9],
];

export const CONSUMABLES = {
  bandage: { id: 'bandage', name: 'Bandage', target: 'health', amount: 15, useMs: 1400 },
  medkit: { id: 'medkit', name: 'Med Kit', target: 'health', amount: 75, useMs: 3800 },
  armor: { id: 'armor', name: 'Armor Shard', target: 'armor', amount: 25, useMs: 1400 },
};

export const CONSUMABLE_LOOT_WEIGHTS = [
  ['bandage', 40],
  ['medkit', 20],
  ['armor', 40],
];

export const LOOT_SPAWN_COUNT = 90;

// The Blight: a shrinking hazard field that zones players toward the center of the map.
export const ZONE_TIMELINE = [
  { type: 'hold', duration: 45, radius: 1900, damage: 0 },
  { type: 'shrink', duration: 30, toRadius: 1300, damage: 2 },
  { type: 'hold', duration: 20, radius: 1300, damage: 2 },
  { type: 'shrink', duration: 25, toRadius: 800, damage: 4 },
  { type: 'hold', duration: 15, radius: 800, damage: 4 },
  { type: 'shrink', duration: 20, toRadius: 450, damage: 7 },
  { type: 'hold', duration: 15, radius: 450, damage: 7 },
  { type: 'shrink', duration: 18, toRadius: 180, damage: 11 },
  { type: 'hold', duration: 15, radius: 180, damage: 11 },
  { type: 'shrink', duration: 12, toRadius: 40, damage: 16 },
  { type: 'hold', duration: 999999, radius: 40, damage: 20 },
];
