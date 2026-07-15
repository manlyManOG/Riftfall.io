import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { serializeProfile } from '../serialize.js';

const router = Router();
router.use(requireAuth);

router.get('/me', (req, res) => {
  res.json({ profile: serializeProfile(req.userId) });
});

router.post('/equip', (req, res) => {
  const { skinId } = req.body || {};
  if (typeof skinId !== 'string') return res.status(400).json({ error: 'skinId required' });
  const owned = db.prepare('SELECT 1 FROM inventory WHERE account_id = ? AND skin_id = ?').get(req.userId, skinId);
  if (!owned) return res.status(403).json({ error: 'You do not own that skin.' });
  db.prepare('UPDATE accounts SET equipped_skin = ? WHERE id = ?').run(skinId, req.userId);
  res.json({ profile: serializeProfile(req.userId) });
});

export default router;
