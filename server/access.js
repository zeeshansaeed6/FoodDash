// ============================================================
// Ownership checks — who may manage a restaurant, rider, order or booking
// ============================================================
import { db } from './db.js';
import { config } from './config.js';

export function canManageRestaurant(user, restaurantId) {
  const ownerId = db.getRestaurantOwnerId(restaurantId);
  return ownerId ? ownerId === user.id : config.demoMode;
}

export function canManageDriver(user, driver) {
  return driver.userId ? driver.userId === user.id : config.demoMode;
}

export function canViewOrder(user, order) {
  if (order.userId === user.id || canManageRestaurant(user, order.restaurantId)) return true;
  const driver = order.driverId && db.getDriverById(order.driverId);
  return Boolean(driver) && canManageDriver(user, driver);
}

export function canViewReservation(user, reservation) {
  return reservation.userId === user.id || canManageRestaurant(user, reservation.restaurantId);
}

export function forbidden(res, message = 'You do not have access to this.') {
  return res.status(403).json({ success: false, message });
}

// Middleware for /:id/... routes where :id is a restaurant
export function requireRestaurantAccess(req, res, next) {
  if (!canManageRestaurant(req.user, req.params.id)) {
    return forbidden(res, 'You do not manage this restaurant.');
  }
  next();
}
