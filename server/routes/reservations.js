// ============================================================
// FoodDash — Table Booking & Dine-in Reservation Routes
// ============================================================
import express from 'express';
import { db } from '../db.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { canManageRestaurant, canViewReservation, forbidden } from '../access.js';
import { priceItems } from '../pricing.js';

const router = express.Router();

const RESERVATION_STATUSES = ['confirmed', 'seated', 'completed', 'cancelled'];

// GET /api/reservations/tables/:restaurantId
// Get restaurant floor plan layout and table availability for date & slot
router.get('/tables/:restaurantId', (req, res) => {
  try {
    const { restaurantId } = req.params;
    const { date, timeSlot } = req.query;

    const tables = db.getRestaurantTables(restaurantId, date || '', timeSlot || '');
    res.json({
      success: true,
      restaurantId: parseInt(restaurantId),
      date: date || 'today',
      timeSlot: timeSlot || 'now',
      tables,
      totalTables: tables.length,
      availableCount: tables.filter(t => t.isAvailable).length
    });
  } catch (error) {
    console.error('Error fetching tables:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch table layouts' });
  }
});

// POST /api/reservations/book
// Create a new table reservation with optional pre-order dishes
router.post('/book', requireAuth, (req, res) => {
  try {
    const {
      restaurantId,
      restaurantName,
      restaurantAddress,
      restaurantImage,
      date,
      timeSlot,
      guests,
      tableIds,
      tableNames,
      occasion,
      specialRequests,
      customerName,
      customerPhone,
      customerEmail,
      preOrderedItems
    } = req.body;

    if (!restaurantId || !date || !timeSlot || !guests) {
      return res.status(400).json({
        success: false,
        message: 'Missing required reservation fields (restaurantId, date, timeSlot, guests)'
      });
    }

    let preOrder = { items: [], itemTotal: 0 };
    if (Array.isArray(preOrderedItems) && preOrderedItems.length > 0) {
      const requested = preOrderedItems.map(item => ({ id: item?.id, qty: item?.quantity }));
      preOrder = priceItems(requested, restaurantId, req.body);
      if (preOrder.error) {
        return res.status(400).json({ success: false, message: preOrder.error });
      }
    }

    const userId = req.user.id;
    const finalName = customerName || req.user.name;
    const finalPhone = customerPhone || req.user.phone || '';
    const finalEmail = customerEmail || req.user.email || '';

    const reservation = db.createReservation({
      userId,
      userKey: userId,
      restaurantId: parseInt(restaurantId),
      restaurantName: restaurantName || 'Partner Restaurant',
      restaurantAddress: restaurantAddress || 'Downtown Food Street',
      restaurantImage: restaurantImage || '',
      date,
      timeSlot,
      guests: parseInt(guests) || 2,
      tableIds: Array.isArray(tableIds) ? tableIds : (tableIds ? [tableIds] : ['T-1']),
      tableNames: tableNames || 'Window Table',
      occasion: occasion || 'Casual Dining',
      specialRequests: specialRequests || '',
      customerName: finalName,
      customerPhone: finalPhone,
      customerEmail: finalEmail,
      preOrderedItems: preOrder.items.map(({ id, name, price, qty, image }) => ({ id, name, price, quantity: qty, image })),
      preOrderTotal: preOrder.itemTotal
    });

    res.status(201).json({
      success: true,
      message: 'Table booked successfully! Your reservation pass is confirmed.',
      reservation
    });
  } catch (error) {
    console.error('Error creating table reservation:', error);
    res.status(500).json({ success: false, message: 'Failed to create reservation' });
  }
});

// GET /api/reservations/user
// Get current user's reservations
router.get('/user', requireAuth, (req, res) => {
  try {
    const reservations = db.getReservationsByUser(req.user.id);
    res.json({
      success: true,
      reservations
    });
  } catch (error) {
    console.error('Error fetching user reservations:', error);
    res.status(500).json({ success: false, message: 'Failed to load reservations' });
  }
});

// GET /api/reservations/restaurant/:restaurantId
// Get all reservations for merchant/restaurant dashboard
router.get('/restaurant/:restaurantId', requireAuth, (req, res) => {
  try {
    const { restaurantId } = req.params;
    if (!canManageRestaurant(req.user, restaurantId)) {
      return forbidden(res, 'You do not manage this restaurant.');
    }
    const reservations = db.getReservationsByRestaurant(restaurantId);
    res.json({
      success: true,
      restaurantId: parseInt(restaurantId),
      reservations
    });
  } catch (error) {
    console.error('Error fetching restaurant reservations:', error);
    res.status(500).json({ success: false, message: 'Failed to load restaurant reservations' });
  }
});

// GET /api/reservations/:id
// Get details for a specific reservation
router.get('/:id', requireAuth, (req, res) => {
  try {
    const reservation = db.getReservationById(req.params.id);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Reservation not found' });
    }
    if (!canViewReservation(req.user, reservation)) return forbidden(res);
    res.json({ success: true, reservation });
  } catch (error) {
    console.error('Error fetching reservation by ID:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch reservation' });
  }
});

// PATCH /api/reservations/:id/cancel
// Cancel a reservation
router.patch('/:id/cancel', requireAuth, (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;
    const existing = db.getReservationById(id);
    if (existing && !canViewReservation(req.user, existing)) return forbidden(res);
    const result = db.cancelReservation(id, reason);
    if (result.success) {
      res.json({ success: true, message: 'Reservation cancelled successfully', reservation: result.reservation });
    } else {
      res.status(404).json({ success: false, message: result.message });
    }
  } catch (error) {
    console.error('Error cancelling reservation:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel reservation' });
  }
});

// PATCH /api/reservations/:id/status
// Update reservation status (seated, completed, confirmed, cancelled)
router.patch('/:id/status', requireAuth, (req, res) => {
  try {
    const { id } = req.params;
    const { status, note } = req.body;
    if (!RESERVATION_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Unknown reservation status' });
    }
    const existing = db.getReservationById(id);
    if (existing && !canManageRestaurant(req.user, existing.restaurantId)) {
      return forbidden(res, 'You do not manage this restaurant.');
    }
    const result = db.updateReservationStatus(id, status, note);
    if (result.success) {
      res.json({ success: true, message: `Reservation marked as ${status}`, reservation: result.reservation });
    } else {
      res.status(404).json({ success: false, message: result.message });
    }
  } catch (error) {
    console.error('Error updating reservation status:', error);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
});

export default router;
