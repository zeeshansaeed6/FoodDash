// ============================================================
// Place names to coordinates and back, from OpenStreetMap
// (OpenFreeMap draws maps but has no search)
// ============================================================
const NOMINATIM = 'https://nominatim.openstreetmap.org';
const KM_PER_DEGREE = 111;

// Cities the app knows under another name than OpenStreetMap
const DELHI = { cityId: 'delhi', cityName: 'Delhi NCR' };
const OUR_CITIES = {
  Bengaluru: { cityId: 'bangalore', cityName: 'Bangalore' },
  'New York': { cityId: 'newyork', cityName: 'New York' },
  'New Delhi': DELHI,
  Delhi: DELHI,
  Gurugram: DELHI,
  Noida: DELHI
};

async function ask(path, params) {
  try {
    const res = await fetch(`${NOMINATIM}/${path}?${new URLSearchParams({ format: 'json', ...params })}`, { signal: AbortSignal.timeout(4000) });
    return res.ok ? await res.json() : null;
  } catch (e) {
    console.warn('The place search didn’t answer:', e);
    return null;
  }
}

// Turns a spot on the map into a delivery location, or null if it can't be named
export async function nameSpot({ lat, lng }) {
  const address = (await ask('reverse', { lat, lon: lng, zoom: 18, addressdetails: 1 }))?.address;
  if (!address) return null;

  const osmCity = address.city || address.state_district || address.town || address.village || 'Nearby';
  const { cityId, cityName } = OUR_CITIES[osmCity] || { cityId: osmCity.toLowerCase().replace(/\s+/g, '_'), cityName: osmCity };
  const area = address.suburb || address.neighbourhood || address.road || cityName;
  return {
    cityId,
    cityName,
    area,
    fullTitle: area === cityName ? cityName : `${area}, ${cityName}`,
    lat,
    lng
  };
}

// Coordinates of the first match, or null. With `near`, only looks within `radiusKm` of that spot.
export async function findPlace(query, { near, radiusKm = 6 } = {}) {
  const params = { q: query, limit: 1 };
  if (near) {
    const reach = radiusKm / KM_PER_DEGREE;
    params.viewbox = [near.lng - reach, near.lat - reach, near.lng + reach, near.lat + reach].join();
    params.bounded = 1;
  }
  const [place] = await ask('search', params) || [];
  return place ? { lat: Number(place.lat), lng: Number(place.lon) } : null;
}

// Areas picked from the list and saved addresses come without coordinates.
// Tries the full address first, then the area, then the city.
export async function locate({ lat, lng, fullTitle, area, cityName }) {
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  const queries = new Set([fullTitle, area && `${area}, ${cityName}`, cityName].filter(Boolean));
  for (const query of queries) {
    const spot = await findPlace(query);
    if (spot) return spot;
  }
  return null;
}
