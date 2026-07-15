import { db } from './db.js';
import { getSkin } from './data/skins.js';
import { PASS_TIERS, TIER_COUNT, SEASON_ID, PREMIUM_UNLOCK_COST } from './data/pass.js';

export function xpToNextLevel(level) {
  return 200 + level * 120;
}

export function applyAccountXp(account, gainedXp) {
  let { level, xp } = account;
  xp += gainedXp;
  let needed = xpToNextLevel(level);
  while (xp >= needed) {
    xp -= needed;
    level += 1;
    needed = xpToNextLevel(level);
  }
  return { level, xp };
}

export function serializeProfile(accountId) {
  const acc = db.prepare('SELECT * FROM accounts WHERE id = ?').get(accountId);
  if (!acc) return null;
  const owned = db.prepare('SELECT skin_id FROM inventory WHERE account_id = ?').all(accountId).map((r) => r.skin_id);
  const claimed = db.prepare('SELECT tier, track FROM claimed_rewards WHERE account_id = ? AND season = ?').all(accountId, SEASON_ID);

  return {
    id: acc.id,
    username: acc.username,
    coins: acc.coins,
    level: acc.level,
    xp: acc.xp,
    xpToNext: xpToNextLevel(acc.level),
    wins: acc.wins,
    eliminations: acc.eliminations,
    matchesPlayed: acc.matches_played,
    equippedSkin: acc.equipped_skin,
    ownedSkins: owned,
    pass: {
      season: SEASON_ID,
      xp: acc.pass_xp,
      tier: acc.pass_tier,
      tierCount: TIER_COUNT,
      premium: !!acc.pass_premium,
      premiumUnlockCost: PREMIUM_UNLOCK_COST,
      xpForNextTier: acc.pass_tier >= TIER_COUNT ? null : PASS_TIERS[acc.pass_tier].xpRequired,
      claimed: claimed.map((c) => `${c.track}:${c.tier}`),
    },
  };
}

export function ensureSeasonCurrent(acc) {
  if (acc.pass_season !== SEASON_ID) {
    db.prepare('UPDATE accounts SET pass_season = ?, pass_xp = 0, pass_tier = 0, pass_premium = 0 WHERE id = ?').run(SEASON_ID, acc.id);
    return db.prepare('SELECT * FROM accounts WHERE id = ?').get(acc.id);
  }
  return acc;
}

export function publicSkin(skinId) {
  return getSkin(skinId);
}
