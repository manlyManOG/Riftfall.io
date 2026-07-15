import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.join(__dirname, '..', 'db');
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

export const db = new Database(path.join(dbDir, 'riftfall.sqlite'));
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  username_lower TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  coins INTEGER NOT NULL DEFAULT 500,
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  pass_xp INTEGER NOT NULL DEFAULT 0,
  pass_tier INTEGER NOT NULL DEFAULT 0,
  pass_premium INTEGER NOT NULL DEFAULT 0,
  pass_season TEXT NOT NULL DEFAULT '',
  equipped_skin TEXT NOT NULL DEFAULT 'default',
  wins INTEGER NOT NULL DEFAULT 0,
  eliminations INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_login INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory (
  account_id TEXT NOT NULL,
  skin_id TEXT NOT NULL,
  acquired_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, skin_id)
);

CREATE TABLE IF NOT EXISTS claimed_rewards (
  account_id TEXT NOT NULL,
  season TEXT NOT NULL,
  tier INTEGER NOT NULL,
  track TEXT NOT NULL,
  claimed_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, season, tier, track)
);
`);

export function ensureDefaultSkin(accountId) {
  const has = db.prepare('SELECT 1 FROM inventory WHERE account_id = ? AND skin_id = ?').get(accountId, 'default');
  if (!has) {
    db.prepare('INSERT INTO inventory (account_id, skin_id, acquired_at) VALUES (?, ?, ?)').run(accountId, 'default', Date.now());
  }
}
