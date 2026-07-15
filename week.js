// Deterministic weekly rotation: same shop contents for every player, all week,
// flipping over at 00:00 UTC every Monday.
import { SKINS } from '../data/skins.js';

export function isoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((d - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const FEATURED_SLOTS = 6;

export function currentShopRotation(date = new Date()) {
  const weekKey = isoWeekKey(date);
  const rng = hashSeed(weekKey);
  const purchasable = SKINS.filter((s) => s.price > 0);
  const pool = [...purchasable];
  const picks = [];
  for (let i = 0; i < FEATURED_SLOTS && pool.length; i++) {
    const idx = Math.floor(rng() * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  const now = new Date();
  const rotationEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = (rotationEnd.getUTCDay() + 6) % 7;
  rotationEnd.setUTCDate(rotationEnd.getUTCDate() - dayNum + 7);
  return {
    weekKey,
    refreshesAt: rotationEnd.toISOString(),
    items: picks.map((s) => ({ id: s.id, name: s.name, rarity: s.rarity, price: s.price, primary: s.primary, secondary: s.secondary, pattern: s.pattern })),
  };
}
