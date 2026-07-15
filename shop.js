import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';
import { currentShopRotation } from '../util/week.js';
import { getSkin } from '../data/skins.js';
import { serializeProfile } from '../serialize.js';

const router = Router();

router.get('/rotation', (req, res) => {
  res.json(currentShopRotation());
});

router.post('/purchase', requireAuth, (req, res) => {
  const { skinId } = req.body || {};
  const rotation = currentShopRotation();
  const inRotation = rotation.items.some((i) => i.id === skinId);
  const skin = getSkin(skinId);
  if (!skin || skin.id === 'default' || (!inRotation && skin.price <= 0)) {
    return res.status(400).json({ error: 'That item is not available.' });
  }
  if (!inRotation) {
    return res.status(400).json({ error: 'That skin is not in this week\'s rotation.' });
  }
  const already = db.prepare('SELECT 1 FROM inventory WHERE account_id = ? AND skin_id = ?').get(req.userId, skinId);
  if (already) return res.status(409).json({ error: 'You already own this skin.' });

  const acc = db.prepare('SELECT coins FROM accounts WHERE id = ?').get(req.userId);
  if (acc.coins < skin.price) return res.status(402).json({ error: 'Not enough coins.' });

  const tx = db.transaction(() => {
    db.prepare('UPDATE accounts SET coins = coins - ? WHERE id = ?').run(skin.price, req.userId);
    db.prepare('INSERT INTO inventory (account_id, skin_id, acquired_at) VALUES (?, ?, ?)').run(req.userId, skinId, Date.now());
  });
  tx();

  res.json({ profile: serializeProfile(req.userId) });
});

export default router;
