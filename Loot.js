import { nanoid } from 'nanoid';
import { MAP_SIZE, LOOT_SPAWN_COUNT, WEAPON_LOOT_WEIGHTS, CONSUMABLE_LOOT_WEIGHTS } from './constants.js';

function weightedPick(weights) {
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of weights) {
    if (roll < w) return id;
    roll -= w;
  }
  return weights[0][0];
}

export function randomMapPoint(margin = 100) {
  return {
    x: margin + Math.random() * (MAP_SIZE - margin * 2),
    y: margin + Math.random() * (MAP_SIZE - margin * 2),
  };
}

export function spawnLoot(count = LOOT_SPAWN_COUNT) {
  const loot = [];
  for (let i = 0; i < count; i++) {
    const isWeapon = Math.random() < 0.4;
    const { x, y } = randomMapPoint();
    if (isWeapon) {
      loot.push({ id: nanoid(8), kind: 'weapon', itemId: weightedPick(WEAPON_LOOT_WEIGHTS), x, y });
    } else {
      loot.push({ id: nanoid(8), kind: 'consumable', itemId: weightedPick(CONSUMABLE_LOOT_WEIGHTS), x, y });
    }
  }
  return loot;
}

export function dropLoot(kind, itemId, x, y) {
  const jitter = () => (Math.random() * 2 - 1) * 30;
  return { id: nanoid(8), kind, itemId, x: x + jitter(), y: y + jitter() };
}
