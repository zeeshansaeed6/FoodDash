// ============================================================
// FoodDash — Restaurants and menus by location
// ============================================================
import { generateRestaurantsForCity, db } from './db.js';

// In-memory city restaurant cache
const cityCache = new Map();

// Adds whether the kitchen is open and which dishes are sold out right now
function withAvailability(restaurant) {
  const menu = Object.fromEntries(Object.entries(restaurant.menu || {}).map(([category, dishes]) => [
    category,
    dishes.map(dish => ({ ...dish, isSoldOut: db.isSoldOut(restaurant.id, dish.id) }))
  ]));
  return { ...restaurant, menu, isOutletOpen: db.isOutletOpen(restaurant.id) };
}

export function getRestaurantsForLocation(cityId = 'bangalore', cityName = 'Bangalore', area = '') {
  const key = `${cityId}_${cityName}_${area}`;
  if (!cityCache.has(key)) {
    const list = generateRestaurantsForCity(cityId, cityName, area);
    cityCache.set(key, list);
  }
  const baseList = cityCache.get(key);
  const custom = db.getCustomRestaurants().filter(r => 
    r.cityId === cityId || r.cityName.toLowerCase() === cityName.toLowerCase() || cityId === 'all'
  );
  return [...custom, ...baseList].map(withAvailability);
}

// Built-in restaurant ids start again at 1 in every city, so the city is needed to tell them apart.
// Restaurants added by merchants have ids of their own.
export function findRestaurant(id, { cityId, cityName, area } = {}) {
  const custom = db.getCustomRestaurants().find(r => r.id === id);
  return custom ? withAvailability(custom) : getRestaurantsForLocation(cityId, cityName, area).find(r => r.id === id);
}
