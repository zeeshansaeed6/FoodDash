// ============================================================
// FoodDash — Works out what an order costs from the menu.
// Prices sent by the browser are never used.
// ============================================================
import { db } from './db.js';
import { findRestaurant } from './menus.js';
import { calculateBill, checkPromo, priceCustomization, SPEED_FEES } from '../shared/pricing.js';
import { specialItemsOf } from '../shared/specialItems.js';

const MAX_QTY = 99;
const MAX_TIP = 1000;
const MAX_NOTE_LENGTH = 500;
const WELCOME_COINS = 250;

export const coinBalance = (user) => user.dashCoins ?? WELCOME_COINS;

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isOptionalText = (value) => value === undefined || value === null || typeof value === 'string';
const note = (value) => typeof value === 'string' ? value.slice(0, MAX_NOTE_LENGTH) : '';

function priceItem(dish, { qty, customization, participant }) {
  const item = {
    id: dish.id,
    name: dish.name,
    price: dish.price,
    unitPrice: dish.price,
    qty,
    isVeg: Boolean(dish.isVeg),
    image: dish.image,
    participant: note(participant) || null
  };
  if (!customization) return item;

  const options = isPlainObject(customization.options) ? customization.options : {};
  const lists = [options.dips ?? [], options.addons ?? []];
  const priced = lists.every(Array.isArray) && priceCustomization(dish, options);
  if (!priced) return null;

  item.unitPrice = priced.unitPrice;
  item.customization = {
    size: options.size,
    style: options.style,
    spice: note(options.spice),
    addons: priced.extras,
    instructions: note(options.instructions)
  };
  return item;
}

// Looks up each { id, qty, customization } on the menu.
// Returns { error }, or { items, itemTotal, restaurantName, soldOut }, where soldOut lists dish names.
// Table bookings are for later, so it is up to the caller to refuse sold-out dishes.
export function priceItems(requested, restaurantId, city) {
  if (!Array.isArray(requested) || requested.length === 0) {
    return { error: 'Cannot place empty order' };
  }
  if (![city.cityId, city.cityName, city.area].every(isOptionalText)) {
    return { error: 'City must be text' };
  }

  const id = Number(restaurantId);
  const location = { cityId: city.cityId || undefined, cityName: city.cityName || undefined, area: city.area || undefined };
  const restaurant = findRestaurant(id, location);
  const menu = [
    ...Object.values(restaurant?.menu || {}).flat().map(dish => ({ ...dish, restaurantName: restaurant.name })),
    ...specialItemsOf(id)
  ];

  const items = [];
  const soldOut = [];
  let restaurantName;
  for (const wanted of requested) {
    const dish = isPlainObject(wanted) && menu.find(d => String(d.id) === String(wanted.id));
    if (!dish || !(dish.price > 0)) {
      return { error: 'A dish in your order is no longer on the menu. Please remove it and add it again.' };
    }
    if (!Number.isInteger(wanted.qty) || wanted.qty < 1 || wanted.qty > MAX_QTY) {
      return { error: `Please choose between 1 and ${MAX_QTY} of ${dish.name}` };
    }
    const item = priceItem(dish, wanted);
    if (!item) {
      return { error: `The options for ${dish.name} are no longer available. Please add it again.` };
    }
    items.push(item);
    if (dish.isSoldOut) soldOut.push(dish.name);
    restaurantName ??= dish.restaurantName;
  }

  return {
    items,
    restaurantName,
    soldOut,
    itemTotal: items.reduce((sum, item) => sum + item.unitPrice * item.qty, 0)
  };
}

// Returns { error }, or { items, restaurantName, bill }
export function priceOrder(user, order) {
  const { deliverySpeed = 'standard', isGiftPackaging, tip = 0, couponCode, redeemCoins } = order;

  if (!Object.hasOwn(SPEED_FEES, deliverySpeed)) {
    return { error: 'Unknown delivery speed' };
  }
  if (!Number.isInteger(tip) || tip < 0 || tip > MAX_TIP) {
    return { error: `The tip must be between ₹0 and ₹${MAX_TIP}` };
  }

  const priced = priceItems(order.items, order.restaurantId, order);
  if (priced.error) return priced;
  if (!db.isOutletOpen(Number(order.restaurantId))) {
    return { error: `${priced.restaurantName} is not taking orders right now. Please try again later.` };
  }
  if (priced.soldOut.length > 0) {
    return { error: `Sold out: ${[...new Set(priced.soldOut)].join(', ')}. Please remove it from your cart to continue.` };
  }

  if (couponCode) {
    const promo = checkPromo(couponCode, priced.itemTotal, { prizes: user.prizes, items: priced.items });
    if (!promo.success) return { error: promo.message };
  }

  const bill = calculateBill({
    itemTotal: priced.itemTotal,
    deliverySpeed,
    isGiftPackaging: Boolean(isGiftPackaging),
    tip,
    couponCode,
    prizes: user.prizes,
    items: priced.items,
    coins: redeemCoins ? coinBalance(user) : 0
  });
  return { items: priced.items, restaurantName: priced.restaurantName, bill };
}
