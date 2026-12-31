// ============================================================
// FoodDash — Delivery Partner & Rider Fleet Routes
// ============================================================
import express from 'express';
import { db } from '../db.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { canManageDriver, forbidden } from '../access.js';

const router = express.Router();

// Full details for the user's own rider profiles, and only the public ones for everyone else's
function driverView(user, driver) {
  const { userId, ...own } = driver;
  if (canManageDriver(user, driver)) return { ...own, isMine: true };
  const { id, name, city, zone, vehicleType, rating, totalTrips, status, avatar, isTopPerformer } = driver;
  return { id, name, city, zone, vehicleType, rating, totalTrips, status, avatar, isTopPerformer, isMine: false };
}

// 1. GET /api/drivers - Fetch all registered riders / fleet directory
router.get('/', requireAuth, (req, res) => {
  try {
    const { city } = req.query;
    let drivers = db.getAllDrivers();
    if (city) {
      drivers = drivers.filter(d => d.city?.toLowerCase() === String(city).toLowerCase());
    }
    res.json({
      success: true,
      count: drivers.length,
      drivers: drivers.map(d => driverView(req.user, d))
    });
  } catch (err) {
    console.error('Error fetching drivers:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch driver fleet' });
  }
});

// 2. POST /api/drivers/register - Register a new delivery rider
router.post('/register', requireAuth, (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      city,
      zone,
      vehicleType,
      vehicleNumber,
      licenseNumber,
      avatar
    } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Name and Phone Number are required' });
    }
    const fields = [name, phone, email, city, zone, vehicleType, vehicleNumber, licenseNumber, avatar];
    if (fields.some(value => value && typeof value !== 'string')) {
      return res.status(400).json({ success: false, message: 'Rider details must be text' });
    }

    const newDriver = db.registerDriver({
      userId: req.user.id,
      name: name.trim(),
      phone: phone.trim(),
      email: email ? email.trim() : '',
      city: city || 'Bangalore',
      zone: zone || `${city || 'Bangalore'} Central Hub`,
      vehicleType: vehicleType || 'Electric Scooter',
      vehicleNumber: vehicleNumber || 'KA-01-FD-2026',
      licenseNumber: licenseNumber || 'DL9999999999',
      avatar: avatar || '🛵'
    });

    res.status(201).json({
      success: true,
      message: `Welcome to the FoodDash Fleet, ${newDriver.name}! ₹500 Onboarding bonus credited.`,
      driver: driverView(req.user, newDriver)
    });
  } catch (err) {
    console.error('Error registering driver:', err);
    res.status(500).json({ success: false, message: 'Failed to register delivery rider' });
  }
});

// 3. GET /api/drivers/:id - Get specific driver profile
router.get('/:id', requireAuth, (req, res) => {
  try {
    const driver = db.getDriverById(req.params.id);
    if (!driver) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }
    res.json({ success: true, driver: driverView(req.user, driver) });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to retrieve driver profile' });
  }
});

// 4. PUT /api/drivers/:id/status - Toggle driver duty status (online / offline)
router.put('/:id/status', requireAuth, (req, res) => {
  try {
    const { status = 'online' } = req.body;
    if (!['online', 'offline'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be online or offline' });
    }
    const driver = db.getDriverById(req.params.id);
    if (!driver) {
      return res.status(404).json({ success: false, message: 'Driver not found' });
    }
    if (!canManageDriver(req.user, driver)) {
      return forbidden(res, 'This is not your rider profile.');
    }
    const updated = db.updateDriverStatus(driver.id, status);
    res.json({
      success: true,
      message: `Duty status updated to ${status}`,
      driver: driverView(req.user, updated)
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update duty status' });
  }
});

export default router;
