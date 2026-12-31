// ============================================================
// FoodDash — Restaurants and menus by location
// ============================================================
import { generateRestaurantsForCity, db } from './db.js';

// In-memory city restaurant cache
const cityCache = new Map();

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
  return [...custom, ...baseList];
}

// Built-in restaurant ids start again at 1 in every city, so the city is needed to tell them apart.
// Restaurants added by merchants have ids of their own.
export function findRestaurant(id, { cityId, cityName, area } = {}) {
  return db.getCustomRestaurants().find(r => r.id === id)
    || getRestaurantsForLocation(cityId, cityName, area).find(r => r.id === id);
}
