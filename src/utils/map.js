// ============================================================
// Maps: OpenFreeMap tiles drawn by MapLibre
// ============================================================
import { icon } from './icons.js';

const STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const ROUTE = { casing: '#34123f', line: '#ffc526' };
const LOAD_TIMEOUT = 15000;

let library = null;
let deliveryMap = null;

// MapLibre is large, so it only loads when someone opens a map
function loadLibrary() {
  library ??= Promise.all([
    import('maplibre-gl'),
    // ?url keeps the file as it is. Vite's own worker build breaks it ("e is not defined").
    import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
    import('maplibre-gl/dist/maplibre-gl.css')
  ]).then(([maplibre, worker]) => {
    maplibre.setWorkerUrl(worker.default);
    return maplibre;
  }).catch(err => {
    library = null; // so the next map tries again
    throw err;
  });
  return library;
}

const lngLat = ({ lat, lng }) => [lng, lat];
const isSpot = (spot) => Number.isFinite(spot?.lat) && Number.isFinite(spot?.lng);

// Fills the container with a map, or with a message when it can't be drawn
async function createMap(container, options, failureText) {
  container.classList.add('map');
  container.innerHTML = '<p class="map-message">Loading the map</p>';

  let map = null;
  try {
    const maplibre = await loadLibrary();
    container.innerHTML = '<div class="map__canvas"></div>';
    map = new maplibre.Map({ container: container.firstChild, style: STYLE, attributionControl: { compact: true }, ...options });
    map.addControl(new maplibre.NavigationControl({ showCompass: false }), 'top-right');
    await new Promise((resolve, reject) => {
      map.once('style.load', resolve);
      // One missing tile is fine. An error before the style is here means there is no map.
      map.once('error', ({ error }) => reject(error));
      setTimeout(() => reject(new Error('The map took too long to load')), LOAD_TIMEOUT);
    });
    map.on('error', ({ error }) => console.warn('Map:', error?.message));
    return { map, maplibre };
  } catch (err) {
    console.warn('The map did not load:', err);
    map?.remove();
    container.innerHTML = `<p class="map-message">${failureText}</p>`;
    return null;
  }
}

function addMarker({ map, maplibre }, spot, iconName, kind) {
  const element = document.createElement('div');
  element.className = `map-marker map-marker--${kind}`;
  element.innerHTML = icon(iconName);
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', spot.label);
  element.title = spot.label;
  return new maplibre.Marker({ element }).setLngLat(lngLat(spot)).addTo(map);
}

// The roads between two spots, or null when the route service doesn't answer
async function fetchRoute(from, to) {
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${lngLat(from)};${lngLat(to)}?overview=full&geometries=geojson`,
      { signal: AbortSignal.timeout(6000) }
    );
    return (await res.json()).routes?.[0]?.geometry.coordinates || null;
  } catch {
    return null;
  }
}

function drawRoute(map, coordinates) {
  const layout = { 'line-cap': 'round', 'line-join': 'round' };
  map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } } });
  map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': ROUTE.casing, 'line-width': 9 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': ROUTE.line, 'line-width': 5 } });
}

// Restaurant, customer and rider with the route between them.
// Resolves to { moveRider } once the map is up, or null when it can't be shown.
export async function mountDeliveryMap(container, { restaurant, customer, rider }) {
  deliveryMap?.remove();
  deliveryMap = null;

  if (![restaurant, customer, rider].every(isSpot)) {
    container.classList.add('map');
    container.innerHTML = '<p class="map-message">We don’t have the exact spot for this order, so there’s no map.</p>';
    return null;
  }

  const lngs = [restaurant.lng, customer.lng, rider.lng];
  const lats = [restaurant.lat, customer.lat, rider.lat];
  const created = await createMap(container, {
    bounds: [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
    fitBoundsOptions: { padding: 56, maxZoom: 16 },
    cooperativeGestures: true // so scrolling past the map doesn't zoom it
  }, 'The map didn’t load. The details here still update.');
  if (!created) return null;

  const { map } = created;
  // The dialog can be closed, or a newer map opened, while this one loads
  if (!container.isConnected) {
    map.remove();
    return null;
  }
  deliveryMap = map;

  addMarker(created, restaurant, 'storefront', 'restaurant');
  addMarker(created, customer, 'house-fill', 'home');
  const riderMarker = addMarker(created, rider, 'moped-fill', 'rider');

  fetchRoute(restaurant, customer).then(roads => {
    if (deliveryMap === map) drawRoute(map, roads || [restaurant, customer].map(lngLat));
  });

  return {
    moveRider(spot) {
      if (!isSpot(spot) || deliveryMap !== map) return;
      riderMarker.setLngLat(lngLat(spot));
      if (!map.getBounds().contains(lngLat(spot))) map.panTo(lngLat(spot));
    }
  };
}

// A map with a pin fixed in the middle: people move the map under it.
// Resolves to { getSpot, goTo }, or null when it can't be shown.
export async function mountPinMap(container, start) {
  const created = await createMap(container, { center: lngLat(start), zoom: 16 }, 'The map didn’t load. Search for your area instead.');
  if (!created) return null;

  const { map } = created;
  const pin = document.createElement('div');
  pin.className = 'map-centre-pin';
  pin.innerHTML = icon('map-pin-fill');
  container.appendChild(pin);

  return {
    getSpot() {
      const { lat, lng } = map.getCenter();
      return { lat, lng };
    },
    goTo: (spot) => map.jumpTo({ center: lngLat(spot), zoom: 16 })
  };
}
