import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { db, ensureDefaultSkin } from '../db.js';
import { signToken, validUsername, validPassword } from '../auth.js';
import { serializeProfile, ensureSeasonCurrent } from '../serialize.js';

const router = Router();

router.post('/register', (req, res) => {
  const { username, password } = req.body || {};
  if (!validUsername(username)) {
    return res.status(400).json({ error: 'Username must be 3-16 characters: letters, numbers, underscore.' });
  }
  if (!validPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const usernameLower = username.toLowerCase();
  const existing = db.prepare('SELECT 1 FROM accounts WHERE username_lower = ?').get(usernameLower);
  if (existing) return res.status(409).json({ error: 'That username is already taken.' });

  const id = nanoid();
  const passwordHash = bcrypt.hashSync(password, 10);
  const now = Date.now();
  db.prepare(`
    INSERT INTO accounts (id, username, username_lower, password_hash, created_at, last_login)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, username, usernameLower, passwordHash, now, now);
  ensureDefaultSkin(id);

  const token = signToken({ id, username });
  res.json({ token, profile: serializeProfile(id) });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password required.' });
  }
  const acc = db.prepare('SELECT * FROM accounts WHERE username_lower = ?').get(username.toLowerCase());
  if (!acc || !bcrypt.compareSync(password, acc.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  ensureSeasonCurrent(acc);
  db.prepare('UPDATE accounts SET last_login = ? WHERE id = ?').run(Date.now(), acc.id);
  ensureDefaultSkin(acc.id);

  const token = signToken({ id: acc.id, username: acc.username });
  res.json({ token, profile: serializeProfile(acc.id) });
});

export default router;
