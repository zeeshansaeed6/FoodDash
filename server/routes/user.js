// ============================================================
// User Router — Profile, Favorites & Saved Addresses
// ============================================================
import express from 'express';
import crypto from 'crypto';
import { db } from '../db.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { coinBalance } from '../pricing.js';
import { SPIN_REWARDS, SPIN_COOLDOWN_MS } from '../../shared/spinRewards.js';
import { PRIZE_PROMOS, FREE_DELIVERY_PASS, FREE_DELIVERY_PASS_MS } from '../../shared/pricing.js';

const router = express.Router();

// 1. Get Favorites
router.get('/favorites', requireAuth, (req, res) => {
  res.json({
    success: true,
    favorites: req.user.favorites || []
  });
});

// 2. Toggle Favorite
router.post('/favorites/toggle', requireAuth, (req, res) => {
  const { restaurantId } = req.body;
  if (!restaurantId) {
    return res.status(400).json({ success: false, message: 'restaurantId required' });
  }

  let favs = req.user.favorites || [];
  const idNum = parseInt(restaurantId);
  const exists = favs.includes(idNum);

  if (exists) {
    favs = favs.filter(id => id !== idNum);
  } else {
    favs.push(idNum);
  }

  db.updateUser(req.user.id, { favorites: favs });

  res.json({
    success: true,
    isFavorite: !exists,
    favorites: favs
  });
});

// 3. Get Saved Addresses
router.get('/addresses', requireAuth, (req, res) => {
  res.json({
    success: true,
    addresses: req.user.addresses || []
  });
});

// 4. Add Saved Address
router.post('/addresses', requireAuth, (req, res) => {
  const { label, address, area, city, pin } = req.body;
  if (!address) {
    return res.status(400).json({ success: false, message: 'Address is required' });
  }

  const addresses = req.user.addresses || [];
  const newAddr = {
    id: `addr_${Date.now()}`,
    label: label || 'Home',
    address,
    area: area || '',
    city: city || 'Bangalore',
    pin: pin || ''
  };

  addresses.push(newAddr);
  db.updateUser(req.user.id, { addresses });

  res.status(201).json({
    success: true,
    message: 'Address saved successfully',
    addresses
  });
});

// 5. Daily Lucky Spin: pick the prize and credit any coins
router.post('/spin', requireAuth, (req, res) => {
  const nextSpinAt = (req.user.lastSpinAt || 0) + SPIN_COOLDOWN_MS;
  if (Date.now() < nextSpinAt) {
    return res.status(429).json({ success: false, message: 'You have already used your free spin today', nextSpinAt });
  }

  const rewardIndex = crypto.randomInt(SPIN_REWARDS.length);
  const reward = SPIN_REWARDS[rewardIndex];
  const dashCoins = coinBalance(req.user) + (reward.type === 'coins' ? reward.amount : 0);
  const prizes = { ...req.user.prizes };
  if (PRIZE_PROMOS.some(promo => promo.code === reward.code)) prizes[reward.code] = true;
  if (reward.code === FREE_DELIVERY_PASS) prizes[reward.code] = Date.now() + FREE_DELIVERY_PASS_MS;
  db.updateUser(req.user.id, { dashCoins, prizes, lastSpinAt: Date.now() });

  res.json({ success: true, rewardIndex, dashCoins, prizes });
});

export default router;
