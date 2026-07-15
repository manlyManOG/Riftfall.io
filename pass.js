// "Conquest Pass" - seasonal progression track. Free track always active;
// Premium track can be unlocked by spending earned Coins (no real-money purchases).
import { SKINS } from './skins.js';

export const SEASON_ID = 'S1-VANGUARD';
export const TIER_COUNT = 40;
export const XP_PER_TIER = 1000;
export const PREMIUM_UNLOCK_COST = 950;

const premiumSkinPool = SKINS.filter((s) => s.rarity === 'Rare' || s.rarity === 'Epic' || s.rarity === 'Mythic');

function buildTiers() {
  const tiers = [];
  for (let t = 1; t <= TIER_COUNT; t++) {
    const free = t % 5 === 0 ? null : { type: 'coins', amount: 40 + t * 4 };
    let premium;
    if (t % 8 === 0) {
      const skin = premiumSkinPool[(t / 8 - 1) % premiumSkinPool.length];
      premium = { type: 'skin', skinId: skin.id, amount: 1 };
    } else {
      premium = { type: 'coins', amount: 120 + t * 10 };
    }
    tiers.push({ tier: t, xpRequired: t * XP_PER_TIER, free, premium });
  }
  return tiers;
}

export const PASS_TIERS = buildTiers();

export function xpForMatch({ placement, totalPlayers, eliminations, survivedSeconds }) {
  let xp = 25;
  xp += eliminations * 30;
  xp += Math.min(survivedSeconds, 600) * 0.2;
  const placementBonus = Math.max(0, totalPlayers - placement) * 8;
  xp += placementBonus;
  if (placement === 1) xp += 150;
  return Math.round(xp);
}

export function tierForXp(xp) {
  let tier = 0;
  for (const t of PASS_TIERS) {
    if (xp >= t.xpRequired) tier = t.tier;
    else break;
  }
  return Math.min(tier, TIER_COUNT);
}
